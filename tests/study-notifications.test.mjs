import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { fileURLToPath } from "node:url";

async function load(entry) {
  const url=new URL("../worker/"+entry, import.meta.url);
  if(process.env.STUDY_NOTIFICATION_TEST_SOURCE) return import(url.href);
  const { build }=await import("esbuild");
  const result=await build({entryPoints:[fileURLToPath(url)],bundle:true,platform:"node",format:"esm",target:"node22",write:false});
  return import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
}
const { studyNotificationsRequest, runStudyNotifications }=await load("study-notifications.ts");
const { createVapidKeys, encryptPushPayload, sendWebPush }=await load("web-push.ts");
const origin="https://solomonsporchchurch.com";
const api="/api/study-notifications";
const bridgePath=api+"/gmail-bridge";
const secret="test-gmail-secret-".repeat(4);
const sender="dedicated-church@gmail.com";
const b64=bytes=>Buffer.from(bytes).toString("base64url");
const body=(title,notifySubscribers=true)=>JSON.stringify({title,author:"Test",category:"",summary:"",body:[{tag:"p",children:[{text:"Study text"}]}],notifySubscribers});
function createDb(){
  const sqlite=new DatabaseSync(":memory:");
  const session={prepare(sql){
    const stmt=sqlite.prepare(sql);
    const bound=args=>({first:async()=>stmt.get(...args)??null,all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:stmt.run(...args)})});
    return {...bound([]),bind:(...args)=>bound(args)};
  }};
  sqlite.exec("CREATE TABLE bible_studies (slug TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, draft TEXT NOT NULL, published TEXT,published_at TEXT,scheduled TEXT,scheduled_at TEXT,updated_at TEXT NOT NULL)");
  return {sqlite,DB:{withSession(mode){assert.equal(mode,"first-primary");return session}}};
}
async function pushCredentials() {
  const client=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const publicKey=new Uint8Array(await crypto.subtle.exportKey("raw",client.publicKey));
  const auth=crypto.getRandomValues(new Uint8Array(16));
  return {client,publicKey,auth,subscription:{endpoint:"https://fcm.googleapis.com/fcm/send/test-device",keys:{p256dh:b64(publicKey),auth:b64(auth)}}};
}
test("Web Push encrypts a standards-compatible message and signs a VAPID token", async t=>{
  const {client,publicKey,auth,subscription}=await pushCredentials();
  const payload={body:"Genesis",url:"/bible-studies/genesis"};
  const encoded=await encryptPushPayload(subscription,payload);
  const salt=encoded.slice(0,16), recordSize=new DataView(encoded.buffer).getUint32(16), keyLength=encoded[20];
  assert.equal(recordSize,4096);assert.equal(keyLength,65);
  const sender=encoded.slice(21,21+keyLength), ciphertext=encoded.slice(21+keyLength);
  const senderKey=await crypto.subtle.importKey("raw",sender,{name:"ECDH",namedCurve:"P-256"},false,[]);
  const secret=Buffer.from(await crypto.subtle.deriveBits({name:"ECDH",public:senderKey},client.privateKey,256));
  // Decrypt using independent Node crypto HKDF and AES-GCM.
  const {hkdfSync,createDecipheriv}=await import("node:crypto");
  const ikm=hkdfSync("sha256",secret,auth,Buffer.concat([Buffer.from("WebPush: info\0"),publicKey,sender]),32);
  const cek=hkdfSync("sha256",ikm,salt,"Content-Encoding: aes128gcm\0",16);
  const nonce=hkdfSync("sha256",ikm,salt,"Content-Encoding: nonce\0",12);
  const decipher=createDecipheriv("aes-128-gcm",Buffer.from(cek),Buffer.from(nonce));
  decipher.setAuthTag(ciphertext.slice(-16));
  const plain=Buffer.concat([decipher.update(ciphertext.slice(0,-16)),decipher.final()]);
  assert.equal(plain.at(-1),2);assert.deepEqual(JSON.parse(plain.subarray(0,-1).toString()),payload);
  const keys=await createVapidKeys();
  const mocked=t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.equal(url,subscription.endpoint);assert.equal(options.redirect,"error");
    assert.equal(options.headers["Content-Encoding"],"aes128gcm");
    const [,token,publicVapid]=options.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/);
    assert.equal(publicVapid,keys.publicKey);
    const [header,payload,sig]=token.split(".");
    assert.equal(JSON.parse(Buffer.from(payload,"base64url")).aud,"https://fcm.googleapis.com");
    const verify=await crypto.subtle.importKey("raw",Buffer.from(publicVapid,"base64url"),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
    assert.equal(await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},verify,Buffer.from(sig,"base64url"),Buffer.from(header+"."+payload)),true);
    return new Response(null,{status:201});
  });
  assert.equal((await sendWebPush(subscription,keys,payload)).status,201);
  await assert.rejects(sendWebPush({...subscription,endpoint:"https://127.0.0.1/private"},keys,payload));
  assert.equal(mocked.mock.callCount(),1);
});

test("opt-in, scheduled first publications, suppression, unsubscribe and delivery deduplication",async t=>{
  const {sqlite,DB}=createDb();t.after(()=>sqlite.close());
  const env={DB,STUDY_GMAIL_BRIDGE_SECRET:secret,STUDY_GMAIL_FROM:sender};
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    calls.push({url,options});
    assert.equal(url,"https://fcm.googleapis.com/fcm/send/test-device");
    return new Response(null,{status:201});
  });
  const req=(path=api,opts={},currentEnv=env)=>studyNotificationsRequest(new Request(origin+path,opts),currentEnv);
  const post=(data,currentEnv=env,from=origin)=>req(api,{method:"POST",headers:{"Content-Type":"application/json",Origin:from},body:JSON.stringify(data)},currentEnv);
  const bridge=(data,key=secret,account=sender)=>req(bridgePath,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({sender:account,...data})});
  const claim=async()=>{const r=await bridge({action:"claim"});assert.equal(r.status,200);return (await r.json()).job};
  const ack=async job=>{const r=await bridge({action:"ack",id:job.id,claimToken:job.claimToken,status:"accepted"});assert.equal(r.status,200);};
  const insert=(slug,doc,publishedAt=null,scheduledAt=null)=>{
    sqlite.prepare("INSERT INTO bible_studies(slug,draft,published,published_at,scheduled,scheduled_at,updated_at)VALUES(?,?,?,?,?,?,?)").run(slug,doc,publishedAt?doc:null,publishedAt,scheduledAt?doc:null,scheduledAt,new Date().toISOString());
  };
  const old=new Date(Date.now()-3600000).toISOString();
  insert("existing",body("Existing"),old);
  const boot=await req();assert.equal(boot.status,200);const config=await boot.json();
  assert.equal(config.emailEnabled,false);assert.equal(Buffer.from(config.pushPublicKey,"base64url").length,65);
  assert.equal((await bridge({action:"ping"},"wrong-secret")).status,403);
  assert.equal((await bridge({action:"ping"},secret,"personal@gmail.com")).status,403);
  assert.equal((await bridge({action:"ping"})).status,200);
  assert.equal((await (await req()).json()).emailEnabled,true);
  assert.equal((await (await req()).json()).pushPublicKey,config.pushPublicKey);
  assert.equal((await req("/admin/study-notifications")).status,403);
  const serviceWorker=await req("/study-notifications-sw.js");assert.equal(serviceWorker.status,200);new Function(await serviceWorker.text());
  assert.equal((await (await req("/study-notifications.webmanifest")).json()).display,"standalone");
  assert.equal((await post({action:"email",email:"reader@example.test"},{DB})).status,503);
  assert.equal((await post({action:"email",email:"reader@example.test"},env,"https://evil.test")).status,403);
  assert.equal((await post({action:"email",email:"not-an-email"})).status,400);
  assert.equal((await post({action:"email",email:"reader@example.test"})).status,200);
  assert.equal(calls.length,0,"confirmation is queued, not sent by Worker");
  assert.equal(sqlite.prepare("SELECT confirm_token FROM study_notify_subscribers WHERE kind='email'").get().confirm_token,null,"no raw confirmation is stored while queued");
  const confirmEmail=await claim();assert.ok(confirmEmail);assert.equal(confirmEmail.to,"reader@example.test");
  assert.match(confirmEmail.subject,/Confirm/);
  const link=confirmEmail.text.match(/https:\/\/\S+/)[0], confirmPath=new URL(link).pathname+new URL(link).search;
  const rawConfirmation=new URL(link).searchParams.get("token");
  const savedConfirmation=sqlite.prepare("SELECT confirm_token FROM study_notify_subscribers WHERE kind='email'").get().confirm_token;
  assert.match(savedConfirmation,/^sha256:[A-Za-z0-9_-]{43}$/);
  assert.notEqual(savedConfirmation,rawConfirmation);
  assert.equal((await post({action:"email",email:"reader@example.test"})).status,200);
  assert.equal(await claim(),null,"claim is exclusive and duplicate signup is suppressed");
  assert.equal((await bridge({action:"ack",id:confirmEmail.id,claimToken:"a".repeat(43),status:"accepted"})).status,409);
  await ack(confirmEmail);
  assert.equal((await bridge({action:"ack",id:confirmEmail.id,claimToken:confirmEmail.claimToken,status:"accepted"})).status,409);
  assert.equal((await req(confirmPath)).status,200);
  assert.equal(sqlite.prepare("SELECT active FROM study_notify_subscribers WHERE kind='email'").get().active,0);
  const {subscription}=await pushCredentials();
  assert.equal((await post({action:"push",subscription:{...subscription,endpoint:"https://evil.test/a"}})).status,400);
  assert.equal((await post({action:"push",subscription})).status,200);
  assert.equal((await (await post({action:"push-status",subscription})).json()).active,true);
  assert.equal((await post({action:"push",subscription})).status,200);
  const confirmed=await req(confirmPath,{method:"POST",headers:{Origin:origin}});
  assert.equal(confirmed.status,200);
  assert.match(await confirmed.text(),/subscribed/);
  assert.equal((await req(confirmPath,{method:"POST",headers:{Origin:origin}})).status,400);
  const before=new Date(Date.now()-500).toISOString();
  sqlite.prepare("UPDATE study_notify_subscribers SET verified_at=? WHERE active=1").run(before);
  insert("draft",body("Private draft"));
  insert("new-study",body("New Study"),new Date().toISOString());
  insert("silent-study",body("Do not notify",false),new Date().toISOString());
  insert("future-study",body("Future study"),null,new Date(Date.now()+3600000).toISOString());
  await runStudyNotifications(env);
  assert.equal(calls.length,1,"only push is sent by Worker");
  const announcement=await claim();assert.ok(announcement);assert.match(announcement.subject,/New Bible Study/);
  assert.equal(await claim(),null);
  await ack(announcement);
  assert.match(announcement.text,/New Study/);
  assert.match(announcement.text,/\/bible-studies\/new-study/);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_deliveries WHERE status='accepted'").get().n,2);
  await runStudyNotifications(env);
  assert.equal(calls.length,1,"no repeated sends");assert.equal(await claim(),null);
  sqlite.prepare("UPDATE bible_studies SET published=? WHERE slug='new-study'").run(body("Edited Study"));
  await runStudyNotifications(env);assert.equal(calls.length,1,"no ordinary-edit notification");assert.equal(await claim(),null);
  sqlite.prepare("UPDATE bible_studies SET scheduled_at=? WHERE slug='future-study'").run(new Date().toISOString());
  await runStudyNotifications(env);assert.equal(calls.length,2,"due study push sent");const due=await claim();assert.match(due.subject,/Future study/);await ack(due);
  const unsubscribeLink=announcement.text.match(/Unsubscribe: (https:\/\/\S+)/)[1];
  const unsubscribePath=new URL(unsubscribeLink).pathname+new URL(unsubscribeLink).search;
  assert.equal((await req(unsubscribePath)).status,200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_subscribers WHERE kind='email'").get().n,1);
  insert("queued-before-unsubscribe",body("Do not send"),new Date().toISOString());
  await runStudyNotifications(env);assert.equal(calls.length,3);
  assert.equal((await req(unsubscribePath,{method:"POST",headers:{Origin:origin}})).status,200);assert.equal(await claim(),null,"unsubscribe cancels queued mail");
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_subscribers WHERE kind='email'").get().n,0);
  assert.equal((await post({action:"remove-push",subscription})).status,200);
  assert.equal((await (await post({action:"push-status",subscription})).json()).active,false);
  insert("after-unsubscribe",body("After unsubscribe"),new Date().toISOString());
  await runStudyNotifications(env);assert.equal(calls.length,3,"unsubscribed readers do not receive messages");assert.equal(await claim(),null);
});

test("daily quota prevents additional confirmation messages and disabled delivery does not affect studies",async t=>{
  const {sqlite,DB}=createDb();t.after(()=>sqlite.close());
  const env={DB,STUDY_GMAIL_BRIDGE_SECRET:secret,STUDY_GMAIL_FROM:sender};
  const mocked=t.mock.method(globalThis,"fetch",async()=>{throw Error("No sending allowed")});
  await studyNotificationsRequest(new Request(origin+api),env);
  const ping=await studyNotificationsRequest(new Request(origin+bridgePath,{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify({action:"ping",sender})}),env);assert.equal(ping.status,200);
  sqlite.prepare("INSERT INTO study_notify_daily(day,category,count)VALUES(?,'confirmation',20)").run(new Date().toISOString().slice(0,10));
  const response=await studyNotificationsRequest(new Request(origin+api,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({action:"email",email:"new@example.test"})}),env);
  assert.equal(response.status,429);
  await runStudyNotifications({DB});
  assert.equal(mocked.mock.callCount(),0);
});

test("Gmail claims are unavailable without the live bridge and cannot exceed the free-tier cap",async t=>{
  const {sqlite,DB}=createDb();t.after(()=>sqlite.close());
  const env={DB,STUDY_GMAIL_BRIDGE_SECRET:secret,STUDY_GMAIL_FROM:sender};
  const bridge=(data)=>studyNotificationsRequest(new Request(origin+bridgePath,{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify({sender,...data})}),env);
  const signup=()=>studyNotificationsRequest(new Request(origin+api,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({action:"email",email:"new@example.test"})}),env);
  assert.equal((await signup()).status,503);
  assert.equal((await bridge({action:"ping"})).status,200);
  assert.equal((await signup()).status,200);
  sqlite.prepare("INSERT INTO study_notify_daily(day,category,count)VALUES(?,'gmail-send',80)").run(new Date().toISOString().slice(0,10));
  const result=await (await bridge({action:"claim"})).json();
  assert.deepEqual(result,{job:null,atCapacity:true});
  assert.equal(sqlite.prepare("SELECT status FROM study_notify_mail_jobs").get().status,"queued");
  sqlite.prepare("DELETE FROM study_notify_daily WHERE category='gmail-send'").run();
  const job=(await (await bridge({action:"claim"})).json()).job;
  assert.ok(job);
  sqlite.prepare("UPDATE study_notify_mail_jobs SET updated_at=? WHERE id=?").run(new Date(Date.now()-16*60000).toISOString(),job.id);
  await runStudyNotifications(env);
  assert.equal(sqlite.prepare("SELECT status FROM study_notify_mail_jobs").get().status,"unknown");
  assert.equal((await (await bridge({action:"claim"})).json()).job,null,"ambiguous send is never replayed");
  sqlite.prepare("UPDATE study_notify_settings SET value=? WHERE name='gmail_bridge_seen'").run(JSON.stringify({sender,seen:new Date(Date.now()-21*60000).toISOString()}));
  assert.equal((await signup()).status,503);
});

test("Apps Script refuses a personal account and sends only one securely claimed message",async()=>{
  const {readFile}=await import("node:fs/promises");
  const {runInNewContext}=await import("node:vm");
  const script=await readFile(new URL("../integrations/gmail-notifications/Code.gs",import.meta.url),"utf8");
  const values=new Map([["STUDY_GMAIL_FROM",sender],["STUDY_GMAIL_BRIDGE_SECRET",secret]]);
  const calls=[],sends=[];
  let actual="personal@gmail.com";
  const job={id:"f00df00d-1234-1234-1234-123456789abc",claimToken:"a".repeat(43),to:"reader@example.test",subject:"New Bible Study",html:"<p>Read</p>",text:"Read"};
  let claimed=false,quota=1;
  const mock={
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>values.get(key),setProperty:(key,val)=>values.set(key,val)})},
    Session:{getEffectiveUser:()=>({getEmail:()=>actual})},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
    MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:msg=>{quota--;sends.push(msg)}},
    UrlFetchApp:{fetch:(url,options)=>{assert.equal(url,origin+bridgePath);assert.equal(options.headers.Authorization,"Bearer "+secret);const data=JSON.parse(options.payload);calls.push(data);let out={ok:true};if(data.action==="claim"){out={job:claimed?null:job};claimed=true;}return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(out)};}},
    console:{log(){},warn(){}},
  };
  const scope=runInNewContext(script+"\n;({processStudyMail,prepareStudyMail})",mock);
  assert.throws(()=>scope.processStudyMail(),/dedicated church Gmail/);
  assert.equal(sends.length,0);
  assert.equal(calls.length,0);
  actual=sender;scope.processStudyMail();
  assert.equal(sends.length,1);assert.equal(sends[0].to,"reader@example.test");assert.equal(sends[0].name,"Solomon’s Porch");
  assert.deepEqual(calls.map(c=>c.action),["ping","claim","ack"]);
  assert.equal(calls[2].claimToken,job.claimToken);assert.equal(calls[2].status,"accepted");
  scope.processStudyMail();assert.equal(sends.length,1,"quota protects subsequent runs");
});

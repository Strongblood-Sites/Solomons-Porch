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
  const env={DB,STUDY_BREVO_API_KEY:"test-key-not-real",STUDY_EMAIL_FROM:"studies@example.test"};
  const calls=[];
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    calls.push({url,options});
    if(url==="https://api.brevo.com/v3/smtp/email") return Response.json({messageId:"mock"},{status:201});
    assert.equal(url,"https://fcm.googleapis.com/fcm/send/test-device");
    return new Response(null,{status:201});
  });
  const req=(path=api,opts={},currentEnv=env)=>studyNotificationsRequest(new Request(origin+path,opts),currentEnv);
  const post=(data,currentEnv=env,from=origin)=>req(api,{method:"POST",headers:{"Content-Type":"application/json",Origin:from},body:JSON.stringify(data)},currentEnv);
  const insert=(slug,doc,publishedAt=null,scheduledAt=null)=>{
    sqlite.prepare("INSERT INTO bible_studies(slug,draft,published,published_at,scheduled,scheduled_at,updated_at)VALUES(?,?,?,?,?,?,?)").run(slug,doc,publishedAt?doc:null,publishedAt,scheduledAt?doc:null,scheduledAt,new Date().toISOString());
  };
  const old=new Date(Date.now()-3600000).toISOString();
  insert("existing",body("Existing"),old);
  const boot=await req();assert.equal(boot.status,200);const config=await boot.json();
  assert.equal(config.emailEnabled,true);assert.equal(Buffer.from(config.pushPublicKey,"base64url").length,65);
  assert.equal((await (await req()).json()).pushPublicKey,config.pushPublicKey);
  assert.equal((await req("/admin/study-notifications")).status,403);
  const serviceWorker=await req("/study-notifications-sw.js");assert.equal(serviceWorker.status,200);new Function(await serviceWorker.text());
  assert.equal((await (await req("/study-notifications.webmanifest")).json()).display,"standalone");
  assert.equal((await post({action:"email",email:"reader@example.test"},{DB})).status,503);
  assert.equal((await post({action:"email",email:"reader@example.test"},env,"https://evil.test")).status,403);
  assert.equal((await post({action:"email",email:"not-an-email"})).status,400);
  assert.equal((await post({action:"email",email:"reader@example.test"})).status,200);
  assert.equal(calls.length,1);
  const confirmEmail=JSON.parse(calls[0].options.body);
  assert.match(confirmEmail.subject,/Confirm/);
  const link=confirmEmail.textContent.match(/https:\/\/\S+/)[0], confirmPath=new URL(link).pathname+new URL(link).search;
  const rawConfirmation=new URL(link).searchParams.get("token");
  const savedConfirmation=sqlite.prepare("SELECT confirm_token FROM study_notify_subscribers WHERE kind='email'").get().confirm_token;
  assert.match(savedConfirmation,/^sha256:[A-Za-z0-9_-]{43}$/);
  assert.notEqual(savedConfirmation,rawConfirmation);

  assert.equal((await post({action:"email",email:"reader@example.test"})).status,200);
  assert.equal(calls.length,1);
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
  assert.equal(calls.length,3,"one confirmation, one email, one push");
  const announcement=JSON.parse(calls.find(c=>c.url.includes("brevo")&&JSON.parse(c.options.body).subject.startsWith("New Bible Study")).options.body);
  assert.match(announcement.textContent,/New Study/);
  assert.match(announcement.textContent,/\/bible-studies\/new-study/);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_deliveries WHERE status='accepted'").get().n,2);
  await runStudyNotifications(env);
  assert.equal(calls.length,3,"no repeated sends");
  sqlite.prepare("UPDATE bible_studies SET published=? WHERE slug='new-study'").run(body("Edited Study"));
  await runStudyNotifications(env);assert.equal(calls.length,3,"no ordinary-edit notification");
  sqlite.prepare("UPDATE bible_studies SET scheduled_at=? WHERE slug='future-study'").run(new Date().toISOString());
  await runStudyNotifications(env);assert.equal(calls.length,5,"due study sent");
  const unsubscribeLink=announcement.textContent.match(/Unsubscribe: (https:\/\/\S+)/)[1];
  const unsubscribePath=new URL(unsubscribeLink).pathname+new URL(unsubscribeLink).search;
  assert.equal((await req(unsubscribePath)).status,200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_subscribers WHERE kind='email'").get().n,1);
  assert.equal((await req(unsubscribePath,{method:"POST",headers:{Origin:origin}})).status,200);
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM study_notify_subscribers WHERE kind='email'").get().n,0);
  assert.equal((await post({action:"remove-push",subscription})).status,200);
  assert.equal((await (await post({action:"push-status",subscription})).json()).active,false);
  insert("after-unsubscribe",body("After unsubscribe"),new Date().toISOString());
  await runStudyNotifications(env);assert.equal(calls.length,5,"unsubscribed readers do not receive messages");
});

test("daily quota prevents additional confirmation messages and disabled delivery does not affect studies",async t=>{
  const {sqlite,DB}=createDb();t.after(()=>sqlite.close());
  const env={DB,STUDY_BREVO_API_KEY:"test-key",STUDY_EMAIL_FROM:"studies@example.test"};
  const mocked=t.mock.method(globalThis,"fetch",async()=>{throw Error("No sending allowed")});
  await studyNotificationsRequest(new Request(origin+api),env);
  sqlite.prepare("INSERT INTO study_notify_daily(day,category,count)VALUES(?,'confirmation',40)").run(new Date().toISOString().slice(0,10));
  const response=await studyNotificationsRequest(new Request(origin+api,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify({action:"email",email:"new@example.test"})}),env);
  assert.equal(response.status,429);
  await runStudyNotifications({DB});
  assert.equal(mocked.mock.callCount(),0);
});

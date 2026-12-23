import "./security-source-loader.mjs";
import assert from "node:assert/strict";
import test from "node:test";
const { isSiteAdmin } = await import("../worker/admin-access.ts");
const { readBoundedJson, isSameOriginJson, withSecurityHeaders } = await import("../worker/request-security.ts");
const { directoryRequest } = await import("../worker/directory-api.ts");
const { directoryFeedbackRequest } = await import("../worker/directory-feedback.ts");
const { bibleStudiesRequest } = await import("../worker/bible-studies.ts");
const { siteContentRequest } = await import("../worker/site-content.ts");
const { studyNotificationsRequest } = await import("../worker/study-notifications.ts");
const base = "https://audit.example.test";
const domain = "https://audit.cloudflareaccess.com";
const env = { ACCESS_TEAM_DOMAIN: domain, ACCESS_AUD: "synthetic-audience", ADMIN_EMAILS: "admin@example.test" };
const ctx = { waitUntil() { throw Error("Unexpected background operation"); } };
const b64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const pair = await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",hash:"SHA-256",modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,["sign","verify"]);
const key = await crypto.subtle.exportKey("jwk",pair.publicKey);
async function token(claims = {}, header = {}) {
  const h = b64({alg:"RS256",kid:"synthetic-key",...header});
  const p = b64({iss:domain,aud:[env.ACCESS_AUD],email:env.ADMIN_EMAILS,exp:Math.floor(Date.now()/1000)+120,type:"app",...claims});
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,Buffer.from(h+"."+p));
  return h+"."+p+"."+Buffer.from(sig).toString("base64url");
}
const req = (path, headers = {}, method = "GET", body) => new Request(base+path,{method,headers,body});

test("Access validates signed identity and fails closed for invalid claims", async t => {
  const fetchMock = t.mock.method(globalThis,"fetch",async (url, options) => {
    assert.equal(url,domain+"/cdn-cgi/access/certs");
    assert.equal(options.redirect,"error");
    return Response.json({keys:[{...key,kid:"synthetic-key",use:"sig",alg:"RS256"}]});
  });
  const valid = await token();
  const auth = (value, settings = env) => isSiteAdmin(req("/admin",{"Cf-Access-Jwt-Assertion":value}),settings);
  assert.equal(await auth(valid),true);
  assert.equal(await auth(valid,{}),false);
  for (const claims of [
    {email:"reader@example.test"},{aud:["another-audience"]},{iss:"https://other.cloudflareaccess.com"},
    {exp:1},{nbf:Math.floor(Date.now()/1000)+300},{nbf:"invalid"},{type:"org"}
  ]) assert.equal(await auth(await token(claims)),false);
  for (const header of [{alg:"none"},{kid:"unknown"},{crit:["unsupported"]}])
    assert.equal(await auth(await token({},header)),false);
  const parts=valid.split(".");
  assert.equal(await auth(parts[0]+"."+parts[1]+"."+Buffer.alloc(256).toString("base64url")),false);
  assert.equal(await auth("not-a-token"),false);
  assert.equal(await isSiteAdmin(req("/admin",{"Cf-Access-Authenticated-User-Email":env.ADMIN_EMAILS}),env),false);
  fetchMock.mock.mockImplementation(async () => { throw Error("Offline"); });
  assert.equal(await auth(valid),false);
});
test("all known administrative routes reject anonymous callers before touching storage", async t => {
  t.mock.method(globalThis,"fetch",async () => { throw Error("Network forbidden"); });
  const db = new Proxy({}, {get(){throw Error("Unauthorized storage access");}});
  const settings = {...env,DB:db};
  const routes = [
    [directoryRequest,"/admin"], [directoryRequest,"/admin/directory.js"],
    [directoryRequest,"/admin/api/directory"],[directoryFeedbackRequest,"/admin/api/directory/feedback"],
    [siteContentRequest,"/admin/api/site-content"],[bibleStudiesRequest,"/admin/bible-studies"],
    [bibleStudiesRequest,"/admin/bible-studies.js"],[bibleStudiesRequest,"/admin/api/bible-studies"],
    [studyNotificationsRequest,"/admin/study-notifications"],
  ];
  for (const [handler,path] of routes) {
    for (const method of ["GET","POST","PUT","DELETE"]) {
      const response=await handler(req(path,{"Origin":base,"Content-Type":"application/json"},method,method==="GET"?undefined:"{}"),settings,ctx);
      assert.equal(response?.status,403,path+" "+method);
      assert.match(response.headers.get("Cache-Control"),/no-store/);
    }
  }
});
test("request body size, shape, encoding, and media type are enforced", async () => {
  const make = (body, headers={}) => req("/api/synthetic",headers,"POST",body);
  assert.deepEqual(await readBoundedJson(make('{"ok":true}'),32),{ok:true});
  for (const value of ["null","[]","not-json"]) await assert.rejects(readBoundedJson(make(value),32),{status:400});
  await assert.rejects(readBoundedJson(make('{"x":"éééé"}'),12),{status:413});
  await assert.rejects(readBoundedJson(make("{}",{"Content-Length":"100"}),20),{status:413});
  await assert.rejects(readBoundedJson(make(Uint8Array.of(0xc3,0x28)),20),{status:400});
  const stream = new ReadableStream({start(controller){controller.enqueue(new Uint8Array(30));controller.close();}});
  await assert.rejects(readBoundedJson(new Request(base,{method:"POST",body:stream,duplex:"half"}),20),{status:413});
  assert.equal(isSameOriginJson(make("{}",{Origin:base,"Content-Type":"application/json; charset=utf-8"})),true);
  assert.equal(isSameOriginJson(make("{}",{Origin:"https://another.example.test","Content-Type":"application/json"})),false);
  assert.equal(isSameOriginJson(make("{}",{Origin:base,"Content-Type":"application/json-invalid"})),false);
});
test("Gmail bridge rejects unauthenticated or malformed requests before reaching storage", async () => {
  const db = new Proxy({}, {get(){throw Error("Unexpected storage access");}});
  const secret = "synthetic-bridge-secret-".repeat(3);
  const settings = { DB:db, STUDY_GMAIL_BRIDGE_SECRET:secret, STUDY_GMAIL_FROM:"church@gmail.com" };
  const path="/api/study-notifications/gmail-bridge";
  const headers={"Authorization":"Bearer "+secret,"Content-Type":"application/json"};
  const ping=JSON.stringify({action:"ping",sender:"church@gmail.com"});
  const send=(body,overrides={},current=settings)=>studyNotificationsRequest(req(path,{...headers,...overrides},"POST",body),current);
  assert.equal((await send(ping,{Authorization:"Bearer incorrect"})).status,403);
  assert.equal((await send(ping,{}, {DB:db})).status,403);
  assert.equal((await send(JSON.stringify({action:"ping",sender:"other@gmail.com"}))).status,403);
  assert.equal((await send(ping,{"Content-Type":"text/plain"})).status,400);
  assert.equal((await send("[]")).status,400);
  assert.equal((await send(JSON.stringify({action:"ping",sender:"church@gmail.com",padding:"é".repeat(1500)}))).status,413);
  assert.equal((await send(ping,{"Content-Length":"9999"})).status,413);
  assert.equal((await send(JSON.stringify({action:"ack",sender:"church@gmail.com",status:["accepted"]}))).status,400);
  assert.equal((await send(JSON.stringify({action:"unrecognized",sender:"church@gmail.com"}))).status,400);
  assert.equal((await studyNotificationsRequest(req(path,headers),settings)).status,405);
});
test("baseline response headers preserve route-specific policy and caching", async () => {
  const response=withSecurityHeaders(new Response("synthetic",{status:403,headers:{"Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'","Referrer-Policy":"no-referrer"}}));
  assert.equal(response.status,403);
  assert.equal(await response.text(),"synthetic");
  assert.equal(response.headers.get("X-Content-Type-Options"),"nosniff");
  assert.equal(response.headers.get("X-Frame-Options"),"DENY");
  assert.equal(response.headers.get("Referrer-Policy"),"no-referrer");
  assert.equal(response.headers.get("Content-Security-Policy"),"default-src 'none'");
  assert.equal(response.headers.get("Cache-Control"),"no-store");
});

test("CSV parser rejects malformed column counts without attempting a write", async () => {
  const { adminScript } = await import("../worker/directory-admin.ts");
  const { runInNewContext } = await import("node:vm");
  // Extract only the pure parser and alias normalization from the fixed
  // browser source; no DOM, network or real directory data is available.
  const aliases = adminScript.slice(adminScript.indexOf("const aliases="), adminScript.indexOf("function recordPayload"));
  const parser = adminScript.slice(adminScript.indexOf("function parseCsv("), adminScript.indexOf("function csvRecord("));
  const context = { fields: ["name","city","country","phones_json"] };
  const parse = runInNewContext(aliases + parser + "\nparseCsv", context);
  assert.equal(JSON.stringify(parse('name,city,country\n"Test, Church",Example,Testland')),
    JSON.stringify([{name:"Test, Church",city:"Example",country:"Testland"}]));
  assert.throws(() => parse("name,city,country\nTest,Example"), /wrong number of columns/);
  assert.throws(() => parse("name,city,city\nTest,Example,Example"), /duplicate/);
  assert.throws(() => parse('name,city\n"Test,Example'), /quotation mark/);
});

test("directory writes use validated fields and bound values; drafts stay private", async t => {
  const { DatabaseSync } = await import("node:sqlite");
  const { readFile } = await import("node:fs/promises");
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const migration = await readFile(new URL("../database/migrations/0001_directory.sql",import.meta.url),"utf8");
  db.exec(migration.slice(0,migration.indexOf("INSERT INTO directory_entries")));
  function prepare(sql,...args) {
    return {bind:(...values)=>prepare(sql,...values),
      first:async()=>db.prepare(sql).get(...args)??null,
      all:async()=>({results:db.prepare(sql).all(...args)}),
      run:async()=>{const result=db.prepare(sql).run(...args);return {meta:{changes:result.changes,last_row_id:Number(result.lastInsertRowid)}};}};
  }
  const settings={...env,DB:{prepare}};
  t.mock.method(globalThis,"fetch",async url=>{
    assert.equal(url,domain+"/cdn-cgi/access/certs");
    return Response.json({keys:[{...key,kid:"synthetic-key"}]});
  });
  const header={"Cf-Access-Jwt-Assertion":await token(),Origin:base,"Content-Type":"application/json"};
  const original={kind:"church",name:"Example's Fellowship",city:"Example",country:"Testland",latitude:1,longitude:2,status:"Synthetic",phones_json:[],services_json:[],is_published:0};
  const send=(data,extras={})=>directoryRequest(req("/admin/api/directory",{...header,...extras},"POST",JSON.stringify(data)),settings);
  assert.equal((await send(original,{Origin:"https://another.example.test"})).status,403);
  assert.equal((await send({...original,website:"file:///synthetic"})).status,400);
  assert.equal((await send({...original,latitude:1000})).status,400);
  assert.equal((await send(original)).status,200);
  assert.equal(db.prepare("SELECT name FROM directory_entries").get().name,original.name);
  assert.equal((await send(original)).status,409);
  assert.deepEqual(await (await directoryRequest(req("/api/directory"),settings)).json(),{entries:[]});
  const id=db.prepare("SELECT id FROM directory_entries").get().id;
  assert.equal((await send({...original,id,is_published:1})).status,200);
  assert.equal((await (await directoryRequest(req("/api/directory"),settings)).json()).entries[0].name,original.name);
});

test("synthetic SQLite recovery preserves schema, visibility and subscription state", async t => {
  const { DatabaseSync } = await import("node:sqlite");
  const { mkdtemp, rm, readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const folder=await mkdtemp(join(tmpdir(),"porch-security-recovery-"));
  const target=join(folder,"synthetic.sqlite");
  const db=new DatabaseSync(":memory:");
  let restored;
  t.after(async()=>{restored?.close();db.close();await rm(folder,{recursive:true,force:true});});
  for(const migration of ["0001_directory","0002_site_content","0003_directory_feedback","0004_bible_studies","0005_study_notifications","0006_gmail_notification_queue"]){
    const sql=await readFile(new URL("../database/migrations/"+migration+".sql",import.meta.url),"utf8");
    db.exec(migration==="0001_directory"?sql.slice(0,sql.indexOf("INSERT INTO directory_entries")):sql);
  }
  const fixtureDate="2020-01-01T00:00:00.000Z";
  const document=title=>JSON.stringify({title,author:"Synthetic",category:"",summary:"",body:[{tag:"p",children:[{text:"Text"}]}]});
  db.prepare("INSERT INTO directory_entries(name,city,country,latitude,longitude,is_published) VALUES(?,?,?,?,?,?)").run("Synthetic church","Example","Testland",1,2,1);
  db.prepare("INSERT INTO bible_studies(slug,draft,published,published_at,updated_at) VALUES(?,?,?,?,?)")
    .run("example",document("Private draft"),document("Public study"),fixtureDate,fixtureDate);
  db.prepare("INSERT INTO study_notify_subscribers(id,kind,address,active,joined_at) VALUES(?,?,?,?,?)")
    .run("synthetic","email","reader@example.test",0,fixtureDate);
  db.prepare("INSERT INTO study_notify_mail_jobs(id,subscriber_id,slug,status,created_at,updated_at) VALUES(?,?,NULL,?,?,?)")
    .run("synthetic-job","synthetic","queued",fixtureDate,fixtureDate);
  db.prepare("VACUUM INTO ?").run(target);
  // Restore test opens only a newly created local file, never Wrangler/D1.
  restored=new DatabaseSync(target,{readOnly:true});
  assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
  assert.equal(restored.prepare("SELECT count(*) AS n FROM directory_entries").get().n,1);
  assert.equal(restored.prepare("SELECT count(*) AS n FROM study_notify_subscribers WHERE active=1").get().n,0);
  assert.equal(restored.prepare("SELECT status FROM study_notify_mail_jobs WHERE id='synthetic-job'").get().status,"queued");
  assert.equal(restored.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type='trigger'").get().n,1);
  const { readPublicStudy }=await import("../worker/study-reader.ts");
  const session={prepare(sql){return{bind:(...args)=>({first:async()=>restored.prepare(sql).get(...args)??null})}}};
  assert.equal((await readPublicStudy(session,"example")).title,"Public study");
});

test("external YouTube response validation uses bounded reads and fixed-format identifiers", async t => {
  const { readYoutubeText, validVideoId }=await import("../app/api/youtube-response.ts");
  const { GET }=await import("../app/api/youtube-feed/route.ts");
  assert.equal(validVideoId("aBc123dEfGh"),true);
  assert.equal(validVideoId("invalid-video-id"),false);
  await assert.rejects(readYoutubeText(new Response("synthetic"),4),/too large/);
  const feed='<feed><entry><yt:videoId>aBc123dEfGh</yt:videoId><title>Bro. Test Name | Test sermon | 1/1/2020</title><published>2020-01-01</published></entry><entry><yt:videoId>invalid-id</yt:videoId><title>Bro. Test Name | Other sermon | 1/1/2020</title><published>2020-01-01</published></entry></feed>';
  t.mock.method(globalThis,"fetch",async (url,opts)=>{
    assert.equal(new URL(url).hostname,"www.youtube.com");
    assert.ok(opts.signal instanceof AbortSignal);
    return new Response(String(url).includes("/feeds/")?feed:"");
  });
  const reply=await GET();
  assert.equal(reply.status,200);
  const {videos}=await reply.json();
  assert.deepEqual(videos.map(v=>v.id),["aBc123dEfGh"]);
});

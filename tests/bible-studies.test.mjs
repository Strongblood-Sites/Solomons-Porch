import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const base = "https://example.test";
const teamDomain = "https://example.cloudflareaccess.com";
const audience = "studies-audience";
const email = "editor@example.test";
const author = "Job Wohali";

test("Bible Studies authorizes editing, protects draft and scheduled snapshots, and renders safe formatted articles", async (t) => {
  const worker = process.env.BIBLE_STUDY_TEST_SOURCE
    ? { fetch: async (request, env) => (await import("../worker/bible-studies.ts")).bibleStudiesRequest(request, env, "") }
    : (await import("../dist/server/index.js")).default;
  const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]) }, true, ["sign", "verify"]);
  const key = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ iss: teamDomain, aud: [audience], exp: Math.floor(Date.now()/1000)+120, email })).toString("base64url");
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, Buffer.from(header+"."+payload));
  const token = header+"."+payload+"."+Buffer.from(sig).toString("base64url");
  const sqlite = new DatabaseSync(":memory:");
  t.after(()=>sqlite.close());
  sqlite.exec(await readFile(new URL("../database/migrations/0004_bible_studies.sql", import.meta.url),"utf8"));
  sqlite.exec(await readFile(new URL("../database/migrations/0004_bible_studies.sql", import.meta.url),"utf8"));
  const session = { prepare(sql) {
    const stmt=sqlite.prepare(sql);
    function bound(args) { return {
      first: async()=>stmt.get(...args)??null,
      all: async()=>({results:stmt.all(...args)}),
      run: async()=>({meta:stmt.run(...args)})
    }; }
    return {...bound([]),bind:(...args)=>bound(args)};
  }};
  const env={ACCESS_TEAM_DOMAIN:teamDomain,ACCESS_AUD:audience,ADMIN_EMAILS:email,DB:{withSession(mode){assert.equal(mode,"first-primary");return session}}};
  const ctx={waitUntil(){},passThroughOnException(){}};
  const accessFetch=t.mock.method(globalThis,"fetch",async url=>{
    assert.equal(url,teamDomain+"/cdn-cgi/access/certs");return Response.json({keys:[{...key,kid:"test-key"}]});
  });
  t.after(()=>accessFetch.mock.restore());
  async function send(path,{auth=false,body,origin=base,method=body?"POST":"GET"}={}){
    return worker.fetch(new Request(base+path,{method,headers:{...(auth?{"Cf-Access-Jwt-Assertion":token}:{}),Origin:origin,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined}),env,ctx);
  }
  const admin="/admin/api/bible-studies",pub="/api/bible-studies",slug="genesis-study";
  const doc={title:"Genesis Study",author,category:"Genesis",summary:"A test study",body:[
    {tag:"h2",children:[{text:"The beginning"}]},
    {tag:"p",attrs:{align:"center",indent:"2",dir:"rtl",onclick:"bad"},children:[{tag:"strong",children:[{text:"בְּרֵאשִׁית"}]}]},
    {tag:"blockquote",attrs:{class:"scripture-quote"},children:[{tag:"p",children:[{text:"In the beginning"}]},{tag:"cite",children:[{text:"Genesis 1:1"}]}]},
    {tag:"table",children:[{tag:"tbody",children:[{tag:"tr",children:[{tag:"td",children:[{text:"Cell"}]}]}]}]},
    {tag:"a",attrs:{href:"javascript:alert(1)",onclick:"bad"},children:[{text:"Unsafe link"}]},
    {tag:"p",children:[{text:"<script>alert(1)</script>"}]},
    {tag:"p",attrs:{spacing:"2"},children:[{tag:"span",attrs:{size:"24",font:"serif",tone:"blue",style:"background:url(javascript:bad)"},children:[{text:"UniqueSearchWord"}]},{tag:"span",attrs:{size:"9999",tone:"bad",font:"bad"},children:[{text:"Safe text"}]}]}
  ]};
  assert.equal((await send(admin)).status,403);
  assert.equal((await send("/admin/bible-studies")).status,403);
  const adminPage=await send("/admin/bible-studies",{auth:true});
  assert.equal(adminPage.status,200);assert.match(await adminPage.text(),/Bible Studies/);
  const adminJs=await send("/admin/bible-studies.js",{auth:true});
  assert.equal(adminJs.status,200);new Function(await adminJs.text());
  const save=(action,revision,document=doc,extra={})=>send(admin,{auth:true,body:{action,revision,slug,document,...extra}});
  const read=()=>send(pub+"?slug="+slug);
  assert.equal((await send(admin,{auth:true,origin:"https://evil.test",body:{action:"save"}})).status,403);
  assert.equal((await send(pub,{body:{action:"publish"}})).status,405);
  assert.equal((await read()).status,404);
  const draft=await save("save",0);assert.equal(draft.status,200);assert.equal((await draft.json()).study.revision,1);
  assert.equal((await read()).status,404);
  assert.deepEqual((await (await send(pub)).json()).studies,[]);
  assert.equal((await save("save",0)).status,409);
  assert.equal((await save("publish",1,{...doc,body:[{tag:"script",children:[{text:"bad"}]}]})).status,400);
  assert.equal((await save("publish",1,doc,{notifySubscribers:false})).status,200);
  assert.equal(JSON.parse(sqlite.prepare("SELECT published FROM bible_studies WHERE slug=?").get(slug).published).notifySubscribers,false);
  const published=(await (await read()).json()).study;
  assert.equal(published.title,doc.title);assert.match(published.html,/<h2 id="heading-1">The beginning<\/h2>/);
  assert.match(published.html,/margin-inline-start:3em/);assert.match(published.html,/dir="rtl"/);
  assert.match(published.html,/scripture-quote/);assert.match(published.html,/<table>/);
  assert.match(published.html,/&lt;script&gt;/);assert.doesNotMatch(published.html,/javascript:|onclick=|<script>/);
  assert.equal(published.headings.length,1);
  assert.match(published.html,/data-study-tone="blue"/);
  assert.match(published.html,/font-size:24px/);
  assert.match(published.html,/line-height:2/);
  assert.doesNotMatch(published.html,/9999|url\(javascript/);
  assert.equal((await (await send(pub+"?q=UniqueSearchWord")).json()).studies.length,1);
  const revised={...doc,title:"Private changes"};
  assert.equal((await save("save",2,revised)).status,200);
  assert.equal((await (await read()).json()).study.title,doc.title);
  assert.deepEqual((await (await send(pub+"?q=Private%20changes")).json()).studies,[]);
  const later=new Date(Date.now()+3600000).toISOString();
  assert.equal((await save("schedule",3,{...doc,title:"Scheduled revision"},{scheduledAt:later,notifySubscribers:true})).status,200);
  assert.equal(JSON.parse(sqlite.prepare("SELECT scheduled FROM bible_studies WHERE slug=?").get(slug).scheduled).notifySubscribers,false);
  assert.equal((await (await read()).json()).study.title,doc.title);
  assert.deepEqual((await (await send(pub+"?q=Scheduled%20revision")).json()).studies,[]);
  assert.equal((await save("save",4,{...doc,title:"New draft"})).status,200);
  sqlite.prepare("UPDATE bible_studies SET scheduled_at=? WHERE slug=?").run(new Date(Date.now()-1000).toISOString(),slug);
  assert.equal((await (await read()).json()).study.title,"Scheduled revision");
  assert.equal((await save("save",5,{...doc,title:"Another new draft"})).status,200);
  assert.equal((await (await read()).json()).study.title,"Scheduled revision");
  assert.equal((await save("unpublish",6)).status,200);assert.equal((await read()).status,404);
  assert.equal((await save("delete",7)).status,200);
  assert.deepEqual((await (await send(admin,{auth:true})).json()).studies,[]);
});

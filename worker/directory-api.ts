// Worker-only database API. No credentials or database access reach the browser.
interface DirectoryEnv {
  DB?: D1Database;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
}
const fields = ["kind","name","city","state","country","postal_code","address","latitude","longitude","status","website","pastor","assistant_pastor","associate_minister","contact","phones_json","email","services_json","source_name","source_url","is_published"] as const;
const json = (value: unknown, status = 200) => Response.json(value, {status, headers: {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
function decode(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
// Verify Access cryptographically. Never trust a caller-supplied email header.
async function authorized(req: Request, env: DirectoryEnv): Promise<boolean> {
  try {
    const token = req.headers.get("Cf-Access-Jwt-Assertion");
    const domain = env.ACCESS_TEAM_DOMAIN?.replace(/\/$/, "");
    const allowed = (env.ADMIN_EMAILS ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!token || !domain || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain) || !env.ACCESS_AUD || !allowed.length) return false;
    const pieces = token.split(".");
    if (pieces.length !== 3) return false;
    const [header, payload, sig] = pieces;
    const h = JSON.parse(new TextDecoder().decode(decode(header)));
    const p = JSON.parse(new TextDecoder().decode(decode(payload)));
    const now = Math.floor(Date.now()/1000);
    if (h.alg !== "RS256" || p.iss !== domain || !Array.isArray(p.aud) || !p.aud.includes(env.ACCESS_AUD) || !Number.isFinite(p.exp) || p.exp <= now || (p.nbf !== undefined && p.nbf > now) || typeof p.email !== "string" || !allowed.includes(p.email.toLowerCase())) return false;
    const res = await fetch(domain + "/cdn-cgi/access/certs");
    if (!res.ok) return false;
    const certs = await res.json() as {keys: (JsonWebKey & {kid?:string})[]};
    const jwk = certs.keys.find(k => k.kid === h.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decode(sig), new TextEncoder().encode(header+"."+payload));
  } catch { return false; }
}
type Row = Record<string, unknown>;
function publicRow(r: Row) {
  return {id:r.id,kind:r.kind,name:r.name,city:r.city,state:r.state,country:r.country,zip:r.postal_code,address:r.address??undefined,lat:r.latitude,lng:r.longitude,status:r.status,website:r.website??"",pastor:r.pastor??undefined,assistantPastor:r.assistant_pastor??undefined,associateMinister:r.associate_minister??undefined,contact:r.contact??undefined,phones:JSON.parse(String(r.phones_json)),email:r.email??undefined,services:JSON.parse(String(r.services_json)),source:r.source_name??undefined,sourceUrl:r.source_url??undefined};
}
function validate(input: Row): (string|number|null)[] {
  return fields.map(field => {
    const v = input[field];
    if(field === "latitude" || field === "longitude") {
      if(v === "" || v == null || !["string","number"].includes(typeof v)) throw Error("Latitude and longitude are required.");
      const n=Number(v),limit=field==="latitude"?90:180;
      if(!Number.isFinite(n)||Math.abs(n)>limit) throw Error("Invalid coordinates.");
      return n;
    }
    if(field==="is_published") {if(v!==0&&v!==1)throw Error("Invalid publication status."); return v;}
    if(field==="phones_json"||field==="services_json"){
      if(!Array.isArray(v)||v.length>30||v.some(x=>typeof x!=="string"||x.length>500))throw Error("Invalid phone or service list.");
      return JSON.stringify(v.map(x=>x.trim()).filter(Boolean));
    }
    if(v!=null&&typeof v!=="string")throw Error("Invalid text field.");
    const s=String(v??"").trim();
    if(s.length>2000)throw Error("Text too long.");
    if(["name","city","country","status"].includes(field)&&!s)throw Error(field+" is required.");
    if(field==="kind"&&!["church","office"].includes(s))throw Error("Invalid record type.");
    if((field==="website"||field==="source_url")&&s){
      if(field==="website"&&s==="/")return s;
      let u: URL;try{u=new URL(s);}catch{throw Error("Invalid website or source URL.");}
      if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw Error("Only HTTP(S) links are permitted.");
    }
    return s;
  });
}
export async function directoryRequest(req:Request,env:DirectoryEnv):Promise<Response|null>{
  const url=new URL(req.url),path=url.pathname.replace(/\/$/,"");
  if(path==="/api/directory"){
    if(req.method!=="GET")return json({error:"Method not allowed"},405);
    if(!env.DB)return json({error:"Database not configured"},503);
    try{
      const r=await env.DB.prepare("SELECT * FROM directory_entries WHERE is_published=1 AND latitude IS NOT NULL AND longitude IS NOT NULL ORDER BY id").all<Row>();
      return json({entries:r.results.map(publicRow)});
    }catch{return json({error:"Directory temporarily unavailable"},503);}
  }
  if(path!=="/admin"&&path!=="/admin/api/directory"&&path!=="/admin/directory.js")return null;
  if(!(await authorized(req,env)))return json({error:"Administrator access required. Contact the site owner if Access has not been configured."},403);
  if(path==="/admin"||path==="/admin/directory.js"){
    // HTML and JavaScript are fixed local assets; user data is inserted as text by the UI.
    const {adminHtml,adminScript}=await import("./directory-admin");
    if(req.method!=="GET")return json({error:"Method not allowed"},405);
    return new Response(path==="/admin"?adminHtml:adminScript,{headers:{"Content-Type":path==="/admin"?"text/html; charset=utf-8":"text/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}});
  }
  if(!env.DB)return json({error:"Database binding not configured"},503);
  try{
    if(req.method==="GET"){
      const rows=await env.DB.prepare("SELECT * FROM directory_entries ORDER BY id").all<Row>();
      return json({entries:rows.results.map(r=>({...r,phones_json:JSON.parse(String(r.phones_json)),services_json:JSON.parse(String(r.services_json))}))});
    }
    if(req.method!=="POST")return json({error:"Method not allowed"},405);
    // Same-origin JSON only; avoids cross-site form submission and CSRF.
    if(req.headers.get("Origin")!==url.origin||!req.headers.get("Content-Type")?.startsWith("application/json"))return json({error:"Invalid origin or request format"},403);
    const body=await req.text();
    if(body.length>30000)return json({error:"Request too large"},413);
    let input: Row;
    try{input=JSON.parse(body);if(!input||Array.isArray(input)||typeof input!=="object")throw Error();}catch{return json({error:"Invalid JSON"},400);}
    const id=input.id;
    if(id!=null&&(!Number.isSafeInteger(id)||Number(id)<1))return json({error:"Invalid record ID"},400);
    let values:(string|number|null)[];
    try{values=validate(input);}catch(e){return json({error:e instanceof Error?e.message:"Invalid record"},400);}
    const duplicates=await env.DB.prepare("SELECT id,name,city FROM directory_entries WHERE id != ? AND kind=? AND lower(trim(name))=lower(trim(?)) AND lower(trim(city))=lower(trim(?)) AND lower(trim(country))=lower(trim(?))").bind(id??-1,values[0],values[1],values[2],values[4]).all<Row>();
    if(duplicates.results.length)return json({error:"Possible duplicate: edit the existing record instead.",duplicates:duplicates.results},409);
    const result=id==null
      ? await env.DB.prepare("INSERT INTO directory_entries ("+fields.join(",")+") VALUES ("+fields.map(()=>"?").join(",")+")").bind(...values).run()
      : await env.DB.prepare("UPDATE directory_entries SET "+fields.map(f=>f+"=?").join(",")+",updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(...values,id).run();
    if(id!=null&&result.meta.changes===0)return json({error:"Record not found"},404);
    return json({ok:true,id:id??result.meta.last_row_id});
  }catch{return json({error:"Database operation failed"},503);}
}

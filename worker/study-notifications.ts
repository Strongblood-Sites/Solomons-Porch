import { isSameOriginJson, readBoundedJson, RequestBodyError } from "./request-security";
import { isSiteAdmin, type AdminAccessEnv } from "./admin-access";
import { studySession, validStudySlug } from "./study-reader";
import { validateStudyDocument } from "./study-document";
import { base64url, createVapidKeys, sendWebPush, validatePushSubscription, type VapidKeys, type PushSubscriptionData } from "./web-push";

export interface StudyNotificationEnv extends AdminAccessEnv {
  DB?: D1Database;
  STUDY_GMAIL_BRIDGE_SECRET?: string;
  STUDY_GMAIL_FROM?: string;
}
const site = "https://solomonsporchchurch.com";
const api = "/api/study-notifications";
const manage = site + api + "/manage";
const nowIso = () => new Date().toISOString();
const newToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
// A confirmation link is a single-use bearer capability. Store its digest,
// not the capability itself; existing pending links remain valid until expiry.
async function confirmationDigest(token: string): Promise<string> {
  return "sha256:" + base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}
const emailOK = (s: unknown): s is string => typeof s === "string" && s.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z0-9-]+$/i.test(s);
const gmailSender = (env: StudyNotificationEnv) => (env.STUDY_GMAIL_FROM ?? "solomonsporchmessagechurch@gmail.com").trim().toLowerCase();
const gmailConfigured = (env: StudyNotificationEnv) => /^[A-Za-z0-9_-]{43,128}$/.test(env.STUDY_GMAIL_BRIDGE_SECRET ?? "") && emailOK(gmailSender(env)) && /@gmail\.com$/i.test(gmailSender(env));
const bridgePath = api + "/gmail-bridge";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]!);

const schemas = [
  `CREATE TABLE IF NOT EXISTS study_notify_settings (name TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS study_notify_subscribers (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, address TEXT NOT NULL, data TEXT,
    active INTEGER NOT NULL DEFAULT 0, joined_at TEXT NOT NULL, verified_at TEXT,
    confirm_token TEXT, confirm_expires TEXT, unsubscribe_token TEXT, last_request TEXT,
    UNIQUE(kind,address))`,
  `CREATE TABLE IF NOT EXISTS study_notify_publications (
    slug TEXT PRIMARY KEY, title TEXT NOT NULL, published_at TEXT NOT NULL, notify INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS study_notify_deliveries (
    slug TEXT NOT NULL, subscriber_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0, next_attempt TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY(slug,subscriber_id))`,
  `CREATE TABLE IF NOT EXISTS study_notify_daily (
    day TEXT NOT NULL, category TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(day,category))`,
  `CREATE INDEX IF NOT EXISTS study_notify_pending ON study_notify_deliveries(status,next_attempt)`,
  `CREATE TABLE IF NOT EXISTS study_notify_mail_jobs (
    id TEXT PRIMARY KEY, subscriber_id TEXT NOT NULL, slug TEXT, status TEXT NOT NULL DEFAULT 'queued',
    claim_token TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(slug,subscriber_id))`,
  `CREATE INDEX IF NOT EXISTS study_notify_mail_pending ON study_notify_mail_jobs(status,created_at)`,
];
type Db = D1DatabaseSession;
type Subscriber = { id: string; kind: "email" | "push"; address: string; data: string | null; active: number; joined_at: string; verified_at: string | null; confirm_token: string | null; confirm_expires: string | null; unsubscribe_token: string | null; last_request: string | null };
type Publication = { slug: string; title: string; published_at: string; notify: number };
type Delivery = Subscriber & { slug: string; title: string; attempts: number };

async function initialize(database: D1Database): Promise<Db> {
  const db = await studySession(database);
  for (const schema of schemas) await db.prepare(schema).run();
  // Existing publications never create a backlog when the feature is installed.
  // Baseline is deliberately set before accepting any subscribers.
  const baseline = await db.prepare("SELECT value FROM study_notify_settings WHERE name='baseline'").first<{value:string}>();
  if (!baseline) {
    const now = nowIso();
    await db.prepare(`INSERT OR IGNORE INTO study_notify_publications (slug,title,published_at,notify)
      SELECT slug,slug,COALESCE(published_at,scheduled_at,?),0 FROM bible_studies
      WHERE (published IS NOT NULL OR (scheduled IS NOT NULL AND scheduled_at<=?))
      AND NOT EXISTS (SELECT 1 FROM study_notify_settings WHERE name='baseline')`).bind(now,now).run();
    await db.prepare("INSERT OR IGNORE INTO study_notify_settings(name,value) VALUES('baseline',?)").bind(now).run();
  }
  return db;
}
async function getVapid(db: Db): Promise<VapidKeys> {
  let row = await db.prepare("SELECT value FROM study_notify_settings WHERE name='vapid'").first<{value:string}>();
  if (!row) {
    const keys = await createVapidKeys();
    await db.prepare("INSERT OR IGNORE INTO study_notify_settings(name,value) VALUES('vapid',?)").bind(JSON.stringify(keys)).run();
    row = await db.prepare("SELECT value FROM study_notify_settings WHERE name='vapid'").first<{value:string}>();
  }
  if (!row) throw Error("Push credentials unavailable.");
  return JSON.parse(row.value) as VapidKeys;
}
async function reserve(db: Db, category: string, limit: number): Promise<boolean> {
  return !!await db.prepare(`INSERT INTO study_notify_daily(day,category,count) VALUES(?,?,1)
    ON CONFLICT(day,category) DO UPDATE SET count=count+1 WHERE count<? RETURNING count`)
    .bind(nowIso().slice(0,10),category,limit).first();
}
// The dedicated Gmail account polls the Worker. No public Apps Script web app,
// Gmail password, refresh token, or mailbox-reading scope is needed.
async function enabledEmail(db: Db, env: StudyNotificationEnv): Promise<boolean> {
  if (!gmailConfigured(env)) return false;
  const row=await db.prepare("SELECT value FROM study_notify_settings WHERE name='gmail_bridge_seen'").first<{value:string}>();
  if (!row) return false;
  try {
    const info=JSON.parse(row.value);
    return info.sender===gmailSender(env) && Date.parse(info.seen)>Date.now()-20*60000;
  } catch { return false; }
}
async function bridgeAuthorized(req: Request, env: StudyNotificationEnv): Promise<boolean> {
  if (!gmailConfigured(env)) return false;
  const supplied=req.headers.get("Authorization");
  if (!supplied || supplied.length>140 || !supplied.startsWith("Bearer ")) return false;
  const enc=new TextEncoder();
  const a=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(supplied.slice(7))));
  const b=new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(env.STUDY_GMAIL_BRIDGE_SECRET!)));
  let diff=0; for(let i=0;i<a.length;i++) diff|=a[i]^b[i];
  return diff===0;
}
const emailHtml = (heading: string, body: string, link: string, label: string, footer = "") =>
  `<html><body style="margin:0;padding:24px;background:#f5f1e9;color:#27241f;font:16px Georgia,serif"><div style="max-width:600px;margin:auto;padding:24px;background:white;border:1px solid #d9d3c6"><p style="font-size:14px;color:#805b20">Solomon’s Porch · Bible Studies</p><h1 style="font-size:26px">${escape(heading)}</h1><p>${escape(body)}</p><p><a style="color:#805b20" href="${escape(link)}">${escape(label)}</a></p>${footer}</div></body></html>`;

async function subscribeEmail(db: Db, env: StudyNotificationEnv, input: unknown): Promise<Response> {
  if (!await enabledEmail(db,env)) return json({error:"Email subscriptions are not available yet."},503);
  if (!emailOK(input)) return json({error:"Enter a valid email address."},400);
  const address = input.trim().toLowerCase(), now = nowIso();
  const response = () => json({ok:true,message:"If this address is not already subscribed, check your inbox in the next few minutes for a confirmation link."});
  const row = await db.prepare("SELECT * FROM study_notify_subscribers WHERE kind='email' AND address=?").bind(address).first<Subscriber>();
  if (row?.active || (row?.last_request && Date.parse(now)-Date.parse(row.last_request)<600000)) return response();
  // Strict signup cap; the bridge separately caps all claimed mail per day.
  if (!await reserve(db,"confirmation",20))
    return json({error:"Email signups are temporarily at capacity. Please try again tomorrow."},429);
  const unsubscribe = newToken(), expires = new Date(Date.now()+48*3600000).toISOString();
  const claim = await db.prepare(`INSERT INTO study_notify_subscribers
    (id,kind,address,active,joined_at,confirm_token,confirm_expires,unsubscribe_token,last_request)
    VALUES(?,'email',?,0,?,?,?,?,?)
    ON CONFLICT(kind,address) DO UPDATE SET confirm_token=excluded.confirm_token,confirm_expires=excluded.confirm_expires,
      unsubscribe_token=excluded.unsubscribe_token,last_request=excluded.last_request,joined_at=excluded.joined_at,verified_at=NULL
    WHERE active=0 AND (last_request IS NULL OR last_request<?) RETURNING id`)
    .bind(crypto.randomUUID(),address,now,null,expires,unsubscribe,now,new Date(Date.now()-600000).toISOString()).first<{id:string}>();
  if (!claim) return response();
  await db.prepare("INSERT INTO study_notify_mail_jobs(id,subscriber_id,slug,status,created_at,updated_at) VALUES(?,?,NULL,'queued',?,?)")
    .bind(crypto.randomUUID(),claim.id,now,now).run();
  return response();
}

type MailJob = {
  id:string; subscriber_id:string; slug:string|null; status:string; claim_token:string|null;
  created_at:string; address:string; confirm_token:string|null; unsubscribe_token:string|null; title:string|null;
};
// The queue contains identifiers, never duplicate recipient addresses or message bodies.
const eligibleMail = `EXISTS(SELECT 1 FROM study_notify_subscribers s WHERE s.id=study_notify_mail_jobs.subscriber_id AND s.kind='email'
  AND ((study_notify_mail_jobs.slug IS NULL AND s.active=0 AND s.last_request=study_notify_mail_jobs.created_at AND s.confirm_expires>?)
    OR (study_notify_mail_jobs.slug IS NOT NULL AND s.active=1 AND EXISTS(
      SELECT 1 FROM bible_studies b WHERE b.slug=study_notify_mail_jobs.slug AND (b.published IS NOT NULL OR (b.scheduled IS NOT NULL AND b.scheduled_at<=?))))))`;
async function reconcileMail(db:Db,now:string) {
  await db.prepare(`UPDATE study_notify_mail_jobs SET status='cancelled',claim_token=NULL,updated_at=? WHERE status='queued' AND NOT (${eligibleMail})`).bind(now,now,now).run();
  // Never replay a potentially successful send if a script crashed before ACK.
  await db.prepare("UPDATE study_notify_mail_jobs SET status='unknown',claim_token=NULL,updated_at=? WHERE status='sending' AND updated_at<?")
    .bind(now,new Date(Date.now()-15*60000).toISOString()).run();
  await db.prepare(`UPDATE study_notify_deliveries SET status=(
    SELECT j.status FROM study_notify_mail_jobs j WHERE j.slug=study_notify_deliveries.slug AND j.subscriber_id=study_notify_deliveries.subscriber_id
  ),updated_at=? WHERE status IN ('pending','queued','sending') AND EXISTS(
    SELECT 1 FROM study_notify_mail_jobs j WHERE j.slug=study_notify_deliveries.slug AND j.subscriber_id=study_notify_deliveries.subscriber_id AND j.status<>study_notify_deliveries.status)`).bind(now).run();
}
function mailMessage(job:MailJob, confirmationToken?:string) {
  if (!job.slug) {
    const subject="Confirm your Bible Studies subscription";
    const text="You requested email announcements from Solomon’s Porch. Confirm your subscription below. If you did not request this, ignore this email.";
    const link=manage+"?action=confirm&token="+confirmationToken;
    return {to:job.address,subject,html:emailHtml(subject,text,link,"Confirm subscription"),text:text+"\n\n"+link};
  }
  const title=job.title??"New Bible Study";
  const link=site+"/bible-studies/"+job.slug, unsub=manage+"?action=unsubscribe&token="+job.unsubscribe_token;
  const subject="New Bible Study: "+title.replace(/[\r\n]+/g," ").slice(0,150);
  const text="A new Bible study is available from Solomon’s Porch.";
  return {to:job.address,subject,html:emailHtml(title,text,link,"Read the Bible study",`<p style="font-size:13px;color:#666">You subscribed to Bible Studies updates. <a href="${escape(unsub)}">Unsubscribe</a></p>`),text:title+"\n"+text+"\n"+link+"\n\nUnsubscribe: "+unsub};
}
async function gmailBridge(data:Record<string,unknown>,db:Db,env:StudyNotificationEnv):Promise<Response> {
  const now=nowIso();
  await db.prepare("INSERT INTO study_notify_settings(name,value) VALUES('gmail_bridge_seen',?) ON CONFLICT(name) DO UPDATE SET value=excluded.value")
    .bind(JSON.stringify({sender:gmailSender(env),seen:now})).run();
  if (data.action==="ping") return json({ok:true});
  if (data.action==="ack") {
    const won=await db.prepare("UPDATE study_notify_mail_jobs SET status=?,claim_token=NULL,updated_at=? WHERE id=? AND status='sending' AND claim_token=? RETURNING id")
      .bind(data.status,now,data.id,data.claimToken).first();
    if (!won) return json({error:"Claim no longer active."},409);
    await reconcileMail(db,now);
    return json({ok:true});
  }
  if(data.action!=="claim")return json({error:"Unknown bridge action."},400);
  await reconcileMail(db,now);
  const job=await db.prepare(`SELECT id FROM study_notify_mail_jobs WHERE status='queued' AND ${eligibleMail} ORDER BY CASE WHEN slug IS NULL THEN 0 ELSE 1 END,created_at LIMIT 1`).bind(now,now).first<{id:string}>();
  if (!job) return json({job:null});
  // Cap claims, not enqueues, so a backlog cannot exceed the free plan's
  // daily allowance. Apps Script also checks Google's actual remaining quota.
  if (!await reserve(db,"gmail-send",80)) return json({job:null,atCapacity:true});
  const claimToken=newToken();
  const won=await db.prepare(`UPDATE study_notify_mail_jobs SET status='sending',claim_token=?,updated_at=? WHERE id=? AND status='queued' AND ${eligibleMail} RETURNING id`).bind(claimToken,now,job.id,now,now).first();
  if (!won) return json({job:null});
  const row=await db.prepare(`SELECT j.*,s.address,s.confirm_token,s.unsubscribe_token,p.title FROM study_notify_mail_jobs j
    JOIN study_notify_subscribers s ON s.id=j.subscriber_id LEFT JOIN study_notify_publications p ON p.slug=j.slug
    WHERE j.id=? AND j.status='sending' AND j.claim_token=? AND ${eligibleMail.replaceAll("study_notify_mail_jobs.","j.")}`).bind(job.id,claimToken,now,now).first<MailJob>();
  if (!row || !emailOK(row.address)) {
    await db.prepare("UPDATE study_notify_mail_jobs SET status='cancelled',claim_token=NULL,updated_at=? WHERE id=? AND claim_token=?").bind(now,job.id,claimToken).run();
    await reconcileMail(db,now);return json({job:null});
  }
  // Generate the single-use confirmation only when the authorized mail bridge
  // claims the current queued message. D1 never needs to store its raw value.
  let confirmationToken:string|undefined;
  if (!row.slug) {
    confirmationToken=newToken();
    const saved=await db.prepare(`UPDATE study_notify_subscribers SET confirm_token=? WHERE id=? AND kind='email' AND active=0
      AND last_request=? AND confirm_expires>? AND EXISTS(SELECT 1 FROM study_notify_mail_jobs j WHERE j.id=? AND j.status='sending' AND j.claim_token=?) RETURNING id`)
      .bind(await confirmationDigest(confirmationToken),row.subscriber_id,row.created_at,now,row.id,claimToken).first();
    if (!saved) {
      await db.prepare("UPDATE study_notify_mail_jobs SET status='cancelled',claim_token=NULL,updated_at=? WHERE id=? AND claim_token=?").bind(now,row.id,claimToken).run();
      return json({job:null});
    }
  }
  return json({job:{id:row.id,claimToken,...mailMessage(row,confirmationToken)}});
}

function managePage(title: string, body: string, form = "", status = 200): Response {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>${escape(title)} | Solomon’s Porch</title><style>body{font:18px/1.5 Georgia,serif;background:#f5f1e9;color:#27241f;padding:24px}main{max-width:550px;margin:10vh auto;background:white;padding:28px;border:1px solid #d9d3c6}h1{font-weight:normal;font-size:28px}button{font:inherit;background:#805b20;color:white;border:0;padding:12px 20px;cursor:pointer}a{color:#805b20}</style><main><p>Solomon’s Porch · Bible Studies</p><h1>${escape(title)}</h1><p>${escape(body)}</p>${form}<p><a href="/bible-studies">Return to Bible Studies</a></p></main></html>`, {
    status, headers: { "Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" },
  });
}
async function manageEmail(req: Request, db: Db): Promise<Response> {
  const url = new URL(req.url), action = url.searchParams.get("action"), token = url.searchParams.get("token") ?? "";
  if (!["confirm","unsubscribe"].includes(action??"") || !/^[A-Za-z0-9_-]{43}$/.test(token)) return managePage("Invalid link","This subscription link is not valid.","",400);
  const confirm = action === "confirm";
  if (req.method === "GET") {
    // Link scanners must not confirm or unsubscribe a reader just by visiting.
    const heading = confirm?"Confirm subscription":"Unsubscribe";
    return managePage(heading,confirm?"Receive an email when a new Bible study is published.":"Stop receiving new Bible study emails.",`<form method="post"><button type="submit">${heading}</button></form>`);
  }
  if (req.method !== "POST" || req.headers.get("Origin") !== url.origin) return managePage("Request not allowed","Please open the subscription link in your browser.","",403);
  if (confirm) {
    const result = await db.prepare(`UPDATE study_notify_subscribers SET active=1,verified_at=?,confirm_token=NULL,confirm_expires=NULL
      WHERE kind='email' AND confirm_token IN (?,?) AND confirm_expires>? RETURNING id`).bind(nowIso(),await confirmationDigest(token),token,nowIso()).first();
    return result?managePage("You’re subscribed","You’ll receive an email when a new Bible study is published."):managePage("Link expired or already used","If you still wish to subscribe, return to Bible Studies and enter your email again.","",400);
  }
  // Remove the address and tokens, not merely hide them; pending deliveries are skipped.
  await db.prepare("DELETE FROM study_notify_subscribers WHERE kind='email' AND unsubscribe_token=?").bind(token).run();
  return managePage("Unsubscribed","You will no longer receive Bible Studies emails.");
}

const pushWorker = `
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  let path = typeof data.url === 'string' && /^\\/bible-studies\\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.url) ? data.url : '/bible-studies';
  event.waitUntil(self.registration.showNotification('Solomon’s Porch · Bible Studies', {
    body: typeof data.body === 'string' ? data.body : 'A new Bible study is available.',
    icon: '/solomons-porch-logo.png', tag: path, data: { path }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  let path = event.notification.data?.path;
  if (typeof path !== 'string' || !/^\\/bible-studies(?:\\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(path)) path = '/bible-studies';
  const url = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const win of windows) if (win.url === url) { await win.focus(); return; }
    await clients.openWindow(url);
  })());
});
`;
function manifest() {
  return new Response(JSON.stringify({ id:"/bible-studies", name:"Solomon’s Porch Bible Studies", short_name:"Bible Studies", start_url:"/bible-studies", scope:"/", display:"standalone", theme_color:"#805b20", background_color:"#f5f1e9", icons:[{src:"/solomons-porch-logo.png",sizes:"any",type:"image/png",purpose:"any"}] }),{headers:{"Content-Type":"application/manifest+json","Cache-Control":"no-cache"}});
}

export async function studyNotificationsRequest(req: Request, env: StudyNotificationEnv): Promise<Response|null> {
  const url = new URL(req.url), path = url.pathname.replace(/\/$/,"");
  if (path === "/study-notifications.webmanifest" && req.method === "GET") return manifest();
  if (path === "/study-notifications-sw.js" && req.method === "GET") return new Response(pushWorker,{headers:{"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"no-cache","X-Content-Type-Options":"nosniff","Service-Worker-Allowed":"/"}});
  const admin = path === "/admin/study-notifications";
  if (!admin && path !== api && path !== api+"/manage" && path !== bridgePath) return null;
  if (path===bridgePath && !await bridgeAuthorized(req,env)) return json({error:"Bridge authentication required."},403);
  if (admin && !await isSiteAdmin(req,env)) return json({error:"Administrator access required."},403);
  if (!env.DB) return json({error:"Subscriptions are temporarily unavailable."},503);
  if (admin && req.method !== "GET") return json({error:"Method not allowed."},405);
  let input: Record<string, unknown> = {};
  if (path === bridgePath) {
    if (req.method !== "POST") return json({error:"Method not allowed."},405);
    if (req.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json({error:"Invalid request."},400);
    try { input=await readBoundedJson(req,2048); }
    catch (error) { return json({error:"Invalid or oversized request."},error instanceof RequestBodyError ? error.status : 400); }
    if (typeof input.sender!=="string" || input.sender.toLowerCase()!==gmailSender(env)) return json({error:"Sender not authorized."},403);
    if (input.action!=="ping" && input.action!=="claim" && input.action!=="ack") return json({error:"Unknown bridge action."},400);
    if (input.action==="ack" && (typeof input.id!=="string" || !/^[-0-9a-f]{36}$/.test(input.id) || typeof input.claimToken!=="string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(input.claimToken) || typeof input.status!=="string" || !["accepted","unknown","failed"].includes(input.status))) return json({error:"Invalid acknowledgement."},400);
  }
  if (path === api) {
    if (req.method !== "GET" && req.method !== "POST") return json({error:"Method not allowed."},405);
    if (req.method === "POST") {
      if (!isSameOriginJson(req)) return json({error:"Invalid request."},403);
      try { input=await readBoundedJson(req,6000); }
      catch (error) { return json({error:"Invalid or oversized request."},error instanceof RequestBodyError ? error.status : 400); }
    }
  }
  try {
    const db = await initialize(env.DB);
    if (path===bridgePath) return await gmailBridge(input,db,env);
    if (admin) {
      const counts = await db.prepare("SELECT kind,COUNT(*) AS total FROM study_notify_subscribers WHERE active=1 GROUP BY kind").all<{kind:string;total:number}>();
      const rows = await db.prepare(`SELECT p.slug,p.title,p.published_at,p.notify,d.status,COUNT(d.subscriber_id) AS total
        FROM study_notify_publications p LEFT JOIN study_notify_deliveries d ON p.slug=d.slug
        WHERE p.notify=1 GROUP BY p.slug,d.status ORDER BY p.published_at DESC LIMIT 100`).all<{slug:string;title:string;published_at:string;status:string|null;total:number}>();
      const numberOf = (kind:string) => counts.results.find(row=>row.kind===kind)?.total??0;
      const history = rows.results.map(row=>`<tr><td><a href="/bible-studies/${escape(row.slug)}">${escape(row.title)}</a></td><td>${escape(row.published_at)}</td><td>${escape(row.status??"No recipients")}</td><td>${row.total}</td></tr>`).join("");
      return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bible Studies notifications</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:950px;margin:auto;padding:24px;color:#27241f}a{color:#805b20}td,th{padding:8px;text-align:left;border-bottom:1px solid #ddd}table{width:100%;border-collapse:collapse}section{overflow:auto}h1{font-family:Georgia,serif}</style><p><a href="/admin/bible-studies">← Bible Studies editor</a></p><h1>Study notifications</h1><p><strong>${numberOf("email")}</strong> confirmed email subscribers · <strong>${numberOf("push")}</strong> subscribed devices</p><p>Email service: ${await enabledEmail(db,env)?"Gmail connected":gmailConfigured(env)?"waiting for the Gmail bridge":"not configured — see repository setup instructions"}. Device notifications normally go out within five minutes; email delivery may take up to ten minutes, subject to quotas.</p><h2>Recent deliveries</h2><section><table><thead><tr><th>Study</th><th>Published (UTC)</th><th>Status</th><th>Recipients</th></tr></thead><tbody>${history||"<tr><td colspan='4'>No notifications yet.</td></tr>"}</tbody></table></section><p>Accepted means a provider accepted the notification; it does not prove the recipient saw it.</p></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}});
    }
    if (path === api+"/manage") return await manageEmail(req,db);
    if (req.method === "GET") return json({pushPublicKey:(await getVapid(db)).publicKey,emailEnabled:await enabledEmail(db,env)});
    if (input.action==="email") return await subscribeEmail(db,env,input.email);
    if (["push","remove-push","push-status"].includes(String(input.action))) {
      let data: PushSubscriptionData;
      try { data=await validatePushSubscription(input.subscription); } catch { return json({error:"Invalid or unsupported browser subscription."},400); }
      if (input.action==="push-status") {
        const active=!!await db.prepare("SELECT id FROM study_notify_subscribers WHERE active=1 AND kind='push' AND address=? AND data=?").bind(data.endpoint,JSON.stringify(data)).first();
        return json({active});
      }
      if (input.action==="remove-push") {
        await db.prepare("DELETE FROM study_notify_subscribers WHERE kind='push' AND address=? AND data=?").bind(data.endpoint,JSON.stringify(data)).run();
        return json({ok:true});
      }
      const prior=await db.prepare("SELECT id FROM study_notify_subscribers WHERE kind='push' AND address=?").bind(data.endpoint).first();
      if (!prior && !await reserve(db,"push-signups",100)) return json({error:"Device signups are temporarily at capacity. Please try again tomorrow."},429);
      const now=nowIso();
      await db.prepare(`INSERT INTO study_notify_subscribers(id,kind,address,data,active,joined_at,verified_at)
        VALUES(?,'push',?,?,1,?,?) ON CONFLICT(kind,address) DO UPDATE SET data=excluded.data,active=1,
        verified_at=CASE WHEN data=excluded.data AND active=1 THEN verified_at ELSE excluded.verified_at END`)
        .bind(crypto.randomUUID(),data.endpoint,JSON.stringify(data),now,now).run();
      return json({ok:true});
    }
    return json({error:"Unknown subscription action."},400);
  } catch { return json({error:"Subscriptions are temporarily unavailable."},503); }
}

// First visible publication only. Existing studies, drafts, future schedules,
// and revisions do not generate additional notifications. A preference is
// stored inside the public snapshot by the protected publishing editor.
export async function runStudyNotifications(env: StudyNotificationEnv): Promise<void> {
  if (!env.DB) return;
  const db=await initialize(env.DB), now=nowIso();
  const visible=await db.prepare(`SELECT slug,COALESCE(published,scheduled) AS document,
    COALESCE(published_at,scheduled_at) AS date FROM bible_studies
    WHERE (published IS NOT NULL OR (scheduled IS NOT NULL AND scheduled_at<=?))
    AND NOT EXISTS(SELECT 1 FROM study_notify_publications p WHERE p.slug=bible_studies.slug) LIMIT 5`)
    .bind(now).all<{slug:string;document:string;date:string}>();
  for(const row of visible.results) {
    if (!validStudySlug(row.slug)||!row.date) continue;
    const raw=JSON.parse(row.document), doc=validateStudyDocument(raw);
    await db.prepare("INSERT OR IGNORE INTO study_notify_publications(slug,title,published_at,notify) VALUES(?,?,?,?)")
      .bind(row.slug,doc.title,row.date,raw.notifySubscribers===false?0:1).run();
  }
  // Unique delivery rows are durable and only created for confirmed subscriptions
  // that existed when a study was published, including due scheduled studies.
  await db.prepare(`INSERT OR IGNORE INTO study_notify_deliveries(slug,subscriber_id,status,next_attempt,updated_at)
    SELECT p.slug,s.id,'pending',?,? FROM study_notify_publications p CROSS JOIN study_notify_subscribers s
    WHERE p.notify=1 AND s.active=1 AND s.verified_at<=p.published_at
    AND NOT EXISTS(SELECT 1 FROM study_notify_deliveries d WHERE d.slug=p.slug AND d.subscriber_id=s.id)
    AND EXISTS(SELECT 1 FROM bible_studies b WHERE b.slug=p.slug AND (b.published IS NOT NULL OR (b.scheduled IS NOT NULL AND b.scheduled_at<=?)))`).bind(now,now,now).run();
  // Remove pending work for unsubscribed users or unpublished/deleted studies.
  await db.prepare(`UPDATE study_notify_deliveries SET status='cancelled',updated_at=? WHERE status='pending'
    AND (NOT EXISTS(SELECT 1 FROM study_notify_subscribers s WHERE s.id=subscriber_id AND active=1)
    OR NOT EXISTS(SELECT 1 FROM bible_studies b WHERE b.slug=study_notify_deliveries.slug AND (b.published IS NOT NULL OR (b.scheduled IS NOT NULL AND b.scheduled_at<=?))))`).bind(now,now).run();
  // Queue email separately: Apps Script pulls from the private bridge and
  // reports actual MailApp acceptance. Push does not wait for Gmail.
  await db.prepare(`INSERT OR IGNORE INTO study_notify_mail_jobs(id,subscriber_id,slug,status,created_at,updated_at)
    SELECT lower(hex(randomblob(4)))||'-'||lower(hex(randomblob(2)))||'-'||lower(hex(randomblob(2)))||'-'||lower(hex(randomblob(2)))||'-'||lower(hex(randomblob(6))),s.id,d.slug,'queued',?,?
    FROM study_notify_deliveries d JOIN study_notify_subscribers s ON s.id=d.subscriber_id AND s.kind='email' AND s.active=1
    WHERE d.status='pending'`).bind(now,now).run();
  await reconcileMail(db,now);
  // A crashed request in an ambiguous send state is never automatically replayed.
  await db.prepare("UPDATE study_notify_deliveries SET status='unknown',updated_at=? WHERE status='sending' AND updated_at<? AND NOT EXISTS(SELECT 1 FROM study_notify_mail_jobs j WHERE j.slug=study_notify_deliveries.slug AND j.subscriber_id=study_notify_deliveries.subscriber_id)").bind(now,new Date(Date.now()-15*60000).toISOString()).run();
  const pending=await db.prepare(`SELECT s.*,p.slug,p.title,d.attempts FROM study_notify_deliveries d
    JOIN study_notify_subscribers s ON s.id=d.subscriber_id AND s.active=1 JOIN study_notify_publications p ON p.slug=d.slug
    WHERE d.status='pending' AND s.kind='push' AND d.next_attempt<=? ORDER BY d.next_attempt LIMIT 4`).bind(now).all<Delivery>();
  let vapid: VapidKeys|undefined;
  for (const row of pending.results) {
    const won=await db.prepare(`UPDATE study_notify_deliveries SET status='sending',attempts=attempts+1,updated_at=? 
      WHERE slug=? AND subscriber_id=? AND status='pending' AND EXISTS(SELECT 1 FROM study_notify_subscribers WHERE id=? AND active=1)
      AND EXISTS(SELECT 1 FROM bible_studies WHERE slug=? AND (published IS NOT NULL OR (scheduled IS NOT NULL AND scheduled_at<=?))) RETURNING attempts`)
      .bind(now,row.slug,row.id,row.id,row.slug,now).first<{attempts:number}>();
    if (!won) continue;
    let status="unknown", next=now;
    try {
      vapid??=await getVapid(db);
      const response=await sendWebPush(JSON.parse(row.data!),vapid,{body:row.title.slice(0,200),url:"/bible-studies/"+row.slug});
      if (response.ok) status="accepted";
      else if (row.kind==="push" && [404,410].includes(response.status)) {
        status="expired";
        await db.prepare("DELETE FROM study_notify_subscribers WHERE id=?").bind(row.id).run();
      } else if (response.status===429 && won.attempts<4) { status="pending";next=new Date(Date.now()+15*60000*won.attempts).toISOString(); }
      else status="failed";
    } catch { /* Ambiguous network outcome: do not resend automatically. */ }
    await db.prepare("UPDATE study_notify_deliveries SET status=?,next_attempt=?,updated_at=? WHERE slug=? AND subscriber_id=?")
      .bind(status,next,nowIso(),row.slug,row.id).run();
  }
  await db.prepare("DELETE FROM study_notify_mail_jobs WHERE status NOT IN ('queued','sending') AND updated_at<?").bind(new Date(Date.now()-7*86400000).toISOString()).run();
  await db.prepare("DELETE FROM study_notify_daily WHERE day<?").bind(new Date(Date.now()-7*86400000).toISOString().slice(0,10)).run();
  await db.prepare("DELETE FROM study_notify_subscribers WHERE kind='email' AND active=0 AND confirm_expires<?").bind(now).run();
}

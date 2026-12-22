import { isSiteAdmin, type AdminAccessEnv } from "./admin-access";
import { validateStudyDocument, renderStudyDocument, studyText, type StudyDocument } from "./study-document";
import { studyAdminHtml, studyAdminScript } from "./bible-study-admin";

interface Env extends AdminAccessEnv { DB?: D1Database }
interface Row {
  slug: string; revision: number; draft: string; published: string | null;
  published_at: string | null; scheduled: string | null; scheduled_at: string | null; updated_at: string;
}
const schema = `CREATE TABLE IF NOT EXISTS bible_studies (
  slug TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, draft TEXT NOT NULL,
  published TEXT, published_at TEXT, scheduled TEXT, scheduled_at TEXT, updated_at TEXT NOT NULL
)`;
const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const slugValid = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 120;
const visible = (row: Row, now: string) => row.scheduled && row.scheduled_at && row.scheduled_at <= now
  ? { document: row.scheduled, date: row.scheduled_at }
  : { document: row.published, date: row.published_at };
function publicStudy(row: Row, now: string, detail: boolean) {
  const item = visible(row, now);
  if (!item.document) return null;
  const doc = validateStudyDocument(JSON.parse(item.document));
  const { title, author, category, summary } = doc;
  return { slug: row.slug, title, author, category, summary: detail ? summary : summary || studyText(doc.body).slice(0, 260), date: item.date,
    ...(detail ? renderStudyDocument(doc) : {}) };
}
function adminStudy(row: Row, now: string) {
  const doc = validateStudyDocument(JSON.parse(row.draft));
  const item = visible(row, now);
  return { slug: row.slug, revision: row.revision, ...doc, ...renderStudyDocument(doc),
    published: !!item.document, publishedAt: item.date, scheduledAt: row.scheduled_at && row.scheduled_at > now ? row.scheduled_at : null, updatedAt: row.updated_at };
}
export async function bibleStudiesRequest(req: Request, env: Env): Promise<Response | null> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/$/, "");
  const admin = ["/admin/bible-studies", "/admin/bible-studies.js", "/admin/api/bible-studies"].includes(path);
  if (!admin && path !== "/api/bible-studies") return null;
  if (admin && !(await isSiteAdmin(req, env))) return json({ error: "Administrator access required." }, 403);
  if (path === "/admin/bible-studies" || path === "/admin/bible-studies.js") {
    if (req.method !== "GET") return json({ error: "Method not allowed." }, 405);
    return new Response(path.endsWith(".js") ? studyAdminScript : studyAdminHtml, { headers: {
      "Content-Type": path.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8",
      "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' https:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    } });
  }
  if (!env.DB) return json({ error: "Bible Studies storage is unavailable." }, 503);
  if (!admin && req.method !== "GET") return json({ error: "Method not allowed." }, 405);
  if (admin && req.method !== "GET" && req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (req.method === "POST" && (req.headers.get("Origin") !== url.origin || req.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json")) return json({ error: "Invalid origin or request format." }, 403);
  const slug = url.searchParams.get("slug");
  if (slug !== null && !slugValid(slug)) return json({ error: "Invalid study address." }, 400);
  const now = new Date().toISOString();
  try {
    // Same additive initialization approach as the directory feedback system.
    const db = env.DB.withSession("first-primary");
    await db.prepare(schema).run();
    if (req.method === "GET") {
      if (slug) {
        const row = await db.prepare("SELECT * FROM bible_studies WHERE slug=?").bind(slug).first<Row>();
        const study = row && (admin ? adminStudy(row, now) : publicStudy(row, now, true));
        return study ? json({ study }) : json({ error: "Study not found." }, 404);
      }
      const rows = admin
        ? await db.prepare("SELECT * FROM bible_studies ORDER BY updated_at DESC").all<Row>()
        : await db.prepare("SELECT * FROM bible_studies WHERE published IS NOT NULL OR scheduled_at <= ?").bind(now).all<Row>();
      if (admin) return json({ studies: rows.results.map(row => {
        const doc = validateStudyDocument(JSON.parse(row.draft));
        const item = visible(row, now);
        return { slug: row.slug, title: doc.title, revision: row.revision, updatedAt: row.updated_at,
          published: !!item.document, scheduledAt: row.scheduled_at && row.scheduled_at > now ? row.scheduled_at : null };
      }) });
      const studies = rows.results.map(row => publicStudy(row, now, false)).filter(s => s !== null)
        .sort((a,b) => (b.date ?? "").localeCompare(a.date ?? ""));
      return json({ studies });
    }
    if (Number(req.headers.get("Content-Length")) > 600000) return json({ error: "Study is too large." }, 413);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 600000) return json({ error: "Study is too large." }, 413);
    let input: Record<string, unknown>;
    try { input = JSON.parse(raw); if (!input || typeof input !== "object" || Array.isArray(input)) throw Error(); }
    catch { return json({ error: "Invalid JSON." }, 400); }
    const key = input.slug;
    const revision = input.revision;
    const action = input.action;
    if (!slugValid(key) || typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0 ||
        !["save","publish","schedule","unpublish","cancel-schedule","delete"].includes(String(action))) return json({ error: "Invalid study address, action, or revision." }, 400);
    const row = await db.prepare("SELECT * FROM bible_studies WHERE slug=?").bind(key).first<Row>();
    if ((row?.revision ?? 0) !== revision || (!row && !["save","publish","schedule"].includes(String(action)))) return json({ error: "This study changed elsewhere or the address is already taken. Reload before trying again." }, 409);
    if (action === "delete") {
      const result = await db.prepare("DELETE FROM bible_studies WHERE slug=? AND revision=?").bind(key, revision).run();
      return result.meta.changes ? json({ ok: true }) : json({ error: "Study changed elsewhere." }, 409);
    }
    let doc: StudyDocument;
    try {
      doc = ["unpublish","cancel-schedule"].includes(String(action)) && row
        ? validateStudyDocument(JSON.parse(row.draft)) : validateStudyDocument(input.document);
      if (["publish","schedule"].includes(String(action)) && !studyText(doc.body)) throw Error("Write some study content before publishing.");
    } catch (err) { return json({ error: err instanceof Error ? err.message : "Invalid study." }, 400); }
    const draft = JSON.stringify(doc);
    // An elapsed schedule becomes the published snapshot before any further edit.
    const current = row ? visible(row, now) : { document: null, date: null };
    let published = current.document, publishedAt = current.date;
    let scheduled = row?.scheduled_at && row.scheduled_at > now ? row.scheduled : null;
    let scheduledAt = scheduled ? row!.scheduled_at : null;
    if (action === "publish") {
      published = draft; publishedAt = publishedAt ?? now; scheduled = null; scheduledAt = null;
    }
    if (action === "schedule") {
      if (typeof input.scheduledAt !== "string" || !Number.isFinite(Date.parse(input.scheduledAt)) || Date.parse(input.scheduledAt) <= Date.parse(now)) return json({ error: "Choose a future publication date and time." }, 400);
      scheduled = draft; scheduledAt = new Date(input.scheduledAt).toISOString();
    }
    if (action === "unpublish") { published = null; publishedAt = null; scheduled = null; scheduledAt = null; }
    if (action === "cancel-schedule") { scheduled = null; scheduledAt = null; }
    const result = row
      ? await db.prepare("UPDATE bible_studies SET revision=revision+1,draft=?,published=?,published_at=?,scheduled=?,scheduled_at=?,updated_at=? WHERE slug=? AND revision=? RETURNING *")
        .bind(draft,published,publishedAt,scheduled,scheduledAt,now,key,revision).first<Row>()
      : await db.prepare("INSERT INTO bible_studies (slug,draft,published,published_at,scheduled,scheduled_at,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING RETURNING *")
        .bind(key,draft,published,publishedAt,scheduled,scheduledAt,now).first<Row>();
    return result ? json({ study: adminStudy(result, now) }) : json({ error: "Study changed elsewhere or address already exists." }, 409);
  } catch { return json({ error: "Bible Studies storage could not complete the request." }, 503); }
}

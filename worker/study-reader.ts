import { validateStudyDocument, renderStudyDocument, studyText } from "./study-document";

export const studySchema = `CREATE TABLE IF NOT EXISTS bible_studies (
  slug TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, draft TEXT NOT NULL,
  published TEXT, published_at TEXT, scheduled TEXT, scheduled_at TEXT, updated_at TEXT NOT NULL
)`;
export const validStudySlug = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 120;

export type PublicStudy = {
  slug: string; title: string; author: string; category: string; summary: string;
  date: string | null; readMinutes: number; description: string;
  html?: string; headings?: { id: string; label: string; level: number }[];
};
interface PublicRow { slug: string; document: string; date: string | null }
export async function studySession(database: D1Database) {
  const db = database.withSession("first-primary");
  await db.prepare(studySchema).run();
  return db;
}
function item(row: PublicRow, detail: boolean): { study: PublicStudy; searchable: string } {
  const doc = validateStudyDocument(JSON.parse(row.document));
  const plain = studyText(doc.body);
  const description=doc.summary||plain.slice(0,260);
  return {
    study: {slug:row.slug, title:doc.title, author:doc.author, category:doc.category,
      summary:detail?doc.summary:description,description,date:row.date,
      readMinutes:Math.max(1,Math.ceil((plain.match(/\S+/g)||[]).length/220)),
      ...(detail?renderStudyDocument(doc):{})},
    searchable:[doc.title,doc.author,doc.category,doc.summary,plain].join(" ").normalize("NFKC").toLocaleLowerCase("en-US"),
  };
}
// Query only the visible snapshot. Neither draft JSON nor future scheduled JSON
// is selected into the public reader's result, even before formatting.
const selectVisible = `SELECT slug,
 CASE WHEN scheduled IS NOT NULL AND scheduled_at <= ? THEN scheduled ELSE published END AS document,
 CASE WHEN scheduled IS NOT NULL AND scheduled_at <= ? THEN scheduled_at ELSE published_at END AS date
 FROM bible_studies WHERE (published IS NOT NULL OR (scheduled IS NOT NULL AND scheduled_at <= ?))`;
export async function readPublicStudy(db: D1DatabaseSession, slug: string, now = new Date().toISOString()): Promise<PublicStudy | null> {
  if (!validStudySlug(slug)) return null;
  const row = await db.prepare(selectVisible+" AND slug=?").bind(now,now,now,slug).first<PublicRow>();
  return row?.document ? item(row,true).study : null;
}
export async function readPublicStudies(db: D1DatabaseSession, query = "", now = new Date().toISOString()): Promise<PublicStudy[]> {
  const rows = await db.prepare(selectVisible).bind(now,now,now).all<PublicRow>();
  const terms = query.normalize("NFKC").toLocaleLowerCase("en-US").trim().split(/\s+/).filter(Boolean);
  return rows.results.filter(r=>r.document).map(row=>item(row,false))
    .filter(x=>terms.every(term=>x.searchable.includes(term))).map(x=>x.study)
    .sort((a,b)=>(b.date??"").localeCompare(a.date??"")||a.title.localeCompare(b.title));
}

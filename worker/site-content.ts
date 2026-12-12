import {
  editorEndpoint,
  editorPages,
  maxContentBytes,
  parseContent,
  publishedContentHeader,
  type ContentState,
  type SiteContent,
} from "../app/site-editor/content";
import { isSiteAdmin, type AdminAccessEnv } from "./admin-access";

interface ContentEnv extends AdminAccessEnv {
  DB?: D1Database;
}

interface ContentRow {
  revision: number;
  draft: string | null;
  published: string;
}

function contentState(row: ContentRow): ContentState {
  return {
    revision: row.revision,
    draft: row.draft === null ? null : JSON.parse(row.draft),
    published: JSON.parse(row.published),
  };
}

function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export async function siteContentRequest(request: Request, env: ContentEnv) {
  const url = new URL(request.url);
  if (url.pathname.replace(/\/$/, "") !== editorEndpoint) return null;
  if (!(await isSiteAdmin(request, env))) {
    return json({ error: "Administrator access required. Open Site administration to sign in." }, 403);
  }
  if (!env.DB) return json({ error: "The site content database is unavailable." }, 503);

  try {
    const db = env.DB.withSession("first-primary");
    if (request.method === "GET") {
      const row = await db.prepare("SELECT revision, draft, published FROM site_content WHERE id = 1")
        .first<ContentRow>();
      if (!row) return json({ error: "The site content database has not been initialized." }, 503);
      return json(contentState(row));
    }
    if (request.method !== "PUT") return json({ error: "Method not allowed." }, 405);
    if (request.headers.get("Origin") !== url.origin ||
        request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
      return json({ error: "Invalid origin or request format." }, 403);
    }

    if (Number(request.headers.get("content-length")) > maxContentBytes) {
      return json({ error: "The draft is too large." }, 413);
    }
    const body = await request.text();
    if (new TextEncoder().encode(body).length > maxContentBytes) {
      return json({ error: "The draft is too large." }, 413);
    }

    let input: { action: unknown; revision: unknown; values: unknown };
    let values: string;
    try {
      input = JSON.parse(body);
      if ((input.action !== "save" && input.action !== "publish") ||
          typeof input.revision !== "number" || !Number.isSafeInteger(input.revision) ||
          input.revision < 0) {
        return json({ error: "Invalid document revision or action." }, 400);
      }
      values = JSON.stringify(parseContent(input.values));
    } catch {
      return json({ error: "Invalid page text." }, 400);
    }

    const statement = input.action === "save"
      ? "UPDATE site_content SET draft = ?, revision = revision + 1 WHERE id = 1 AND revision = ?"
      : "UPDATE site_content SET published = ?, draft = NULL, revision = revision + 1 WHERE id = 1 AND revision = ?";
    const row = await db.prepare(statement + " RETURNING revision, draft, published")
      .bind(values, input.revision)
      .first<ContentRow>();
    if (!row) {
      return json({ error: "The site changed in another tab. Keep a copy of your edits, then reload to get the latest version." }, 409);
    }
    return json(contentState(row));
  } catch {
    return json({ error: "The site content could not be loaded or saved. Check the D1 binding and migration." }, 503);
  }
}

export async function readPublishedSiteContent(db: D1DatabaseSession): Promise<SiteContent> {
  try {
    const row = await db.prepare("SELECT published FROM site_content WHERE id = 1")
      .first<{ published: string }>();
    return row ? parseContent(JSON.parse(row.published)) : {};
  } catch {
    // An uninitialized or unavailable database leaves the original text in place.
    return {};
  }
}

export async function withPublishedSiteContent(request: Request, db?: D1Database) {
  const headers = new Headers(request.headers);
  // Only the Worker can inject published text into the app's server render.
  headers.delete(publishedContentHeader);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const isSitePage = editorPages.some(([page]) => page === path);
  if (db && isSitePage && (request.method === "GET" || request.method === "HEAD")) {
    const published = await readPublishedSiteContent(db.withSession("first-primary"));
    if (Object.keys(published).length) {
      const bytes = new TextEncoder().encode(JSON.stringify(published));
      headers.set(publishedContentHeader, btoa(String.fromCharCode(...bytes)));
    }
  }
  return new Request(request, { headers });
}

import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { readdirSync } from "node:fs";

test("Cloudflare Worker renders searchable published studies without exposing draft or future scheduled content", async () => {
  const root = resolve("dist/server");
  // Miniflare 5 requires explicit module manifests. Enumerate the same local
  // JS files previously included by the v4 modulesRules glob; main comes first.
  const modules = ["index.js", ...readdirSync(root, { recursive: true })
    .filter(path => path !== "index.js" && /\.m?js$/.test(path))]
    .map(path => ({ type: "ESModule", path: resolve(root, path) }));
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules, modulesRoot: root,
    compatibilityDate: "2026-05-15", compatibilityFlags: ["nodejs_compat"],
    d1Databases: { DB: "local-study-ssr-test" },
  }));
  try {
    const db = await mf.getD1Database("DB");
    await db.prepare("CREATE TABLE bible_studies (slug TEXT PRIMARY KEY, revision INTEGER NOT NULL DEFAULT 1, draft TEXT NOT NULL, published TEXT, published_at TEXT, scheduled TEXT, scheduled_at TEXT, updated_at TEXT NOT NULL)").run();
    const document = (title, content) => JSON.stringify({ title, author: "Test Author", category: "Genesis", summary: "Local metadata description", body: [{ tag: "h2", children: [{ text: "A heading" }] }, { tag: "p", children: [{ text: content }] }] });
    const published = document("Local SSR Scripture Test", "UniqueSearchWord from the visible article");
    const draft = document("Unpublished draft title", "PrivateSearchWord");
    const scheduled = document("Future scheduled title", "FutureSearchWord");
    const past = "2020-01-01T00:00:00.000Z", future = "2099-01-01T00:00:00.000Z";
    await db.prepare("INSERT INTO bible_studies (slug,draft,published,published_at,updated_at) VALUES ('local-test',?,?,?,?)").bind(draft,published,past,past).run();
    await db.prepare("INSERT INTO bible_studies (slug,draft,updated_at) VALUES ('draft-only',?,?)").bind(draft,past).run();
    await db.prepare("INSERT INTO bible_studies (slug,draft,scheduled,scheduled_at,updated_at) VALUES ('future-study',?,?,?,?)").bind(scheduled,scheduled,future,past).run();
    const get = path => mf.dispatchFetch("http://localhost" + path);
    const archive = await get("/bible-studies");
    assert.equal(archive.status, 200);
    const archiveHTML = await archive.text();
    assert.match(archiveHTML, /Local SSR Scripture Test/);
    assert.doesNotMatch(archiveHTML, /Unpublished draft title|Future scheduled title|PrivateSearchWord|FutureSearchWord/);
    const article = await get("/bible-studies/local-test");
    assert.equal(article.status, 200);
    assert.match(article.headers.get("cache-control"), /no-store/);
    const html = await article.text();
    assert.match(html, /<title>Local SSR Scripture Test/);
    assert.match(html, /UniqueSearchWord from the visible article/);
    assert.match(html, /Local metadata description/);
    assert.doesNotMatch(html, /PrivateSearchWord|Unpublished draft title/);
    for (const slug of ["missing", "draft-only", "future-study"]) {
      const response = await get("/bible-studies/" + slug);
      assert.equal(response.status, 404);
    }
    for (const [query, expected] of [["UniqueSearchWord", 1], ["PrivateSearchWord", 0], ["FutureSearchWord", 0]]) {
      const response = await get("/api/bible-studies?q=" + query);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).studies.length, expected);
    }
  } finally {
    await mf.dispose();
  }
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const endpoint = "https://example.test/admin/api/site-content";
const teamDomain = "https://example.cloudflareaccess.com";
const audience = "test-audience";
const email = "editor@example.test";
const headerName = "x-solomons-porch-published-content";

test("authorizes edits, isolates drafts, and publishes site text with a revision check", async (t) => {
  const { default: worker } = await import("../dist/server/index.js");
  const privateAndPublic = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]) },
    true,
    ["sign", "verify"],
  );
  const key = await crypto.subtle.exportKey("jwk", privateAndPublic.publicKey);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({
    iss: teamDomain, aud: [audience], exp: Math.floor(Date.now() / 1000) + 120, email,
  })).toString("base64url");
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", privateAndPublic.privateKey, Buffer.from(header + "." + payload),
  );
  const token = header + "." + payload + "." + Buffer.from(signature).toString("base64url");

  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const migration = await readFile(new URL("../database/migrations/0002_site_content.sql", import.meta.url), "utf8");
  sqlite.exec(migration);
  sqlite.exec(migration);
  const env = {
    ACCESS_TEAM_DOMAIN: teamDomain, ACCESS_AUD: audience, ADMIN_EMAILS: email,
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    DB: {
      withSession(mode) {
        assert.equal(mode, "first-primary");
        return {
          prepare(sql) {
            const statement = sqlite.prepare(sql);
            return {
              first: async () => statement.get() ?? null,
              bind: (...args) => ({ first: async () => statement.get(...args) ?? null }),
            };
          },
        };
      },
    },
  };
  const ctx = { waitUntil() {}, passThroughOnException() {} };

  async function send(method, body, headers = {}) {
    // Vinext can wrap global fetch during page rendering. Stub the Access
    // certificate response only for the admin request that needs it.
    const accessFetch = t.mock.method(globalThis, "fetch", async (url) => {
      assert.equal(url, teamDomain + "/cdn-cgi/access/certs");
      return Response.json({ keys: [{ ...key, kid: "test-key" }] });
    });
    try {
      return await worker.fetch(new Request(endpoint, {
        method,
        headers: { "Cf-Access-Jwt-Assertion": token, "Origin": "https://example.test",
          "Content-Type": "application/json", ...headers },
        body: body && JSON.stringify(body),
      }), env, ctx);
    } finally {
      accessFetch.mock.restore();
    }
  }
  const render = (moreHeaders = {}) => worker.fetch(new Request("https://example.test/", {
    headers: { accept: "text/html", ...moreHeaders },
  }), env, ctx);

  const draft = { "home.title": "Draft text", "home.intro": "Edited content with café & Psalm 23" };
  assert.equal((await send("GET", null, { "Cf-Access-Jwt-Assertion": "" })).status, 403);
  assert.equal((await send("PUT", { action: "save", revision: 0, values: draft },
    { Origin: "https://another.test" })).status, 403);
  assert.equal((await send("PUT", { action: "save", revision: 0, values: { "fake.field": "Text" } })).status, 400);
  assert.deepEqual(await (await send("GET")).json(), { revision: 0, draft: null, published: {} });

  const saved = await send("PUT", { action: "save", revision: 0, values: draft });
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { revision: 1, draft, published: {} });
  const spoof = Buffer.from(JSON.stringify({ "home.title": "Injected text" })).toString("base64");
  const before = await render({ [headerName]: spoof });
  assert.equal(before.status, 200);
  assert.doesNotMatch(await before.text(), /Draft text|Injected text/);
  assert.equal((await send("PUT", { action: "publish", revision: 0, values: draft })).status, 409);

  const published = await send("PUT", { action: "publish", revision: 1, values: draft });
  assert.equal(published.status, 200);
  assert.deepEqual(await published.json(), { revision: 2, draft: null, published: draft });
  const publicPage = await render();
  assert.equal(publicPage.status, 200);
  assert.match(publicPage.headers.get("Cache-Control"), /\bno-store\b/);
  assert.equal(publicPage.headers.get("CDN-Cache-Control"), "no-store");
  assert.equal(publicPage.headers.get("Cloudflare-CDN-Cache-Control"), "no-store");
  assert.equal(publicPage.headers.get("ETag"), null);
  assert.equal(publicPage.headers.get("Last-Modified"), null);
  const home = await publicPage.text();
  assert.match(home, /<h1>Draft text<\/h1>/);
  assert.match(home, /class="header-youtube-link"[^>]*>Watch on YouTube<\/a>/);
  assert.match(home, /class="announcement-banner"/);
  assert.doesNotMatch(home, /class="youtube-ribbon/);

  // A returning visitor must receive newly published text even if the
  // browser retained validators from an older version of the public page.
  const updated = { ...draft, "home.title": "Latest published text" };
  const republished = await send("PUT", { action: "publish", revision: 2, values: updated });
  assert.equal(republished.status, 200);
  const refreshed = await render({
    "If-None-Match": '"old-version"',
    "If-Modified-Since": "Wed, 01 Jan 2025 00:00:00 GMT",
  });
  assert.equal(refreshed.status, 200);
  assert.match(refreshed.headers.get("Cache-Control"), /\bno-store\b/);
  assert.match(await refreshed.text(), /<h1>Latest published text<\/h1>/);

});

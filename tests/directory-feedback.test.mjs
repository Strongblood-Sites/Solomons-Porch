import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

test("stores feedback, sends notices, and publishes only approved church details", async (t) => {
  const { default: worker } = await import("../dist/server/index.js");
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const migration = await readFile(new URL("../database/migrations/0001_directory.sql", import.meta.url), "utf8");
  sqlite.exec(migration.slice(0, migration.indexOf("INSERT INTO directory_entries")));
  sqlite.prepare("INSERT INTO directory_entries(id,name,city,country,latitude,longitude) VALUES(1,?,?,?,?,?)")
    .run("Synthetic fellowship", "Example", "Testland", 1, 2);

  const certOrigin = "https://example.cloudflareaccess.com";
  const email = "admin@example.test";
  const keys = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    true, ["sign", "verify"],
  );
  const key = await crypto.subtle.exportKey("jwk", keys.publicKey);
  const base64 = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = base64({ alg: "RS256", kid: "key" }) + "." + base64({
    iss: certOrigin, aud: ["test"], exp: Math.floor(Date.now() / 1000) + 120, email,
  });
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, Buffer.from(claims));
  const token = claims + "." + Buffer.from(signature).toString("base64url");

  function prepare(sql, ...args) {
    return {
      bind: (...values) => prepare(sql, ...values),
      first: async (field) => {
        const row = sqlite.prepare(sql).get(...args);
        return field ? row?.[field] ?? null : row ?? null;
      },
      run: async () => {
        const result = sqlite.prepare(sql).run(...args);
        return { meta: { changes: result.changes, last_row_id: result.lastInsertRowid } };
      },
      all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    };
  }

  const sent = [];
  const db = {
    prepare,
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const result = [];
        for (const statement of statements) result.push(await statement.run());
        sqlite.exec("COMMIT");
        return result;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const env = {
    DB: { ...db, withSession: () => db },
    DIRECTORY_EMAIL_TO: email + ", second@example.test",
    DIRECTORY_EMAIL: { send: async message => { sent.push(message); } },
    ACCESS_TEAM_DOMAIN: certOrigin, ACCESS_AUD: "test", ADMIN_EMAILS: email,
    ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  };
  async function call(path, { body, admin, origin = "https://example.test", ip = "192.0.2.1" } = {}) {
    const deferred = [];
    const mock = t.mock.method(globalThis, "fetch", async (url) => {
      assert.equal(url, certOrigin + "/cdn-cgi/access/certs");
      return Response.json({ keys: [{ ...key, kid: "key" }] });
    });
    try {
      const response = await worker.fetch(new Request("https://example.test" + path, {
        method: body ? "POST" : "GET",
        headers: {
          Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": ip,
          ...(admin ? { "Cf-Access-Jwt-Assertion": token } : {}),
        },
        body: body && JSON.stringify(body),
      }), env, { waitUntil: promise => deferred.push(promise), passThroughOnException() {} });
      await Promise.all(deferred);
      return { status: response.status, data: await response.json() };
    } finally {
      mock.mock.restore();
    }
  }

  const feedback = "/api/directory/feedback";
  const review = "/admin/api/directory/feedback";
  const candidate = {
    kind: "submission", name: "Test fellowship", city: "Athol", country: "United States",
    email: "church@example.test", submitter_email: "private@example.test", affirmation: true,
    services: "Sunday 11:00 AM\nWednesday 7:00 PM",
  };
  assert.equal((await call(feedback, { body: { ...candidate, affirmation: false } })).status, 400);
  const missingContact = await call(feedback, { body: { ...candidate, email: "" } });
  assert.equal(missingContact.status, 400);
  assert.match(missingContact.data.error, /website, email address, or phone number/);
  assert.equal((await call(feedback, { body: { ...candidate, email: "", website: "javascript:alert(1)" } })).status, 400);
  assert.equal((await call(feedback, { body: candidate, origin: "https://other.example" })).status, 403);
  assert.equal((await call(review)).status, 403);
  assert.equal((await call(review, { body: { action: "approve", id: 1 } })).status, 403);
  assert.equal((await call(feedback, { body: candidate })).status, 201);
  assert.equal((await call(feedback, { body: { kind: "report", listing_id: 1, reason: "Check the service time." } })).status, 201);
  assert.equal((await call(feedback, { body: { kind: "report", listing_id: 999999, reason: "Does not exist." } })).status, 404);
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0].to, [email, "second@example.test"]);
  assert.match(sent[0].text, /\/admin\?feedback=1#review/);
  assert.match(sent[1].text, /\/directory\?listing=1/);
  assert.match(sent[1].text, /Check the service time/);
  assert.deepEqual(sent[1].to, [email, "second@example.test"]);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM directory_entries WHERE name = ?").get(candidate.name).n, 0);

  const queue = await call(review, { admin: true });
  assert.equal(queue.data.count, 2);
  const submission = queue.data.items.find(item => item.kind === "submission");
  assert.equal(submission.notification, "sent");
  assert.equal(submission.payload.submitter_email, "private@example.test");
  const entry = {
    ...submission.payload, name: "Edited fellowship", city: "Athol", country: "United States",
    status: "Community submission, reviewed", latitude: 47.9, longitude: -116.7,
  };
  const approve = { admin: true, body: { action: "approve", id: submission.id, entry } };
  assert.equal((await call(review, { ...approve, body: { ...approve.body, entry: { ...entry, latitude: "" } } })).status, 400);
  const result = await call(review, approve);
  assert.equal(result.status, 200);
  assert.equal((await call(review, approve)).status, 409);
  const listing = sqlite.prepare("SELECT * FROM directory_entries WHERE id = ?").get(result.data.id);
  assert.equal(listing.name, "Edited fellowship");
  assert.equal(listing.email, "church@example.test");
  assert.equal(listing.is_published, 1);
  const report = queue.data.items.find(item => item.kind === "report");
  assert.equal((await call(review, { admin: true, body: { action: "dismiss", id: report.id } })).status, 200);
  assert.equal((await call(review, { admin: true })).data.count, 0);

  env.DIRECTORY_EMAIL.send = async () => { throw new Error("Mail unavailable"); };
  assert.equal((await call(feedback, { body: candidate })).status, 201);
  const queued = (await call(review, { admin: true })).data.items[0];
  assert.equal(queued.notification, "failed");
  const duplicate = await call(review, { ...approve, body: { ...approve.body, id: queued.id } });
  assert.equal(duplicate.status, 409);
  assert.equal((await call(review, { admin: true })).data.count, 1);

  // Limit counts accepted and invalid-ID requests, with no extra stored record.
  await call(feedback, { body: candidate });
  await call(feedback, { body: candidate });
  assert.equal((await call(feedback, { body: candidate })).status, 429);
});

import feedbackMigration from "../database/migrations/0003_directory_feedback.sql?raw";
import { churchAffirmation, feedbackAdminEndpoint, feedbackEndpoint } from "../app/directory/feedback";
import { isSiteAdmin, type AdminAccessEnv } from "./admin-access";
import { directoryFields, validateDirectoryListing } from "./directory-api";

interface MailBinding {
  send(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
}

export interface FeedbackEnv extends AdminAccessEnv {
  DB?: D1Database;
  DIRECTORY_EMAIL?: MailBinding;
  DIRECTORY_EMAIL_TO?: string;
}

type Input = Record<string, unknown>;
type FeedbackRow = {
  id: number;
  kind: "submission" | "report";
  listing_id: number | null;
  payload: string;
  notification: string;
  created_at: string;
};

const site = "https://solomonsporchchurch.com";
const maxRequestBytes = 24000;
const emailAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function isJsonObject(value: unknown): value is Input {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

async function readInput(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxRequestBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    const input: unknown = JSON.parse(body + decoder.decode());
    return isJsonObject(input) ? input : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function textField(input: Input, key: string, max: number) {
  const value = input[key] ?? "";
  if (typeof value !== "string" || value.length > max || value.includes("\0")) {
    throw new Error("One of the fields is too long or invalid.");
  }
  return value.trim();
}

function churchDetails(input: Input) {
  if (input.affirmation !== true) throw new Error("Please confirm the affirmation.");
  const details = {
    name: textField(input, "name", 200),
    city: textField(input, "city", 120),
    country: textField(input, "country", 120),
    state: textField(input, "state", 120),
    postal_code: textField(input, "postal_code", 35),
    address: textField(input, "address", 300),
    website: textField(input, "website", 2000),
    pastor: textField(input, "pastor", 150),
    contact: textField(input, "contact", 150),
    email: textField(input, "email", 254),
    phones_json: textField(input, "phone", 100).split(/\r?\n/).filter(Boolean),
    services_json: textField(input, "services", 2000).split(/\r?\n/).map(line => line.trim()).filter(Boolean),
    submitter_email: textField(input, "submitter_email", 254),
    affirmation: churchAffirmation,
  };
  if (!details.name || !details.city || !details.country) {
    throw new Error("Enter the church name, city or locality, and country.");
  }
  if (!details.website && !details.email && !details.phones_json.length) {
    throw new Error("Enter a church website, email address, or phone number.");
  }
  for (const address of [details.email, details.submitter_email]) {
    if (address && !emailAddress.test(address)) throw new Error("Enter a valid email address.");
  }
  if (details.phones_json.some(phone => phone.replace(/\D/g, "").length < 5)) {
    throw new Error("Enter a valid church phone number.");
  }
  if (details.website) {
    const website = URL.canParse(details.website) ? new URL(details.website) : null;
    if (!website || !["https:", "http:"].includes(website.protocol) || website.username || website.password) {
      throw new Error("Enter a church website starting with https:// or http://.");
    }
  }
  if (details.services_json.length > 30 || details.services_json.some(line => line.length > 500)) {
    throw new Error("Enter up to 30 service times, with up to 500 characters per line.");
  }
  return details;
}

async function ensureFeedbackSchema(db: D1DatabaseSession) {
  // The trigger is installed last. The batch creates the schema atomically
  // using the Worker binding, so deployment credentials need no D1 API access.
  const installed = await db.prepare(
    "SELECT 1 FROM sqlite_master WHERE type = 'trigger' AND name = 'directory_feedback_approve'",
  ).first();
  if (installed) return;
  await db.batch(feedbackMigration.trim().split(/^-- statement-breakpoint$/m).map(sql => db.prepare(sql.trim())));
}

async function reserveFeedback(db: D1DatabaseSession, request: Request) {
  const bucket = Math.floor(Date.now() / 3600000);
  const address = request.headers.get("CF-Connecting-IP") ?? "unknown";
  // Store only a short-lived hash of the address.
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bucket + ":" + address));
  const visitor = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  const reserve = (key: string, limit: number) => db.prepare(
    "INSERT INTO directory_feedback_rate (bucket, visitor) VALUES (?, ?) " +
    "ON CONFLICT (bucket, visitor) DO UPDATE SET count = count + 1 WHERE count < ?",
  ).bind(bucket, key, limit);
  // Count the visitor first so a single address cannot use up the site-wide allotment.
  if (!(await reserve(visitor, 6).run()).meta.changes) return false;
  const result = await db.batch([
    reserve("all", 30),
    db.prepare("DELETE FROM directory_feedback_rate WHERE bucket < ?").bind(bucket - 1),
  ]);
  return result[0].meta.changes > 0;
}

async function notify(db: D1DatabaseSession, env: FeedbackEnv, id: number) {
  if (!env.DIRECTORY_EMAIL || !env.DIRECTORY_EMAIL_TO) {
    await db.prepare("UPDATE directory_feedback SET notification = 'failed' WHERE id = ? AND notification = 'pending'")
      .bind(id).run();
    return;
  }
  const now = Math.floor(Date.now() / 1000);
  const row = await db.prepare(
    "UPDATE directory_feedback SET notification = 'sending', notification_attempted_at = ? " +
    "WHERE id = ? AND (notification IN ('pending', 'failed') OR " +
    "(notification = 'sending' AND notification_attempted_at < ?)) RETURNING *",
  ).bind(now, id, now - 600).first<FeedbackRow>();
  if (!row) return;
  const details = JSON.parse(row.payload);
  const review = site + "/admin?feedback=" + row.id + "#review";
  const report = row.kind === "report";
  const body = report
    ? [details.name, details.location, site + "/directory?listing=" + row.listing_id, "", details.reason]
    : [details.name, [details.city, details.state, details.country].filter(Boolean).join(", "),
       details.website, details.email, details.phones_json.join(", ")].filter(Boolean);
  let status = "sent";
  try {
    await env.DIRECTORY_EMAIL.send({
      from: "directory@solomonsporchchurch.com",
      to: env.DIRECTORY_EMAIL_TO,
      subject: report ? "Solomon’s Porch directory listing report" : "Solomon’s Porch church submission",
      text: [...body, "", "Review in site administration:", review].join("\n"),
    });
  } catch {
    status = "failed";
  }
  await db.prepare("UPDATE directory_feedback SET notification = ? WHERE id = ? AND notification_attempted_at = ?")
    .bind(status, id, now).run();
}

async function submit(db: D1DatabaseSession, input: Input, request: Request, schedule: (id: number) => void) {
  if (input.extra) return json({ ok: true }, 201);
  let query: D1PreparedStatement;
  try {
    if (input.kind === "submission") {
      query = db.prepare("INSERT INTO directory_feedback (kind, payload) VALUES ('submission', ?) RETURNING id")
        .bind(JSON.stringify(churchDetails(input)));
    } else if (input.kind === "report") {
      const reason = textField(input, "reason", 2000);
      if (!reason) throw new Error("Enter a reason for reporting the listing.");
      if (typeof input.listing_id !== "number" || !Number.isSafeInteger(input.listing_id) || input.listing_id < 1) {
        throw new Error("Choose a listing to report.");
      }
      query = db.prepare(
        "INSERT INTO directory_feedback (kind, listing_id, payload) " +
        "SELECT 'report', id, json_object('reason', ?, 'name', name, " +
        "'location', trim(city || ' ' || coalesce(state, '') || ' ' || country)) " +
        "FROM directory_entries WHERE id = ? AND is_published = 1 RETURNING id",
      ).bind(reason, input.listing_id);
    } else {
      throw new Error("Invalid form type.");
    }
  } catch (error) {
    return json({ error: (error as Error).message }, 400);
  }
  if (!(await reserveFeedback(db, request))) {
    return json({ error: "Too many requests. Please try again in an hour." }, 429);
  }
  const id = await query.first<number>("id");
  if (!id) return json({ error: "This listing is no longer available." }, 404);
  schedule(id);
  return json({ ok: true }, 201);
}

async function adminReview(db: D1DatabaseSession, input: Input, retry: (id: number) => Promise<void>) {
  const id = input.id;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) {
    return json({ error: "Invalid review ID." }, 400);
  }
  if (input.action === "retry-email") {
    const exists = await db.prepare("SELECT id FROM directory_feedback WHERE id = ? AND state = 'pending'")
      .bind(id).first();
    if (!exists) return json({ error: "Pending item not found." }, 404);
    await retry(id);
    return json({ ok: true });
  }
  let state = "dismissed";
  let payload: string | null = null;
  if (input.action === "approve") {
    if (!isJsonObject(input.entry)) return json({ error: "Listing details are required." }, 400);
    try {
      const values = validateDirectoryListing({ ...input.entry, kind: "church", is_published: 1 });
      payload = JSON.stringify(Object.fromEntries(directoryFields.map((field, index) => [field, values[index]])));
      state = "approved";
    } catch (error) {
      return json({ error: (error as Error).message }, 400);
    }
  } else if (input.action !== "dismiss") {
    return json({ error: "Invalid review action." }, 400);
  }
  const update = await db.prepare(
    "UPDATE directory_feedback SET state = ?, approved_payload = ?, reviewed_at = CURRENT_TIMESTAMP " +
    "WHERE id = ? AND state = 'pending' AND (? = 'dismissed' OR kind = 'submission') RETURNING id",
  ).bind(state, payload, id, state).first();
  if (!update) return json({ error: "This item is no longer pending." }, 409);
  const listing = await db.prepare("SELECT listing_id FROM directory_feedback WHERE id = ?")
    .bind(id).first<number>("listing_id");
  return json({ ok: true, id: listing });
}

export async function directoryFeedbackRequest(
  request: Request, env: FeedbackEnv, ctx: { waitUntil(promise: Promise<unknown>): void },
) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const admin = path === feedbackAdminEndpoint;
  if (!admin && path !== feedbackEndpoint) return null;
  if (admin && !(await isSiteAdmin(request, env))) return json({ error: "Administrator access required." }, 403);
  if (request.method !== "POST" && !(admin && request.method === "GET")) {
    return json({ error: "Method not allowed." }, 405);
  }
  if (!env.DB) return json({ error: "Directory feedback is temporarily unavailable." }, 503);

  try {
    const db = env.DB.withSession("first-primary");
    if (request.method === "GET") {
      await ensureFeedbackSchema(db);
      const count = await db.prepare(
        "SELECT count(*) AS count FROM directory_feedback WHERE state = 'pending'",
      ).first<number>("count");
      const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
      const { results } = await db.prepare(
        "SELECT id, kind, listing_id, payload, created_at, notification FROM directory_feedback " +
        "WHERE state = 'pending' AND id < ? ORDER BY id DESC LIMIT 50",
      ).bind(before).all<FeedbackRow>();
      const requested = Number(url.searchParams.get("item"));
      if (Number.isSafeInteger(requested) && requested > 0 && !results.some(row => row.id === requested)) {
        const row = await db.prepare(
          "SELECT id, kind, listing_id, payload, created_at, notification FROM directory_feedback WHERE state = 'pending' AND id = ?",
        ).bind(requested).first<FeedbackRow>();
        if (row) results.unshift(row);
      }
      return json({ count, items: results.map(row => ({ ...row, payload: JSON.parse(row.payload) })) });
    }
    if (request.headers.get("Origin") !== url.origin ||
        request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") {
      return json({ error: "Invalid request." }, 403);
    }
    const input = await readInput(request);
    if (!input) return json({ error: "Invalid or oversized form." }, 400);
    await ensureFeedbackSchema(db);
    const schedule = (id: number) => ctx.waitUntil(notify(env.DB!.withSession("first-primary"), env, id).catch(() => {}));
    return await (admin ? adminReview(db, input, id => notify(db, env, id)) : submit(db, input, request, schedule));
  } catch (error) {
    if (error instanceof Error && error.message.includes("Directory listing already exists")) {
      return json({ error: "A church with this name, city, and country is already listed." }, 409);
    }
    return json({ error: "Directory feedback is temporarily unavailable. Please try again." }, 503);
  }
}

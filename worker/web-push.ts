// Standards-based Web Push (RFC 8291 / 8292); no paid provider or npm dependency.
type Bytes = Uint8Array<ArrayBuffer>;
const utf8 = (value: string) => new TextEncoder().encode(value);
export function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decode64(value: string): Bytes {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 1024) throw Error("Invalid key");
  return Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}
function join(...parts: Uint8Array[]): Bytes {
  const bytes = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return bytes;
}
export type PushSubscriptionData = { endpoint: string; keys: { p256dh: string; auth: string } };
export type VapidKeys = { publicKey: string; privateKey: JsonWebKey };

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash || url.pathname === "/") return false;
    const host = url.hostname;
    // Only recognized browser push services; never fetch a subscriber-supplied
    // arbitrary host, redirects, localhost, or an internal IP address.
    return host === "fcm.googleapis.com" || host === "android.googleapis.com" ||
      host === "updates.push.services.mozilla.com" || host === "push.services.mozilla.com" ||
      host === "web.push.apple.com" || host.endsWith(".push.apple.com") ||
      host.endsWith(".notify.windows.com");
  } catch { return false; }
}
export async function validatePushSubscription(value: unknown): Promise<PushSubscriptionData> {
  const data = value as PushSubscriptionData;
  if (!data || !isPushEndpoint(data.endpoint) || typeof data.keys?.p256dh !== "string" || typeof data.keys?.auth !== "string") throw Error("Unsupported push subscription.");
  const pub = decode64(data.keys.p256dh), auth = decode64(data.keys.auth);
  if (pub.length !== 65 || pub[0] !== 4 || auth.length !== 16) throw Error("Invalid subscription keys.");
  await crypto.subtle.importKey("raw", pub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  return { endpoint: data.endpoint, keys: { p256dh: data.keys.p256dh, auth: data.keys.auth } };
}
export async function createVapidKeys(): Promise<VapidKeys> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return {
    publicKey: base64url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
    privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}
async function hkdf(key: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const material = await crypto.subtle.importKey("raw", key, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, material, length * 8));
}
export async function encryptPushPayload(subscription: PushSubscriptionData, message: object): Promise<Bytes> {
  const uaPublic = decode64(subscription.keys.p256dh), auth = decode64(subscription.keys.auth);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, pair.privateKey, 256));
  const ikm = await hkdf(secret, auth, join(utf8("WebPush: info\0"), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(ikm, salt, utf8("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(ikm, salt, utf8("Content-Encoding: nonce\0"), 12);
  const payload = join(utf8(JSON.stringify(message)), Uint8Array.of(2));
  if (payload.length > 3993) throw Error("Notification is too large.");
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, payload));
  const recordSize = new Uint8Array(4); new DataView(recordSize.buffer).setUint32(0, 4096);
  return join(salt, recordSize, Uint8Array.of(asPublic.length), asPublic, ciphertext);
}
export async function sendWebPush(subscription: PushSubscriptionData, keys: VapidKeys, message: object): Promise<Response> {
  if (!isPushEndpoint(subscription.endpoint)) throw Error("Unrecognized push service.");
  const jwtHeader = base64url(utf8(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const jwtPayload = base64url(utf8(JSON.stringify({
    aud: new URL(subscription.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600,
    sub: "https://solomonsporchchurch.com",
  })));
  const key = await crypto.subtle.importKey("jwk", keys.privateKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8(jwtHeader + "." + jwtPayload));
  const token = jwtHeader + "." + jwtPayload + "." + base64url(new Uint8Array(sig));
  return fetch(subscription.endpoint, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15000), headers: {
      Authorization: "vapid t=" + token + ", k=" + keys.publicKey,
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
      TTL: "86400", Urgency: "normal",
    },
    body: await encryptPushPayload(subscription, message),
  });
}

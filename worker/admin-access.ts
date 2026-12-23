export interface AdminAccessEnv {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
// Verify Access cryptographically. Never trust a caller-supplied email header.
export async function isSiteAdmin(req: Request, env: AdminAccessEnv): Promise<boolean> {
  try {
    const token = req.headers.get("Cf-Access-Jwt-Assertion");
    const domain = env.ACCESS_TEAM_DOMAIN?.replace(/\/$/, "");
    const allowed = (env.ADMIN_EMAILS ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!token || token.length > 16384 || !domain || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain) || !env.ACCESS_AUD || !allowed.length) return false;
    const pieces = token.split(".");
    if (pieces.length !== 3 || pieces.some(part => !/^[A-Za-z0-9_-]+$/.test(part))) return false;
    const [header, payload, sig] = pieces;
    const h = JSON.parse(new TextDecoder().decode(decode(header)));
    const p = JSON.parse(new TextDecoder().decode(decode(payload)));
    const now = Math.floor(Date.now()/1000);
    if (h.alg !== "RS256" || typeof h.kid !== "string" || !h.kid || h.kid.length > 256 || h.crit !== undefined || (p.type !== undefined && p.type !== "app") || p.iss !== domain || !Array.isArray(p.aud) || !p.aud.includes(env.ACCESS_AUD) || !Number.isFinite(p.exp) || p.exp <= now || (p.nbf !== undefined && (!Number.isFinite(p.nbf) || p.nbf > now)) || typeof p.email !== "string" || !allowed.includes(p.email.toLowerCase())) return false;
    const res = await fetch(domain + "/cdn-cgi/access/certs", { redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!res.ok) return false;
    const certs = await res.json() as {keys: (JsonWebKey & {kid?:string})[]};
    const jwk = certs.keys.find(k => k.kid === h.kid);
    if (!jwk || jwk.kty !== "RSA" || (jwk.alg && jwk.alg !== "RS256") || (jwk.use && jwk.use !== "sig")) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, {name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"}, false, ["verify"]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decode(sig), new TextEncoder().encode(header+"."+payload));
  } catch { return false; }
}

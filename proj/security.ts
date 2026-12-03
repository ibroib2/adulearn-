// Security helpers: password hashing, signed session tokens, rate limiting.
// Uses only Node's built-in crypto (no extra dependencies).
import "dotenv/config"; // load .env before SESSION_SECRET is read below (imports run before server.ts's own dotenv.config())
import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

const SCRYPT_PREFIX = "scrypt$";

export function isHashed(stored: unknown): boolean {
  return typeof stored === "string" && stored.startsWith(SCRYPT_PREFIX);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `${SCRYPT_PREFIX}${salt.toString("hex")}$${hash.toString("hex")}`;
}

/** Returns true when `password` matches the stored value. Legacy plain-text values are still
 *  accepted (and should be re-hashed by the caller) so existing accounts keep working. */
export function verifyPassword(password: string, stored: unknown): boolean {
  if (typeof stored !== "string" || !stored) return false;
  if (isHashed(stored)) {
    const [, saltHex, hashHex] = stored.split("$");
    if (!saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length, { N: 16384, r: 8, p: 1 });
    return crypto.timingSafeEqual(expected, actual);
  }
  return safeEqual(password, stored);
}

export function safeEqual(a: string, b: string): boolean {
  const ab = crypto.createHash("sha256").update(a).digest();
  const bb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ab, bb);
}

/** Random unusable password hash (used to neutralise known/default passwords). */
export function randomUnusableHash(): string {
  return hashPassword(crypto.randomBytes(24).toString("hex"));
}

export function randomCode(digits: number): string {
  const max = 10 ** digits;
  return String(crypto.randomInt(0, max)).padStart(digits, "0");
}

export function newSessionId(): string {
  return crypto.randomBytes(24).toString("hex");
}

// ---- Signed tokens (HMAC-SHA256, compact "payload.signature") ----
let SECRET = process.env.SESSION_SECRET || "";
if (!SECRET) {
  SECRET = crypto.randomBytes(32).toString("hex");
  console.warn("⚠️ SESSION_SECRET is not set. Using a random secret: all sessions end whenever the server restarts and sessions won't work across multiple instances. Set SESSION_SECRET in your environment.");
}

const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export interface TokenPayload {
  email: string;
  sid: string;
  exp: number;
}

export function signToken(email: string, sid: string, ttlMs = 12 * 60 * 60 * 1000): string {
  const payload = b64(JSON.stringify({ email, sid, exp: Date.now() + ttlMs } as TokenPayload));
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as TokenPayload;
    if (!data.email || !data.sid || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

export function bearerToken(req: Request): string {
  const h = String(req.headers.authorization || "");
  if (h.toLowerCase().startsWith("bearer ")) return h.slice(7).trim();
  return "";
}

// ---- Rate limiting (in-memory, per instance) ----
const buckets = new Map<string, { count: number; reset: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
}, 60_000).unref();

export function rateLimit(name: string, max: number, windowMs: number, keyFn?: (req: Request) => string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${name}:${keyFn ? keyFn(req) : req.ip}`;
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || b.reset < now) {
      b = { count: 0, reset: now + windowMs };
      buckets.set(key, b);
    }
    b.count++;
    if (b.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((b.reset - now) / 1000)));
      return res.status(429).json({ success: false, error: "Too many requests. Please wait and try again.", message: "Too many requests. Please wait and try again." });
    }
    next();
  };
}

export function escapeHtml(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

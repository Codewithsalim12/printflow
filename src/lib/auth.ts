import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "printflow_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXTAUTH_SECRET environment variable is required in production.");
  }
  return "printflow_dev_secret_key_change_me_in_production";
}

export interface SessionPayload {
  userId: string;
  shopId: string;
  shopSlug: string;
  email: string;
  name: string;
  role: string;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const [salt, keyHex] = storedHash.split(":");
    if (!salt || !keyHex) return false;
    const keyBuffer = Buffer.from(keyHex, "hex");
    const derivedBuffer = crypto.scryptSync(password, salt, 64);
    if (keyBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
  } catch {
    return false;
  }
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getAuthSecret())
      .update(encoded)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(request: NextRequest): SessionPayload | null {
  const cookieVal = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieVal);
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieVal);
}

export function attachSessionCookie(response: NextResponse, payload: Omit<SessionPayload, "exp">): void {
  const token = signSessionToken(payload);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function getEncryptionKey(): Buffer {
  return crypto.createHash("sha256").update(getAuthSecret()).digest();
}

export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string | null | undefined): string {
  if (!ciphertext) return "";
  try {
    const parts = ciphertext.split(":");
    if (parts.length !== 3) return "";
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

export function maskSecret(value: string | null | undefined): string {
  if (!value) return "";
  if (value.length <= 6) return "••••••";
  return `••••••••${value.slice(-4)}`;
}

// Simple sliding-window login attempt limiter
interface AttemptBucket {
  count: number;
  resetAt: number;
}

const globalForLimiter = globalThis as unknown as {
  __printflowLoginAttempts?: Map<string, AttemptBucket>;
};
const loginAttempts = (globalForLimiter.__printflowLoginAttempts ??= new Map<string, AttemptBucket>());
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = loginAttempts.get(key);
  if (!bucket || now > bucket.resetAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (bucket.count >= MAX_LOGIN_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(key: string): void {
  const now = Date.now();
  const bucket = loginAttempts.get(key);
  if (!bucket || now > bucket.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    bucket.count += 1;
    loginAttempts.set(key, bucket);
  }
}

export function clearLoginFailures(key: string): void {
  loginAttempts.delete(key);
}

export function hashOtpCode(email: string, otpCode: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(`otp:${email.trim().toLowerCase()}:${otpCode.trim()}`)
    .digest("hex");
}

export function signFileDownloadToken(key: string, ttlSeconds = 900): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${key}|${exp}`;
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`dl:${payload}`)
    .digest("base64url");
  return `${exp}.${sig}`;
}

export function verifyFileDownloadToken(token: string | null | undefined, key: string): boolean {
  if (!token || !key) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const exp = Number(parts[0]);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(`dl:${key}|${exp}`)
      .digest("base64url");
    const a = Buffer.from(parts[1]);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export const CUSTOMER_JOBS_COOKIE_NAME = "printflow_customer_jobs";
const CUSTOMER_JOBS_TTL_SECONDS = 60 * 60 * 24; // 24 hours

function parseCustomerJobsToken(token: string | undefined | null): string[] {
  if (!token) return [];
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return [];
    const [encoded, sig] = parts;
    const expected = crypto
      .createHmac("sha256", getAuthSecret())
      .update(`cjobs:${encoded}`)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return [];
    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as {
      ids?: string[];
      exp?: number;
    };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000) || !Array.isArray(decoded.ids)) {
      return [];
    }
    return decoded.ids.filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export function getAuthorizedCustomerJobIds(request: NextRequest): Set<string> {
  const token = request.cookies.get(CUSTOMER_JOBS_COOKIE_NAME)?.value;
  return new Set(parseCustomerJobsToken(token));
}

export function attachCustomerJobsCookie(
  response: NextResponse,
  request: NextRequest,
  newJobIds: string[]
): void {
  const existing = parseCustomerJobsToken(request.cookies.get(CUSTOMER_JOBS_COOKIE_NAME)?.value);
  const merged = Array.from(new Set([...newJobIds, ...existing])).slice(0, 30);
  const encoded = Buffer.from(
    JSON.stringify({
      ids: merged,
      exp: Math.floor(Date.now() / 1000) + CUSTOMER_JOBS_TTL_SECONDS,
    })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`cjobs:${encoded}`)
    .digest("base64url");

  response.cookies.set(CUSTOMER_JOBS_COOKIE_NAME, `${encoded}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: CUSTOMER_JOBS_TTL_SECONDS,
  });
}

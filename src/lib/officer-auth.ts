/**
 * Edge- and Node-compatible officer session cookie auth using Web Crypto HMAC-SHA256.
 * Temporarily open by default for demo viewing; set REQUIRE_OFFICER_PASSCODE=true
 * to re-enable passcode login and signed session checks.
 */

export const OFFICER_COOKIE_NAME = "rm_officer_session";
export const OFFICER_SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

const encoder = new TextEncoder();

export function isOfficerAuthRequired(): boolean {
  return process.env.REQUIRE_OFFICER_PASSCODE === "true";
}

export function isOfficerPasscodeConfigured(): boolean {
  return Boolean(process.env.OFFICER_PASSCODE?.trim());
}

function getSigningSecret(): string | null {
  const passcode = process.env.OFFICER_PASSCODE?.trim();
  if (!passcode) return null;
  return process.env.SESSION_SECRET?.trim() || `rm-officer-hmac::${passcode}`;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const max = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < max; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + "=".repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function hmacSign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function createOfficerToken(): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret) return null;
  const payload = {
    role: "officer",
    exp: Date.now() + OFFICER_SESSION_TTL_SECONDS * 1000,
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigB64 = await hmacSign(payloadB64, secret);
  return `${payloadB64}.${sigB64}`;
}

export async function verifyOfficerToken(token: string | undefined | null): Promise<boolean> {
  if (!token) return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = await hmacSign(payloadB64, secret);
  if (!constantTimeEqual(sigB64, expectedSig)) return false;

  const bytes = base64UrlToBytes(payloadB64);
  if (!bytes) return false;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      role?: string;
      exp?: number;
    };
    return (
      parsed.role === "officer" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function extractCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export async function isRequestFromOfficer(req: Request): Promise<boolean> {
  if (!isOfficerAuthRequired()) return true;
  const token = extractCookie(req.headers.get("cookie"), OFFICER_COOKIE_NAME);
  return verifyOfficerToken(token);
}

export function shouldUseSecureCookie(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto === "https") return true;
  if (proto === "http") return false;
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

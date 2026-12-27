/**
 * Simple in-memory per-IP sliding-window rate limiter.
 * Works inside Next.js API route handlers without external services.
 */
const buckets = new Map<string, number[]>();

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

export function checkRateLimit(
  scope: string,
  ip: string,
  limit: number,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);

  if (hits.length >= limit) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((windowMs - (now - hits[0])) / 1000)
    );
    buckets.set(key, hits);
    return { allowed: false, retryAfterSec };
  }

  hits.push(now);
  buckets.set(key, hits);

  // Occasional cleanup so long-running processes do not leak memory
  if (buckets.size > 2000) {
    buckets.forEach((timestamps, bucketKey) => {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) buckets.delete(bucketKey);
      else buckets.set(bucketKey, fresh);
    });
  }

  return { allowed: true, retryAfterSec: 0 };
}

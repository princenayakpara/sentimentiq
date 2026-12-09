import { getClientIp, jsonError } from "@/lib/api/errors";

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
let lastCleanup = Date.now();

function cleanup(now: number): void {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.timestamps.every((timestamp) => now - timestamp > 15 * 60_000)) {
      buckets.delete(key);
    }
  }
}

export interface RateLimitResult {
  ok: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  request: Request,
  name: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  cleanup(now);
  const ip = getClientIp(request);
  const key = `${name}:${ip}`;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((timestamp) => now - timestamp < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    buckets.set(key, bucket);
    return {
      ok: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    ok: true,
    limit,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
  };
}

export function enforceRateLimit(
  request: Request,
  name: string,
  limit: number,
  windowMs: number,
): Response | null {
  const result = checkRateLimit(request, name, limit, windowMs);
  if (result.ok) return null;
  const response = jsonError(
    `Too many requests. Please wait ${result.retryAfterSeconds} seconds and try again.`,
    429,
    "RATE_LIMITED",
    { retryAfterSeconds: result.retryAfterSeconds },
  );
  response.headers.set("Retry-After", String(result.retryAfterSeconds));
  return response;
}

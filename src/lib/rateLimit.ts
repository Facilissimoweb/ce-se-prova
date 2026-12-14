/**
 * Simple in-memory rate limit for the public API routes
 * (chat, bookings, Coming Soon unlock).
 *
 * Stops casual abuse: Groq cost per anonymous chat message, calendar blocking
 * via repeated bookings, password guessing on Coming Soon.
 *
 * Limits:
 * - Works in Express (`npm run dev`) and in Vercel serverless functions.
 * - State lives in process memory, so each Vercel isolate has its own counter
 *   and a cold start resets it. The limit is approximate by design. A global
 *   quota needs a shared store (Postgres or Redis).
 * - Never throws, and never blocks a request that has no client key.
 */

type Rule = { limit: number; windowMs: number };
type Bucket = { count: number; resetAt: number };

declare global {
  // eslint-disable-next-line no-var
  var _tarotRateLimitBuckets: Map<string, Bucket> | undefined;
}

/** Budget per scope. Tune here, not in the routes. */
const RULES = {
  /** Nina / FAB chat: every free message costs money on Groq. */
  chat: { limit: 30, windowMs: 5 * 60 * 1000 },
  /** Booking creation: each attempt can occupy a calendar slot. */
  booking: { limit: 10, windowMs: 60 * 60 * 1000 },
  /** Coming Soon password / Google unlock attempts. */
  comingSoonUnlock: { limit: 10, windowMs: 15 * 60 * 1000 },
} as const satisfies Record<string, Rule>;

export type RateLimitScope = keyof typeof RULES;

const MAX_BUCKETS = 5000;
let warnedMissingIp = false;

function buckets(): Map<string, Bucket> {
  if (!globalThis._tarotRateLimitBuckets) {
    globalThis._tarotRateLimitBuckets = new Map();
  }
  return globalThis._tarotRateLimitBuckets;
}

/** Drop expired buckets; cap the map so memory cannot grow forever. */
function prune(store: Map<string, Bucket>, now: number): void {
  for (const [key, bucket] of store) {
    if (bucket.resetAt <= now) store.delete(key);
  }
  // Map keeps insertion order: drop the oldest entries first.
  let excess = store.size - MAX_BUCKETS;
  for (const key of store.keys()) {
    if (excess <= 0) break;
    store.delete(key);
    excess -= 1;
  }
}

/**
 * Client IP from proxy headers. Vercel sets `x-forwarded-for`.
 * Returns '' when no address is available (the caller then skips the limit).
 */
export function clientIpFromHeaders(
  headers: Record<string, string | string[] | undefined> | undefined
): string {
  if (!headers) return '';

  const read = (name: string): string => {
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== name) continue;
      const raw = Array.isArray(value) ? value[0] : value;
      return (raw || '').trim();
    }
    return '';
  };

  // "client, proxy1, proxy2" → the first hop is the client.
  const first = read('x-forwarded-for').split(',')[0]?.trim() || '';
  if (first) return first;

  return read('x-real-ip') || read('cf-connecting-ip') || '';
}

/**
 * Count one request for `scope` + `key`.
 * Returns `{ ok: false, retryAfterSec }` when the window budget is used up.
 */
export function checkRateLimit(params: {
  scope: RateLimitScope;
  key: string;
}): { ok: true } | { ok: false; retryAfterSec: number } {
  const key = (params.key || '').trim();

  // No client key → skip the limit instead of blocking everybody at once.
  if (!key) {
    if (!warnedMissingIp) {
      warnedMissingIp = true;
      console.warn(
        '[rate-limit] client IP missing; rate limit skipped for this request'
      );
    }
    return { ok: true };
  }

  const rule: Rule = RULES[params.scope];
  const store = buckets();
  const now = Date.now();
  const bucketKey = `${params.scope}:${key}`;
  const existing = store.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    if (store.size >= MAX_BUCKETS) prune(store, now);
    store.set(bucketKey, { count: 1, resetAt: now + rule.windowMs });
    return { ok: true };
  }

  if (existing.count >= rule.limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { ok: true };
}

/** Body for a 429 response — same shape as the other API errors. */
export function rateLimitBody(retryAfterSec: number): Record<string, unknown> {
  return {
    error: 'Troppe richieste in poco tempo. Attendi qualche minuto e riprova.',
    code: 'RATE_LIMITED',
    retryAfterSec,
  };
}

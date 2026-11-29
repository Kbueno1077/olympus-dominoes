/**
 * Fixed-window counter kept in the lambda's memory. Each Vercel instance has
 * its own counts, so this is best-effort burst protection, not a global quota.
 */
type Window = { count: number; resetAt: number };

type RateLimitStore = Map<string, Window>;

const PRUNE_AT_SIZE = 5_000;

function store(): RateLimitStore {
  const g = globalThis as typeof globalThis & {
    __olympusAblyRateLimit?: RateLimitStore;
  };
  if (!g.__olympusAblyRateLimit) g.__olympusAblyRateLimit = new Map();
  return g.__olympusAblyRateLimit;
}

function prune(windows: RateLimitStore, now: number): void {
  for (const [key, w] of windows) {
    if (w.resetAt <= now) windows.delete(key);
  }
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function takeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  const windows = store();
  if (windows.size >= PRUNE_AT_SIZE) prune(windows, now);
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1 };
  }
  if (current.count >= limit) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { ok: true, remaining: limit - current.count };
}

/** Test helper: forget every window. */
export function resetRateLimitForTests(): void {
  store().clear();
}

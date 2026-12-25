// Token bucket. The caller keeps the bucket; this only does the arithmetic.

export interface Bucket {
  tokens: number; // may be fractional while refilling
  at: number; // when `tokens` was last worked out, ms
}

export interface BucketConfig {
  capacity: number;
  /** Time for an EMPTY bucket to fill completely: 40 calls per 10 minutes is { capacity: 40, refillMs: 600_000 }. */
  refillMs: number;
}

export function takeToken(
  bucket: Bucket | undefined,
  now: number,
  { capacity, refillMs }: BucketConfig,
): { ok: boolean; bucket: Bucket } {
  const before = bucket ?? { tokens: capacity, at: now };
  const elapsed = Math.max(0, now - before.at);
  const tokens = Math.min(capacity, before.tokens + (elapsed * capacity) / refillMs);
  const ok = tokens >= 1;
  // Never move `at` backwards, or the same stretch of time would be paid out twice.
  return { ok, bucket: { tokens: ok ? tokens - 1 : tokens, at: Math.max(now, before.at) } };
}

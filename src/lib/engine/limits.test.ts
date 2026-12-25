import { describe, expect, it } from "vitest";
import { takeToken, type Bucket } from "./limits";

const rule = { capacity: 3, refillMs: 3000 };

describe("takeToken", () => {
  it("allows a burst up to capacity, then refills one token at a time", () => {
    let bucket: Bucket | undefined;
    const take = (now: number) => {
      const r = takeToken(bucket, now, rule);
      bucket = r.bucket;
      return r.ok;
    };
    expect([take(0), take(0), take(0), take(0)]).toEqual([true, true, true, false]);
    expect(take(500)).toBe(false);
    expect(take(1000)).toBe(true);
    expect(take(1000)).toBe(false);
  });
  it("never holds more than capacity, and ignores a clock that goes back", () => {
    expect(takeToken({ tokens: 0, at: 0 }, 1_000_000, rule).bucket.tokens).toBe(2);
    expect(takeToken({ tokens: 0, at: 5000 }, 0, rule)).toEqual({ ok: false, bucket: { tokens: 0, at: 5000 } });
  });
  it("does not change the bucket it was given", () => {
    const before = { tokens: 2, at: 0 };
    takeToken(before, 0, rule);
    expect(before).toEqual({ tokens: 2, at: 0 });
  });
});

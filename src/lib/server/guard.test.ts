import { describe, expect, it } from "vitest";
import type { Bucket } from "../engine/limits";
import { CALLER_LIMITS, callerId, DAILY_CAPS, dailyCapLeft, dayKey, guard } from "./guard";
import { memoryStore } from "./store";

const NOW = Date.UTC(2026, 11, 25, 10, 0, 0);

describe("callerId", () => {
  it("prefers Vercel's own header, then x-real-ip, then the first forwarded hop", () => {
    const all = { "x-vercel-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3, 4.4.4.4" };
    expect(callerId(new Headers(all))).toBe("1.1.1.1");
    expect(callerId(new Headers({ "x-real-ip": "2.2.2.2", "x-forwarded-for": "3.3.3.3" }))).toBe("2.2.2.2");
    expect(callerId(new Headers({ "x-forwarded-for": " 3.3.3.3 , 4.4.4.4" }))).toBe("3.3.3.3");
  });
  it("skips empty headers and falls back to local", () => {
    expect(callerId(new Headers({ "x-vercel-forwarded-for": " ", "x-real-ip": "2.2.2.2" }))).toBe("2.2.2.2");
    expect(callerId(new Headers())).toBe("local");
  });
});

describe("guard", () => {
  it("stops one caller at the limit, not the others, and lets them back in later", async () => {
    const store = memoryStore();
    const buckets = new Map<string, Bucket>();
    const ask = (ip: string, now = NOW) => guard("lesson", new Headers({ "x-real-ip": ip }), store, now, buckets);
    for (let i = 0; i < CALLER_LIMITS.lesson.capacity; i++) expect(await ask("a")).toBeNull();
    expect(await ask("a")).toMatchObject({ ok: false, code: "rate_limited" });
    expect(await ask("b")).toBeNull();
    expect(await ask("a", NOW + CALLER_LIMITS.lesson.refillMs)).toBeNull();
  });

  it("stops everyone at the daily cap until the next day", async () => {
    const store = memoryStore();
    for (let i = 0; i < DAILY_CAPS.lesson; i++) await store.bumpCounter("lesson", dayKey(NOW));
    expect(await guard("lesson", new Headers(), store, NOW, new Map())).toMatchObject({ code: "daily_cap" });
    expect(await guard("lesson", new Headers(), store, NOW + 86_400_000, new Map())).toBeNull();
  });

  it("counts what is left of the listen cap", async () => {
    const store = memoryStore();
    await guard("listen", new Headers(), store, NOW, new Map());
    expect(await dailyCapLeft(store, NOW)).toBe(DAILY_CAPS.listen - 1);
  });
});

it("a day starts at midnight in Vietnam", () => {
  expect(dayKey(Date.UTC(2026, 11, 25, 16, 59))).toBe("2026-12-25");
  expect(dayKey(Date.UTC(2026, 11, 25, 17, 0))).toBe("2026-12-26");
});

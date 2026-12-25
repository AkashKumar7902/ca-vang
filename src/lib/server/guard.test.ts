import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bucket } from "../engine/limits";
import { CALLER_LIMITS, callerId, DAILY_CAPS, dailyCap, dailyCapLeft, dayKey, guard } from "./guard";
import { memoryStore } from "./store";

const NOW = Date.UTC(2026, 11, 25, 10, 0, 0);
afterEach(() => vi.unstubAllEnvs());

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

  it("counts live readings, re-reads and lessons apart", async () => {
    vi.stubEnv("CAVANG_CAP_LIVE", "3");
    vi.stubEnv("CAVANG_CAP_AUDIT", "1");
    vi.stubEnv("CAVANG_CAP_LESSON", "1");
    const store = memoryStore();
    const ask = (kind: "live" | "audit" | "lesson") => guard(kind, new Headers(), store, NOW, new Map());
    expect(await ask("audit")).toBeNull();
    expect(await ask("audit")).toMatchObject({ code: "daily_cap" });
    expect(await ask("lesson")).toBeNull();
    expect(await ask("lesson")).toMatchObject({ code: "daily_cap" });
    expect(await dailyCapLeft(store, NOW)).toBe(3); // only live readings use it up
    for (let left = 2; left >= 0; left--) {
      expect(await ask("live")).toBeNull();
      expect(await dailyCapLeft(store, NOW)).toBe(left);
    }
    expect(await ask("live")).toMatchObject({ code: "daily_cap" });
    expect(await store.readCounter("live", dayKey(NOW))).toBe(3); // a refused call is not counted
  });

  it("holds the cap when calls arrive at the same moment", async () => {
    vi.stubEnv("CAVANG_CAP_LIVE", "2");
    const store = memoryStore();
    const answers = await Promise.all([1, 2, 3, 4].map(() => guard("live", new Headers(), store, NOW, new Map())));
    expect(answers.filter((a) => a === null)).toHaveLength(2);
  });

  it("gives one address 300 listen calls, live and re-read together, apart from lessons", async () => {
    const store = memoryStore();
    const buckets = new Map<string, Bucket>();
    const ask = (kind: "live" | "audit" | "lesson") => guard(kind, new Headers(), store, NOW, buckets);
    for (let i = 0; i < 299; i++) expect(await ask("live")).toBeNull();
    expect(await ask("audit")).toBeNull();
    expect(await ask("live")).toMatchObject({ code: "rate_limited" });
    expect(await ask("audit")).toMatchObject({ code: "rate_limited" });
    expect(await ask("lesson")).toBeNull();
  });

  it("gives one address 120 reports, and does not take them from the listen calls", async () => {
    const store = memoryStore();
    const buckets = new Map<string, Bucket>();
    const ask = (kind: "live" | "report") => guard(kind, new Headers(), store, NOW, buckets);
    for (let i = 0; i < 120; i++) expect(await ask("report")).toBeNull();
    expect(await ask("report")).toMatchObject({ code: "rate_limited" });
    expect(await ask("live")).toBeNull();
    vi.stubEnv("CAVANG_CAP_REPORT", "120");
    expect(await guard("report", new Headers({ "x-real-ip": "b" }), store, NOW, buckets)).toMatchObject({ code: "daily_cap" });
  });

  it("gives one address 90 lookups, with no daily cap and without the store", async () => {
    const fail = () => {
      throw new Error("the store must not be asked");
    };
    const store = { ...memoryStore(), readCounter: fail, bumpCounter: fail };
    const buckets = new Map<string, Bucket>();
    const ask = (ip: string) => guard("lookup", new Headers({ "x-real-ip": ip }), store, NOW, buckets);
    for (let i = 0; i < 90; i++) expect(await ask("a")).toBeNull();
    expect(await ask("a")).toMatchObject({ code: "rate_limited" });
    expect(await ask("b")).toBeNull();
  });

  it("0 switches one kind off and leaves the others", async () => {
    vi.stubEnv("CAVANG_CAP_AUDIT", "0");
    const store = memoryStore();
    expect(await guard("audit", new Headers(), store, NOW, new Map())).toMatchObject({ code: "daily_cap" });
    expect(await guard("live", new Headers(), store, NOW, new Map())).toBeNull();
  });
});

describe("dailyCap", () => {
  it("has the agreed defaults", () => {
    for (const name of ["LIVE", "AUDIT", "LESSON", "REPORT"]) vi.stubEnv(`CAVANG_CAP_${name}`, undefined);
    expect([dailyCap("live"), dailyCap("audit"), dailyCap("lesson"), dailyCap("report")]).toEqual([3000, 250, 40, 150]);
  });
  it("takes a number from the environment and ignores anything else", () => {
    vi.stubEnv("CAVANG_CAP_LIVE", " 12 ");
    expect(dailyCap("live")).toBe(12);
    for (const bad of ["", "many", "-1", "1.5", "1e3"]) {
      vi.stubEnv("CAVANG_CAP_LIVE", bad);
      expect(dailyCap("live")).toBe(DAILY_CAPS.live);
    }
  });
});

it("a day starts at midnight in Vietnam", () => {
  expect(dayKey(Date.UTC(2026, 11, 25, 16, 59))).toBe("2026-12-25");
  expect(dayKey(Date.UTC(2026, 11, 25, 17, 0))).toBe("2026-12-26");
});

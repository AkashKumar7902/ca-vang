import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as Call from "../../../lib/model/call";
import { GET, POST } from "./route";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));
vi.mock("next/server", () => ({ connection: async () => undefined }));

let caller = 0;
const good = { lang: "vi", said: [{ text: "Đèn vàng thì chạy lẹ qua", via: "typed", lead: 0 }], waived: [] };
const send = async (body: unknown, from = `drive-${++caller}`) => {
  const res = await POST(new Request("http://x.test/api/drive", { method: "POST", headers: { "x-real-ip": from }, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const hears = async () => (await (await GET()).json()).hears;

beforeEach(() => {
  vi.stubEnv("CAVANG_STORE", "memory");
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  // Each test has a day of its own, so one does not spend another's allowance.
  vi.useFakeTimers({ now: Date.UTC(2027, 0, 1 + caller), toFake: ["Date"] });
  callModel.mockReset().mockImplementation(async (route: string) => ({
    ok: true,
    ms: 1,
    output:
      route === "drive-pick"
        ? { picks: [{ n: 0, ending: "go_through" }] }
        : { claims: [{ point_id: "k1", verdict: "taught_wrong", quote: "chạy lẹ qua", fish_believes: "Đèn vàng thì chạy lẹ qua" }] },
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("answers with one ride for each junction and nothing the models wrote", async () => {
  const { status, body } = await send(good);
  expect(status).toBe(200);
  expect(Object.keys(body).sort()).toEqual(["ms", "note", "ok", "rides"]);
  expect(Object.keys(body.rides)).toHaveLength(6);
  expect(body.rides.amber).toEqual({ scene: "amber", ending: "amber.go_through", outcome: "fine", quote: "chạy lẹ qua", sentence: 0, ask: null });
});

it.each([
  ["no sentence", { ...good, said: [] }, 400, "bad_request"],
  ["an unknown question", { ...good, waived: ["x"] }, 400, "bad_request"],
  ["a lead longer than the sentence", { ...good, said: [{ text: "a", via: "typed", lead: 5 }] }, 400, "bad_request"],
  ["a sentence over 300 letters", { ...good, said: [{ text: "a".repeat(301), via: "typed", lead: 0 }] }, 413, "too_long"],
  ["25 sentences", { ...good, said: Array(25).fill(good.said[0]) }, 413, "too_long"],
])("refuses %s without a call", async (_, body, status, code) => {
  expect(await send(body)).toMatchObject({ status, body: { ok: false, code } });
  expect(callModel).not.toHaveBeenCalled();
});

describe("the day's allowance", () => {
  it("one sentence counts twice, and the screen is told when none is left", async () => {
    vi.stubEnv("CAVANG_CAP_AUDIT", "3");
    expect(await hears()).toBe(true);
    expect((await send(good)).status).toBe(200);
    expect(await hears()).toBe(false); // one call left is not enough for a sentence
    expect(await send(good)).toMatchObject({ status: 429, body: { code: "daily_cap" } });
  });
  it("without a key nothing is heard", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await hears()).toBe(false);
    expect(await send(good)).toMatchObject({ status: 503, body: { code: "no_key" } });
  });
});

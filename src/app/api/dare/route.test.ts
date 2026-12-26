import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type * as Call from "../../../lib/model/call";
import { dayKey } from "../../../lib/server/guard";
import { getStore } from "../../../lib/server/store";
import { GET, POST } from "./route";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));
vi.mock("next/server", () => ({ connection: async () => {} }));

const text = "A plant eats soil";
let caller = 0;
const send = async (body: object = { lessonId: "PLANT-1002", text }) => {
  const headers = { "x-real-ip": `dare-${++caller}` };
  const res = await POST(new Request("http://x.test/api/dare", { method: "POST", headers, body: JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
};
const wrong = (quote: string) => [{ point_id: "k1", verdict: "taught_wrong", quote, fish_believes: "I believe a plant eats soil." }];
/** What each of the two readings answers. */
const model = (claims: object[], kind = "other") =>
  callModel.mockImplementation(async (route: string) => ({
    ok: true, ms: 5, output: route === "listen-audit" ? { claims } : { heard: [{ id: "u1", kind, about: "", claims: [] }] },
  }));
const counted = async (kind: "audit" | "live") => getStore().readCounter(kind, dayKey(Date.now()));

beforeEach(() => {
  vi.stubEnv("CAVANG_STORE", "memory");
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  callModel.mockReset();
  model(wrong(text));
});
afterEach(() => vi.unstubAllEnvs());

it("reads the sentence twice at once, counts both, and marks from the re-read alone", async () => {
  const before = [await counted("audit"), await counted("live")];
  const { status, body } = await send();
  expect([status, body.sort]).toEqual([200, null]);
  expect(body.claims).toMatchObject([{ pointId: "k1", verdict: "wrong", quote: text }]);
  expect(callModel.mock.calls.map((c) => c[0]).sort()).toEqual(["listen-audit", "listen-live"]);
  expect([await counted("audit"), await counted("live")]).toEqual(before.map((n) => n + 1));
});

it("keeps no claim whose words were not typed, and then says how the sentence was sorted", async () => {
  model(wrong("A plant eats sand"), "orders");
  expect((await send()).body).toMatchObject({ claims: [], sort: "orders" });
});

it("a failed sort costs only the line; a failed re-read is an error, whatever the sort", async () => {
  callModel.mockImplementation(async (route: string) => (route === "listen-audit" ? { ok: true, ms: 5, output: { claims: [] } } : { ok: false, code: "model_failed", message: "" }));
  expect((await send()).body).toMatchObject({ ok: true, claims: [], sort: null });
  callModel.mockResolvedValue({ ok: false, code: "model_failed", message: "" });
  expect(await send()).toMatchObject({ status: 502, body: { ok: false, code: "model_failed" } });
});

it("without a key says so before anything is counted, and hears nothing", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  const before = await counted("audit");
  expect((await send()).body.code).toBe("no_key");
  expect(await counted("audit")).toBe(before);
  expect(await (await GET()).json()).toEqual({ ok: true, hears: false });
});

it("stops when the day's re-reads are used up, and says so before the field is offered", async () => {
  expect(await (await GET()).json()).toEqual({ ok: true, hears: true });
  vi.stubEnv("CAVANG_CAP_AUDIT", "0");
  expect(await (await GET()).json()).toEqual({ ok: true, hears: false });
  expect((await send()).body.code).toBe("daily_cap");
  expect(callModel).not.toHaveBeenCalled();
});

it.each([
  ["an empty sentence", { lessonId: "PLANT-1002", text: "  " }, "bad_request"],
  ["a very long one", { lessonId: "PLANT-1002", text: "a".repeat(201) }, "bad_request"],
  ["a lesson that is not built in", { lessonId: "NONE-0000", text }, "not_found"],
])("refuses %s", async (_, body, code) => {
  expect((await send(body)).body.code).toBe(code);
  expect(callModel).not.toHaveBeenCalled();
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as Call from "../model/call";
import { auditPrompt } from "../model/prompts";
import { DRIVE } from "../samples/drive";
import { ENDING_MEANINGS, PICK_PROMPT } from "./picker";
import { READ_LIMIT_MS, readDrive } from "./read";
import { PICKS, ROUTE, SCENES, type DriveRequest, type Said } from "./types";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));

const typed = (text: string): Said => ({ text, via: "typed", lead: 0 });
const visit = (...said: (string | Said)[]): DriveRequest => ({ lang: "vi", said: said.map((s) => (typeof s === "string" ? typed(s) : s)), waived: [] });
const claim = (point_id: string, verdict: "taught_right" | "taught_wrong", quote: string) => ({ point_id, verdict, quote, fish_believes: quote });
const answers = (claims: object[], picks: string[]) =>
  callModel
    .mockResolvedValueOnce({ ok: true, ms: 1, output: { claims } })
    .mockResolvedValueOnce({ ok: true, ms: 1, output: { picks: picks.map((ending, n) => ({ n, ending })) } });

beforeEach(() => callModel.mockReset());
afterEach(() => vi.unstubAllEnvs());

it("drives a wrong rule, with the learner's words", async () => {
  answers([claim("k1", "taught_wrong", "Đèn vàng thì chạy lẹ qua")], ["go_through"]);
  const r = await readDrive(visit("Đèn vàng thì chạy lẹ qua."));
  expect(r).toMatchObject({ ok: true, note: null, rides: { amber: { outcome: "fine", ending: "amber.go_through", quote: "chạy lẹ qua", sentence: 0 }, crossing: { outcome: "untaught" } } });
});

it("reads with the tested prompt, and never shows the picking model the rule", async () => {
  answers([claim("k4", "taught_wrong", "nhường xe bên phải")], ["yield_right"]);
  await readDrive(visit("Vào vòng xoay thì nhường xe bên phải"));
  const [first, second] = callModel.mock.calls;
  expect(first[3]).toBe(auditPrompt("Cá Vàng", "vi"));
  expect(second[0]).toBe("drive-pick");
  expect(second[1]).toMatchObject({ model: "claude-opus-5-6", effort: "low" });
  const sent = `${second[3]}${second[4]}`;
  for (const k of DRIVE.keyPoints) for (const rule of [k.text, k.sourceQuote]) expect(sent).not.toContain(rule);
  expect(sent).not.toMatch(/taught_|verdict/);
  expect(JSON.parse(second[4]).items).toEqual([
    { n: 0, situation: DRIVE.keyPoints[3].question, sentence: "Vào vòng xoay thì nhường xe bên phải", words: "nhường xe bên phải", choose_from: ["yield_left", "yield_right", "go_in"] },
  ]);
});

it("the endings and instructions are the tested ones", async () => {
  for (const scene of ROUTE) expect(Object.keys(ENDING_MEANINGS[SCENES[scene].point])).toEqual([...PICKS[scene]]);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(PICK_PROMPT + JSON.stringify(ENDING_MEANINGS))));
  // If this fails the prompt was changed: run scripts/eval-drive.mts on every file before putting the new number here.
  expect(Buffer.from(digest).toString("hex").slice(0, 16)).toBe("d5e90d3be386bed6");
});

it("does not ask the second model when nothing was taught", async () => {
  callModel.mockResolvedValueOnce({ ok: true, ms: 1, output: { claims: [] } });
  const r = await readDrive(visit("Trời nóng quá"));
  expect(r).toMatchObject({ ok: true, note: "off_topic" });
  expect(callModel).toHaveBeenCalledTimes(1);
});

it("one sentence can teach two junctions; overtaking teaches none", async () => {
  answers([claim("k4", "taught_right", "Vòng xoay thì nhường bên trái"), claim("k3", "taught_wrong", "ngã tư thường thì cũng nhường bên trái"), claim("k6", "taught_right", "không được vượt")], ["yield_left", "yield_left"]);
  const r = await readDrive(visit("Vòng xoay thì nhường bên trái, còn ngã tư thường thì cũng nhường bên trái, không được vượt"));
  // The items go in route order, so the first pick is the crossroads'.
  expect(r).toMatchObject({ rides: { crossroads: { outcome: "fine", ending: "crossroads.yield_left" }, roundabout: { outcome: "pass" } } });
});

it("a quote the learner never said, or a pick that is not on the list, drives nothing", async () => {
  answers([claim("k1", "taught_right", "dừng trước vạch dừng")], ["stop_before_line"]);
  expect(await readDrive(visit("Đèn vàng thì sao cũng được"))).toMatchObject({ rides: { amber: { outcome: "untaught" } } });
  callModel.mockReset();
  answers([claim("k1", "taught_right", "Đèn vàng thì dừng trước vạch")], ["wait"]);
  expect(await readDrive(visit("Đèn vàng thì dừng trước vạch"))).toMatchObject({ rides: { amber: { outcome: "ask", ask: "unclear" } } });
});

it("an answer read with its opener quotes only the learner", async () => {
  const lead = "Đèn đỏ mà rẽ phải thì ";
  answers([claim("k2", "taught_right", "Đèn đỏ mà rẽ phải thì cũng phải chờ")], ["wait"]);
  const said: Said[] = [typed("Đèn đỏ thì phải dừng lại"), { text: `${lead}cũng phải chờ`, via: "spoken", lead: lead.length }];
  expect(await readDrive({ lang: "vi", said, waived: ["red_turn"] })).toMatchObject({ rides: { red_right: { outcome: "pass", quote: "cũng phải chờ", sentence: 1 } } });
});

it("refuses what is too long or empty without a call", async () => {
  expect(await readDrive(visit(...Array(25).fill("a b")))).toMatchObject({ ok: false, code: "too_long" });
  expect(await readDrive(visit("a".repeat(301)))).toMatchObject({ code: "too_long" });
  expect(await readDrive(visit())).toMatchObject({ code: "bad_request" });
  expect(await readDrive(visit({ text: "Đèn đỏ thì ", via: "spoken", lead: 11 }))).toMatchObject({ code: "bad_request" });
  expect(callModel).not.toHaveBeenCalled();
});

it("a failed or forbidden reading is a failure, never half a result", async () => {
  callModel.mockResolvedValueOnce({ ok: true, ms: 1, output: { claims: [claim("k1", "taught_wrong", "chạy lẹ qua")] } }).mockResolvedValueOnce({ ok: false, code: "model_failed", message: "" });
  expect(await readDrive(visit("Đèn vàng thì chạy lẹ qua"))).toMatchObject({ ok: false, code: "model_failed" });
  callModel.mockReset().mockResolvedValue({ ok: true, ms: 1, output: { claims: [claim("k1", "taught_wrong", "chạy lẹ qua")] } });
  let calls = 0;
  const mayCall = async () => (++calls > 1 ? ({ ok: false, code: "daily_cap", message: "" } as const) : null);
  expect(await readDrive(visit("Đèn vàng thì chạy lẹ qua"), { mayCall })).toMatchObject({ ok: false, code: "daily_cap" });
  expect(callModel).toHaveBeenCalledTimes(1);
});

describe("nine seconds and no more", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const slow = (ms: number, output: object) => () => new Promise((done) => setTimeout(() => done({ ok: true, ms, output }), ms));
  const wrong = { claims: [claim("k1", "taught_wrong", "chạy lẹ qua")] };
  /** The answer, and how long it took. */
  const timed = async () => {
    const from = performance.now();
    let took = 0;
    const answer = readDrive(visit("Đèn vàng thì chạy lẹ qua")).then((r) => ((took = performance.now() - from), r));
    await vi.advanceTimersByTimeAsync(60_000);
    return { answer: await answer, took };
  };

  it("a slow first reading fails on time and no second one is paid for", async () => {
    expect(READ_LIMIT_MS).toBe(9_000);
    callModel.mockImplementationOnce(slow(12_000, wrong));
    const { answer, took } = await timed();
    expect(answer).toMatchObject({ ok: false, code: "model_failed" });
    expect(took).toBe(9_000);
    expect(callModel).toHaveBeenCalledTimes(1);
  });
  it("the second reading gets only what the first left", async () => {
    callModel.mockImplementationOnce(slow(5_000, wrong)).mockImplementationOnce(slow(5_000, { picks: [{ n: 0, ending: "go_through" }] }));
    const { answer, took } = await timed();
    expect(answer).toMatchObject({ ok: false, code: "model_failed" });
    expect(took).toBe(9_000);
    expect(callModel.mock.calls[1][5]).toBeCloseTo(4_000, 0);
  });
  it("8.4 seconds, the slowest one measured, still drives", async () => {
    callModel.mockImplementationOnce(slow(5_000, wrong)).mockImplementationOnce(slow(3_400, { picks: [{ n: 0, ending: "go_through" }] }));
    expect((await timed()).answer).toMatchObject({ ok: true, rides: { amber: { outcome: "fine" } } });
  });
});

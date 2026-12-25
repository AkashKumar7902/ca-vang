import { beforeEach, expect, it, vi } from "vitest";
import { lesson, say } from "../engine/fixtures";
import type { ListenRequest, ListenResponse } from "../types";
import { listen } from "./listen";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("./call", () => ({ callModel }));

const claim = (point_id: string, quote: string, verdict = "taught_right") => ({
  point_id, quote, verdict, fish_believes: `Mình nghĩ ${quote}`,
});
function modelSays(claims: object[], text: string, mood = "confused") {
  callModel.mockResolvedValue({ ok: true, ms: 7, output: { claims, fish_reply: { mood, text, asks_about: "k2" } } });
}
const request = (change: Partial<ListenRequest> = {}): ListenRequest => ({
  lesson,
  utterances: [say("u1", "nước bốc hơi á")],
  newUtteranceIds: ["u1"],
  believed: [],
  mode: "live",
  ...change,
});
const ask = async (change?: Partial<ListenRequest>) => (await listen(request(change), 1)) as ListenResponse;

beforeEach(() => callModel.mockReset());

it("passes on a line made of the child's words, untouched", async () => {
  modelSays([], "Nước bốc hơi rồi sao hả bạn?");
  const { reply, counts } = await ask();
  expect(reply).toEqual({ mood: "confused", text: "Nước bốc hơi rồi sao hả bạn?", asksAbout: "k2" });
  expect(counts).toEqual({ model: "claude-haiku-5-5", ms: 7, proposed: 0, kept: 0, thrownOut: {}, lineReplaced: false });
});

it("replaces a leaking line, says so, and picks the stand-in by the whole session's count", async () => {
  modelSays([], "Hơi nước gặp lạnh thì sao?");
  const { reply, counts } = await ask();
  expect(reply).toEqual({ mood: "curious", text: "Rồi sao nữa bạn?", asksAbout: null, replaced: true });
  expect(counts).toMatchObject({ lineReplaced: true, lineRefusedFor: "unsaid_word" });
  expect((await ask({ sentenceCount: 14 })).reply?.text).toBe("Còn gì nữa không bạn?");
});

it("is glad when nothing is left to teach, and does not tell a wrong idea from a right one", async () => {
  modelSays([claim("k1", "nước bốc hơi")], "Mây nặng thì sao?");
  for (const verdict of ["right", "wrong"] as const) {
    const { reply } = await ask({ believed: [{ pointId: "k2", verdict }, { pointId: "k3", verdict: "right" }] });
    expect(reply).toMatchObject({ mood: "delighted", text: "Mình ghi hết vô vở rồi nè!" });
  }
});

it("counts what the model proposed, in both modes, and strips the openings of the kept beliefs", async () => {
  const claims = [claim("k1", "nước bốc"), claim("k1", "nước bốc hơi"), claim("k2", "không hề nói"), claim("k9", "bốc hơi")];
  modelSays(claims, "Rồi sao?");
  for (const mode of ["live", "audit"] as const) {
    const { claims: kept, counts } = await ask({ mode });
    expect(kept.map((c) => c.fishBelieves)).toEqual(["Nước bốc hơi"]);
    expect(counts).toMatchObject({
      proposed: 4, kept: 1, lineReplaced: false,
      thrownOut: { repeated: 1, quote_not_found: 1, unknown_point: 1 },
    });
  }
});

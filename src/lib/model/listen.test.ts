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

it("never passes on the model's line or its mood, and says code wrote this one", async () => {
  modelSays([claim("k1", "nước bốc hơi")], "Hơi nước gặp lạnh thì sao?");
  const { reply, counts } = await ask();
  expect(reply).toEqual({ mood: "delighted", text: "«nước bốc hơi». Mình ghi vô vở rồi nè! Rồi sao nữa bạn?", asksAbout: null, replaced: true });
  expect(counts).toEqual({ model: "claude-haiku-5-5", ms: 7, proposed: 1, kept: 1, thrownOut: {}, lineReplaced: true });
});

it("picks the line by the whole session's count, and answers when the model says nothing", async () => {
  modelSays([], "");
  expect((await ask()).reply?.text).toBe("Câu đó mình chưa ghi được gì hết á. Bạn giảng lại cho mình nha?");
  expect((await ask({ sentenceCount: 14 })).reply?.text).toBe("Mình nghe mà chưa hiểu. Bạn nói kĩ hơn chút được không?");
});

it("does not show the model the sentence behind a belief", async () => {
  modelSays([], "");
  const { reply } = await ask({ believed: [{ pointId: "k1", verdict: "right", said: "nước bốc hơi" }] });
  expect(reply?.text).toContain("ghi rồi");
  expect(JSON.parse(callModel.mock.lastCall![4]).goldfish_believes).toEqual([{ point_id: "k1", taught: "right" }]);
});

it("counts what the model proposed, in both modes, and strips the openings of the kept beliefs", async () => {
  const claims = [claim("k1", "nước bốc"), claim("k1", "nước bốc hơi"), claim("k2", "không hề nói"), claim("k9", "bốc hơi")];
  modelSays(claims, "Rồi sao?");
  for (const mode of ["live", "audit"] as const) {
    const { claims: kept, counts } = await ask({ mode });
    expect(kept.map((c) => c.fishBelieves)).toEqual(["Nước bốc hơi"]);
    expect(counts).toMatchObject({
      proposed: 4, kept: 1, lineReplaced: mode === "live",
      thrownOut: { repeated: 1, quote_not_found: 1, unknown_point: 1 },
    });
  }
});

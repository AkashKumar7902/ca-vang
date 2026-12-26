import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { beliefs } from "../engine/claims";
import { sampleLesson } from "../samples/lessons";
import type { Claim } from "../types";
import { carry, takeCarried, withCarried, type Carried } from "./carry";

const lesson = sampleLesson("NUOC-1001")!;
const text = "Mây là bông gòn";
const claim: Claim = { pointId: "k2", verdict: "wrong", quote: text, fishBelieves: "Mây là bông gòn.", utteranceId: "u1", speakerId: "me", speakerName: "", at: 0, source: "audit" };
const carried: Carried = { lessonId: lesson.id, text, claims: [claim] };
const land = (saved: Parameters<typeof withCarried>[0], c = carried) => withCarried(saved, c, lesson, "Bạn", "s1", 5);

beforeEach(() => {
  const held = new Map<string, string>();
  const sessionStorage = { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => void held.set(k, v), removeItem: (k: string) => void held.delete(k) };
  vi.stubGlobal("window", { sessionStorage });
});
afterEach(() => vi.unstubAllGlobals());

it("is handed over once, and only to its own lesson", () => {
  carry(carried);
  expect(takeCarried("PLANT-1002")).toBeNull();
  expect(takeCarried(lesson.id)).toEqual(carried);
  expect(takeCarried(lesson.id)).toBeNull();
});

it("stands on the board, in the notebook and in the bubble as if it had been typed there", () => {
  const { session, pending, quiz } = land(null);
  expect(session.utterances).toMatchObject([{ id: "u1", text, speakerName: "Bạn", via: "typed" }]);
  expect(beliefs(session).get("k2")).toMatchObject({ fishBelieves: "Mây là bông gòn.", utteranceId: "u1", speakerName: "Bạn" });
  expect(session.replies.at(-1)?.reply.text).toBe(`«${text}». Mình ghi vô vở rồi nè! Rồi sao nữa bạn?`);
  expect([pending, quiz]).toEqual([[], null]);
});

it("goes on with a lesson in progress, is not added twice in a row, and leaves a marked paper behind", () => {
  const first = land(null);
  expect(land(first)).toBe(first);
  const smoke = "mây là khói bếp";
  const second = land(first, { ...carried, text: smoke, claims: [{ ...claim, quote: smoke, fishBelieves: "Mây là khói bếp." }] });
  expect(second.session.utterances.map((u) => [u.id, u.text])).toEqual([["u1", text], ["u2", smoke]]);
  expect(beliefs(second.session).get("k2")?.utteranceId).toBe("u2");
  const marked = { ...first, quiz: { rows: [], right: 0, wrong: 0, unknown: 0, total: 0 } };
  expect(land(marked, { ...carried, text: smoke, claims: [] }).session.utterances.map((u) => u.text)).toEqual([smoke]);
});

it("brings no line whose quoted words are not in the sentence", () => {
  const { session } = land(null, { ...carried, claims: [{ ...claim, quote: "mây là hạt nước", verdict: "right" }, { ...claim, pointId: "k99" }] });
  expect(session.claims).toEqual([]);
});

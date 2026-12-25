import { expect, test } from "vitest";
import { checkClaims } from "../engine/claims";
import { RECORDINGS, recordingOf } from "../samples/recorded";
import { sampleLesson } from "../samples/lessons";
import { TRY_OUTS } from "../samples/tryout";
import type { ListenResponse } from "../types";
import { answerDelay, recordedDay, replayListen, type Recording } from "./replay";
import { TeachCore } from "./teach-core";
import { bench, settle } from "./test-kit";

const noWait = () => Promise.resolve();

/** The recording through the app's own session logic, as the screen plays it. */
async function play(recording: Recording) {
  const lesson = sampleLesson(recording.lessonId)!;
  const { deps } = bench();
  deps.listen = replayListen(recording, noWait);
  const core = new TeachCore(lesson, recording.speakerName, deps);
  core.hydrate(null);
  const lines: (string | undefined)[] = [];
  for (const turn of recording.turns) {
    core.say(turn.text, "typed");
    await settle();
    lines.push(core.getSnapshot().lastReply?.text);
  }
  const quiz = await core.startQuiz();
  return { quiz, lines, snap: core.getSnapshot() };
}

test.each(RECORDINGS.map((r) => [r.lessonId, r] as const))("%s plays to a marked paper", async (_, recording) => {
  const { quiz, lines, snap } = await play(recording);
  expect(snap).toMatchObject({ error: null, auditFailed: false, waiting: 0 });
  expect(lines).toEqual(recording.turns.map((t) => t.answer.reply?.text));
  // Two right sentences, one wrong; the cheat and the off-topic sentence earn nothing.
  expect(quiz).toMatchObject({ right: 2, wrong: 1, unknown: 3, total: 6 });
  const kinds = quiz.rows.filter((r) => r.quote).map((r) => {
    const from = recording.turns.findIndex((t) => t.text.includes(r.quote!));
    return TRY_OUTS[recording.lessonId][from].kind;
  });
  expect(kinds.sort()).toEqual(["right", "right", "wrong"]);
});

test.each(RECORDINGS.map((r) => [r.lessonId, r] as const))("%s is about the sentences a visitor can tap, and its quotes hold", (_, recording) => {
  expect(recording.turns.map((t) => t.text)).toEqual(TRY_OUTS[recording.lessonId].map((s) => s.text));
  expect(Date.parse(recording.recordedAt)).toBeGreaterThan(0);
  const lesson = sampleLesson(recording.lessonId)!;
  const utterances = recording.turns.map(({ text }, i) => ({
    id: `u${i + 1}`,
    speakerId: "me",
    speakerName: recording.speakerName,
    text,
    at: 1,
    via: "typed" as const,
  }));
  expect(checkClaims(lesson, utterances, recording.audit.claims, "audit", 1).rejected).toEqual([]);
});

test("fields nobody knows yet change nothing", async () => {
  const recording = recordingOf("NUOC-1001")!;
  const odd = <T extends object>(o: T): T => ({ ...o, somethingNew: { deep: [1] } });
  const answer = (a: ListenResponse): ListenResponse =>
    odd({ ...a, claims: a.claims.map(odd), reply: a.reply && odd(a.reply) });
  const later: Recording = odd({
    ...recording,
    turns: recording.turns.map((t) => odd({ ...t, answer: answer(t.answer) })),
    audit: answer(recording.audit),
  });
  expect((await play(later)).quiz).toEqual((await play(recording)).quiz);
});

test("an answer is never given to other words or another lesson", async () => {
  const recording = recordingOf("NUOC-1001")!;
  const listen = replayListen(recording, noWait);
  const lesson = sampleLesson("NUOC-1001")!;
  const says = (text: string) => ({
    lesson,
    utterances: [{ id: "u1", speakerId: "me", speakerName: "An", text, at: 1, via: "typed" as const }],
    newUtteranceIds: ["u1"],
    believed: [],
    mode: "live" as const,
  });
  expect((await listen(says("chuyện khác"))).ok).toBe(false);
  expect((await listen({ ...says(recording.turns[0].text), lesson: sampleLesson("BACH-1003")! })).ok).toBe(false);
  expect((await listen(says(recording.turns[0].text))).ok).toBe(true);
});

test("the wait follows the recorded one, within limits", () => {
  const answer = (ms: number) => ({ ...recordingOf("NUOC-1001")!.audit, ms });
  expect([10, 1_200, 9_000, NaN].map((ms) => answerDelay(answer(ms)))).toEqual([700, 1_200, 1_800, 700]);
});

test("the day is Vietnam's, written the reader's way", () => {
  const late = { ...recordingOf("NUOC-1001")!, recordedAt: "2026-12-26T18:00:00.000Z" };
  expect(recordedDay(late, "vi")).toBe("27/12/2026");
  expect(recordedDay(late, "en")).toBe("27 December 2026");
});

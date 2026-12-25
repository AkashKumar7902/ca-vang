import { expect, test } from "vitest";
import { TeachCore } from "./teach-core";
import { bench, claim, deaf, heard, lesson, settle, twoPoints } from "./test-kit";

function begin(taught = lesson) {
  const b = bench();
  const core = new TeachCore(taught, "An", b.deps);
  core.hydrate(null);
  return { ...b, core, snap: core.getSnapshot };
}

test("voice waits for 1,200 ms of quiet and goes as one call", () => {
  const { core, clock, calls } = begin();
  core.say("một", "voice");
  clock.advance(1_000);
  core.say("hai", "voice");
  clock.advance(1_199);
  expect(calls).toHaveLength(0);
  clock.advance(1);
  expect(calls).toHaveLength(1);
  expect(calls[0].request).toMatchObject({ mode: "live", newUtteranceIds: ["u1", "u2"] });
});

test("typed text goes at once, with voice still waiting", () => {
  const { core, clock, calls } = begin();
  core.say("một", "voice");
  core.say("hai", "typed");
  expect(calls[0].request.newUtteranceIds).toEqual(["u1", "u2"]);
  clock.advance(5_000);
  expect(calls).toHaveLength(1);
});

test("words said during a call wait for the next one", async () => {
  const { core, clock, calls, snap } = begin();
  core.say("một", "typed");
  core.say("hai", "typed");
  core.say("ba", "voice");
  clock.advance(1_200);
  expect(calls).toHaveLength(1);
  await calls[0].answer(heard([claim("wrong")]));
  expect(calls).toHaveLength(2);
  expect(calls[1].request.newUtteranceIds).toEqual(["u2", "u3"]);
  expect(calls[1].request.utterances).toHaveLength(3);
  expect(calls[1].request.believed).toEqual([{ pointId: "k1", verdict: "wrong", said: "một", quote: "nước bay hơi" }]);
  expect(snap().session.replies[0].afterUtteranceId).toBe("u1");
});

test("a call that lands inside the debounce does not cut it short", async () => {
  const { core, clock, calls } = begin();
  core.say("một", "typed");
  core.say("hai", "voice");
  await calls[0].answer(heard());
  expect(calls).toHaveLength(1);
  clock.advance(1_200);
  expect(calls).toHaveLength(2);
});

test("a failed call adds no claims, keeps the words, and does not loop", async () => {
  const { core, clock, calls, snap } = begin();
  core.say("một", "typed");
  await calls[0].answer(deaf);
  expect(snap()).toMatchObject({ mood: "deaf", error: deaf, waiting: 1, lastReply: null });
  expect(snap().session.claims).toEqual([]);
  clock.advance(60_000);
  expect(calls).toHaveLength(1);
  core.say("hai", "typed");
  expect(calls[1].request.newUtteranceIds).toEqual(["u1", "u2"]);
  await calls[1].answer(heard());
  expect(snap()).toMatchObject({ mood: "curious", error: null, waiting: 0 });
});

test("retry sends the queue again, and a throwing fetch counts as a failure", async () => {
  const { core, calls, deps, snap } = begin();
  const listen = deps.listen;
  deps.listen = () => Promise.reject(new Error("boom"));
  core.say("một", "typed");
  await settle();
  expect(snap().error?.message).toBe("boom");
  deps.listen = listen;
  core.retry();
  expect(calls[0].request.newUtteranceIds).toEqual(["u1"]);
});

test("mood: listening, thinking, the reply's for 6 s, idle", async () => {
  const { core, clock, calls, snap } = begin();
  core.heardInterim();
  expect(snap().mood).toBe("listening");
  core.say("một", "typed");
  expect(snap().mood).toBe("thinking");
  await calls[0].answer(heard());
  expect(snap().mood).toBe("curious");
  clock.advance(6_000);
  expect(snap().mood).toBe("idle");
  core.heardInterim();
  clock.advance(1_500);
  expect(snap().mood).toBe("idle");
});

test("quiz: the audit covers waiting words and has the last word over a late live call", async () => {
  const { core, clock, calls, snap } = begin();
  core.say("một", "typed");
  core.say("hai", "voice");
  const quiz = core.startQuiz();
  expect(core.startQuiz()).toBe(quiz);
  expect(calls[1].request.mode).toBe("audit");
  await calls[1].answer(heard([claim("right", "audit")]));
  await calls[0].answer(heard([claim("wrong")]));
  expect((await quiz).right).toBe(1);
  clock.advance(5_000);
  expect(calls).toHaveLength(2);
  expect(snap()).toMatchObject({ waiting: 0, quizRunning: false, auditFailed: false });
  expect(core.say("ba", "typed")).toBeNull();
  core.teachAgain();
  expect(snap()).toMatchObject({ quiz: null, session: { attempt: 2 } });
  expect(snap().session.claims).toEqual([claim("right", "audit")]);
});

test("quiz: a failed audit still marks on the live claims", async () => {
  const { core, calls, snap } = begin();
  core.say("một", "typed");
  await calls[0].answer(heard([claim("right")]));
  const quiz = core.startQuiz();
  await calls[1].answer(deaf);
  expect((await quiz).right).toBe(1);
  expect(snap().auditFailed).toBe(true);
});

test("quiz: a live claim the audit does not repeat is withdrawn, one it flips is flipped", async () => {
  const { core, calls, snap } = begin(twoPoints);
  core.say("một", "typed");
  await calls[0].answer(heard([claim("right"), claim("right", "live", "k2")]));
  const quiz = core.startQuiz();
  await calls[1].answer(heard([claim("wrong", "audit", "k2")]));
  expect((await quiz).rows.map((r) => [r.pointId, r.mark])).toEqual([["k1", "unknown"], ["k2", "wrong"]]);
  expect(snap().auditFailed).toBe(false);
  // The next attempt goes on from what the audit found.
  core.teachAgain();
  core.say("hai", "typed");
  expect(calls[2].request.believed).toEqual([{ pointId: "k2", verdict: "wrong", said: "một", quote: "nước bay hơi" }]);
  await calls[2].answer(heard([claim("right")]));
  const again = core.startQuiz();
  await calls[3].answer(deaf);
  expect((await again).rows.map((r) => r.mark)).toEqual(["right", "wrong"]);
});

test("quiz: an audit that finds nothing leaves a blank paper", async () => {
  const { core, calls } = begin();
  core.say("một", "typed");
  await calls[0].answer(heard([claim("right")]));
  const quiz = core.startQuiz();
  await calls[1].answer(heard());
  expect((await quiz).rows[0]).toMatchObject({ mark: "unknown", answer: null });
});

test("words said while the audit runs are kept for the next attempt", async () => {
  const { core, clock, calls, snap } = begin();
  core.say("một", "typed");
  await calls[0].answer(heard());
  const quiz = core.startQuiz();
  core.say("hai", "voice");
  await calls[1].answer(heard());
  await quiz;
  expect(snap().waiting).toBe(1);
  core.teachAgain();
  clock.advance(1_200);
  expect(calls[2].request).toMatchObject({ mode: "live", newUtteranceIds: ["u2"] });
});

test("a backlog drains by itself while calls succeed; the audit carries everything", async () => {
  const { core, clock, calls, snap } = begin();
  for (let i = 0; i < 100; i++) core.say(`câu ${i}`, "voice");
  clock.advance(1_200);
  expect(calls[0].request.newUtteranceIds).toHaveLength(40);
  await calls[0].answer(deaf);
  expect(calls).toHaveLength(1);
  expect(snap().waiting).toBe(100);
  core.retry();
  await calls[1].answer(heard());
  await calls[2].answer(heard());
  await calls[3].answer(heard());
  expect(calls.slice(1).flatMap((c) => c.request.newUtteranceIds)).toEqual(snap().session.utterances.map((u) => u.id));
  expect(snap().waiting).toBe(0);
  expect(calls).toHaveLength(4);
  void core.startQuiz();
  expect(calls[4].request.mode).toBe("audit");
  expect(calls[4].request.utterances).toHaveLength(100);
});

test("one very long text is cut into utterances that fit", () => {
  const { core, calls, snap } = begin();
  core.say("nước bay hơi ".repeat(700), "typed");
  expect(snap().session.utterances.map((u) => u.id)).toEqual(["u1", "u1.2", "u1.3", "u1.4", "u1.5"]);
  expect(calls[0].request.newUtteranceIds).toEqual(["u1", "u1.2", "u1.3"]);
});

test("quiz with nothing said makes no call and finishes", async () => {
  const { core, calls, snap } = begin();
  await core.startQuiz();
  expect(calls).toHaveLength(0);
  expect(snap()).toMatchObject({ quizRunning: false, mood: "idle", quiz: { unknown: 1 } });
});

test("an answer from before reset is dropped; saved words stay queued", async () => {
  const { core, calls, snap } = begin();
  core.say("một", "typed");
  const saved = core.save();
  core.reset();
  await calls[0].answer(heard([claim("right")]));
  expect(snap().session).toMatchObject({ utterances: [], claims: [] });
  core.hydrate(saved);
  expect(snap().waiting).toBe(1);
});

// Shared by the tests in this folder; not imported by the app.
import type { Claim, Lesson, ListenRequest, ListenResponse, RouteError } from "@/lib/types";
import { addClaims, beliefs, replaceClaims } from "../engine/claims";
import { runQuiz } from "../engine/quiz";
import type { TeachDeps } from "./teach-core";
import type { Clock } from "./timers";

export class FakeClock implements Clock {
  private time = 1_000;
  private next = 1;
  private timers = new Map<number, { at: number; fn: () => void }>();
  now = () => this.time;
  setTimer = (fn: () => void, ms: number) => {
    this.timers.set(this.next, { at: this.time + ms, fn });
    return this.next++;
  };
  clearTimer = (id: unknown) => void this.timers.delete(id as number);
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const due = [...this.timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      this.timers.delete(due[0]);
      this.time = due[1].at;
      due[1].fn();
    }
    this.time = end;
  }
}

/** Lets promise callbacks run; no real waiting. */
export const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

export const lesson: Lesson = {
  id: "NUOC-4821",
  title: "Nước",
  lang: "vi",
  grade: "",
  sourceText: "",
  createdAt: 0,
  sample: false,
  keyPoints: [{ id: "k1", text: "t", question: "q", askTonight: "", sourceQuote: "", label: "bay hơi" }],
};

/** Same lesson with a second idea, for tests where the points fare differently. */
export const twoPoints: Lesson = {
  ...lesson,
  keyPoints: [lesson.keyPoints[0], { ...lesson.keyPoints[0], id: "k2", label: "mây" }],
};

export const claim = (verdict: "right" | "wrong", source: Claim["source"] = "live", pointId = "k1"): Claim => ({
  pointId,
  verdict,
  quote: "nước bay hơi",
  fishBelieves: "b",
  utteranceId: "u1",
  speakerId: "me",
  speakerName: "An",
  at: 1,
  source,
});

export const heard = (claims: Claim[] = []): ListenResponse => ({
  ok: true,
  claims,
  rejected: [],
  reply: { mood: "curious", text: "Sao vậy?", asksAbout: "k1" },
  model: "m",
  ms: 1,
});

export const deaf: RouteError = { ok: false, code: "model_failed", message: "offline?" };

/** Calls are answered by hand, in any order. The engine is the real one. */
export function bench() {
  const clock = new FakeClock();
  const calls: { request: ListenRequest; answer(a: ListenResponse | RouteError): Promise<void> }[] = [];
  let ids = 0;
  const deps: TeachDeps = {
    clock,
    newId: () => `id${++ids}`,
    listen: (request) =>
      new Promise((resolve) => {
        calls.push({
          request,
          answer: (a) => {
            resolve(a);
            return settle();
          },
        });
      }),
    engine: { addClaims, beliefs, replaceClaims, runQuiz },
  };
  return { clock, calls, deps };
}

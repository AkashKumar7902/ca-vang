// Shared by the tests in this folder; not imported by the app.
import type { Claim, Lesson, ListenRequest, ListenResponse, RouteError, Session } from "@/lib/types";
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

export const claim = (verdict: "right" | "wrong", source: Claim["source"] = "live"): Claim => ({
  pointId: "k1",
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

/** Calls are answered by hand, in any order. The engine is a two-line stand-in. */
export function bench() {
  const clock = new FakeClock();
  const calls: { request: ListenRequest; answer(a: ListenResponse | RouteError): Promise<void> }[] = [];
  let ids = 0;
  const beliefs = (s: Session) => new Map(s.claims.map((c) => [c.pointId, c]));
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
    engine: {
      beliefs,
      addClaims: (s, accepted) => ({ ...s, claims: [...s.claims, ...accepted] }),
      runQuiz: (_, s) => {
        const right = [...beliefs(s).values()].filter((c) => c.verdict === "right").length;
        return { rows: [], right, wrong: 0, unknown: 1 - right, total: 1 };
      },
    },
  };
  return { clock, calls, deps };
}

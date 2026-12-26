// The teaching session without React: when to call the listen route, what to
// send, and what to do while a call is out. The solo hook (session.ts) and the
// room host (room/host-core.ts) both run on it.
//
// Queue rules:
// - Voice waits for 1,200 ms without a new utterance; typed text goes at once.
// - One live call at a time. What arrives meanwhile goes in the next call.
// - An utterance leaves the queue only when a call that carried it SUCCEEDS.
//   A failed call adds no claims, and is not repeated by itself (that would burn
//   the caller's limit): the next utterance or retry() carries the words.
// - A live call carries a recent window (listen-window.ts). Queued words that do
//   not fit go in the next call, straight after this one succeeds.
// - The quiz's audit re-reads the whole session. When it succeeds, its claims
//   REPLACE all earlier ones: a point it does not repeat is no longer believed.
//   When it fails, nothing changes. Words said while it runs stay queued.
import type {
  Claim,
  FishReply,
  Lesson,
  ListenRequest,
  ListenResponse,
  Mood,
  QuizResult,
  RouteError,
  Session,
  Utterance,
} from "@/lib/types";
import { liveWindow, splitLong } from "./listen-window";
import { Store } from "./store";
import type { Clock } from "./timers";

export const DEBOUNCE_MS = 1_200;
export const REPLY_MOOD_MS = 6_000;
/** Interim results arrive several times a second; this long without one means a pause. */
export const INTERIM_MS = 1_500;

export interface TeachDeps {
  clock: Clock;
  newId(): string;
  listen(request: ListenRequest): Promise<ListenResponse | RouteError>;
  /** Passed in, so this file has no runtime import outside its folder. */
  engine: {
    beliefs(session: Session): Map<string, Claim>;
    addClaims(session: Session, accepted: Claim[], withdrawn?: string[]): Session;
    replaceClaims(session: Session, audited: Claim[]): Session;
    runQuiz(lesson: Lesson, session: Session): QuizResult;
  };
}

/** What is written to browser storage. */
export interface SavedTeach {
  session: Session;
  pending: string[];
  quiz: QuizResult | null;
  auditFailed: boolean;
}

export interface TeachSnapshot {
  /** False until the browser storage has been read (always false on the server). */
  ready: boolean;
  session: Session;
  mood: Mood;
  lastReply: FishReply | null;
  error: RouteError | null;
  quiz: QuizResult | null;
  /** True from startQuiz() until the marks are ready. */
  quizRunning: boolean;
  auditFailed: boolean;
  /** Utterances the goldfish has not heard yet. */
  waiting: number;
}

export class TeachCore extends Store<TeachSnapshot> {
  private session: Session;
  private pending: string[] = [];
  private quiz: QuizResult | null = null;
  private auditFailed = false;
  private error: RouteError | null = null;
  private lastReply: FishReply | null = null;
  private ready = false;

  private interim = false;
  private showReplyMood = false;
  /** The debounce ran out, or text was typed, while a call was out. */
  private due = false;
  private live: Promise<void> | null = null;
  private quizRun: Promise<QuizResult> | null = null;
  /** Raised by reset/dispose; answers to calls from an older run are dropped. */
  private run = 0;

  private debounceTimer: unknown = null;
  private interimTimer: unknown = null;
  private replyTimer: unknown = null;

  constructor(
    private readonly lesson: Lesson,
    private readonly studentName: string,
    private readonly deps: TeachDeps,
  ) {
    // No clock and no random id here: the constructor runs while rendering.
    const session: Session = {
      id: "",
      lessonId: lesson.id,
      studentName,
      utterances: [],
      claims: [],
      replies: [],
      attempt: 1,
      startedAt: 0,
    };
    super({
      ready: false,
      session,
      mood: "idle",
      lastReply: null,
      error: null,
      quiz: null,
      quizRunning: false,
      auditFailed: false,
      waiting: 0,
    });
    this.session = session;
  }

  /** Call once in the browser, with what was saved or null for a fresh start. */
  hydrate(saved: SavedTeach | null): void {
    this.halt();
    this.session = saved?.session ?? this.freshSession();
    const known = new Set(this.session.utterances.map((u) => u.id));
    this.pending = (saved?.pending ?? []).filter((id) => known.has(id));
    this.quiz = saved?.quiz ?? null;
    this.auditFailed = saved?.auditFailed ?? false;
    this.lastReply = this.session.replies.at(-1)?.reply ?? null;
    this.error = null;
    this.ready = true;
    this.emit();
  }

  save(): SavedTeach {
    return { session: this.session, pending: this.pending, quiz: this.quiz, auditFailed: this.auditFailed };
  }

  /** Stops timers and ignores calls still out. hydrate() can start it again. */
  dispose(): void {
    this.halt();
  }

  /** Solo sessions: adds the child's own words. Returns null when nothing was added. */
  say(text: string, via: Utterance["via"]): Utterance | null {
    const utterance: Utterance = {
      id: `u${this.session.utterances.length + 1}`,
      speakerId: "me",
      speakerName: this.studentName,
      text: text.trim(),
      at: this.deps.clock.now(),
      via,
    };
    return this.add(utterance) ? utterance : null;
  }

  /** Rooms: adds an utterance made elsewhere. False if empty, repeated, or the paper is already marked. */
  add(utterance: Utterance): boolean {
    if (!this.ready || this.quiz || utterance.text.trim() === "") return false;
    if (this.session.utterances.some((u) => u.id === utterance.id)) return false;
    // The first part keeps the id, so a repeat of the whole is still recognised.
    const parts = splitLong(utterance.text).map((text, i) => ({
      ...utterance,
      id: i === 0 ? utterance.id : `${utterance.id}.${i + 1}`,
      text,
    }));
    this.session = { ...this.session, utterances: [...this.session.utterances, ...parts] };
    this.pending = [...this.pending, ...parts.map((u) => u.id)];
    this.setInterim(false);
    this.schedule(utterance.via === "typed" ? 0 : DEBOUNCE_MS);
    this.emit();
    return true;
  }

  /** Call for every interim result; drives the "listening" mood only. */
  heardInterim(): void {
    const was = this.interim;
    this.setInterim(true);
    if (!was) this.emit();
  }

  quiet(): void {
    if (!this.interim) return;
    this.setInterim(false);
    this.emit();
  }

  /** Sends queued words again after a failure. Does nothing when none wait. */
  retry(): void {
    this.schedule(0);
  }

  startQuiz(): Promise<QuizResult> {
    if (this.quiz) return Promise.resolve(this.quiz);
    this.quizRun ??= this.audit();
    this.emit();
    return this.quizRun;
  }

  /** Next attempt: the marks go, what the goldfish believes stays. */
  teachAgain(): void {
    if (!this.quiz) return;
    this.quiz = null;
    this.auditFailed = false;
    this.error = null;
    this.lastReply = null; // its old question is stale: the screen now asks for a missing idea
    // Lines added before that quiz are in the notebook now, for the child to see.
    this.session = { ...this.session, attempt: this.session.attempt + 1, addedLate: undefined };
    this.schedule(DEBOUNCE_MS); // words the audit missed, if any
    this.emit();
  }

  reset(): void {
    this.hydrate(null);
  }

  // ---- inside ----

  private freshSession(): Session {
    return {
      id: this.deps.newId(),
      lessonId: this.lesson.id,
      studentName: this.studentName,
      utterances: [],
      claims: [],
      replies: [],
      attempt: 1,
      startedAt: this.deps.clock.now(),
    };
  }

  private halt(): void {
    this.run += 1;
    for (const timer of [this.debounceTimer, this.interimTimer, this.replyTimer]) this.stopTimer(timer);
    this.debounceTimer = this.interimTimer = this.replyTimer = null;
    this.live = null;
    this.quizRun = null;
    this.due = false;
    this.interim = false;
    this.showReplyMood = false;
  }

  private stopTimer(timer: unknown): void {
    if (timer !== null) this.deps.clock.clearTimer(timer);
  }

  private schedule(ms: number): void {
    this.stopTimer(this.debounceTimer);
    this.debounceTimer = null;
    if (ms === 0) return this.flush();
    this.debounceTimer = this.deps.clock.setTimer(() => {
      this.debounceTimer = null;
      this.flush();
    }, ms);
  }

  private flush(): void {
    // During and after the quiz words stay queued; teachAgain() picks them up.
    if (this.pending.length === 0 || this.quizRun || this.quiz) return;
    if (this.live) {
      this.due = true;
      return;
    }
    this.due = false;
    this.live = this.callLive();
    this.emit();
  }

  private request(mode: ListenRequest["mode"]): ListenRequest {
    const words =
      mode === "live"
        ? liveWindow(this.session.utterances, this.pending)
        : { utterances: this.session.utterances, newUtteranceIds: this.pending };
    return {
      lesson: this.lesson,
      ...words,
      believed: [...this.deps.engine.beliefs(this.session).values()].map(({ pointId, verdict, utteranceId, quote }) => ({
        pointId,
        verdict,
        quote,
        said: this.session.utterances.find((u) => u.id === utteranceId)?.text,
      })),
      mode,
      sentenceCount: this.session.utterances.length,
    };
  }

  private async ask(request: ListenRequest): Promise<ListenResponse | RouteError> {
    try {
      return await this.deps.listen(request);
    } catch (cause) {
      return { ok: false, code: "model_failed", message: cause instanceof Error ? cause.message : "Call failed." };
    }
  }

  private async callLive(): Promise<void> {
    const run = this.run;
    const request = this.request("live");
    const leftOver = this.pending.length > request.newUtteranceIds.length;
    const answer = await this.ask(request);
    if (run !== this.run) return;
    this.live = null;
    this.take(request, answer);
    // Only after a success: repeating a failed call by itself would burn the caller's limit.
    if (leftOver && answer.ok) this.due = true;
    if (answer.ok && answer.reply) {
      const after = request.utterances[request.utterances.length - 1].id;
      this.session = {
        ...this.session,
        replies: [...this.session.replies, { afterUtteranceId: after, reply: answer.reply }],
      };
      this.lastReply = answer.reply;
      this.showReplyMood = true;
      this.stopTimer(this.replyTimer);
      this.replyTimer = this.deps.clock.setTimer(() => {
        this.replyTimer = null;
        this.showReplyMood = false;
        this.emit();
      }, REPLY_MOOD_MS);
    }
    this.emit();
    if (this.due) this.flush();
  }

  private async audit(): Promise<QuizResult> {
    const run = this.run;
    this.stopTimer(this.debounceTimer);
    this.debounceTimer = null;
    this.due = false;
    // Nothing said: the paper is blank, and no call is needed to know it.
    if (this.session.utterances.length > 0) {
      const request = this.request("audit");
      const live = this.live;
      const answer = await this.ask(request);
      // A live call still out must land first, so the audit has the last word.
      await live;
      if (run === this.run) {
        this.take(request, answer);
        this.auditFailed = !answer.ok;
      }
    } else {
      await null; // startQuiz() must store this promise before the lines below clear it
    }
    const quiz = this.deps.engine.runQuiz(this.lesson, this.session);
    if (run === this.run) {
      this.quiz = quiz;
      this.quizRun = null;
      this.emit();
    }
    return quiz;
  }

  private take(request: ListenRequest, answer: ListenResponse | RouteError): void {
    if (!answer.ok) {
      this.error = answer;
      return;
    }
    this.error = null;
    const heard = new Set(request.utterances.map((u) => u.id));
    this.pending = this.pending.filter((id) => !heard.has(id));
    const { addClaims, replaceClaims } = this.deps.engine;
    if (request.mode === "audit") this.session = replaceClaims(this.session, answer.claims);
    else if (answer.claims.length > 0 || answer.withdrawn?.length) this.session = addClaims(this.session, answer.claims, answer.withdrawn);
  }

  private setInterim(on: boolean): void {
    this.stopTimer(this.interimTimer);
    this.interimTimer = null;
    this.interim = on;
    if (!on) return;
    this.interimTimer = this.deps.clock.setTimer(() => {
      this.interimTimer = null;
      this.interim = false;
      this.emit();
    }, INTERIM_MS);
  }

  private mood(): Mood {
    if (this.interim) return "listening";
    if (this.live || this.quizRun) return "thinking";
    if (this.error) return "deaf";
    if (this.showReplyMood && this.lastReply) return this.lastReply.mood;
    return "idle";
  }

  private emit(): void {
    this.set({
      ready: this.ready,
      session: this.session,
      mood: this.mood(),
      lastReply: this.lastReply,
      error: this.error,
      quiz: this.quiz,
      quizRunning: this.quizRun !== null,
      auditFailed: this.auditFailed,
      waiting: this.pending.length,
    });
  }
}

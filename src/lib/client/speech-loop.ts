// Keeps the browser's speech recognition running while the mic is meant to be
// on. Plain code: the recogniser and the clock are passed in.
//
// From MDN, read 25 Dec 2026:
// - TypeScript's DOM library declares only the result types, hence the types below.
// - start() throws InvalidStateError until the previous session fired end/error.
// - `processLocally` (with static available()/install()) runs recognition on the
//   device. Left at its default, false: it needs a language pack download. So the
//   browser may send audio to its maker's servers.
// - `phrases` biases recognition toward expected words. Deliberately unused: it
//   could put a lesson word into the mouth of a child who did not say it.
// - `grammars` and the "bad-grammar" error are gone from the specification.
import { Store } from "./store";
import type { Clock } from "./timers";

export type SpeechError = "denied" | "no_mic" | "network" | "unsupported";

export interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean } & ArrayLike<{ transcript: string }>>;
}

export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onspeechstart: (() => void) | null;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export interface SpeechSnapshot {
  /** The mic is meant to be on. Stays true through the short gaps between browser sessions. */
  listening: boolean;
  error: SpeechError | null;
  /**
   * The last thing said gave no text at all: the microphone was turned off without one word, or
   * the browser heard speech and ended without words while it stays on. Not raised for silence
   * while it is on, nor beside an error. Lasts until the next start(), the next words or forget().
   */
  missed: boolean;
}

const RESTART_MS = 250;
const MAX_BACKOFF_MS = 8_000;
const GIVE_UP_AFTER = 6;
/** A session that lived this long was working, whatever ended it. */
const HEALTHY_MS = 5_000;
const STOP_WAIT_MS = 1_500;

export class SpeechLoop extends Store<SpeechSnapshot> {
  private wanted = false;
  private error: SpeechError | null = null;
  private current: Recognition | null = null;
  private missed = false;
  /** Words arrived since the last start(). */
  private gotWords = false;
  /** Counts start(): a session that ends after the next press says nothing about that press. */
  private turn = 0;
  private failures = 0;
  private restartTimer: unknown = null;
  private stopTimer: unknown = null;
  private stopWaiters: (() => void)[] = [];

  constructor(
    private readonly make: () => Recognition,
    private readonly on: { interim(text: string): void; final(text: string): void },
    private readonly clock: Clock,
  ) {
    super({ listening: false, error: null, missed: false });
  }

  start(): void {
    if (this.wanted) return;
    this.wanted = true;
    this.error = null;
    this.missed = false;
    this.gotWords = false;
    this.turn += 1;
    this.failures = 0;
    this.publish();
    // Still stopping: its end event sees `wanted` and opens the next session.
    if (!this.current) this.open();
  }

  /** Resolves once the last words have been delivered. */
  stop(): Promise<void> {
    const wasOn = this.wanted;
    this.wanted = false;
    this.clearRestart();
    const session = this.current;
    if (!session && wasOn && !this.gotWords) this.missed = true; // stopped between two browser sessions
    this.publish();
    if (!session) return Promise.resolve();
    return new Promise((resolve) => {
      this.stopWaiters.push(resolve);
      if (this.stopTimer !== null) return;
      // Some browsers never fire `end` after stop(); do not hang the quiz on that.
      this.stopTimer = this.clock.setTimer(() => {
        session.onend?.();
        session.abort();
      }, STOP_WAIT_MS);
      session.stop();
    });
  }

  /** The person has gone on, by typing for example: `missed` is old news. */
  forget(): void {
    if (!this.missed) return;
    this.missed = false;
    this.publish();
  }

  dispose(): void {
    this.wanted = false;
    this.clearRestart();
    const session = this.current;
    this.current = null;
    if (session) {
      detach(session);
      session.abort();
    }
    this.releaseStop();
  }

  private open(): void {
    const session = this.make();
    const openedAt = this.clock.now();
    let delivered = -1; // index of the last final passed on; browsers may repeat one
    let interim = "";
    let failed = false;
    let spoken = false; // the browser says somebody spoke
    let words = false;
    const turn = this.turn;
    const heardWords = () => {
      words = true;
      this.missed = false;
      if (turn === this.turn) this.gotWords = true;
    };

    session.onspeechstart = () => {
      spoken = true;
    };

    session.onresult = (event) => {
      interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (!result.isFinal) interim += text;
        else if (i > delivered) {
          delivered = i;
          if (text.trim()) {
            heardWords();
            this.on.final(text.trim());
          }
        }
      }
      if (interim.trim()) heardWords();
      this.failures = 0;
      this.error = null;
      const { error, missed } = this.getSnapshot();
      if (error !== null || missed !== this.missed) this.publish();
      this.on.interim(interim.trim());
    };

    session.onerror = ({ error }) => {
      if (error === "no-speech") return; // a silent child is not a fault
      failed = true;
      const fatal: Record<string, SpeechError> = {
        "not-allowed": "denied",
        "service-not-allowed": "denied",
        "audio-capture": "no_mic",
        "language-not-supported": "unsupported",
      };
      if (fatal[error]) {
        this.wanted = false;
        this.error = fatal[error];
      } else if (error === "network") this.error = "network";
      this.publish();
    };

    session.onend = () => {
      detach(session);
      this.current = null;
      // The browser ended without finalising words the child already saw: keep them.
      if (interim.trim()) {
        this.on.final(interim.trim());
        this.on.interim("");
      }
      if (turn === this.turn && !words && (this.wanted ? spoken : !this.gotWords || spoken)) {
        this.missed = true;
        this.publish();
      }
      this.releaseStop();
      if (!this.wanted) return;
      const short = this.clock.now() - openedAt < HEALTHY_MS && delivered < 0;
      if (failed || short) this.failures += 1;
      else this.failures = 0;
      this.reopenLater();
    };

    this.current = session;
    try {
      session.start();
    } catch {
      this.current = null;
      detach(session);
      this.failures += 1;
      this.reopenLater();
    }
  }

  private reopenLater(): void {
    if (this.failures >= GIVE_UP_AFTER) {
      this.wanted = false;
      this.error ??= "network";
      this.publish();
      return;
    }
    const wait = this.failures === 0 ? RESTART_MS : Math.min(MAX_BACKOFF_MS, RESTART_MS * 2 ** this.failures);
    this.clearRestart();
    this.restartTimer = this.clock.setTimer(() => {
      this.restartTimer = null;
      if (this.wanted && !this.current) this.open();
    }, wait);
  }

  private clearRestart(): void {
    if (this.restartTimer !== null) this.clock.clearTimer(this.restartTimer);
    this.restartTimer = null;
  }

  private releaseStop(): void {
    if (this.stopTimer !== null) this.clock.clearTimer(this.stopTimer);
    this.stopTimer = null;
    for (const done of this.stopWaiters.splice(0)) done();
  }

  private publish(): void {
    this.set({ listening: this.wanted, error: this.error, missed: this.missed && !this.error });
  }
}

function detach(session: Recognition): void {
  session.onspeechstart = session.onresult = session.onerror = session.onend = null;
}

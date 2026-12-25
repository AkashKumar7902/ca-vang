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
  private failures = 0;
  private restartTimer: unknown = null;
  private stopTimer: unknown = null;
  private stopWaiters: (() => void)[] = [];

  constructor(
    private readonly make: () => Recognition,
    private readonly on: { interim(text: string): void; final(text: string): void },
    private readonly clock: Clock,
  ) {
    super({ listening: false, error: null });
  }

  start(): void {
    if (this.wanted) return;
    this.wanted = true;
    this.error = null;
    this.failures = 0;
    this.publish();
    // Still stopping: its end event sees `wanted` and opens the next session.
    if (!this.current) this.open();
  }

  /** Resolves once the last words have been delivered. */
  stop(): Promise<void> {
    this.wanted = false;
    this.clearRestart();
    this.publish();
    const session = this.current;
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

  dispose(): void {
    this.wanted = false;
    this.clearRestart();
    const session = this.current;
    this.current = null;
    if (session) {
      session.onresult = session.onerror = session.onend = null;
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

    session.onresult = (event) => {
      interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? "";
        if (!result.isFinal) interim += text;
        else if (i > delivered) {
          delivered = i;
          if (text.trim()) this.on.final(text.trim());
        }
      }
      this.failures = 0;
      if (this.error) {
        this.error = null;
        this.publish();
      }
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
      session.onresult = session.onerror = session.onend = null;
      this.current = null;
      // The browser ended without finalising words the child already saw: keep them.
      if (interim.trim()) {
        this.on.final(interim.trim());
        this.on.interim("");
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
      session.onresult = session.onerror = session.onend = null;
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
    this.set({ listening: this.wanted, error: this.error });
  }
}

// A student's side of the room, without React: sends their own words, keeps the
// newest state from the teacher's tab.
import type { RoomMember, RoomMessage, RoomState, Utterance } from "@/lib/types";
import { Store } from "../store";
import type { Clock } from "../timers";
import { Speaking } from "./speaking";

const RESEND_MS = 2_000;
const MAX_SENDS = 4;
const HELLO_AGAIN_MS = 2_000;

export interface GuestSnapshot {
  /** Null until the teacher's tab has answered. */
  state: RoomState | null;
  /** My words that the teacher's tab has not confirmed yet. */
  unconfirmed: Utterance[];
  speakingIds: string[];
}

export class GuestCore extends Store<GuestSnapshot> {
  private state: RoomState | null = null;
  private unconfirmed: Utterance[] = [];
  private readonly speaking: Speaking;
  private timers = new Set<unknown>();
  private lastHello = -Infinity;
  private send: (msg: RoomMessage) => void = () => {};

  constructor(
    private readonly me: RoomMember,
    private readonly deps: { clock: Clock; newId(): string },
  ) {
    super({ state: null, unconfirmed: [], speakingIds: [] });
    this.speaking = new Speaking(deps.clock, () => this.publish());
  }

  begin(send: (msg: RoomMessage) => void): void {
    this.send = send;
  }

  stop(): void {
    this.send = () => {};
    this.speaking.clear();
    for (const timer of this.timers) this.deps.clock.clearTimer(timer);
    this.timers.clear();
  }

  hello = (): void => {
    this.lastHello = this.deps.clock.now();
    this.send({ t: "hello", member: this.me });
  };

  receive = (msg: RoomMessage): void => {
    if (msg.t === "speaking") return this.speaking.note(msg.memberId, msg.on);
    if (msg.t !== "state" || (this.state && msg.state.rev <= this.state.rev)) return;
    this.state = msg.state;
    const heard = new Set([...msg.state.session.utterances.map((u) => u.id), ...(msg.state.removed ?? [])]);
    this.unconfirmed = this.unconfirmed.filter((u) => !heard.has(u.id));
    this.publish();
    // The teacher's tab was reloaded, or lost us for a moment: introduce ourselves again.
    const known = msg.state.members.some((m) => m.id === this.me.id);
    if (!known && this.deps.clock.now() - this.lastHello >= HELLO_AGAIN_MS) this.hello();
  };

  /** False when the room is not taking words now. */
  say(text: string, via: Utterance["via"]): boolean {
    this.interim("");
    const phase = this.state?.phase;
    // "quiz" with no marks yet: the last words may still come in.
    if (!text.trim() || !(phase === "teaching" || (phase === "quiz" && !this.state?.quiz))) return false;
    const utterance: Utterance = {
      id: this.deps.newId(),
      speakerId: this.me.id,
      speakerName: this.me.name,
      text: text.trim(),
      at: this.deps.clock.now(),
      via,
    };
    this.unconfirmed = [...this.unconfirmed, utterance];
    this.publish();
    this.deliver(utterance, 1);
    return true;
  }

  interim(text: string): void {
    const on = text.trim() !== "" && this.state?.phase === "teaching";
    this.speaking.note(this.me.id, on);
    if (this.speaking.shouldSend(on)) this.send({ t: "speaking", memberId: this.me.id, on });
  }

  private deliver(utterance: Utterance, sends: number): void {
    this.send({ t: "say", utterance });
    if (sends >= MAX_SENDS) return;
    const timer = this.deps.clock.setTimer(() => {
      this.timers.delete(timer);
      if (this.unconfirmed.includes(utterance)) this.deliver(utterance, sends + 1);
    }, RESEND_MS);
    this.timers.add(timer);
  }

  private publish(): void {
    this.set({ state: this.state, unconfirmed: this.unconfirmed, speakingIds: this.speaking.ids() });
  }
}

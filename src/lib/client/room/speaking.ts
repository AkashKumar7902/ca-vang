// Who is talking right now. "on" is repeated about once a second while someone
// talks and expires by itself, so a closed laptop does not talk forever.
import type { Clock } from "../timers";

const REPEAT_MS = 1_000;
const EXPIRE_MS = 2_500;

export class Speaking {
  private timers = new Map<string, unknown>();
  private lastSent = -Infinity;

  constructor(
    private readonly clock: Clock,
    private readonly changed: () => void,
  ) {}

  ids(): string[] {
    return [...this.timers.keys()];
  }

  note(memberId: string, on: boolean): void {
    const had = this.timers.has(memberId);
    if (had) this.clock.clearTimer(this.timers.get(memberId));
    if (on) this.timers.set(memberId, this.clock.setTimer(() => this.note(memberId, false), EXPIRE_MS));
    else this.timers.delete(memberId);
    if (had !== on) this.changed();
  }

  /** For one's own speech: is it time to tell the others? */
  shouldSend(on: boolean): boolean {
    if (!on) {
      const told = this.lastSent !== -Infinity;
      this.lastSent = -Infinity;
      return told;
    }
    if (this.clock.now() - this.lastSent < REPEAT_MS) return false;
    this.lastSent = this.clock.now();
    return true;
  }

  clear(): void {
    for (const timer of this.timers.values()) this.clock.clearTimer(timer);
    this.timers.clear();
    this.lastSent = -Infinity;
  }
}

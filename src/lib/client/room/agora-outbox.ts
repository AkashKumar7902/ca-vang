// Sends one message at a time, in order. A state that has not gone out yet is
// replaced by a newer one: only the newest counts, and Agora bills every
// started kilobyte once for the sender and once per receiver.
import type { RoomMessage } from "@/lib/types";
import { randomId } from "../ids";
import { splitMessage } from "./agora-parts";

const RETRY_MS = 2_000;
const MAX_TRIES = 5;

export class Outbox {
  private queue: { msg: RoomMessage; tries: number }[] = [];
  /** Set and cleared in the same step as the queue is looked at, so nothing is left lying. */
  private busy = false;
  private running: Promise<void> = Promise.resolve();
  private retry: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly publish: (part: string) => Promise<unknown>,
    /** After every message: null when it went out. */
    private readonly result: (cause: unknown | null) => void,
  ) {}

  push(msg: RoomMessage, tries = 0): void {
    if (msg.t === "state") {
      clearTimeout(this.retry);
      this.queue = this.queue.filter((waiting) => waiting.msg.t !== "state");
    }
    this.queue.push({ msg, tries });
    if (!this.busy) this.running = this.run();
  }

  /** Lets what is waiting (a "bye") go out, but not for longer than this. */
  async close(maxMs: number): Promise<void> {
    if (this.busy) await Promise.race([this.running, new Promise((resolve) => setTimeout(resolve, maxMs))]);
    this.queue = [];
    clearTimeout(this.retry);
  }

  private async run(): Promise<void> {
    this.busy = true;
    for (let next = this.queue.shift(); next; next = this.queue.shift()) {
      const { msg, tries } = next;
      try {
        for (const part of splitMessage(randomId(), JSON.stringify(msg))) await this.publish(part);
        this.result(null);
      } catch (cause) {
        this.result(cause);
        // Guests repeat a lost "say" by themselves; nobody repeats a lost state.
        if (msg.t === "state" && tries + 1 < MAX_TRIES && !this.queue.some((waiting) => waiting.msg.t === "state")) {
          this.retry = setTimeout(() => this.push(msg, tries + 1), RETRY_MS);
        }
      }
    }
    this.busy = false;
  }
}

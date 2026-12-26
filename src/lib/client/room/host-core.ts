// The room's authority, without React. It keeps the RoomState, feeds everyone's
// words to the same TeachCore the solo session uses, and sends the full state
// after every change.
import type { QuizResult, RoomMember, RoomMessage, RoomState, RouteError, Utterance } from "@/lib/types";
import type { Lesson } from "@/lib/types";
import { Store } from "../store";
import { TeachCore, type SavedTeach, type TeachDeps } from "../teach-core";
import { Speaking } from "./speaking";

/** Longest single utterance and name taken from another device. */
const MAX_TEXT = 1_000;
const MAX_NAME = 40;

export interface HostSnapshot {
  state: RoomState;
  error: RouteError | null;
  quizRunning: boolean;
  auditFailed: boolean;
  /** Utterances the goldfish has not heard yet. */
  waiting: number;
  speakingIds: string[];
}

export interface SavedHost {
  teach: SavedTeach;
  phase: RoomState["phase"];
  examined?: number;
  removed?: string[];
}

export class HostCore extends Store<HostSnapshot> {
  private readonly teach: TeachCore;
  private readonly speaking: Speaking;
  private members: RoomMember[];
  private phase: RoomState["phase"] = "lobby";
  private rev = 0;
  /**
   * How many sentences, from the first, a quiz has already marked. The paper calls
   * whoever was wrong "a classmate", so these go back on the board without names:
   * all of them, because hiding only the wrong one would point at it.
   */
  private examined = 0;
  /** Kept so that a sentence a pupil's device sends again does not come back. */
  private removed: string[] = [];

  constructor(
    private readonly lesson: Lesson,
    private readonly teacher: RoomMember,
    private readonly deps: TeachDeps,
    private send: (msg: RoomMessage) => void = () => {},
  ) {
    const teach = new TeachCore(lesson, "", deps);
    const { session } = teach.getSnapshot();
    super({
      state: { lesson, members: [teacher], session, phase: "lobby", mood: "idle", lastReply: null, quiz: null, rev: 0 },
      error: null,
      quizRunning: false,
      auditFailed: false,
      waiting: 0,
      speakingIds: [],
    });
    this.teach = teach;
    this.members = [teacher];
    this.speaking = new Speaking(deps.clock, () => {
      if (this.speaking.ids().length === 0) teach.quiet();
      this.publish(false); // speaking is not part of the state, so nothing to send
    });
    teach.subscribe(() => this.publish(true));
  }

  /** `send` reaches the others; call again after stop() to reconnect. */
  begin(saved: SavedHost | null, send: (msg: RoomMessage) => void): void {
    this.send = send;
    // From the clock, so a reloaded teacher's tab still outranks what guests hold.
    this.rev = Math.max(this.rev, this.deps.clock.now());
    this.phase = saved?.phase ?? "lobby";
    this.examined = saved?.examined ?? 0;
    this.removed = saved?.removed ?? [];
    this.teach.hydrate(saved?.teach ?? null);
    // The audit was cut off by a reload: go back to teaching.
    if (this.phase === "quiz" && !this.teach.getSnapshot().quiz) this.setPhase("teaching");
  }

  stop(): void {
    this.send = () => {};
    this.speaking.clear();
    this.teach.dispose();
  }

  save(): SavedHost {
    return { teach: this.teach.save(), phase: this.phase, examined: this.examined, removed: this.removed };
  }

  /** Call when the network is up: guests already there get the state. */
  announce = (): void => this.publish(true);

  receive = (msg: RoomMessage): void => {
    switch (msg.t) {
      case "hello": {
        if (msg.member.id === this.teacher.id) return;
        // Only this tab is the teacher, whatever the message claims.
        const member: RoomMember = { id: msg.member.id, name: msg.member.name.slice(0, MAX_NAME), role: "student" };
        const known = this.members.some((m) => m.id === member.id);
        this.members = known ? this.members.map((m) => (m.id === member.id ? member : m)) : [...this.members, member];
        return this.publish(true);
      }
      case "bye":
        return this.keepMembers((m) => m.id !== msg.memberId);
      case "say":
        return this.takeWords(msg.utterance);
      case "speaking":
        if (this.phase !== "teaching" || !this.members.some((m) => m.id === msg.memberId)) return;
        if (msg.on) this.teach.heardInterim();
        return this.speaking.note(msg.memberId, msg.on);
      case "state":
        return; // another host in the same room; this tab trusts only itself
    }
  };

  peers = (present: string[]): void => this.keepMembers((m) => present.includes(m.id));

  /** The teacher joining in. */
  say(text: string, via: Utterance["via"]): void {
    this.interim("");
    if (this.phase !== "teaching") return;
    this.teach.add({
      id: this.deps.newId(),
      speakerId: this.teacher.id,
      speakerName: this.teacher.name,
      text: text.trim(),
      at: this.deps.clock.now(),
      via,
    });
  }

  /** One screen for the whole class: pupils who have a seat in the room but no device. Replaces the earlier ones. */
  seat(pupils: RoomMember[]): void {
    this.members = [this.teacher, ...pupils];
    this.publish(true);
  }

  /** Words of a seated pupil, caught by this computer. They go the same way as words from a pupil's own device. */
  sayFor(pupilId: string, text: string, via: Utterance["via"]): void {
    this.interim("");
    const now = this.deps.clock.now();
    this.takeWords({ id: this.deps.newId(), speakerId: pupilId, speakerName: "", text, at: now, via });
  }

  interim(text: string): void {
    const on = text.trim() !== "" && this.phase === "teaching";
    if (on) this.teach.heardInterim();
    this.speaking.note(this.teacher.id, on);
    if (this.speaking.shouldSend(on)) this.send({ t: "speaking", memberId: this.teacher.id, on });
  }

  startTeaching(): void {
    if (this.phase === "lobby") this.setPhase("teaching");
  }

  startQuiz(): Promise<QuizResult> {
    this.phase = "quiz";
    return this.teach.startQuiz();
  }

  finish(): void {
    this.setPhase("done");
  }

  teachAgain(): void {
    this.phase = "teaching";
    this.examined = this.teach.getSnapshot().session.utterances.length;
    this.teach.teachAgain();
  }

  retry(): void {
    this.teach.retry();
  }

  /**
   * The teacher takes a sentence off the board: it goes from the session, so no later
   * reading or quiz can use it, and what the goldfish held only because of it goes too.
   * There is no room message for this, so a pupil's device cannot ask for it.
   */
  removeLine(utteranceId: string): void {
    if (this.phase !== "teaching") return;
    const saved = this.teach.save();
    const { utterances, claims, crossedOut } = saved.session;
    // A long sentence is kept in parts, "x", "x.2", "x.3" (TeachCore.add): all of them go.
    const whole = utteranceId.split(".")[0];
    const stays = (id: string) => id.split(".")[0] !== whole;
    const kept = utterances.filter((u) => stays(u.id));
    if (kept.length === utterances.length) return;
    this.examined = utterances.slice(0, this.examined).filter((u) => stays(u.id)).length;
    this.removed = [...this.removed, whole];
    // Starting again from the shortened session also ignores a call still out that carries the sentence.
    this.teach.hydrate({
      ...saved,
      session: {
        ...saved.session,
        utterances: kept,
        claims: claims.filter((c) => stays(c.utteranceId)),
        crossedOut: crossedOut?.filter((c) => stays(c.utteranceId)),
        replies: [], // they quote the board and count ideas, so an old one may now be untrue or repeat the removed words
      },
    });
    this.teach.retry(); // the other words of that call, if any
  }

  reset(): void {
    this.phase = "lobby";
    this.examined = 0;
    this.removed = [];
    this.speaking.clear();
    this.teach.reset();
  }

  // ---- inside ----

  private takeWords(said: Utterance): void {
    const member = this.members.find((m) => m.id === said.speakerId);
    // "quiz" is let through too: the last words may land while the audit runs.
    const open = this.phase === "teaching" || this.phase === "quiz";
    const added =
      open &&
      member !== undefined &&
      !this.removed.includes(said.id) &&
      this.teach.add({ ...said, speakerName: member.name, text: said.text.trim().slice(0, MAX_TEXT) });
    // A repeat means the sender missed our state; an unknown sender must learn to say hello.
    if (!added) this.publish(true);
  }

  private keepMembers(keep: (m: RoomMember) => boolean): void {
    const left = this.members.filter((m) => m.id === this.teacher.id || keep(m));
    if (left.length === this.members.length) return;
    this.members = left;
    this.publish(true);
  }

  private setPhase(phase: RoomState["phase"]): void {
    this.phase = phase;
    this.publish(true);
  }

  private publish(changed: boolean): void {
    const teach = this.teach.getSnapshot();
    if (changed) this.rev += 1;
    const state: RoomState = changed
      ? {
          lesson: this.lesson,
          members: this.members,
          session: teach.session,
          phase: this.phase,
          mood: teach.mood,
          lastReply: teach.lastReply,
          quiz: teach.quiz,
          rev: this.rev,
          examined: this.examined,
          removed: this.removed,
        }
      : this.getSnapshot().state;
    this.set({
      state,
      error: teach.error,
      quizRunning: teach.quizRunning,
      auditFailed: teach.auditFailed,
      waiting: teach.waiting,
      speakingIds: this.speaking.ids(),
    });
    if (changed) this.send({ t: "state", state });
  }
}

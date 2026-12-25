// One computer for the whole class, without React. The teacher taps who is
// speaking; the words this computer catches go to the room's HostCore under that
// pupil's seat. Listening, the re-read and the quiz are HostCore's, unchanged.
//
// Whose sentence is it? The pupil tapped when it BEGAN: recognised words arrive a
// moment late, often after the teacher has tapped the next pupil. A sentence that
// began with nobody tapped goes to the pupil tapped while it runs. One that ends
// with nobody tapped is dropped and shown, never guessed.
import type { Lesson, QuizResult, RoomMember, Utterance } from "@/lib/types";
import { Store } from "../store";
import type { TeachDeps } from "../teach-core";
import { seatsOf, type ClassList } from "./class-list";
import { HostCore, type HostSnapshot, type SavedHost } from "./host-core";

const TEACHER: RoomMember = { id: "teacher", name: "", role: "teacher" };

export interface OneScreenSnapshot extends HostSnapshot {
  /** Null until teaching has started. */
  list: ClassList | null;
  /** The pupil whose name is tapped. */
  activeId: string | null;
  /** Someone is talking or typing with nobody tapped: ask, loudly. */
  asking: boolean;
  /** The last spoken sentence that was dropped because nobody was tapped. */
  missed: string | null;
  /**
   * How many sentences, from the first, a quiz has already marked. The paper calls
   * whoever was wrong "a classmate", so these go back on the board without names:
   * all of them, because hiding only the wrong one would point at it.
   */
  examined: number;
}

export interface SavedOneScreen {
  host: SavedHost;
  list: ClassList | null;
  examined?: number;
}

export class OneScreenCore extends Store<OneScreenSnapshot> {
  private readonly host: HostCore;
  private list: ClassList | null = null;
  private activeId: string | null = null;
  private asking = false;
  private missed: string | null = null;
  private examined = 0;
  /** Whose unfinished sentence is running; undefined when none is. */
  private owner: string | null | undefined = undefined;

  constructor(lesson: Lesson, deps: TeachDeps) {
    const host = new HostCore(lesson, TEACHER, deps);
    super({ ...host.getSnapshot(), list: null, activeId: null, asking: false, missed: null, examined: 0 });
    this.host = host;
    host.subscribe(() => this.publish());
  }

  begin(saved: SavedOneScreen | null): void {
    this.list = saved?.list ?? null;
    this.examined = saved?.examined ?? 0;
    this.host.begin(this.list ? (saved?.host ?? null) : null, () => {});
    if (this.list) this.host.seat(seatsOf(this.list));
  }

  stop(): void {
    this.host.stop();
  }

  save(): SavedOneScreen {
    return { host: this.host.save(), list: this.list, examined: this.examined };
  }

  start(list: ClassList): void {
    this.list = list;
    this.host.seat(seatsOf(list));
    this.host.startTeaching();
  }

  /** Tapping the active pupil again releases them. */
  tap(pupilId: string): void {
    this.activeId = this.activeId === pupilId ? null : pupilId;
    if (this.owner === null) this.owner = this.activeId;
    this.asking = false;
    this.missed = null;
    this.publish();
  }

  interim(text: string): void {
    if (text.trim() === "") {
      this.owner = undefined;
      return this.host.interim("");
    }
    if (this.owner === undefined) this.owner = this.activeId;
    if (this.owner !== null) return this.host.interim(text);
    this.asking = true;
    this.publish();
  }

  /** False when nobody is tapped: the words are not taken. */
  say(text: string, via: Utterance["via"]): boolean {
    const spoken = via === "voice";
    const who = spoken && this.owner !== undefined ? this.owner : this.activeId;
    if (spoken) this.owner = undefined;
    if (who !== null) {
      this.host.sayFor(who, text, via);
      return true;
    }
    this.asking = true;
    if (spoken) this.missed = text;
    this.publish();
    return false;
  }

  retry = (): void => this.host.retry();

  startQuiz(): Promise<QuizResult> {
    this.release();
    return this.host.startQuiz();
  }

  finish = (): void => this.host.finish();

  teachAgain = (): void => {
    this.examined = this.host.getSnapshot().state.session.utterances.length;
    this.host.teachAgain();
  };

  /** Back to the class list, with nothing taught. */
  reset(): void {
    this.release();
    this.list = null;
    this.examined = 0;
    this.host.reset();
  }

  private release(): void {
    this.activeId = null;
    this.asking = false;
    this.missed = null;
    this.owner = undefined;
  }

  private publish(): void {
    const { list, activeId, asking, missed, examined } = this;
    this.set({ ...this.host.getSnapshot(), list, activeId, asking, missed, examined });
  }
}

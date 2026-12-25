// Finds a lesson wherever it lives: built in, or made by a teacher and stored.
import { SAMPLE_REPORTS } from "../samples/classes";
import { SAMPLE_LESSONS } from "../samples/lessons";
import type { SessionReport } from "../types";
import { getStore, type Store, type StoredLesson } from "./store";

/** Teacher key of the built-in lessons; their class is made up, so it opens nothing private. */
export const SAMPLE_KEY = "sample";

export async function sampleReports(lessonId: string): Promise<SessionReport[]> {
  return SAMPLE_REPORTS[lessonId] ?? [];
}

// Every listening call looks its lesson up, and on Vercel each look is a counted read of
// the store. A stored lesson never changes, so one instance asks for it once. A code that
// does not exist is remembered only briefly: the lesson may be made a moment later.
const KNOWN_MAX = 300;
const UNKNOWN_MS = 30_000;
const UNKNOWN_MAX = 2000;

interface Remembered {
  known: Map<string, StoredLesson>;
  unknown: Map<string, number>;
}

/** Separate from the store on purpose: tests hand in their own store and clock. */
export function lessonFinder(store: () => Store, now: () => number = Date.now) {
  const mem: Remembered = { known: new Map(), unknown: new Map() };
  const keep = (stored: StoredLesson) => {
    mem.unknown.delete(stored.lesson.id);
    mem.known.set(stored.lesson.id, stored);
    if (mem.known.size > KNOWN_MAX) mem.known.delete(mem.known.keys().next().value!);
  };
  return {
    async find(id: string): Promise<StoredLesson | null> {
      const sample = SAMPLE_LESSONS.find((l) => l.id === id);
      if (sample) return { lesson: sample, teacherKey: SAMPLE_KEY };

      const known = mem.known.get(id);
      if (known) return known;
      const missedAt = mem.unknown.get(id);
      if (missedAt !== undefined && now() - missedAt < UNKNOWN_MS) return null;

      const found = await store().getLesson(id);
      if (found) keep(found);
      else {
        mem.unknown.delete(id);
        mem.unknown.set(id, now());
        if (mem.unknown.size > UNKNOWN_MAX) mem.unknown.delete(mem.unknown.keys().next().value!);
      }
      return found;
    },
    /** Call after a lesson is stored: its code was "unknown" a moment ago, when it was checked for being free. */
    remember: keep,
  };
}

// On globalThis because each route is bundled separately, as with the store itself.
const shared = globalThis as typeof globalThis & { __cavangLessons?: ReturnType<typeof lessonFinder> };
const finder = () => (shared.__cavangLessons ??= lessonFinder(getStore));
export const findLesson = (id: string): Promise<StoredLesson | null> => finder().find(id);
export const rememberLesson = (stored: StoredLesson): void => finder().remember(stored);

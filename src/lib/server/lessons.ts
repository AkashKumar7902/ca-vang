// Finds a lesson wherever it lives: built in, or made by a teacher and stored.
import type { Lesson, SessionReport } from "../types";
import { getStore, type StoredLesson } from "./store";

/** Teacher key of the built-in lessons; their class is made up, so it opens nothing private. */
export const SAMPLE_KEY = "sample";

// The coordinator writes the sample files. Until they exist these lists are empty.
// Only "file not there" is forgiven: a broken sample file must be seen.
const orMissing = <T>(empty: T) => (e: unknown): T => {
  const code = (e as NodeJS.ErrnoException).code;
  if (code === "ERR_MODULE_NOT_FOUND" || code === "MODULE_NOT_FOUND") return empty;
  throw e;
};

async function sampleLessons(): Promise<Lesson[]> {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- goes away with @ts-ignore once src/lib/samples exists
  // @ts-ignore
  return import("../samples/lessons").then((m) => m.SAMPLE_LESSONS as Lesson[]).catch(orMissing<Lesson[]>([]));
}

export async function sampleReports(lessonId: string): Promise<SessionReport[]> {
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- goes away with @ts-ignore once src/lib/samples exists
  // @ts-ignore
  const all = await import("../samples/classes")
    .then((m) => m.SAMPLE_REPORTS as Record<string, SessionReport[]>)
    .catch(orMissing<Record<string, SessionReport[]>>({}));
  return all[lessonId] ?? [];
}

export async function findLesson(id: string): Promise<StoredLesson | null> {
  const sample = (await sampleLessons()).find((l) => l.id === id);
  return sample ? { lesson: sample, teacherKey: SAMPLE_KEY } : getStore().getLesson(id);
}

// What the real system made of each chip, recorded by scripts/capture-dare.mts. Do not edit the
// JSON by hand: capture again when a chip, a lesson or a reading changes.
import type { DareReading } from "../dare";
import results from "./results.json";

export interface RecordedDare {
  /** The sentence exactly as the chip sends it. */
  text: string;
  recordedAt: string;
  reading: DareReading;
}

// JSON carries no literal types; recorded.test.ts checks the content.
export const RECORDED_DARES = results as unknown as RecordedDare[];

/** A recording belongs to its own words and lesson only. */
export function recordedDare(lessonId: string, text: string): DareReading | null {
  return RECORDED_DARES.find((r) => r.text === text && r.reading.lessonId === lessonId)?.reading ?? null;
}

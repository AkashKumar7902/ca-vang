// The goldfish's long-term bowl: spaced repetition, so re-teaching after a gap
// counts and repeating straight away does not.
import type { Lesson, Memory, MemoryState, QuizResult } from "../types";

const DAY = 86_400_000;
const HALF_LIVES = [1, 3, 7, 16, 35]; // days, by stage

const halfLife = (stage: number) => HALF_LIVES[Math.min(stage, HALF_LIVES.length - 1)];
// A clock set backwards must not make a memory stronger than new.
const daysSince = (memory: Memory, now: number) => Math.max(0, now - memory.lastTaughtAt) / DAY;

export function strength(memory: Memory, now: number): number {
  return 0.5 ** (daysSince(memory, now) / halfLife(memory.stage));
}

export function memoryState(memory: Memory, now: number): MemoryState {
  const s = strength(memory, now);
  return s >= 0.5 ? "bright" : s >= 0.2 ? "fading" : "forgotten";
}

export function reteach(memory: Memory, now: number): Memory {
  const cramming = memoryState(memory, now) === "bright" && daysSince(memory, now) < halfLife(memory.stage) / 2;
  return { ...memory, stage: cramming ? memory.stage : memory.stage + 1, lastTaughtAt: now };
}

/** Returns the whole bowl after the quiz: old memories (some re-taught) plus new ones. */
export function rememberFromQuiz(lesson: Lesson, quiz: QuizResult, existing: readonly Memory[], now: number): Memory[] {
  const bowl = [...existing];
  for (const row of quiz.rows) {
    const point = lesson.keyPoints.find((k) => k.id === row.pointId);
    if (row.mark !== "right" || !point) continue;
    const i = bowl.findIndex((m) => m.lessonId === lesson.id && m.pointId === point.id);
    if (i >= 0) bowl[i] = { ...reteach(bowl[i], now), label: point.label };
    else bowl.push({ lessonId: lesson.id, pointId: point.id, label: point.label, stage: 0, lastTaughtAt: now });
  }
  return bowl;
}

/** What needs teaching again, weakest first. */
export function dueFirst(memories: readonly Memory[], now: number): Memory[] {
  return memories
    .filter((m) => memoryState(m, now) !== "bright")
    .sort((a, b) => strength(a, now) - strength(b, now));
}

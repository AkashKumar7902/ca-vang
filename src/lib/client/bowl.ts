"use client";
// The goldfish's long-term bowl: what it still remembers, days later.
//
//   const bowl = useBowl();
//   bowl.remember(lesson, quiz);                 // once, after a quiz
//   bowl.memories.map((m) => <Pebble state={bowl.stateOf(m)} />)
//   bowl.due                                     // fading and forgotten, weakest first
//   bowl.reteach(m.lessonId, m.pointId);         // the child taught it again
//   <DemoClock days={bowl.timeShiftDays} onChange={bowl.setTimeShiftDays} />
//
// timeShiftDays is for demos only and must be labelled on screen whenever it is
// not 0: it is added to the clock, and is remembered across pages.
// `now` is the shifted time, stepping once a minute (0 on the server).
// useBowl(() => fixedTime) replaces the clock; pass a function that keeps its identity.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { dueFirst, memoryState, rememberFromQuiz, reteach as reteachMemory, strength } from "@/lib/engine/memory";
import type { Lesson, Memory, MemoryState, QuizResult } from "@/lib/types";
import { parseJson, readStored, useStored, writeStored } from "./storage";

const BOWL_KEY = "cavang.bowl";
const SHIFT_KEY = "cavang.timeShiftDays";
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const systemNow = () => Date.now();

function isMemories(v: unknown): v is Memory[] {
  return (
    Array.isArray(v) &&
    v.every((m) => typeof m?.lessonId === "string" && typeof m.pointId === "string" && typeof m.lastTaughtAt === "number")
  );
}

function parseShift(raw: string | null): number {
  const days = Number(raw ?? 0);
  return Number.isFinite(days) ? days : 0;
}

function everyMinute(tick: () => void): () => void {
  const timer = setInterval(tick, 5_000); // re-renders only when the minute changes
  return () => clearInterval(timer);
}

/** Lays changed memories over the old ones, so other lessons are never dropped. */
function merge(old: Memory[], changed: Memory[]): Memory[] {
  const byPoint = new Map([...old, ...changed].map((m) => [JSON.stringify([m.lessonId, m.pointId]), m]));
  return [...byPoint.values()];
}

export interface Bowl {
  memories: Memory[];
  due: Memory[];
  now: number;
  stateOf(memory: Memory): MemoryState;
  /** 1 just after teaching, falling toward 0. */
  strengthOf(memory: Memory): number;
  remember(lesson: Lesson, quiz: QuizResult): void;
  reteach(lessonId: string, pointId: string): void;
  timeShiftDays: number;
  setTimeShiftDays(days: number): void;
  empty(): void;
}

export function useBowl(clock: () => number = systemNow): Bowl {
  const raw = useStored(BOWL_KEY);
  const timeShiftDays = parseShift(useStored(SHIFT_KEY));
  // Rounded up, so a memory made this minute never lies in the future.
  const minute = useSyncExternalStore(
    everyMinute,
    () => Math.ceil(clock() / MINUTE_MS) * MINUTE_MS,
    () => 0,
  );
  const now = minute === 0 ? 0 : minute + timeShiftDays * DAY_MS;
  const memories = useMemo(() => parseJson(raw, isMemories) ?? [], [raw]);
  const due = useMemo(() => (now === 0 ? [] : dueFirst(memories, now)), [memories, now]);

  const change = useCallback(
    (make: (existing: Memory[], at: number) => Memory[]) => {
      const existing = parseJson(readStored(BOWL_KEY), isMemories) ?? [];
      const at = clock() + parseShift(readStored(SHIFT_KEY)) * DAY_MS;
      writeStored(BOWL_KEY, JSON.stringify(merge(existing, make(existing, at))));
    },
    [clock],
  );
  const remember = useCallback(
    (lesson: Lesson, quiz: QuizResult) => change((existing, at) => rememberFromQuiz(lesson, quiz, existing, at)),
    [change],
  );
  const reteach = useCallback(
    (lessonId: string, pointId: string) =>
      change((existing, at) =>
        existing.filter((m) => m.lessonId === lessonId && m.pointId === pointId).map((m) => reteachMemory(m, at)),
      ),
    [change],
  );
  const setTimeShiftDays = useCallback(
    (days: number) => writeStored(SHIFT_KEY, days === 0 ? null : String(days)),
    [],
  );
  const empty = useCallback(() => writeStored(BOWL_KEY, null), []);

  return {
    memories,
    due,
    now,
    stateOf: (memory) => memoryState(memory, now),
    strengthOf: (memory) => strength(memory, now),
    remember,
    reteach,
    timeShiftDays,
    setTimeShiftDays,
    empty,
  };
}

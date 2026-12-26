"use client";
// When the red pen is done. The paper's animation (globals.css, "the red pen")
// and everything that would give the result away take their timing from here.
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { QuizResult } from "@/lib/types";

/** Seconds. Question i is marked at markStart + i * step; the score follows the last one. */
const PEN = { markStart: 0.7, step: 0.6, mark: 0.35, scoreStart: 0.9, score: 0.4 };

/** The custom properties the paper's animations read. The pen starts `wait` seconds later than usual. */
export function penStyle(questions: number, wait = 0): CSSProperties {
  return {
    "--n": questions,
    "--pen-start": `${PEN.markStart + wait}s`,
    "--pen-step": `${PEN.step}s`,
    "--pen-mark": `${PEN.mark}s`,
    "--pen-score-start": `${PEN.scoreStart + wait}s`,
    "--pen-score": `${PEN.score}s`,
  } as CSSProperties;
}

const REDUCED = "(prefers-reduced-motion: reduce)";

function watchReduced(changed: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** True once the score has been inked; at once where the marks do not animate. */
export function useRevealed(quiz: QuizResult | null | undefined, wait = 0): boolean {
  const questions = quiz?.rows.length ?? 0;
  const reduced = useSyncExternalStore(watchReduced, () => window.matchMedia(REDUCED).matches, () => false);
  const [inked, setInked] = useState(false);
  if (inked && questions === 0) setInked(false); // the next paper is marked afresh
  useEffect(() => {
    if (questions === 0) return;
    const seconds = wait + PEN.scoreStart + questions * PEN.step + PEN.score;
    const timer = setTimeout(() => setInked(true), seconds * 1000);
    return () => clearTimeout(timer);
  }, [questions, wait]);
  return questions > 0 && (reduced || inked);
}

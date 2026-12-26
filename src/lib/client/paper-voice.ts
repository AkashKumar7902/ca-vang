"use client";
// The goldfish says its line beside a marked paper in the same tones as while it is taught:
// once, when the line appears, and only for a paper that was marked while this page was open.
import { useEffect, useState } from "react";
import type { Lang, Mood } from "@/lib/types";
import { playBlips } from "./blips";

/** One per screen. Ask at every change; true exactly once for each paper marked on this screen. */
export class SpeakOnce {
  private expecting = false;

  /** `ready`: what was stored has been read. `marked`: there is a paper. `shown`: its line can be read. */
  due({ ready, marked, shown }: { ready: boolean; marked: boolean; shown: boolean }): boolean {
    if (!ready) return false;
    if (!marked) this.expecting = true; // a paper that comes after this moment is not a restored one
    if (!marked || !shown || !this.expecting) return false;
    this.expecting = false;
    return true;
  }
}

export function usePaperVoice(paper: { ready: boolean; marked: boolean; shown: boolean; line: string; mood: Mood; lang: Lang }): void {
  const { ready, marked, shown, line, mood, lang } = paper;
  const [once] = useState(() => new SpeakOnce());
  useEffect(() => {
    if (once.due({ ready, marked, shown })) playBlips(line, mood, lang);
  }, [once, ready, marked, shown, line, mood, lang]);
}

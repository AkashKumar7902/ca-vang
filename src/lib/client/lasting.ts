"use client";
import { useEffect, useState } from "react";

/** How long the goldfish may be silent before it is seen to be thinking. Most answers take a little longer than this. */
export const THINKS_AFTER_MS = 900;

/**
 * True once `on` has held without a break for `ms`; false again the moment it ends. A new `line` starts
 * the count again: an answer that comes while the next sentence is already being read must still be seen.
 */
export function useLasting(on: boolean, ms: number, line: string): boolean {
  const [lasted, setLasted] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setLasted(true), ms);
    return () => {
      clearTimeout(timer);
      setLasted(false);
    };
  }, [on, ms, line]);
  return on && lasted;
}

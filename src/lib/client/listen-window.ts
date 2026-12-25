// How much of the session goes to the fast model in one live call. Pure code.
// The goldfish's beliefs travel separately (`believed`), so words it has already
// heard are needed only as context for the new ones.
import type { Utterance } from "@/lib/types";

/** Kept under the route's own live limits (60 utterances, 8,000 characters). */
export const WINDOW_UTTERANCES = 40;
export const WINDOW_CHARS = 6_000;
/** Heard utterances sent along so the new ones make sense. */
export const CONTEXT_UTTERANCES = 12;
/** Longer text is cut into several utterances, so that no single one can overfill a window. */
export const MAX_UTTERANCE_CHARS = 2_000;

/**
 * The oldest unheard utterances that fit, plus the last few heard ones before them,
 * in session order. Unheard ones left out stay queued for the next call.
 * At least one unheard utterance is always taken, so the queue always drains.
 */
export function liveWindow(
  utterances: readonly Utterance[],
  unheardIds: readonly string[],
): { utterances: Utterance[]; newUtteranceIds: string[] } {
  const unheard = new Set(unheardIds);
  const chosen = new Set<string>();
  let chars = 0;
  let last = -1; // place of the newest unheard utterance taken

  for (const [i, u] of utterances.entries()) {
    if (!unheard.has(u.id)) continue;
    const full = chosen.size >= WINDOW_UTTERANCES || chars + u.text.length > WINDOW_CHARS;
    if (full && chosen.size > 0) break; // never skip one to fit a later one
    chosen.add(u.id);
    chars += u.text.length;
    last = i;
  }
  const newUtteranceIds = [...chosen];

  let context = 0;
  for (let i = last - 1; i >= 0 && context < CONTEXT_UTTERANCES; i--) {
    const u = utterances[i];
    if (unheard.has(u.id)) continue;
    if (chosen.size >= WINDOW_UTTERANCES || chars + u.text.length > WINDOW_CHARS) break;
    chosen.add(u.id);
    chars += u.text.length;
    context += 1;
  }
  return { utterances: utterances.filter((u) => chosen.has(u.id)), newUtteranceIds };
}

/** Cuts at a space where there is one. Text that already fits comes back whole. */
export function splitLong(text: string, max: number = MAX_UTTERANCE_CHARS): string[] {
  const parts: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const space = rest.lastIndexOf(" ", max);
    const cut = space > 0 ? space : max;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  return rest ? [...parts, rest] : parts;
}

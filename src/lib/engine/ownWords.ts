// Did the child explain, or read the textbook aloud?
import type { OwnWords, Utterance } from "../types";
import { words } from "./text";

const RUN = 4;
const MIN_SPOKEN = 8; // less than this is too little to judge anyone by

function runs(list: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i + RUN <= list.length; i++) out.push(list.slice(i, i + RUN).join(" "));
  return out;
}

export function ownWords(sourceText: string, utterances: readonly Utterance[]): OwnWords {
  const source = words(sourceText);
  if (source.length === 0) return { overlap: 0, label: "no_source" };

  const spoken = utterances.map((u) => words(u.text));
  const total = spoken.reduce((n, list) => n + list.length, 0);
  if (total < MIN_SPOKEN) return { overlap: 0, label: "own_words" };

  // Runs never cross from one utterance into the next: that was not said in one breath.
  const said = spoken.flatMap(runs);
  const inSource = new Set(runs(source));
  const overlap = said.length ? said.filter((r) => inSource.has(r)).length / said.length : 0;
  const label = overlap < 0.35 ? "own_words" : overlap <= 0.7 ? "partly_read" : "read_aloud";
  return { overlap, label };
}

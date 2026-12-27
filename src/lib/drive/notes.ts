// The papers in the car, from what was said and what it did: contract type Note, oldest first.
// Pure. The picture puts the newest wet or clipped one on the clip and the others on the shelf.
import type { Machine } from "./machine";
import { ROUTE, type Note, type Outcome } from "./types";

const span = (text: string, quote: string | null, lead: number): Note["quote"] => {
  if (!quote) return null;
  const at = text.indexOf(quote, lead);
  const from = at < 0 ? text.indexOf(quote) : at;
  return from < 0 ? null : [from, from + quote.length];
};
const after = (outcome: Outcome): Note["state"] => (outcome === "pass" ? "kept" : outcome === "ask" || outcome === "untaught" ? "clipped" : "struck");

/** `intro`: the sentence of the pre-roll. `heard`: the words so far while the microphone is open, else null. */
export function notesOf(s: Machine, intro: string, heard: { text: string; lead: number } | null = null): Note[] {
  if (s.phase === "intro") {
    return [{ sentence: -1, scene: "amber", text: intro, lead: 0, quote: s.now && span(intro, s.now.quote, 0), hand: "someone", state: s.landed ? "struck" : "clipped" }];
  }
  // In the exam nothing is given away: the note stays as it is until the sheet.
  const reading = s.phase === "reading" ? s.said.length - 1 : -1;
  const notes = s.said.map((said, sentence): Note => {
    const base = { sentence, text: said.text, lead: said.lead, hand: "you" as const };
    if (sentence === reading) return { ...base, scene: s.scene, quote: null, state: "wet", written: 1 };
    if (s.now?.sentence === sentence) {
      return { ...base, scene: s.now.scene, quote: span(said.text, s.now.quote, said.lead), state: s.landed && s.phase !== "test" ? after(s.now.outcome) : "clipped" };
    }
    // A sentence can hold several junctions; it is kept as long as one of them passes on it.
    const rides = ROUTE.flatMap((scene) => (s.held[scene]?.sentence === sentence ? [s.held[scene]!] : []));
    const ride = rides.find((r) => r.outcome === "pass") ?? rides[0];
    return { ...base, scene: ride?.scene ?? s.scene, quote: ride ? span(said.text, ride.quote, said.lead) : null, state: ride?.outcome === "pass" ? "kept" : "struck" };
  });
  if (heard?.text) notes.push({ sentence: s.said.length, scene: s.scene, ...heard, quote: null, hand: "you", state: "wet", written: 1 });
  return notes;
}

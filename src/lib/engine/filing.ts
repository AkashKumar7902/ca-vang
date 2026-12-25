// The live model sometimes files a sentence under an idea next to the right one: "nước mưa
// rơi xuống là hết luôn" (where the rain goes) under "why it rains". If something is held
// there already, that would cross out a good sentence the child never took back. This code
// only notices it, from the lesson's words; listen.ts then has the model read again.
import type { Claim, KeyPoint, Lang, Lesson, ListenRequest } from "../types";
import { contentForms } from "./mouth";

/** Two words that carry something, side by side: "nước mưa" is where it goes, "mưa" alone is any idea. */
function pairs(text: string, lang: Lang): Set<string> {
  return new Set(
    text.split(/[.,;:!?…\n]+/).flatMap((part) => {
      const forms = contentForms(part, lang);
      return forms.slice(1).map((word, i) => `${forms[i]} ${word}`);
    }),
  );
}

/** One shared pair more can be chance. Of the 744 claims saved in evals/runs, 6 fit another idea by two or more. */
const CLEARLY = 2;

/**
 * The idea a claim's words fit clearly better than the one it was filed under, when that
 * filing would replace a held belief; else null. Right or wrong plays no part.
 */
export function closerIdea(claim: Claim, lesson: Lesson, believed: ListenRequest["believed"]): KeyPoint | null {
  if (!believed.some((b) => b.pointId === claim.pointId)) return null;
  const said = [...pairs(claim.quote, lesson.lang)];
  const fit = (k: KeyPoint) => {
    const own = pairs(`${k.text}\n${k.question}`, lesson.lang);
    return said.filter((p) => own.has(p)).length;
  };
  const filed = lesson.keyPoints.find((k) => k.id === claim.pointId);
  if (!filed) return null;
  const best = lesson.keyPoints.reduce((a, b) => (fit(b) > fit(a) ? b : a), filed);
  return fit(best) - fit(filed) >= CLEARLY ? best : null;
}

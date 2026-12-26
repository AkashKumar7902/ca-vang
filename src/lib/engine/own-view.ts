// "My teacher says X but I think Y": only Y is what the child teaches. The model that listens
// often writes X down when X is the lesson's own sentence, so the turn is found here, from the
// words, and the model is shown where the child's own view begins.
import type { Lang } from "../types";

const TURN: Record<Lang, RegExp> = {
  vi: /(?:^|\s)(?:nói|bảo|biểu|kêu|kể|dạy|nghĩ|tưởng)\s.+?[\s,.](?:mà|nhưng|nhưng mà|còn|chứ)\s+(?=(?:mình|tớ|tui|em|con|cháu)\s+(?:thì\s+)?(?:lại\s+)?(?:thấy|nghĩ|tin|biết|cho là|đoán)\s)/iu,
  en: /\b(?:says?|said|told|tells|thinks?|thought|believes?)\s.+?[\s,.]but\s+(?=(?:me\s+)?i\s+(?:(?:really|just|still|actually)\s+)?(?:think|thought|believe|know|guess|say|saw)\s)/iu,
};
/** The child agrees with what they pass on, so all of it is taught. */
const AGREES: Record<Lang, RegExp> = {
  vi: /^\S+\s+(?:thì\s+)?(?:cũng\s|(?:thấy|nghĩ|tin|biết)\s+(?:là\s+)?(?:cũng|đúng|vậy|y chang)(?:\s|$))/iu,
  en: /^(?:me\s+)?i\s+(?:\S+\s+)?(?:think|believe|know|guess|say)\s+(?:so|too|(?:that|it)(?: is|['’]?s)\s+(?:right|true)|(?:he|she|they)(?: is| are|['’]?s|['’]?re)\s+right)(?:\s|[.,!]|$)/iu,
};

/** The child's own view where it goes against what somebody else says, copied to the end of the text; null when there is no such turn. */
export function ownView(text: string, lang: Lang): string | null {
  const said = text.normalize("NFC");
  const turn = TURN[lang].exec(said);
  const own = turn && said.slice(turn.index + turn[0].length).trim();
  return own && !AGREES[lang].test(own) ? own : null;
}

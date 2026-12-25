// The fence on the goldfish's own mouth. The model writes a line; this code
// lets it out only if it uses no lesson word that nobody has said yet and does not
// hold the child's words up against them. A line that fails is replaced by one
// written here, which carries no lesson content.
// It works on words: a hint built only from the child's own words, or from a
// synonym the lesson does not use, still passes.
import type { Lang, Lesson, LineRefusal } from "../types";
import { normalize, words } from "./text";

export const MAX_LINE_CHARS = 140;
export const MAX_QUOTE_CHARS = 60;

/**
 * Words that carry no lesson content. When in doubt a word is NOT here, so the
 * fence is too strict rather than too loose. Direction words ("lên", "ra", "up",
 * "from") are left out on purpose: in a lesson about water they are the lesson.
 */
const EMPTY_WORDS: Record<Lang, ReadonlySet<string>> = {
  vi: list(`
    mình bạn tớ cậu tôi nó họ ta tụi bọn chúng nhau ông bà cô thầy anh chị em ai
    gì sao nào đâu mấy
    là có được bị
    và hay hoặc nhưng mà thì rồi nên vì nếu khi vậy thế còn như để do
    cái con chiếc các những
    này kia đó đấy ấy đây của
    không chưa chẳng hổng đừng
    à á ạ hả hở nhỉ nhé nha nè ơi ồ ủa ừ ờ cũng đã đang sẽ vẫn rất quá lắm nữa
  `),
  en: list(`
    i me my mine you your yours we us our he him his she her it its they them their
    who whom whose what which where when why how
    is are was were be been being am do does did done has have had
    can could will would shall should may might must
    and or but so because if then than while though as
    this that these those there here a an the any some
    not no never nor
    of to for with by at
    oh too also very just please let
    s t d m ll re ve don didn doesn isn aren wasn weren can couldn won wouldn hasn haven
  `),
};

/** Question words of two or three syllables, whose parts ("làm", "bằng") do carry content alone. */
const EMPTY_PHRASES: Record<Lang, RegExp | null> = {
  vi: /(?<= )(như thế nào|bằng cách nào|bao nhiêu|làm sao|làm gì|tại sao)(?= )/g,
  en: null,
};

function list(s: string): ReadonlySet<string> {
  return new Set(words(s));
}

function contentWords(text: string, lang: Lang): string[] {
  const phrases = EMPTY_PHRASES[lang];
  const spaced = ` ${normalize(text)} `;
  return words(phrases ? spaced.replace(phrases, " ") : spaced).filter((w) => !EMPTY_WORDS[lang].has(w));
}

type Said = readonly { text: string }[];

/** Lesson words in the line that nobody has said. The lesson's words are those of its title, ideas and quiz questions. */
export function unsaidWords(line: string, lesson: Lesson, said: Said): string[] {
  const secret = new Set([lesson.title, ...lesson.keyPoints.flatMap((k) => [k.text, k.question])].flatMap((t) => contentWords(t, lesson.lang)));
  const heard = new Set(said.flatMap((u) => words(u.text)));
  return [...new Set(contentWords(line, lesson.lang))].filter((w) => secret.has(w) && !heard.has(w));
}

/** Matched against the line in lower case, words one space apart, any punctuation as " , ". */
const CHALLENGE: Record<Lang, { youSaid: RegExp; doubt: RegExp }> = {
  vi: {
    // Not "bạn kể tiếp đi", which asks for more.
    youSaid: / (bạn|cậu) ((mới|vừa|đã|có|cũng) )*(nói|kể|dạy|giảng|bảo) (?!(tiếp|lại|thêm|cho|nghe|đi) )/,
    // "mà" is "but" only at the edge of a clause: "cái mà bạn nói" is "what you said".
    doubt: / (nhưng|ủa|khoan|vậy mà|sao (giờ |bây giờ )?lại|, mà|mà ,|sao (\S+ ){0,3}(bạn|cậu) (nói|kể|dạy|giảng|bảo)) /,
  },
  en: {
    youSaid: / you (just |also |already )*(said|say|told|taught) /,
    doubt: / (but|though|although|however|yet|wait|which one) /,
  },
};

/**
 * "But you said plants eat dirt. How do they get their food then?" tells the child
 * that what they taught is wrong, in their own words, before the paper does.
 * Repeating the child without a "but" is fine: "You said ... How does it do that?"
 */
export function challenges(line: string, lang: Lang): boolean {
  const flat = `, ${line} ,`
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}\s'’]+/gu, " , ")
    .replace(/\s+/g, " "); // a mark at each end too, so a line's first word opens a clause
  const { youSaid, doubt } = CHALLENGE[lang];
  return youSaid.test(flat) && doubt.test(flat);
}

/** Every reason to refuse the line; empty when it may be said. */
export function refusals(line: string, lesson: Lesson, said: Said): LineRefusal[] {
  const reasons: LineRefusal[] = [];
  if (unsaidWords(line, lesson, said).length > 0) reasons.push("unsaid_word");
  if ((line.match(/[?？]+/g) ?? []).length > 1) reasons.push("many_questions"); // "??" is one
  if (line.length > MAX_LINE_CHARS) reasons.push("too_long");
  if (challenges(line, lesson.lang)) reasons.push("challenge");
  return reasons;
}

const CODE_LINES: Record<Lang, { more: string; else: string; again: string; quote: (q: string) => string; full: string }> = {
  vi: {
    more: "Rồi sao nữa bạn?",
    else: "Còn gì nữa không bạn?",
    again: "Mình chưa hiểu chỗ này. Bạn nói lại cách khác được không?",
    quote: (q) => `Bạn nói «${q}». Rồi sao nữa?`,
    full: "Mình ghi hết vô vở rồi nè!",
  },
  en: {
    more: "And then what?",
    else: "Is there more?",
    again: "I don't get this bit yet. Can you say it another way?",
    quote: (q) => `You said “${q}”. And then?`,
    full: "It's all in my notebook now!",
  },
};

export interface LineContext {
  /** Sentences said so far in the session; picks the line, so a session replays the same. */
  sentences: number;
  newest: string;
  /** Every idea of the lesson is in the notebook, right or wrong. */
  allHeld: boolean;
}

export function codeLine(lang: Lang, { sentences, newest, allHeld }: LineContext): string {
  const lines = CODE_LINES[lang];
  if (allHeld) return lines.full;
  const quote = newest.replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
  // A question mark inside would make two questions of one line.
  const quotable = quote !== "" && quote.length <= MAX_QUOTE_CHARS && !/[?？]/.test(quote);
  // When there is nothing to quote, `more` stands in: it is not next to itself in the turn order.
  const turn = [lines.more, lines.else, quotable ? lines.quote(quote) : lines.more, lines.again];
  return turn[Math.max(0, sentences - 1) % turn.length];
}

// Longer openers first. "Mình hiểu rồi" is a sentence of its own, not an opener.
const OPENER =
  /^(?:mình\s+(?:nghe\s+(?:bạn\s+)?nói|biết|thấy|hiểu|nghĩ|tin|nghe)(?!\s+rồi(?![\p{L}\p{M}]))(?:\s+(?:là|rằng))?|i\s+(?:know|see|think|believe|heard)(?:\s+that)?)(?![\p{L}\p{M}\p{N}'’])[\s:,]*/iu;

/**
 * A notebook line without "Mình biết" or "I think" in front: the model opens right
 * and wrong beliefs differently, which would give the marks away before the quiz.
 */
export function plainBelief(line: string): string {
  const text = line.normalize("NFC").trim();
  const rest = text.replace(OPENER, "");
  if (rest === text || !/[\p{L}\p{N}]/u.test(rest)) return line;
  const [first] = rest;
  return first.toLocaleUpperCase("vi") + rest.slice(first.length);
}

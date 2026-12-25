// The fence on the goldfish's own mouth and notebook. The model writes a line; this
// code lets it out only if it uses no lesson word that nobody has said yet and does
// not hold the child's words up against them. A spoken line that fails is replaced by
// one written here, which carries no lesson content; a notebook line that fails is
// replaced by the child's own words (see notebookLine).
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

/** Northern or bookish words and the southern ones a child says for them: a lesson word in either form gives nothing away once the other was said. */
const SAME_WORD: Record<string, string> = {
  vào: "vô", rơi: "rớt", nghìn: "ngàn", sang: "qua", vỡ: "bể", lớn: "bự", to: "bự", nhanh: "lẹ",
};

/** One form for words that differ only by dialect (vi) or by a final s (en). */
function sameForm(word: string, lang: Lang): string {
  if (lang === "vi") return SAME_WORD[word] ?? word;
  if (word.length < 4 || word.endsWith("ss")) return word;
  return word.replace(/(?<=ch|sh|ss|x)es$|s$/, "");
}

type Said = readonly { text: string }[];

/** Lesson words in the line that nobody has said. The lesson's words are those of its title, ideas and quiz questions. */
export function unsaidWords(line: string, lesson: Lesson, said: Said): string[] {
  const form = (w: string) => sameForm(w, lesson.lang);
  const secret = new Set([lesson.title, ...lesson.keyPoints.flatMap((k) => [k.text, k.question])].flatMap((t) => contentWords(t, lesson.lang)).map(form));
  const heard = new Set(said.flatMap((u) => words(u.text)).map(form));
  return [...new Set(contentWords(line, lesson.lang))].filter((w) => secret.has(form(w)) && !heard.has(form(w)));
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

/**
 * Northern particles in the model's Vietnamese, in their southern form. "thế" is
 * changed only where it stands for "vậy": not in "thế giới", "như thế", "thay thế".
 */
export function southern(line: string): string {
  return line
    .normalize("NFC")
    .replace(/(?<![\p{L}\p{M}])(n)hé(?![\p{L}\p{M}])/giu, "$1ha")
    .replace(/(?<![\p{L}\p{M}])nhỉ(?=\s*[?？])/giu, "ta") // wondering: "đi đâu ta?"
    .replace(/(?<![\p{L}\p{M}])nhỉ(?![\p{L}\p{M}])/giu, "ha")
    .replace(/(?<=(?:^|[.,!?…:;])\s*)(t)hế(?= (?!(?:giới|gian|kỷ|kỉ|hệ|nào|lực|trận|năng|mạnh|chiến|vận|cờ|đứng)(?![\p{L}\p{M}])))/giu, (_, t) => (t === "T" ? "Vậy" : "vậy"))
    .replace(/(?<=(?<![\p{L}\p{M}])(?:sao|gì|đâu|nào|ai) )thế(?=\s*(?:$|\p{P}|hả|bạn))/giu, "vậy");
}

/** Both are matched against normalize()d text with a space at each end, so "don't" reads "don t". */
const UNSURE: Record<Lang, RegExp> = {
  vi: / (không|hông|hong|hổng|chưa|chẳng|chả|đâu)( (có|ai|được|hề|nghe|bạn))* (biết|rõ|hiểu|chắc|nhớ|nói|kể|dạy|nhắc) | (mình|tôi) (chỉ|mới)( (chỉ|mới))* biết /,
  en: / ((do|does|did|have|has|is|am|are|was)( not|n ?t| n ?t)|cannot|can ?t|never|nobody|no one|not)( (has|have|yet|really|quite|even|been))* (know|understand|remember|sure|certain|clear|say|said|tell|told|teach|taught|mention|mentioned) | (unsure|unclear|no idea|(all|only) (that )?(i|we) (really )?know) /,
};
const ADDED: Record<Lang, RegExp> = {
  vi: / (không|hông|hong|hổng|chẳng|chả|chưa|chứ|thay vì|giờ|có lẽ|hình như|chắc là|bạn (ấy )?(nói|kể|dạy|giảng|bảo)) /,
  en: / (not|n t|dont|doesnt|isnt|arent|cant|wont|didnt|cannot|no|never|nobody|nothing|without|instead|rather|now|anymore|maybe|perhaps|probably|might|the child|you (said|told|taught)) /,
};

/**
 * What goes in the notebook for a claim, or null when the claim must be refused.
 * The notebook is open while the child teaches, so its wording may not give the marks away.
 * - "..., but I do not know how" is the model's own sign that nothing was taught. Refused,
 *   unless the quoted words are themselves about not knowing ("giặc không biết có cọc").
 * - A lesson word nobody has said, or a "not from eating dirt" the child did not say in
 *   that sentence, is the model's addition. The child did teach something, so the mark
 *   stands and the notebook holds the child's words as they were said.
 */
export function notebookLine(claim: { quote: string; fishBelieves: string }, lesson: Lesson, said: Said, sentence: string): string | null {
  const { lang } = lesson;
  const flat = (t: string) => ` ${normalize(t)} `;
  const belief = flat(claim.fishBelieves);
  if (/[?？]/.test(claim.fishBelieves) || (UNSURE[lang].test(belief) && !UNSURE[lang].test(flat(claim.quote)))) return null;

  const line = plainBelief(claim.fishBelieves);
  const added = ADDED[lang].test(belief) && !ADDED[lang].test(flat(sentence)) && !UNSURE[lang].test(flat(sentence));
  if (added || unsaidWords(line, lesson, said).length > 0) return ownWordsLine(claim.quote);
  return lang === "vi" ? southern(line) : line;
}

/** The child's words as a sentence: a capital, a full stop, nothing else changed. */
function ownWordsLine(quote: string): string {
  const text = quote.normalize("NFC").replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
  const [first = ""] = text;
  return `${first.toLocaleUpperCase("vi")}${text.slice(first.length)}.`;
}

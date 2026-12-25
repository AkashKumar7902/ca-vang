// The fence on the goldfish's notebook. The model words what the goldfish now
// believes; this code writes it down only if every word in it that carries something
// was said by a child, and if it does not hint that something is missing or wrong.
// What fails is replaced by the child's own words (see notebookLine).
// It works on words: a sentence that puts the children's own words together in a new
// way still passes.
// What the goldfish SAYS is never the model's: reply.ts writes it.
import type { Lang, Lesson } from "../types";
import { normalize, words } from "./text";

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
    và hay hoặc nhưng mà thì rồi nên vì nếu khi vậy thế còn như để do ở với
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
    of to for with by at in on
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

/** One form for words that differ only by dialect (vi) or by their ending (en): "make", "makes", "making". */
function sameForm(word: string, lang: Lang): string {
  if (lang === "vi") return SAME_WORD[word] ?? word;
  return word.endsWith("ss") ? word : word.replace(/(?<=.{3})(?:ing|es|ed|e|s)$/, "");
}

/** The words of a text that carry something, in their one form, in order. */
export function contentForms(text: string, lang: Lang): string[] {
  return contentWords(text, lang).map((w) => sameForm(w, lang));
}

type Said = readonly { text: string }[];

/** Words in the line that carry something and that nobody has said. */
export function unsaidWords(line: string, lang: Lang, said: Said): string[] {
  const heard = new Set(said.flatMap((u) => words(u.text)).map((w) => sameForm(w, lang)));
  return [...new Set(contentWords(line, lang))].filter((w) => !heard.has(sameForm(w, lang)));
}

/** "không khí" (air) holds no "not". A "not" at the very end ("ăn đất đâu", "là khói không") is about its whole clause. */
const NOT: Record<Lang, RegExp> = {
  vi: / (?:không(?! khí )|hông|hong|hổng|hỏng|chẳng|chả|chưa|đâu)(?= )/,
  en: / (?:not|\p{L}*n t|dont|doesnt|isnt|arent|cant|wont|didnt|cannot|no|never|nobody|nothing|without)(?= )/u,
};
const CLAUSE_END: Record<Lang, RegExp> = {
  vi: /[,;:.!?…\n]+|\s(?:mà|nhưng|chứ)(?=\s)/iu,
  en: /[,;:.!?…\n]+|\s(?:but|because)(?=\s)/iu,
};

/** The words that a "not" is about: those after it in its clause. */
function deniedWords(text: string, lang: Lang): Set<string> {
  return new Set(
    text.split(CLAUSE_END[lang]).flatMap((clause) => {
      const said = ` ${normalize(clause)} `;
      const not = NOT[lang].exec(said);
      if (!not) return [];
      const after = contentForms(said.slice(not.index + not[0].length), lang);
      return after.length > 0 ? after : contentForms(said, lang);
    }),
  );
}

/**
 * True when the text says nothing the earlier words did not: every word that carries
 * something is among them, and what one of the two denies the other does not state.
 * One word alone is no repeat.
 */
export function repeats(text: string, earlier: string, lang: Lang): boolean {
  const flat = (t: string) => ` ${normalize(t)} `;
  if (ADDED[lang].test(flat(text)) && !ADDED[lang].test(flat(earlier))) return false;
  const known = new Set(words(earlier).map((w) => sameForm(w, lang)));
  const said = new Set(contentForms(text, lang));
  const [deniedNow, deniedBefore] = [deniedWords(text, lang), deniedWords(earlier, lang)];
  return said.size > 1 && [...said].every((w) => known.has(w) && deniedNow.has(w) === deniedBefore.has(w));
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
 * Northern particles in a belief the model worded, in their southern form. "thế" is
 * changed only where it stands for "vậy": not in "thế giới", "như thế", "thay thế".
 */
export function southern(line: string): string {
  return line
    .normalize("NFC")
    .replace(/(?<![\p{L}\p{M}])(n)hé(?![\p{L}\p{M}])/giu, "$1ha")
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
  en: / (not|\p{L}*n t|dont|doesnt|isnt|arent|cant|wont|didnt|cannot|no|never|nobody|nothing|without|instead|rather|now|anymore|maybe|perhaps|probably|might|the child|you (said|told|taught)) /u,
};

/**
 * What goes in the notebook for a claim, or null when the claim must be refused.
 * The notebook is open while the child teaches, so its wording may not give the marks away.
 * - "..., but I do not know how" is the model's own sign that nothing was taught. Refused,
 *   unless the quoted words are themselves about not knowing ("giặc không biết có cọc").
 * - A word nobody has said ("..., so it is gone"), or a "not from eating dirt" the child
 *   did not say in that sentence, is the model's addition. The child did teach something,
 *   so the mark stands and the notebook holds the child's words as they were said.
 */
export function notebookLine(claim: { quote: string; fishBelieves: string }, lesson: Lesson, said: Said, sentence: string): string | null {
  const { lang } = lesson;
  const flat = (t: string) => ` ${normalize(t)} `;
  const belief = flat(claim.fishBelieves);
  if (/[?？]/.test(claim.fishBelieves) || (UNSURE[lang].test(belief) && !UNSURE[lang].test(flat(claim.quote)))) return null;

  const line = plainBelief(claim.fishBelieves);
  const added = ADDED[lang].test(belief) && !ADDED[lang].test(flat(sentence)) && !UNSURE[lang].test(flat(sentence));
  const unsaid = unsaidWords(line, lang, said);
  if (added || unsaid.length > 0) return ownWordsLine(unsaid.length > 1 ? claim.quote : partMeant(claim.quote, line, lang));
  return lang === "vi" ? southern(line) : line;
}

/** Where one thing said ends and the next begins; the joining word opens the next. */
const NEXT_PART: Record<Lang, RegExp> = {
  vi: /[,;.!:]\s*|\s+(?=(?:khi|lúc|còn|nhưng)\s)/iu,
  en: /[,;.!:]\s*|\s+(?=(?:when|while|because|and|but|so)\s)/iu,
};
const JOINS: Record<Lang, RegExp> = { vi: /^(?:khi|lúc|còn|nhưng)\s+/iu, en: /^(?:when|while|because|and|but|so)\s+/iu };

/**
 * One sentence can teach two ideas: "plants give out oxygen when they make their food". For
 * the idea the model worded as "plants make their own food", the child's words are "they
 * make their food". Only a whole part at either end is left out, only one that shares no
 * more than one word with the model's line, and never when the rest would be a fragment.
 * Not for a line with several words nobody said: they may be other words for that very part.
 */
function partMeant(quote: string, line: string, lang: Lang): string {
  const meant = new Set(contentForms(line, lang));
  const other = (part: string) => {
    const forms = contentForms(part, lang);
    return forms.length > 2 && forms.filter((w) => meant.has(w)).length < 2;
  };
  const parts = quote.split(NEXT_PART[lang]).filter(Boolean);
  const first = parts.findIndex((p) => !other(p));
  const last = parts.findLastIndex((p) => !other(p));
  if (first < 0 || (first === 0 && last === parts.length - 1)) return quote;
  const kept = quote.slice(quote.indexOf(parts[first]), quote.lastIndexOf(parts[last]) + parts[last].length).replace(JOINS[lang], "");
  return contentForms(kept, lang).filter((w) => meant.has(w)).length < 2 ? quote : kept;
}

/** The child's words as a sentence: a capital, a full stop, nothing else changed. */
function ownWordsLine(quote: string): string {
  const text = quote.normalize("NFC").replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
  const [first = ""] = text;
  return `${first.toLocaleUpperCase("vi")}${text.slice(first.length)}.`;
}

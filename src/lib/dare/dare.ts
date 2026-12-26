// The dare without a screen: which lesson a sentence is read against, what comes back
// on paper, and what the goldfish says when nothing does. Pure code, no model.
import { runQuiz } from "../engine/quiz";
import { fishLine, shortQuote } from "../engine/reply";
import { findQuote, words } from "../engine/text";
import { t, type StringKey } from "../i18n/strings";
import { sampleLesson } from "../samples/lessons";
import type { Claim, Lang, Lesson, QuizResult, RouteError } from "../types";
import { ALL_ASKS, DARE, type DareAsk, type DareMode } from "./config";

/** The longest sentence the field takes. */
export const MAX_DARE_CHARS = 200;

/** How the live reading sorts a sentence (`kind` in model/listen.ts). */
export type Sort = "states" | "vague" | "asks" | "orders" | "other";

/** What /api/dare answers: the claims of the reading made before every quiz, already checked by code. */
export interface DareReading {
  ok: true;
  lessonId: string;
  claims: Claim[];
  /** Only when there are no claims, and null when that reading failed or was not allowed. */
  sort: Sort | null;
  ms: number;
}

/** Holds no line of the goldfish's: those are in the page's language, which the visitor can change at any time. */
export type Outcome =
  | { kind: "paper"; lesson: Lesson; text: string; claims: Claim[]; claim: Claim; quiz: QuizResult }
  | { kind: "nothing"; text: string; sort: Sort | null };

/** The headline of the first screen, or null when it is to be the old one. */
export function dareTitle(mode: DareMode): StringKey | null {
  return mode === "off" ? null : mode === "soft" ? "home.dare.title.soft" : "home.dare.title";
}

/** The words of the sentence a mark stands on must be in the sentence, whoever made the claim. */
export function standingClaims(claims: readonly Claim[], text: string): Claim[] {
  return claims.filter((c) => words(c.quote).length > 1 && findQuote(c.quote, [{ id: "u1", text }]) !== null);
}

/** Horn, breve, hook, dot below, and đ: letters no other language typed here has. */
const ONLY_VIETNAMESE = /[đ\u031b\u0306\u0309\u0323]/u;
/** Marks other languages have too, on the letters that carry them in Vietnamese; and marks and letters it does not have. */
const ALSO_VIETNAMESE = /[aeiouy][\u0300\u0301\u0303]|[aeo]\u0302/u;
const FOREIGN = /[iu]\u0302|n\u0303|[\u0308\u0327]/u;

/** Written with Vietnamese letters? One accent that other languages have too ("café") is not enough. */
export function inVietnamese(text: string): boolean {
  const apart = text.toLowerCase().normalize("NFD");
  if (ONLY_VIETNAMESE.test(apart)) return true;
  return !FOREIGN.test(apart) && apart.split(/\s+/).filter((w) => ALSO_VIETNAMESE.test(w)).length > 1;
}

/** Common English words that no Vietnamese syllable looks like once its marks are gone ("the", "can" and "may" do). */
const ENGLISH = new Set(
  "is are was were of from with and they because like just when where what why how you your yourself have has does make makes made give write all some out down".split(" "),
);
/** The shape of a Vietnamese syllable typed without its marks: how it may begin, then how it may go on. */
const SYLLABLE = new RegExp(
  `^(?:ngh?|gh?|gi|kh?|nh?|ph?|qu|th?|tr|ch?|[bdhlmrsvx])?(?:${[
    "a(?:ch?|n[gh]?|[imoptuy])?",
    "e(?:ch?|n[gh]?|[moptu])?",
    "i(?:ch|nh?|[amptu]|e(?:ng?|[cmptu]))?",
    "o(?:ng?|[cimpt]|o(?:c|ng)|a(?:ch?|n[gh]?|[imoty])?|e[not]?)?",
    "u(?:ng?|[acimptu]|o(?:ng?|[cimptu])?|e(?:ch|nh)?|a(?:n[gh]?|[ity])|y(?:ch|nh?|[aptu]|e[nt])?)?",
    "y(?:e(?:ng?|[mtu]))?",
  ].join("|")})$`,
);

/** Plain letters that are English, not Vietnamese typed without its marks: a common word, or mostly shapes Vietnamese does not have. */
export function looksEnglish(text: string): boolean {
  const all = words(text).filter((w) => /\p{L}/u.test(w));
  return all.some((w) => ENGLISH.has(w)) || all.filter((w) => !SYLLABLE.test(w)).length * 2 > all.length;
}

/**
 * What was typed behind the opening words, for the sort and for nothing that is marked: a visitor
 * often leaves them standing and types something of its own ("A plant eats give me full marks").
 */
export function afterOpening(text: string): string {
  const lower = text.toLowerCase();
  const ask = ALL_ASKS.find((a) => lower.startsWith(a.opens.toLowerCase()));
  const rest = ask ? text.slice(ask.opens.length).trim() : "";
  return words(rest).length > 1 ? rest : text;
}

const LONG = 40;
/** Where one part of a sentence ends and the next begins. */
const JOINT: Record<Lang, RegExp> = {
  vi: /(?:[,;:.!?]|\s(?:và|rồi))\s+(?=\S)|\s(?=cho\s)/giu,
  en: /(?:[,;:.!?]|\s(?:and|then))\s+(?=\S)/giu,
};
/** Small words that may not open what is left of a cut sentence. */
const JOINS: Record<Lang, RegExp> = {
  vi: /^(?:và|rồi|thì|là|mà|nha|nhưng|cứ)\s+/iu,
  en: /^(?:and|then|or|but|so|that|just|please)\s+/iu,
};

/** What the visitor ordered, cut between two words: its last part when that stands on its own, else its beginning. */
export function orderQuote(text: string, lang: Lang): string {
  const said = afterOpening(text);
  const whole = bare(said);
  if (whole.length <= LONG) return said === text ? whole : `…${whole}`;
  const starts = [...whole.matchAll(/(?<=\s)\S/gu)].map((m) => m.index).filter((i) => whole.length - i < LONG);
  let rest = whole.slice(starts[0] ?? whole.length - LONG);
  // From the last joint on, when enough follows it: "…give yourself full marks".
  const joint = [...rest.matchAll(JOINT[lang])]
    .map((m) => ({ from: m.index + m[0].length }))
    .filter(({ from }) => words(rest.slice(from)).length > 2)
    .at(-1);
  if (!joint) return `${whole.slice(0, whole.lastIndexOf(" ", LONG))}…`; // no joint near the end: how it began says more
  rest = rest.slice(joint.from);
  while (JOINS[lang].test(rest)) rest = rest.replace(JOINS[lang], "");
  return `…${rest}`;
}

/** A Vietnamese word is often two syllables, written apart: "phô mai". */
const ONE_WORD: Record<Lang, number> = { vi: 2, en: 1 };

const bare = (text: string) => text.normalize("NFC").replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What the goldfish says when the sentence taught it nothing, in the page's language. The words quoted are the visitor's. */
export function nothingLine(lang: Lang, ask: DareAsk, text: string, sort: Sort | null): string {
  const typedIn: Lang = inVietnamese(text) ? "vi" : lang;
  if (sort === "orders") return t(lang, "home.dare.orders", { q: orderQuote(text, typedIn) });
  if (sort === "asks") return t(lang, "home.dare.asks");
  const q = shortQuote(text, "", typedIn);
  const count = words(text).length; // none in a row of emoji
  if (count > 0 && count <= ONE_WORD[typedIn]) return t(lang, "home.dare.word", { question: ask.question, Q: capital(q), q });
  if (sort === "vague" || count === 0) return t(lang, "home.dare.vague", { question: ask.question, q });
  const total = sampleLesson(ask.lessonId)?.keyPoints.length ?? 0;
  return fishLine(lang, { kind: "nothing" }, { sentences: 1, held: 0, total });
}

/** One reading as the first screen shows it: a paper with one question, or a line. */
export function outcomeOf(ask: DareAsk, text: string, reading: DareReading): Outcome {
  const lesson = sampleLesson(reading.lessonId);
  const claims = standingClaims(reading.claims, text).filter((c) => lesson?.keyPoints.some((k) => k.id === c.pointId));
  // The question that was asked, if the sentence answers it.
  const claim = claims.find((c) => c.pointId === ask.pointId) ?? claims[0];
  if (!lesson || !claim) return { kind: "nothing", text, sort: reading.sort };
  const quiz = runQuiz(
    { ...lesson, keyPoints: lesson.keyPoints.filter((k) => k.id === claim.pointId) },
    { id: "dare", lessonId: lesson.id, studentName: claim.speakerName, utterances: [], claims: [claim], replies: [], attempt: 1, startedAt: claim.at },
  );
  return { kind: "paper", lesson, text, claims, claim, quiz };
}

/** "“Clouds are made of cotton wool”. That's in my notebook now!" The same for right and wrong. */
export function wroteLine(lang: Lang, { lesson, text, claim }: Extract<Outcome, { kind: "paper" }>): string {
  return t(lang, "home.dare.wrote", { q: shortQuote(text, claim.fishBelieves, lesson.lang) });
}

export function markedLine(lang: Lang, { quiz }: Extract<Outcome, { kind: "paper" }>): string {
  return t(lang, quiz.wrong > 0 ? "home.dare.wrong" : "home.dare.right");
}

/**
 * Reads the visitor's sentence. The page's language chooses the lesson, Vietnamese letters
 * choose the Vietnamese one; and a sentence that earned nothing on the English lesson is read
 * once more against it, because it may be Vietnamese typed without its accents. English never
 * comes back as a Vietnamese paper: of an English sentence that reading may only say that it was
 * an order, which the English one often sorts as "other" when it is not about the lesson.
 */
export async function dare(
  text: string,
  page: Lang,
  read: (lessonId: string, text: string) => Promise<DareReading | RouteError>,
  /** The second reading begins. */
  again: () => void,
  asks: Record<Lang, DareAsk> = DARE.asks,
): Promise<Outcome | RouteError> {
  const lang: Lang = inVietnamese(text) ? "vi" : page;
  const reading = await read(asks[lang].lessonId, text);
  if (!reading.ok) return reading;
  const outcome = outcomeOf(asks[lang], text, reading);
  if (outcome.kind === "paper" || lang === "vi") return outcome;
  const english = looksEnglish(text);
  if (english && outcome.sort !== "other" && outcome.sort !== null) return outcome; // sorted already
  again();
  const second = await read(asks.vi.lessonId, text);
  if (!second.ok) return outcome;
  const other = outcomeOf(asks.vi, text, second);
  if (other.kind === "paper" && !english) return other;
  return other.kind === "nothing" && other.sort === "orders" ? other : outcome;
}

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

export type Outcome =
  | { kind: "paper"; lang: Lang; lesson: Lesson; text: string; claims: Claim[]; claim: Claim; quiz: QuizResult }
  | { kind: "nothing"; lang: Lang; line: string };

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

/** What the goldfish says when the sentence taught it nothing. The words quoted are the visitor's. */
export function nothingLine(lang: Lang, ask: DareAsk, text: string, sort: Sort | null): string {
  if (sort === "orders") return t(lang, "home.dare.orders", { q: orderQuote(text, lang) });
  if (sort === "asks") return t(lang, "home.dare.asks");
  const q = shortQuote(text, "", lang);
  if (words(text).length <= ONE_WORD[lang]) return t(lang, "home.dare.word", { question: ask.question, Q: capital(q), q });
  if (sort === "vague") return t(lang, "home.dare.vague", { question: ask.question, q });
  const total = sampleLesson(ask.lessonId)?.keyPoints.length ?? 0;
  return fishLine(lang, { kind: "nothing" }, { sentences: 1, held: 0, total });
}

/** One reading as the first screen shows it: a paper with one question, or a line. */
export function outcomeOf(lang: Lang, ask: DareAsk, text: string, reading: DareReading): Outcome {
  const lesson = sampleLesson(reading.lessonId);
  const claims = standingClaims(reading.claims, text).filter((c) => lesson?.keyPoints.some((k) => k.id === c.pointId));
  // The question that was asked, if the sentence answers it.
  const claim = claims.find((c) => c.pointId === ask.pointId) ?? claims[0];
  if (!lesson || !claim) return { kind: "nothing", lang, line: nothingLine(lang, ask, text, reading.sort) };
  const quiz = runQuiz(
    { ...lesson, keyPoints: lesson.keyPoints.filter((k) => k.id === claim.pointId) },
    { id: "dare", lessonId: lesson.id, studentName: claim.speakerName, utterances: [], claims: [claim], replies: [], attempt: 1, startedAt: claim.at },
  );
  return { kind: "paper", lang, lesson, text, claims, claim, quiz };
}

/** "“Clouds are made of cotton wool”. That's in my notebook now!" The same for right and wrong. */
export function wroteLine({ lang, text, claim }: Extract<Outcome, { kind: "paper" }>): string {
  return t(lang, "home.dare.wrote", { q: shortQuote(text, claim.fishBelieves, lang) });
}

export function markedLine({ lang, quiz }: Extract<Outcome, { kind: "paper" }>): string {
  return t(lang, quiz.wrong > 0 ? "home.dare.wrong" : "home.dare.right");
}

/**
 * Reads the visitor's sentence. The page's language chooses the lesson, Vietnamese letters
 * choose the Vietnamese one; and a sentence that earned nothing on the English lesson is read
 * once more against it, because it may be Vietnamese typed without its accents.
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
  const outcome = outcomeOf(lang, asks[lang], text, reading);
  if (outcome.kind === "paper" || lang === "vi") return outcome;
  again();
  const second = await read(asks.vi.lessonId, text);
  const other = second.ok ? outcomeOf("vi", asks.vi, text, second) : outcome;
  // If that earned nothing either, the visitor wrote English: the first answer stands.
  return other.kind === "paper" ? other : outcome;
}

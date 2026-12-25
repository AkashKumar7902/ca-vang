// Everything the goldfish says while it is being taught. The model never speaks to
// the child: a line is chosen here from what just happened to the notebook, and the
// only lesson words in it are the child's own, quoted.
import type { Claim, FishReply, Lang, ListenRequest } from "../types";
import { repeats } from "./mouth";
import { normalize } from "./text";

export const MAX_QUOTE_CHARS = 60;

/**
 * What one listening answer did to the notebook. It never looks at right or wrong,
 * only at whether two verdicts on one idea differ.
 */
export type TeachEvent =
  | { kind: "all" } // every idea is held, right or wrong
  | { kind: "changed"; quote: string }
  | { kind: "new"; quote: string; ideas: number }
  | { kind: "repeat" }
  | { kind: "nothing" };

/** A listening request as this file reads it; `believed` is what the goldfish held before the answer. */
type Asked = Pick<ListenRequest, "lesson" | "utterances" | "newUtteranceIds" | "believed" | "sentenceCount">;

export function teachEvent({ lesson, utterances, newUtteranceIds, believed }: Asked, kept: readonly Claim[]): TeachEvent {
  const { lang } = lesson;
  const before = new Map(believed.map((b) => [b.pointId, b]));
  const isNew = kept.filter((c) => !before.has(c.pointId));
  if (lesson.keyPoints.every((k) => before.has(k.id) || isNew.some((c) => c.pointId === k.id))) return { kind: "all" };

  const changed = kept.filter((c) => {
    const old = before.get(c.pointId);
    if (!old) return false;
    if (old.said === undefined) return old.verdict !== c.verdict;
    // The very same sentence read differently is the model's change of mind, not the child's.
    const sentence = utterances.find((u) => u.id === c.utteranceId)?.text ?? c.quote;
    if (old.verdict !== c.verdict) return normalize(sentence) !== normalize(old.said);
    return !repeats(c.quote, old.said, lang) && normalize(c.quote) !== normalize(old.said);
  });
  if (changed.length > 0) return { kind: "changed", quote: changed[changed.length - 1].quote };
  if (isNew.length > 0) return { kind: "new", quote: isNew[isNew.length - 1].quote, ideas: isNew.length };

  // The model often stays silent about a repeat, so the new sentences are compared too.
  const fresh = utterances.filter((u) => newUtteranceIds.includes(u.id));
  const again =
    kept.length > 0 ||
    fresh.some((u) => believed.some((b) => b.said !== undefined && repeats(u.text, b.said, lang)));
  return { kind: again ? "repeat" : "nothing" };
}

interface Lines {
  /** A new idea: what it says, then what it asks. */
  one: { says: (q: string) => string; asks: string }[];
  several: { says: (k: number) => string; asks: string };
  count: (n: number, total: number) => string;
  changed: (q: string) => string;
  repeat: string;
  nothing: string[];
  all: (total: number) => string;
}

const LINES: Record<Lang, Lines> = {
  vi: {
    one: [
      { says: (q) => `«${q}». Mình ghi vô vở rồi nè!`, asks: "Rồi sao nữa bạn?" },
      { says: (q) => `Ồ! «${q}».`, asks: "Sao vậy hả bạn?" },
      { says: (q) => `Mình chép lại nha: «${q}».`, asks: "Còn gì nữa không bạn?" },
    ],
    several: { says: (k) => `Bạn dạy một lúc ${k} ý luôn! Mình ghi hết rồi nè.`, asks: "Còn nữa không bạn?" },
    count: (n, total) => `Mình mới ghi được ${n}/${total} ý à. Còn gì nữa không bạn?`,
    changed: (q) => `Ủa, mình sửa lại trong vở nha: «${q}».`,
    repeat: "Cái này mình ghi rồi nè. Bạn dạy mình ý khác đi!",
    nothing: [
      "Câu đó mình chưa ghi được gì hết á. Bạn giảng lại cho mình nha?",
      "Mình nghe mà chưa hiểu. Bạn nói kĩ hơn chút được không?",
    ],
    all: (total) => `Vở mình đủ ${total} ý rồi! Cho mình làm bài kiểm tra đi bạn!`,
  },
  en: {
    one: [
      { says: (q) => `“${q}”. That's in my notebook now!`, asks: "And then?" },
      { says: (q) => `Oh! “${q}”.`, asks: "Why is that?" },
      { says: (q) => `Let me copy that down: “${q}”.`, asks: "What else?" },
    ],
    several: { says: (k) => `${k} things at once! I wrote them all down.`, asks: "Anything else?" },
    count: (n, total) => `I only have ${n} of ${total} things so far. What else is there?`,
    changed: (q) => `Oh, I'll change my notebook: “${q}”.`,
    repeat: "I already have that one. Teach me a different bit!",
    nothing: [
      "I couldn't write anything down from that. Can you explain it to me?",
      "I heard you, but I don't get it yet. Can you say a bit more?",
    ],
    all: (total) => `My notebook has all ${total} things! Let me take the quiz!`,
  },
};

/** From the event alone, so a face can never tell a child that something was right or wrong. */
const MOOD: Record<TeachEvent["kind"], FishReply["mood"]> = {
  all: "delighted",
  changed: "delighted",
  new: "delighted",
  repeat: "curious",
  nothing: "confused",
};

/** The child's words without the marks around them, cut between two words when they are long. */
export function shortQuote(quote: string): string {
  const text = quote.normalize("NFC").replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu, "");
  if (text.length <= MAX_QUOTE_CHARS) return text;
  const room = text.slice(0, MAX_QUOTE_CHARS); // one letter is kept for the ellipsis
  const space = room.lastIndexOf(" ");
  return `${room.slice(0, space > 0 ? space : MAX_QUOTE_CHARS - 1).replace(/[\s\p{P}]+$/u, "")}…`;
}

export interface LineCount {
  /** Sentences said so far in the session; picks the line, so a session replays the same. */
  sentences: number;
  /** Ideas held after this answer. */
  held: number;
  total: number;
}

export function fishLine(lang: Lang, event: TeachEvent, { sentences, held, total }: LineCount): string {
  const lines = LINES[lang];
  const turn = Math.max(0, sentences - 1);
  switch (event.kind) {
    case "all":
      return lines.all(total);
    case "changed":
      return lines.changed(shortQuote(event.quote));
    case "repeat":
      return lines.repeat;
    case "nothing":
      return lines.nothing[turn % lines.nothing.length];
    case "new": {
      // One step further after every third line, so that it is not always the same opening that carries the count.
      const line = lines.one[(turn + Math.floor(turn / 3)) % lines.one.length];
      const says = event.ideas > 1 ? lines.several.says(event.ideas) : line.says(shortQuote(event.quote));
      const asks = event.ideas > 1 ? lines.several.asks : line.asks;
      return `${says} ${turn % 3 === 2 ? lines.count(held, total) : asks}`;
    }
  }
}

/** The goldfish's answer to one listening call. */
export function fishReply(asked: Asked, kept: readonly Claim[]): FishReply {
  const { lesson, utterances, believed, sentenceCount } = asked;
  const event = teachEvent(asked, kept);
  const text = fishLine(lesson.lang, event, {
    sentences: sentenceCount ?? utterances.length,
    held: new Set([...believed, ...kept].map((b) => b.pointId)).size,
    total: lesson.keyPoints.length,
  });
  return { mood: MOOD[event.kind], text, asksAbout: null, replaced: true };
}

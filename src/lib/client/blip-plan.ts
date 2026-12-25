// Works out the goldfish's blips from a text: pure, so it can be tested in silence.
import type { Lang, Mood } from "@/lib/types";

export interface Blip {
  /** Seconds from the start of the phrase. */
  at: number;
  length: number;
  hz: number;
}

interface Voice {
  hz: number;
  /** Seconds, 0.06 to 0.09. */
  length: number;
  gap: number;
  /** Pitch change over the whole phrase, as a share of hz: up for a question, down when sleepy. */
  slide: number;
}

const VOICES: Record<Mood, Voice> = {
  idle: { hz: 440, length: 0.075, gap: 0.05, slide: 0 },
  listening: { hz: 460, length: 0.07, gap: 0.05, slide: 0 },
  thinking: { hz: 390, length: 0.085, gap: 0.07, slide: -0.04 },
  curious: { hz: 520, length: 0.07, gap: 0.045, slide: 0.18 },
  confused: { hz: 410, length: 0.08, gap: 0.06, slide: 0.1 },
  delighted: { hz: 620, length: 0.06, gap: 0.035, slide: 0.12 },
  sleepy: { hz: 320, length: 0.09, gap: 0.1, slide: -0.12 },
  deaf: { hz: 350, length: 0.085, gap: 0.08, slide: -0.08 },
};

const WOBBLE = 0.06;
const PAUSE = 0.14;
/** Replies have about 22 words; this only guards against a runaway text. */
const MAX_BLIPS = 60;

/** Letters that only Vietnamese uses among our two languages. */
export function guessLang(text: string): Lang {
  return /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹàáãèéìíĩòóõùúũý]/i.test(text.normalize("NFC")) ? "vi" : "en";
}

function syllablesInWord(word: string, lang: Lang): number {
  if (!/[\p{L}\p{N}]/u.test(word)) return 0;
  if (lang === "vi") return 1; // Vietnamese writes each syllable as its own word
  return Math.max(1, word.toLowerCase().match(/[aeiouy]+/g)?.length ?? 0);
}

export function countSyllables(text: string, lang: Lang): number {
  return text.split(/\s+/).reduce((sum, word) => sum + syllablesInWord(word, lang), 0);
}

export function planBlips(text: string, mood: Mood, lang: Lang, random: () => number): Blip[] {
  const voice = VOICES[mood];
  const total = Math.min(MAX_BLIPS, countSyllables(text, lang));
  const blips: Blip[] = [];
  let at = 0;
  for (const word of text.split(/\s+/)) {
    for (let n = syllablesInWord(word, lang); n > 0 && blips.length < total; n -= 1) {
      const progress = total > 1 ? blips.length / (total - 1) : 1;
      const wobble = (random() * 2 - 1) * WOBBLE;
      blips.push({ at, length: voice.length, hz: voice.hz * (1 + voice.slide * progress + wobble) });
      at += voice.length + voice.gap;
    }
    if (/[.,!?;:…]["'”’)]*$/.test(word)) at += PAUSE;
  }
  return blips;
}

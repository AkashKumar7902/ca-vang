// The dare on the first screen, in one place: whether it is on, and what the goldfish asks.
// Everything else (screen, route, recordings, tests) reads this file and assumes no lesson.
// After a change of question or chips, record the chips again: scripts/capture-dare.mts.
import type { Lang } from "../types";

/**
 * "full": the dare as designed. "soft": the same with a headline that promises less.
 * "off": the first screen as it was before the dare.
 */
export type DareMode = "full" | "soft" | "off";

export interface DareAsk {
  /** A built-in lesson in the language of this question. */
  lessonId: string;
  /** The idea the question is about: its row is the one on the paper when a sentence teaches several. */
  pointId: string;
  /** The goldfish's bubble before anything is taught. */
  bubble: string;
  /** The question alone, as it stands in the middle of a sentence. */
  question: string;
  /** What the field already holds; ends in a space. */
  opens: string;
  /** Each completes `opens` to a sentence. */
  chips: [string, string, string];
}

const WATER_VI: DareAsk = {
  lessonId: "NUOC-1001",
  pointId: "k2",
  bubble: "Mây làm bằng gì vậy bạn? Mình là cá vàng, chưa ai dạy mình hết.",
  question: "mây làm bằng gì?",
  opens: "Mây là ",
  chips: ["bông gòn", "khói bếp", "hạt nước nhỏ xíu"],
};

const PLANT_EN: DareAsk = {
  lessonId: "PLANT-1002",
  pointId: "k1",
  bubble: "What does a plant eat? I'm a goldfish. Nobody has told me.",
  question: "what does a plant eat?",
  opens: "A plant eats ",
  chips: ["soil", "worms and flies", "food it makes itself"],
};

const WATER_EN: DareAsk = {
  lessonId: "WATER-1004",
  pointId: "k2",
  bubble: "What are clouds made of? I'm a goldfish. Nobody has told me.",
  question: "what are clouds made of?",
  opens: "Clouds are made of ",
  chips: ["cotton wool", "smoke from the kitchen", "tiny drops of water"],
};

export const DARE: { mode: DareMode; asks: Record<Lang, DareAsk> } = {
  mode: "soft", // set by the gate: evals/dare/README.md
  asks: { vi: WATER_VI, en: WATER_EN },
};

/** Every question written here, in use or not: all of them have their chips recorded. */
export const ALL_ASKS: DareAsk[] = [WATER_VI, PLANT_EN, WATER_EN];

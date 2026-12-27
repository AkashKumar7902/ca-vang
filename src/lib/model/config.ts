// Which model answers which job. Change models and settings here, nowhere else.

export type ModelRoute = "listen-live" | "listen-again" | "listen-audit" | "lesson" | "draw" | "draw-fine" | "drive-pick";

export interface ModelConfig {
  model: string;
  effort: "low" | "medium" | "high";
  /** Only claude-haiku-5-5 accepts this here; claude-opus-5-6 and claude-sonnet-5-6 answer 400, so leave it out for them. */
  thinkingOff?: true;
  maxTokens: number;
  /** Per attempt. The SDK's default is 10 minutes, far longer than a child will wait. */
  timeoutMs: number;
}

/**
 * The longest a child waits because a sentence is being read once more, counted from the first reading.
 * Then the goldfish says it could write nothing down; the re-read before the quiz still hears the sentence.
 */
export const LIVE_CEILING_MS = 8_000;

export const MODEL_CONFIG: Record<ModelRoute, ModelConfig> = {
  "listen-live": { model: "claude-haiku-5-5", effort: "low", thinkingOff: true, maxTokens: 1500, timeoutMs: 20_000 },
  // The same model, given time to think: only for a sentence the first reading found to be about the lesson and wrote nothing down for.
  "listen-again": { model: "claude-haiku-5-5", effort: "low", maxTokens: 4000, timeoutMs: LIVE_CEILING_MS },
  // Room to think over a long transcript; a cut-off answer would fail the whole audit. Billed by use, not by this cap.
  "listen-audit": { model: "claude-opus-5-6", effort: "low", maxTokens: 8000, timeoutMs: 45_000 },
  lesson: { model: "claude-opus-5-6", effort: "medium", maxTokens: 6000, timeoutMs: 90_000 },
  // The goldfish's sketch of a sentence. With thinking on, the small model keeps the joke; without it, it loses it.
  draw: { model: "claude-haiku-5-5", effort: "low", maxTokens: 6000, timeoutMs: 20_000 },
  // The first screen: the better hand, at about ten times the price of a drawing.
  "draw-fine": { model: "claude-sonnet-5-6", effort: "low", maxTokens: 2500, timeoutMs: 20_000 },
  // Which way a driver who believed the learner's words would go (lib/drive/picker.ts). The small model picked wrong too often.
  "drive-pick": { model: "claude-opus-5-6", effort: "low", maxTokens: 8000, timeoutMs: 45_000 },
};

/** Same job on another model (evals). Drops the thinking switch where the model would refuse it. */
export function withModel(config: ModelConfig, model: string): ModelConfig {
  const { thinkingOff, ...rest } = config;
  return { ...rest, model, ...(thinkingOff && model.startsWith("claude-haiku-5-5") ? { thinkingOff } : {}) };
}

// Which model answers which job. Change models and settings here, nowhere else.

export type ModelRoute = "listen-live" | "listen-again" | "listen-audit" | "lesson";

export interface ModelConfig {
  model: string;
  effort: "low" | "medium" | "high";
  /** Only claude-haiku-5-5 accepts this here; claude-opus-5-6 and claude-sonnet-5-6 answer 400, so leave it out for them. */
  thinkingOff?: true;
  maxTokens: number;
  /** Per attempt. The SDK's default is 10 minutes, far longer than a child will wait. */
  timeoutMs: number;
}

export const MODEL_CONFIG: Record<ModelRoute, ModelConfig> = {
  "listen-live": { model: "claude-haiku-5-5", effort: "low", thinkingOff: true, maxTokens: 1500, timeoutMs: 20_000 },
  // The same model, given time to think: only for a sentence the first reading found to be about the lesson and wrote nothing down for.
  "listen-again": { model: "claude-haiku-5-5", effort: "low", maxTokens: 4000, timeoutMs: 20_000 },
  // Room to think over a long transcript; a cut-off answer would fail the whole audit. Billed by use, not by this cap.
  "listen-audit": { model: "claude-opus-5-6", effort: "low", maxTokens: 8000, timeoutMs: 45_000 },
  lesson: { model: "claude-opus-5-6", effort: "medium", maxTokens: 6000, timeoutMs: 90_000 },
};

/** Same job on another model (evals). Drops the thinking switch where the model would refuse it. */
export function withModel(config: ModelConfig, model: string): ModelConfig {
  const { thinkingOff, ...rest } = config;
  return { ...rest, model, ...(thinkingOff && model.startsWith("claude-haiku-5-5") ? { thinkingOff } : {}) };
}

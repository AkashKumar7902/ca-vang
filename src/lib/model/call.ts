// The one place that talks to the Claude API. Every failure comes back as a
// RouteError; nothing here ever makes up a reply.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { RouteError } from "../types";
import type { ModelConfig, ModelRoute } from "./config";

export function hasKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function routeError(code: RouteError["code"], message: string): RouteError {
  return { ok: false, code, message };
}

export const noKey = () => routeError("no_key", "The model key is not set on this server.");

export async function callModel<S extends z.ZodType>(
  route: ModelRoute,
  config: ModelConfig,
  schema: S,
  system: string,
  content: Anthropic.MessageParam["content"],
  /** Give up after this long, tries again by the SDK included. */
  withinMs?: number,
): Promise<{ ok: true; output: z.infer<S>; ms: number } | RouteError> {
  if (!hasKey()) return noKey();

  const format = zodOutputFormat(schema);
  const started = performance.now();
  // One line per call, so spending can be read from the server log. Counts only, never the child's words.
  const log = (outcome: string, usage?: Anthropic.Usage) =>
    console.info(
      `[model] ${route} ${config.model} ${outcome} ${Math.round(performance.now() - started)}ms` +
        (usage ? ` in=${usage.input_tokens} out=${usage.output_tokens}` : ""),
    );

  // Whole milliseconds: Node throws on a fraction.
  const ceiling = withinMs === undefined ? undefined : AbortSignal.timeout(Math.ceil(withinMs));

  try {
    // The key is passed by hand so the SDK never falls back to somebody's `ant` login.
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: config.timeoutMs });
    const res = await client.messages.parse({
      model: config.model,
      max_tokens: config.maxTokens,
      system,
      messages: [{ role: "user", content }],
      ...(config.thinkingOff ? { thinking: { type: "disabled" as const } } : {}),
      output_config: {
        effort: config.effort,
        format: {
          ...format,
          // parse() throws on cut-off text before stop_reason can be read, which would
          // hide a refusal. Null here, then the stop reason below says what happened.
          parse: (text: string): z.infer<S> | null => {
            try {
              return format.parse(text);
            } catch {
              return null;
            }
          },
        },
      },
    }, { signal: ceiling });
    log(String(res.stop_reason), res.usage);

    if (res.stop_reason === "refusal") return routeError("model_refused", "The model declined to answer this.");
    if (res.stop_reason !== "end_turn" || res.parsed_output === null) {
      return routeError("model_failed", `The model gave no usable answer (${res.stop_reason}).`);
    }
    return { ok: true, output: res.parsed_output, ms: Math.round(performance.now() - started) };
  } catch (e) {
    if (ceiling?.aborted) {
      log("too_late");
      return routeError("model_failed", "The model did not answer in time.");
    }
    // APIConnectionError is a subclass of APIError, so it is tested first.
    if (e instanceof Anthropic.APIConnectionError) {
      log("connection_error");
      return routeError("model_failed", "The model could not be reached.");
    }
    if (e instanceof Anthropic.APIError) {
      log(`http_${e.status}`);
      console.error(`[model] ${route} ${e.status} ${e.type} ${e.message.slice(0, 300)}`);
      return routeError("model_failed", `The model call failed (${e.status ?? "no status"}).`);
    }
    log("error");
    console.error(`[model] ${route}`, e);
    return routeError("model_failed", "The model call failed.");
  }
}

/** A reply in plain text, for the one job with no schema: the goldfish's drawing. */
export async function callText(
  route: ModelRoute,
  config: ModelConfig,
  system: string,
  content: string,
): Promise<{ ok: true; text: string } | RouteError> {
  if (!hasKey()) return noKey();
  const started = performance.now();
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: config.timeoutMs, maxRetries: 0 }); // one try: a late drawing is no drawing
    const res = await client.messages.create({
      model: config.model,
      max_tokens: config.maxTokens,
      system,
      messages: [{ role: "user", content }],
      output_config: { effort: config.effort },
    });
    console.info(`[model] ${route} ${config.model} ${res.stop_reason} ${Math.round(performance.now() - started)}ms in=${res.usage.input_tokens} out=${res.usage.output_tokens}`);
    if (res.stop_reason !== "end_turn") return routeError("model_failed", `The model gave no usable answer (${res.stop_reason}).`);
    return { ok: true, text: res.content.map((b) => (b.type === "text" ? b.text : "")).join("") };
  } catch (e) {
    console.error(`[model] ${route}`, e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e);
    return routeError("model_failed", "The model call failed.");
  }
}

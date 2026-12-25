// Turns a teacher's text, photo or topic into a lesson. The share code and the
// teacher key are added by the route: they are not the model's business.
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { BRAND } from "../brand";
import { findQuote } from "../engine/text";
import type { Lesson, MakeLessonRequest, RouteError } from "../types";
import { callModel, routeError } from "./call";
import { MODEL_CONFIG } from "./config";
import { lessonPrompt, type LessonSource } from "./prompts";

export const MIN_POINTS = 4;
export const MAX_POINTS = 7;

const LessonOutput = z.object({
  source_text: z.string(), // first, so a photo is transcribed before it is quoted
  title: z.string(),
  grade: z.string(),
  key_points: z.array(
    z.object({
      text: z.string(),
      question: z.string(),
      ask_tonight: z.string(),
      label: z.string(),
      source_quote: z.string(),
    }),
  ),
});

export type LessonDraft = Omit<Lesson, "id">;

export async function makeLesson(
  req: MakeLessonRequest,
  now: number,
): Promise<{ ok: true; lesson: LessonDraft; ms: number } | RouteError> {
  const pasted = req.sourceText?.trim() ?? "";
  const source: LessonSource = pasted ? "text" : req.imageBase64 ? "photo" : "topic";
  const about = {
    title: req.title?.trim() || undefined,
    grade: req.grade?.trim() || undefined,
    ...(source === "text" ? { teacher_text: pasted } : {}),
    ...(source === "topic" ? { topic: req.topic?.trim() } : {}),
  };
  const content: Anthropic.ContentBlockParam[] = [{ type: "text", text: JSON.stringify(about) }];
  if (source === "photo") {
    content.unshift({
      type: "image",
      source: { type: "base64", media_type: req.imageMediaType ?? "image/jpeg", data: req.imageBase64! },
    });
  }

  const res = await callModel("lesson", MODEL_CONFIG.lesson, LessonOutput, lessonPrompt(BRAND.name, req.lang, source), content);
  if (!res.ok) return res;
  const out = res.output;

  // The teacher's own text is kept as typed; the model's copy counts only for a photo.
  const sourceText = source === "text" ? pasted : source === "photo" ? out.source_text.trim() : "";
  const keyPoints = out.key_points
    .filter((k) => k.text.trim() && k.question.trim())
    .slice(0, MAX_POINTS)
    .map((k, i) => ({
      id: `k${i + 1}`,
      text: k.text.trim(),
      question: k.question.trim(),
      askTonight: k.ask_tonight.trim(),
      label: k.label.trim(),
      // A quote that is not in the source is worse than no quote.
      sourceQuote: findQuote(k.source_quote, [{ id: "source", text: sourceText }]) ? k.source_quote.trim() : "",
    }));
  if (keyPoints.length < MIN_POINTS) {
    return routeError("model_failed", `Only ${keyPoints.length} ideas could be found; a lesson needs at least ${MIN_POINTS}. Give a longer text or a clearer photo.`);
  }

  return {
    ok: true,
    ms: res.ms,
    lesson: {
      title: req.title?.trim() || out.title.trim(),
      lang: req.lang,
      grade: req.grade?.trim() || out.grade.trim(),
      sourceText,
      keyPoints,
      createdAt: now,
      sample: false,
    },
  };
}

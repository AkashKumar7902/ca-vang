// The live reading, asked for one thing only: how it sorts the sentence. listen() uses that
// sort inside and does not give it out, so the same call is made here. sort.test.ts holds the
// two together: if the live reading's prompt, schema, settings or input change, it fails.
import { z } from "zod";
import { BRAND } from "../brand";
import { ownView } from "../engine/own-view";
import { callModel } from "../model/call";
import { MODEL_CONFIG } from "../model/config";
import { livePrompt } from "../model/prompts";
import type { Lesson, Utterance } from "../types";
import type { Sort } from "./dare";

const claims = z.array(
  z.object({
    point_id: z.string(),
    quote: z.string(),
    fish_believes: z.string(),
    clash: z.string(),
    verdict: z.enum(["taught_right", "taught_wrong"]),
  }),
);
const Output = z.object({
  heard: z.array(z.object({ id: z.string(), kind: z.enum(["states", "vague", "asks", "orders", "other"]), about: z.string(), claims })),
});

/** Null when the reading failed: the sort only picks a line, so nothing is lost but the joke. */
export async function sortOf(lesson: Lesson, said: Utterance): Promise<Sort | null> {
  const own = ownView(said.text, lesson.lang);
  const input = {
    lesson: { title: lesson.title, key_points: lesson.keyPoints.map(({ id, question, text }) => ({ id, question, text })) },
    goldfish_believes: [],
    child_said: [{ id: said.id, text: said.text, new: true, ...(own && { own_view: own }) }],
  };
  const res = await callModel("listen-live", MODEL_CONFIG["listen-live"], Output, livePrompt(BRAND.name, lesson.lang), JSON.stringify(input));
  return res.ok ? (res.output.heard[0]?.kind ?? null) : null;
}

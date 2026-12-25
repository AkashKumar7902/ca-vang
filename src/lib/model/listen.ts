// One listening call: the model proposes, the engine checks, the caller gets
// only claims whose quotes are really in the transcript.
import { z } from "zod";
import { BRAND } from "../brand";
import { checkClaims } from "../engine/claims";
import { fishReply, takenBack } from "../engine/reply";
import type { Claim, ListenCounts, ListenRequest, ListenResponse, ProposedClaim, RejectedClaim, RouteError } from "../types";
import { callModel } from "./call";
import { MODEL_CONFIG, type ModelConfig } from "./config";
import { auditPrompt, livePrompt } from "./prompts";

const claims = z.array(
  z.object({
    point_id: z.string(),
    verdict: z.enum(["taught_right", "taught_wrong"]),
    quote: z.string(),
    fish_believes: z.string(),
  }),
);
const AuditOutput = z.object({ claims });
const LiveOutput = z.object({
  claims,
  // Asked for by the prompt and never used: engine/reply.ts writes what the goldfish says.
  fish_reply: z.object({
    mood: z.enum(["curious", "confused", "delighted", "thinking"]),
    text: z.string(),
    asks_about: z.string().nullable(),
  }),
});

const fromModel = (list: z.infer<typeof claims>): ProposedClaim[] =>
  list.map((c) => ({
    pointId: c.point_id,
    verdict: c.verdict === "taught_right" ? "right" : "wrong",
    quote: c.quote,
    fishBelieves: c.fish_believes,
  }));

function count(
  config: ModelConfig,
  ms: number,
  proposed: number,
  accepted: Claim[],
  rejected: RejectedClaim[],
  lineReplaced: boolean,
): ListenCounts {
  const thrownOut: ListenCounts["thrownOut"] = {};
  for (const { reason } of rejected) thrownOut[reason] = (thrownOut[reason] ?? 0) + 1;
  const repeated = proposed - accepted.length - rejected.length;
  if (repeated > 0) thrownOut.repeated = repeated;
  return {
    model: config.model,
    ms,
    proposed,
    kept: accepted.length,
    thrownOut,
    lineReplaced,
  };
}

export async function listen(
  req: ListenRequest,
  now: number,
  config: ModelConfig = MODEL_CONFIG[req.mode === "live" ? "listen-live" : "listen-audit"],
): Promise<ListenResponse | RouteError> {
  const { lesson, utterances } = req;
  // Only what the model needs: no child's name, no teacher's text.
  const keyPoints = {
    title: lesson.title,
    key_points: lesson.keyPoints.map((k) => ({ id: k.id, text: k.text })),
  };

  if (req.mode === "audit") {
    // The audit is a fresh reading, so it is not told what the live model concluded.
    const input = { lesson: keyPoints, child_said: utterances.map((u) => ({ id: u.id, text: u.text })) };
    const res = await callModel("listen-audit", config, AuditOutput, auditPrompt(BRAND.name, lesson.lang), JSON.stringify(input));
    if (!res.ok) return res;
    const { accepted, rejected } = checkClaims(lesson, utterances, fromModel(res.output.claims), "audit", now);
    const counts = count(config, res.ms, res.output.claims.length, accepted, rejected, false);
    return { ok: true, claims: accepted, rejected, reply: null, model: config.model, ms: res.ms, counts };
  }

  const unheard = new Set(req.newUtteranceIds);
  const input = {
    lesson: keyPoints,
    goldfish_believes: req.believed.map((b) => ({ point_id: b.pointId, taught: b.verdict })),
    child_said: utterances.map((u) => ({ id: u.id, text: u.text, new: unheard.has(u.id) })),
  };
  const res = await callModel("listen-live", config, LiveOutput, livePrompt(BRAND.name, lesson.lang), JSON.stringify(input));
  if (!res.ok) return res;
  const { accepted, rejected } = checkClaims(lesson, utterances, fromModel(res.output.claims), "live", now, req.newUtteranceIds);
  const counts = count(config, res.ms, res.output.claims.length, accepted, rejected, true);
  const withdrawn = takenBack(req, accepted).map((b) => b.pointId);
  return {
    ok: true,
    claims: accepted,
    rejected,
    ...(withdrawn.length > 0 && { withdrawn }),
    reply: fishReply(req, accepted),
    model: config.model,
    ms: res.ms,
    counts,
  };
}

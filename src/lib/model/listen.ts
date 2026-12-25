// One listening call: the model proposes, the engine checks, the caller gets
// only claims whose quotes are really in the transcript.
import { z } from "zod";
import { BRAND } from "../brand";
import { checkClaims } from "../engine/claims";
import { closerIdea } from "../engine/filing";
import { fishReply, takenBack } from "../engine/reply";
import type { Claim, KeyPoint, ListenCounts, ListenRequest, ListenResponse, ProposedClaim, RejectedClaim, RouteError } from "../types";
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
  /** Asked before a second live reading, so that it counts against the caller's and the day's limits too. */
  mayReadAgain: () => Promise<boolean> = async () => true,
): Promise<ListenResponse | RouteError> {
  const { lesson, utterances } = req;
  // Only what the model needs: no child's name, no teacher's text.
  const shown = (points: KeyPoint[]) => ({ title: lesson.title, key_points: points.map((k) => ({ id: k.id, text: k.text })) });

  if (req.mode === "audit") {
    // The audit is a fresh reading, so it is not told what the live model concluded.
    const input = { lesson: shown(lesson.keyPoints), child_said: utterances.map((u) => ({ id: u.id, text: u.text })) };
    const res = await callModel("listen-audit", config, AuditOutput, auditPrompt(BRAND.name, lesson.lang), JSON.stringify(input));
    if (!res.ok) return res;
    const { accepted, rejected } = checkClaims(lesson, utterances, fromModel(res.output.claims), "audit", now);
    const counts = count(config, res.ms, res.output.claims.length, accepted, rejected, false);
    return { ok: true, claims: accepted, rejected, reply: null, model: config.model, ms: res.ms, counts };
  }

  const unheard = new Set(req.newUtteranceIds);
  const read = (points: KeyPoint[]) => {
    const input = {
      lesson: shown(points),
      goldfish_believes: req.believed
        .filter((b) => points.some((k) => k.id === b.pointId))
        .map((b) => ({ point_id: b.pointId, taught: b.verdict })),
      child_said: utterances.map((u) => ({ id: u.id, text: u.text, new: unheard.has(u.id) })),
    };
    return callModel("listen-live", config, LiveOutput, livePrompt(BRAND.name, lesson.lang), JSON.stringify(input));
  };
  const check = (output: z.infer<typeof LiveOutput>) =>
    checkClaims(lesson, utterances, fromModel(output.claims), "live", now, req.newUtteranceIds);

  const res = await read(lesson.keyPoints);
  if (!res.ok) return res;
  const { accepted: first, rejected } = check(res.output);
  let accepted = first;
  let ms = res.ms;

  // A claim about to replace a held belief, whose words fit another idea better: the model
  // reads once more with only that idea to file under. If it finds nothing there, or cannot be
  // asked, the first reading stands.
  const doubts = first.flatMap((claim) => {
    const idea = closerIdea(claim, lesson, req.believed);
    return idea ? [{ claim, idea }] : [];
  });
  const unread = doubts.map((d) => d.idea).filter((k) => !first.some((c) => c.pointId === k.id));
  if (unread.length > 0 && (await mayReadAgain())) {
    const again = await read(lesson.keyPoints.filter((k) => unread.includes(k)));
    if (again.ok) {
      ms += again.ms;
      accepted = [...first, ...check(again.output).accepted.filter((c) => unread.some((k) => k.id === c.pointId))];
    }
  }
  const moved = doubts.filter(({ idea }) => accepted.some((c) => c.pointId === idea.id)).map((d) => d.claim);
  accepted = accepted.filter((c) => !moved.includes(c));

  const counts = count(config, ms, res.output.claims.length, accepted, rejected, true);
  const withdrawn = takenBack(req, accepted).map((b) => b.pointId);
  return {
    ok: true,
    claims: accepted,
    rejected,
    ...(withdrawn.length > 0 && { withdrawn }),
    reply: fishReply(req, accepted),
    model: config.model,
    ms,
    counts,
  };
}

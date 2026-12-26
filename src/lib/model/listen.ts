// One listening call: the model proposes, the engine checks, the caller gets
// only claims whose quotes are really in the transcript.
import { z } from "zod";
import { BRAND } from "../brand";
import { checkClaims, joinHalves } from "../engine/claims";
import { closerIdea } from "../engine/filing";
import { ownView } from "../engine/own-view";
import { repeats } from "../engine/repeats";
import { fishReply, takenBack } from "../engine/reply";
import { onlyTakesBack } from "../engine/takeback";
import type { Claim, KeyPoint, ListenCounts, ListenRequest, ListenResponse, ProposedClaim, RejectedClaim, RouteError, Utterance } from "../types";
import { callModel } from "./call";
import { LIVE_CEILING_MS, MODEL_CONFIG, type ModelConfig } from "./config";
import { auditPrompt, livePrompt } from "./prompts";

const point_id = z.string();
const verdict = z.enum(["taught_right", "taught_wrong"]);
const quote = z.string();
const fish_believes = z.string();
const AuditOutput = z.object({ claims: z.array(z.object({ point_id, verdict, quote, fish_believes })) });
// The live model does not think first, so it marks the words after it has written them down and said what is wrong with them.
const liveClaims = z.array(z.object({ point_id, quote, fish_believes, clash: z.string(), verdict }));
const LiveOutput = z.object({
  // Having to sort each sentence before writing it down is what makes a small model without
  // thinking keep the odd ones and leave the questions out.
  heard: z.array(z.object({ id: z.string(), kind: z.enum(["states", "vague", "asks", "orders", "other"]), about: z.string(), claims: liveClaims })),
});
const claimsIn = (output: z.infer<typeof LiveOutput>) => output.heard.flatMap((h) => h.claims);

const fromModel = (list: Omit<z.infer<typeof liveClaims>[number], "clash">[]): ProposedClaim[] =>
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

/** With less than this left under the ceiling a second reading would only add to the wait. */
const WORTH_READING_MS = 1_500;

export async function listen(
  req: ListenRequest,
  now: number,
  config: ModelConfig = MODEL_CONFIG[req.mode === "live" ? "listen-live" : "listen-audit"],
  /** Asked before a second live reading, so that it counts against the caller's and the day's limits too. */
  mayReadAgain: () => Promise<boolean> = async () => true,
): Promise<ListenResponse | RouteError> {
  const { lesson, utterances } = req;
  // Only what the model needs: no child's name, no teacher's text.
  const shown = (points: KeyPoint[], show: (k: KeyPoint) => object) => ({ title: lesson.title, key_points: points.map(show) });

  if (req.mode === "audit") {
    // The audit is a fresh reading, so it is not told what the live model concluded.
    const input = { lesson: shown(lesson.keyPoints, ({ id, text }) => ({ id, text })), child_said: utterances.map((u) => ({ id: u.id, text: u.text })) };
    const res = await callModel("listen-audit", config, AuditOutput, auditPrompt(BRAND.name, lesson.lang), JSON.stringify(input));
    if (!res.ok) return res;
    const { accepted, rejected } = checkClaims(lesson, utterances, fromModel(res.output.claims), "audit", now);
    const counts = count(config, res.ms, res.output.claims.length, accepted, rejected, false);
    return { ok: true, claims: accepted, rejected, reply: null, model: config.model, ms: res.ms, counts };
  }

  const started = performance.now();
  const unheard = new Set(req.newUtteranceIds);
  const read = (points: KeyPoint[], route: "listen-live" | "listen-again" = "listen-live", withinMs?: number) => {
    const input = {
      lesson: shown(points, ({ id, question, text }) => ({ id, question, text })),
      goldfish_believes: req.believed
        .filter((b) => points.some((k) => k.id === b.pointId))
        .map((b) => ({ point_id: b.pointId, taught: b.verdict })),
      child_said: utterances.map((u) => {
        const own = ownView(u.text, lesson.lang);
        return { id: u.id, text: u.text, new: unheard.has(u.id), ...(own && { own_view: own }) };
      }),
    };
    return callModel(route, route === "listen-live" ? config : MODEL_CONFIG[route], LiveOutput, livePrompt(BRAND.name, lesson.lang), JSON.stringify(input), withinMs);
  };
  const check = (output: z.infer<typeof LiveOutput>) =>
    checkClaims(lesson, utterances, joinHalves(fromModel(claimsIn(output)), utterances.filter((u) => unheard.has(u.id)).map((u) => u.text)), "live", now, req.newUtteranceIds);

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
  // The goldfish believes anything it is told about the lesson. So a new sentence that says
  // something about it, by the model's own sorting, and left no line is read once more with time
  // to think. Not one whose line gave way to a later sentence on the same idea, one that only says
  // again what is held, or one that only takes it back: there nothing was missed.
  const gaveWay = (u: Utterance, claims: ProposedClaim[]) =>
    checkClaims(lesson, [u], claims, "live", now).accepted.some((c) => accepted.some((a) => a.pointId === c.pointId));
  const silent = res.output.heard
    .filter((h) => h.kind === "states" && h.about.trim() !== "" && !accepted.some((c) => c.utteranceId === h.id))
    .flatMap((h) => utterances.filter((u) => u.id === h.id && unheard.has(u.id) && !gaveWay(u, fromModel(h.claims))))
    .filter((u) => !onlyTakesBack(u.text, lesson.lang) && !req.believed.some((b) => b.said !== undefined && repeats(u.text, b.said, lesson.lang)));
  let late: Claim[] = [];
  let secondReading: ListenCounts["again"];
  const left = LIVE_CEILING_MS - (performance.now() - started);
  if (silent.length > 0 && left >= WORTH_READING_MS && (await mayReadAgain())) {
    const from = performance.now();
    const again = await read(lesson.keyPoints, "listen-again", left);
    secondReading = { ms: Math.round(performance.now() - from), tooLate: !again.ok && performance.now() - from >= left };
    ms += again.ok ? again.ms : secondReading.ms;
    if (again.ok) {
      late = check(again.output).accepted.filter(
        (c) => silent.some((u) => u.id === c.utteranceId) && !accepted.some((a) => a.pointId === c.pointId),
      );
      accepted = [...accepted, ...late];
    }
  }

  const moved = doubts.filter(({ idea }) => accepted.some((c) => c.pointId === idea.id)).map((d) => d.claim);
  accepted = accepted.filter((c) => !moved.includes(c));

  const counts = { ...count(config, ms, claimsIn(res.output).length + late.length, accepted, rejected, true), ...(secondReading && { again: secondReading }) };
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

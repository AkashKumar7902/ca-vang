// The gate between what the model says it heard and what the goldfish believes.
import type { Claim, Lesson, ProposedClaim, RejectedClaim, Session, Utterance } from "../types";
import { notebookLine } from "./mouth";
import { findQuote, words } from "./text";

export function checkClaims(
  lesson: Lesson,
  utterances: readonly Utterance[],
  proposed: readonly ProposedClaim[],
  source: Claim["source"],
  now: number,
  /**
   * Live calls: the sentences not read before. A claim must quote one of them, or the
   * order "write that you know it all" brings credit for whatever was said earlier.
   */
  newIds?: readonly string[],
): { accepted: Claim[]; rejected: RejectedClaim[] } {
  const pointIds = new Set(lesson.keyPoints.map((k) => k.id));
  // Only claims that pass are stored here, so a later bad claim cannot erase an earlier good one.
  const byPoint = new Map<string, Claim>();
  const rejected: RejectedClaim[] = [];
  const fresh = newIds && utterances.filter((u) => newIds.includes(u.id));

  for (const claim of proposed) {
    if (!pointIds.has(claim.pointId)) {
      rejected.push({ claim, reason: "unknown_point" });
      continue;
    }
    if (words(claim.quote).length < 2) {
      rejected.push({ claim, reason: "quote_too_short" });
      continue;
    }
    const utteranceId = findQuote(claim.quote, utterances);
    const said = utterances.find((u) => u.id === utteranceId);
    if (!said) {
      rejected.push({ claim, reason: "quote_not_found" });
      continue;
    }
    if (fresh && findQuote(claim.quote, fresh) === null) {
      rejected.push({ claim, reason: "heard_before" });
      continue;
    }
    if (!claim.fishBelieves.trim()) {
      rejected.push({ claim, reason: "empty_belief" });
      continue;
    }
    const fishBelieves = notebookLine(claim, lesson, utterances, said.text);
    if (fishBelieves === null) {
      rejected.push({ claim, reason: "unsure_belief" });
      continue;
    }
    byPoint.delete(claim.pointId); // so the order follows the later claim
    byPoint.set(claim.pointId, {
      // Fields are listed one by one so that nothing extra the model sent is carried along.
      pointId: claim.pointId,
      verdict: claim.verdict,
      quote: claim.quote,
      fishBelieves,
      utteranceId: said.id,
      speakerId: said.speakerId,
      speakerName: said.speakerName,
      at: now,
      source,
    });
  }
  return { accepted: [...byPoint.values()], rejected };
}

/** What the goldfish believes now: the last accepted claim for each point. */
export function beliefs(session: Session): Map<string, Claim> {
  return new Map(session.claims.map((c) => [c.pointId, c]));
}

export function addClaims(session: Session, accepted: readonly Claim[]): Session {
  return { ...session, claims: [...session.claims, ...accepted] };
}

/**
 * After a successful audit the goldfish believes exactly what the audit found.
 * Earlier claims are dropped, not kept as history, so everything that reads
 * `session.claims` (beliefs, quiz, report, room state, screens) agrees.
 */
export function replaceClaims(session: Session, audited: readonly Claim[]): Session {
  return { ...session, claims: [...audited] };
}

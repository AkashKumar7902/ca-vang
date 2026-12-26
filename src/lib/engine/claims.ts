// The gate between what the model says it heard and what the goldfish believes.
import type { Claim, CrossedOut, Lesson, ProposedClaim, RejectedClaim, Session, Utterance } from "../types";
import { notebookLine } from "./mouth";
import { onlyTakesBack } from "./takeback";
import { findQuote, quoteSpan, words } from "./text";

/**
 * The live model sometimes cuts one idea in two: "water goes up to the sky" and "the hotter the
 * faster". Two claims for one idea, marked the same, whose quotes stand side by side in a
 * sentence are one claim again, or only the second half would be kept and quoted.
 */
export function joinHalves(proposed: readonly ProposedClaim[], texts: readonly string[]): ProposedClaim[] {
  return proposed.reduce<ProposedClaim[]>((out, claim) => {
    const before = out.find((c) => c.pointId === claim.pointId && c.verdict === claim.verdict);
    for (const text of before ? texts : []) {
      const [a, b] = [quoteSpan(before!.quote, text), quoteSpan(claim.quote, text)];
      if (a && b && b.start >= a.end && words(text.slice(a.end, b.start)).length < 2)
        return out.map((c) => (c === before ? { ...c, quote: text.slice(a.start, b.end) } : c));
    }
    return [...out, claim];
  }, []);
}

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
    // The new sentences only: a child who says the same words again taught them now, not the first time.
    const utteranceId = findQuote(claim.quote, fresh ?? utterances);
    const said = utterances.find((u) => u.id === utteranceId);
    if (!said) {
      const before = fresh !== undefined && findQuote(claim.quote, utterances) !== null;
      rejected.push({ claim, reason: before ? "heard_before" : "quote_not_found" });
      continue;
    }
    if (onlyTakesBack(claim.quote, lesson.lang) || onlyTakesBack(said.text, lesson.lang)) {
      rejected.push({ claim, reason: "takes_back" });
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
      quote: asSaid(claim.quote, said.text),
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

/** The words are the same by now; a comma or capital the model dropped comes back from the child's sentence. */
function asSaid(quote: string, text: string): string {
  const span = text.includes(quote) ? null : quoteSpan(quote, text);
  return span ? text.slice(span.start, span.end) : quote;
}

/** What the goldfish believes now: the last accepted claim for each point. */
export function beliefs(session: Pick<Session, "claims">): Map<string, Claim> {
  return new Map(session.claims.map((c) => [c.pointId, c]));
}

/** `withdrawn`: ideas the child took back; what was held for them goes before the new claims come in, and the paper will say so. */
export function addClaims(session: Session, accepted: readonly Claim[], withdrawn: readonly string[] = []): Session {
  const held = beliefs(session);
  const dropped = withdrawn.flatMap((id): CrossedOut[] => {
    const line = held.get(id);
    return line ? [{ pointId: id, quote: line.quote, utteranceId: line.utteranceId, takenBack: true }] : [];
  });
  const before = (session.crossedOut ?? []).filter((c) => !withdrawn.includes(c.pointId));
  return {
    ...session,
    claims: [...session.claims.filter((c) => !withdrawn.includes(c.pointId)), ...accepted],
    // Taught again: the idea has a line once more.
    crossedOut: [...before, ...dropped].filter((c) => !accepted.some((a) => a.pointId === c.pointId)),
  };
}

/**
 * After a successful audit the goldfish believes exactly what the audit found.
 * Earlier claims are dropped, not kept as history, so everything that reads
 * `session.claims` (beliefs, quiz, report, room state, screens) agrees.
 * What the child saw in the notebook and this drops is listed, and so is what it adds, so that
 * the paper can say so. A line the child took back does not come in again.
 */
export function replaceClaims(session: Session, audited: readonly Claim[]): Session {
  const crossed = session.crossedOut ?? [];
  const claims = audited.filter((c) => !crossed.some((line) => line.takenBack && sameWords(session, line, c)));
  const held = beliefs(session);
  const kept = beliefs({ claims });
  // The idea is held the same way before and after, if only from another sentence of theirs.
  const sameIdea = (a?: Claim, b?: Claim) => a !== undefined && a.verdict === b?.verdict;
  // Or the same words are, marked otherwise or moved to an idea that had no line from them.
  const became = (line: Claim, c: Claim) =>
    sameWords(session, c, line) && (c.pointId === line.pointId || held.get(c.pointId)?.utteranceId !== c.utteranceId);
  const gone = [...held.values()].filter((line) => !sameIdea(line, kept.get(line.pointId)) && ![...kept.values()].some((c) => became(line, c)));
  // A line that stays under its own idea did not become this one, even when their words overlap.
  const stays = (line: Claim) => sameIdea(line, kept.get(line.pointId)) || sameWords(session, line, kept.get(line.pointId));
  const added = [...kept.values()].filter(
    (c) => !sameIdea(c, held.get(c.pointId)) && ![...held.values()].some((line) => became(line, c) && (line.pointId === c.pointId || !stays(line))),
  );
  return {
    ...session,
    claims,
    crossedOut: [
      ...crossed.filter((c) => !kept.has(c.pointId)), // before this reading, and not taught since
      ...gone.map(({ pointId, quote, utteranceId }) => ({ pointId, quote, utteranceId })),
    ],
    addedLate: added.map((c) => c.pointId),
  };
}

type Line = Pick<Claim, "quote" | "utteranceId">;

/** Do two lines quote words that overlap in one sentence? */
function sameWords(session: Session, a: Line, b?: Line): boolean {
  const text = session.utterances.find((u) => u.id === a.utteranceId)?.text;
  if (text === undefined || a.utteranceId !== b?.utteranceId) return false;
  const [x, y] = [quoteSpan(a.quote, text), quoteSpan(b.quote, text)];
  return x !== null && y !== null && x.start < y.end && y.start < x.end;
}

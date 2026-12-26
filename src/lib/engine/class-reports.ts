// One session at the front of the class becomes one report for each pupil the goldfish learnt
// something from. The server builds the stored reports with it; the browser, the sample board's.
import type { Claim, Lesson, Session, SessionReport, SessionTally } from "../types";
import { beliefs } from "./claims";
import { runQuiz } from "./quiz";
import { buildReport } from "./report";

/** Only the server gives out ids that start like this; api/report refuses them from a browser. */
export const CLASS_ID = "class-";

/** What every report of one session starts its id with, so that saving the session again finds them. */
const prefix = (sessionId: string) => `${CLASS_ID}${sessionId}-`;

export const isOfSession = (r: SessionReport, sessionId: string): boolean => r.id.startsWith(prefix(sessionId));

/** The same pupils and sentences the reports below hold. A sentence that taught two ideas is one sentence. */
export function sessionTally(session: Pick<Session, "claims">): SessionTally {
  const held = [...beliefs(session).values()];
  const sentences = (claims: Claim[]) => new Set(claims.map((c) => c.utteranceId)).size;
  return {
    pupils: new Set(held.map((c) => c.speakerId)).size,
    sentences: sentences(held),
    wrong: sentences(held.filter((c) => c.verdict === "wrong")),
  };
}

export function classReports(
  lesson: Lesson,
  session: Pick<Session, "id" | "utterances" | "claims">,
  /** The name or roll number the class screen showed for this seat. */
  nameOf: (speakerId: string) => string,
  now: number,
  madeUpNames: boolean,
): SessionReport[] {
  const bySpeaker = new Map<string, Claim[]>();
  for (const claim of beliefs(session).values()) {
    bySpeaker.set(claim.speakerId, [...(bySpeaker.get(claim.speakerId) ?? []), claim]);
  }
  return [...bySpeaker].map(([speakerId, claims]) => {
    const studentName = nameOf(speakerId);
    const own: Session = {
      id: session.id,
      lessonId: lesson.id,
      studentName,
      utterances: session.utterances.filter((u) => u.speakerId === speakerId),
      claims: claims.map((c) => ({ ...c, speakerName: studentName })),
      replies: [],
      attempt: 1, // attempts belong to a pupil who teaches the whole lesson alone
      startedAt: 0,
    };
    const report = buildReport(lesson, own, runQuiz(lesson, own), now, `${prefix(session.id)}${speakerId}`);
    return { ...report, sample: madeUpNames, inClass: true };
  });
}

/**
 * Reports an earlier save of this session left for pupils who are not in the new one, emptied: a
 * sentence was taken off the board, or read differently. The store cannot delete, so an empty
 * report takes the old one's place, without the name or the words; the board leaves it out.
 */
export function emptied(lesson: Lesson, sessionId: string, stored: readonly SessionReport[], fresh: readonly SessionReport[]): SessionReport[] {
  const blank: Session = {
    id: sessionId,
    lessonId: lesson.id,
    studentName: "",
    utterances: [],
    claims: [],
    replies: [],
    attempt: 1,
    startedAt: 0,
  };
  return stored
    .filter((r) => isOfSession(r, sessionId) && isHeard(r) && !fresh.some((f) => f.id === r.id))
    .map((r) => ({ ...buildReport(lesson, blank, runQuiz(lesson, blank), r.finishedAt, r.id), inClass: true }));
}

/** False for a report that was emptied. */
export const isHeard = (r: SessionReport): boolean => r.quiz.rows.some((row) => row.mark !== "unknown");

"use client";
// Takes the sentence from the first screen to the lesson: in this tab's storage, never in the address.
import { parseJson, readStored, writeStored } from "../client/storage";
import type { SavedTeach } from "../client/teach-core";
import { addClaims, beliefs } from "../engine/claims";
import { fishReply } from "../engine/reply";
import type { Claim, Lesson, Session, Utterance } from "../types";
import { standingClaims } from "./dare";

const KEY = "cavang.carried";

export interface Carried {
  lessonId: string;
  text: string;
  claims: Claim[];
}

function isCarried(v: unknown): v is Carried {
  const c = v as Partial<Carried> | null;
  return typeof c === "object" && c !== null && typeof c.lessonId === "string" && typeof c.text === "string" && Array.isArray(c.claims);
}

export function carry({ lessonId, text, claims }: Carried): void {
  writeStored(KEY, JSON.stringify({ lessonId, text, claims }), "session");
}

/** Hands the sentence over once, and only to its own lesson. */
export function takeCarried(lessonId: string): Carried | null {
  const carried = parseJson(readStored(KEY, "session"), isCarried);
  if (carried?.lessonId !== lessonId) return null;
  writeStored(KEY, null, "session");
  return carried;
}

/**
 * The lesson as if the sentence had been typed there: on the board, its line in the notebook,
 * the goldfish's usual answer in the bubble. A lesson in progress goes on; a marked one starts afresh.
 */
export function withCarried(saved: SavedTeach | null, carried: Carried, lesson: Lesson, studentName: string, newId: string, now: number): SavedTeach {
  const open = saved && !saved.quiz ? saved : null;
  if (open?.session.utterances.at(-1)?.text === carried.text) return open; // brought here a moment ago
  const before: Session = open?.session ?? {
    id: newId, lessonId: lesson.id, studentName, utterances: [], claims: [], replies: [], attempt: 1, startedAt: now,
  };
  const said: Utterance = { id: `u${before.utterances.length + 1}`, speakerId: "me", speakerName: studentName, text: carried.text, at: now, via: "typed" };
  const claims = standingClaims(carried.claims, carried.text)
    .filter((c) => lesson.keyPoints.some((k) => k.id === c.pointId))
    .map((c) => ({ ...c, utteranceId: said.id, speakerId: said.speakerId, speakerName: studentName, at: now }));
  const utterances = [...before.utterances, said];
  const believed = [...beliefs(before).values()].map(({ pointId, verdict, quote, utteranceId }) => ({
    pointId, verdict, quote, said: before.utterances.find((u) => u.id === utteranceId)?.text,
  }));
  const reply = fishReply({ lesson, utterances, newUtteranceIds: [said.id], believed, sentenceCount: utterances.length }, claims);
  const session = addClaims({ ...before, utterances }, claims);
  return {
    session: { ...session, replies: [...before.replies, { afterUtteranceId: said.id, reply }] },
    pending: open?.pending ?? [],
    quiz: null,
    auditFailed: false,
  };
}

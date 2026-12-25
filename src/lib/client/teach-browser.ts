// Joins the teaching core to the real clock, route, engine and storage.
import { addClaims, beliefs, replaceClaims } from "@/lib/engine/claims";
import { runQuiz } from "@/lib/engine/quiz";
import { listen } from "./api";
import { randomId } from "./ids";
import type { SavedTeach, TeachDeps } from "./teach-core";
import { realClock } from "./timers";

export const browserTeachDeps: TeachDeps = {
  clock: realClock,
  newId: randomId,
  listen,
  engine: { addClaims, beliefs, replaceClaims, runQuiz },
};

/** Guards against half-written or older saved data; anything odd means a fresh start. */
export function isSavedTeach(v: unknown): v is SavedTeach {
  if (typeof v !== "object" || v === null) return false;
  const { session, pending } = v as Partial<SavedTeach>;
  return (
    Array.isArray(pending) &&
    typeof session === "object" &&
    session !== null &&
    Array.isArray(session.utterances) &&
    Array.isArray(session.claims) &&
    Array.isArray(session.replies) &&
    typeof session.attempt === "number"
  );
}

// Plays a recorded session back. Only the listen call is replaced: the recorded
// answers go through the same TeachCore, engine and screen as live ones, so the
// notebook and the paper are worked out again, not stored.
import type { ListenRequest, ListenResponse, RouteError } from "@/lib/types";

/** One real session, captured by scripts/capture-session.mts. Answers are kept whole, fields we do not know included. */
export interface Recording {
  lessonId: string;
  /** ISO time of the capture. */
  recordedAt: string;
  /** Who the claims say was speaking. Not a real child. */
  speakerName: string;
  /** Sentence i was utterance "u<i+1>": the recorded claims point at those ids. */
  turns: { text: string; answer: ListenResponse }[];
  audit: ListenResponse;
}

/** The recorded wait, within what a viewer will sit through. */
export function answerDelay(answer: ListenResponse): number {
  const ms = Number.isFinite(answer.ms) ? answer.ms : 0;
  return Math.min(1_800, Math.max(700, ms));
}

/** Time to read the goldfish's last line before the next sentence is said. */
export function readingPause(lastLine: string | undefined): number {
  return lastLine ? Math.min(3_800, 1_400 + lastLine.length * 30) : 1_200;
}

export function replayListen(
  recording: Recording,
  wait: (ms: number) => Promise<void>,
): (request: ListenRequest) => Promise<ListenResponse | RouteError> {
  return async (request) => {
    const said = request.utterances.at(-1);
    const turn = recording.turns.find((t, i) => said?.id === `u${i + 1}` && said.text === t.text);
    const answer = request.mode === "audit" ? recording.audit : turn?.answer;
    // An answer belongs to its own words only; it is never given to others.
    if (!turn || !answer || request.lesson.id !== recording.lessonId) {
      return { ok: false, code: "bad_request", message: "These words are not in the recording." };
    }
    await wait(answerDelay(answer));
    return answer;
  };
}

/** The day of the capture in Vietnam, as people write it. */
export function recordedDay(recording: Recording, lang: "vi" | "en"): string {
  return new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", {
    day: "numeric",
    month: lang === "vi" ? "numeric" : "long",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(recording.recordedAt));
}

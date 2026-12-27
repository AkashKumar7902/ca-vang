// Words in, rides out: everything said at this visit is read again and becomes one ride for
// each junction. The route, the script that records the ready sentences and the test all call
// readDrive(), so what is tested is what drives.
import { findQuote } from "../engine/text";
import { routeError } from "../model/call";
import { MODEL_CONFIG } from "../model/config";
import { listen } from "../model/listen";
import { DRIVE } from "../samples/drive";
import type { RouteError, Utterance } from "../types";
import { combine, newestClaims, noteFor, placeClaim, type Heard } from "./combine";
import { pickEndings } from "./picker";
import { DRIVE_LIMITS, type DriveReading, type DriveRequest, type PickId } from "./types";

export interface ReadOptions {
  /** Asked before each of the two model calls; an error stops the reading. The route counts spending here. */
  mayCall?: () => Promise<RouteError | null>;
  /** What the two readings said, for the test's record. Never sent to a browser. */
  trace?: (seen: { claims: { pointId: string; verdict: "right" | "wrong"; quote: string }[]; heard: Heard[]; picks: PickId[]; ms: [number, number] }) => void;
}

/** Reading 1 gets this long for one try. A learner is standing at a junction. */
const FIRST_READING_MS = 20_000;

export async function readDrive(request: DriveRequest, { mayCall = async () => null, trace }: ReadOptions = {}): Promise<DriveReading | RouteError> {
  const { said, waived } = request;
  if (said.length > DRIVE_LIMITS.sentences || said.some((s) => s.text.length > DRIVE_LIMITS.chars)) {
    return routeError("too_long", `A visit holds at most ${DRIVE_LIMITS.sentences} sentences of ${DRIVE_LIMITS.chars} characters.`);
  }
  if (said.length === 0 || said.some((s) => s.text.slice(s.lead).trim() === "")) return routeError("bad_request", "Nothing was said.");
  const started = performance.now();

  let stopped = await mayCall();
  if (stopped) return stopped;
  const now = Date.now();
  const utterances = said.map(
    (s, i): Utterance => ({ id: `u${i + 1}`, speakerId: "me", speakerName: "me", text: s.text, at: 0, via: s.via === "spoken" ? "voice" : "typed" }),
  );
  const first = await listen(
    { lesson: DRIVE, utterances, newUtteranceIds: utterances.map((u) => u.id), believed: [], mode: "audit" },
    now,
    { ...MODEL_CONFIG["listen-audit"], timeoutMs: FIRST_READING_MS },
  );
  if (!first.ok) return first;
  const all = first.claims.flatMap((c) => placeClaim(c, said) ?? []);
  const heard = newestClaims(all);

  let picks: PickId[] = [];
  let pickMs = 0;
  if (heard.length > 0) {
    stopped = await mayCall();
    if (stopped) return stopped;
    const second = await pickEndings(heard.map((h) => ({ scene: h.scene, sentence: said[h.sentence].text, words: h.quote })));
    if (!second.ok) return second;
    ({ picks, ms: pickMs } = second);
  }

  trace?.({ claims: first.claims.map(({ pointId, verdict, quote }) => ({ pointId, verdict, quote })), heard, picks, ms: [first.ms, pickMs] });
  const newest = utterances.at(-1)!;
  const elsewhere = first.claims.some((c) => c.pointId === "k6" && findQuote(c.quote, [newest]) !== null);
  return { ok: true, rides: combine(heard, picks, said, waived), note: noteFor(said, all, elsewhere), ms: Math.round(performance.now() - started) };
}

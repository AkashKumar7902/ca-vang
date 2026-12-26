// The dare on the first screen: one sentence, read once as before every quiz (that reading alone
// marks) and once as while a child teaches (that one only sorts it, for the goldfish's line when
// nothing was written). Relative imports, as in the listen route: vitest does not know the "@/" alias.
import { connection } from "next/server";
import { z } from "zod";
import { afterOpening, MAX_DARE_CHARS, type DareReading } from "../../../lib/dare/dare";
import { sortOf } from "../../../lib/dare/sort";
import { hasKey, noKey, routeError } from "../../../lib/model/call";
import { listen } from "../../../lib/model/listen";
import { sampleLesson } from "../../../lib/samples/lessons";
import { dailyCap, dayKey, guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { getStore } from "../../../lib/server/store";
import type { Utterance } from "../../../lib/types";

export const maxDuration = 60;

const Body = z.object({ lessonId: z.string().min(1).max(64), text: z.string().trim().min(1).max(MAX_DARE_CHARS) });

/** Whether a new sentence can be read now. The first screen asks before it offers the field. */
export async function GET() {
  await connection(); // see api/health: without it the build machine's answer would be served
  return safely(async () => {
    const hears = hasKey() && (await getStore().readCounter("audit", dayKey(Date.now()))) < dailyCap("audit");
    return reply({ ok: true, hears });
  });
}

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, Body, 4_000);
    if (!read.ok) return reply(read);
    const lesson = sampleLesson(read.body.lessonId);
    if (!lesson) return reply(routeError("not_found", "There is no built-in lesson with this code."));
    if (!hasKey()) return reply(noKey()); // before the guard, as in the listen route
    const ask = (kind: "live" | "audit") => guard(kind, request.headers, getStore(), Date.now());
    const stopped = await ask("audit");
    if (stopped) return reply(stopped);

    const said: Utterance = { id: "u1", speakerId: "me", speakerName: "", text: read.body.text, at: Date.now(), via: "typed" };
    // Both at once. The sort is only waited for when it is needed, and a failure of it costs a joke, not the paper.
    const sort = ask("live")
      .then((full) => (full ? null : sortOf(lesson, { ...said, text: afterOpening(said.text) })))
      .catch(() => null);
    const audit = await listen({ lesson, utterances: [said], newUtteranceIds: [said.id], believed: [], mode: "audit" }, Date.now());
    if (!audit.ok) return reply(audit);
    const reading: DareReading = {
      ok: true,
      lessonId: lesson.id,
      claims: audit.claims,
      sort: audit.claims.length > 0 ? null : await sort,
      ms: audit.ms,
    };
    return reply(reading);
  });
}

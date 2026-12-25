// Relative imports, as in the token route: vitest does not know the "@/" alias.
import { WINDOW_CHARS, WINDOW_UTTERANCES } from "../../../lib/client/listen-window";
import { hasKey, noKey, routeError } from "../../../lib/model/call";
import { listen } from "../../../lib/model/listen";
import { guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { findLesson } from "../../../lib/server/lessons";
import { ListenSchema } from "../../../lib/server/schemas";
import { getStore } from "../../../lib/server/store";

export const maxDuration = 60;

// A live call carries the browser's recent window; the audit re-reads the whole session.
const LIMITS = {
  live: { utterances: WINDOW_UTTERANCES, chars: WINDOW_CHARS },
  audit: { utterances: 400, chars: 40_000 },
};
/** Room for a full audit in Vietnamese (up to 3 bytes a letter) with names, ids and the lesson. */
const MAX_BYTES = 1_000_000;

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, ListenSchema, MAX_BYTES);
    if (!read.ok) return reply(read);
    const { utterances, mode } = read.body;
    const limit = LIMITS[mode];
    if (utterances.length > limit.utterances || utterances.reduce((n, u) => n + u.text.length, 0) > limit.chars) {
      return reply(routeError("too_long", `A ${mode} call holds at most ${limit.utterances} turns and ${limit.chars} characters.`));
    }
    // Checked before the guard, so a server without a key does not use up anyone's limit.
    if (!hasKey()) return reply(noKey());
    // Before the lesson is looked up, because an unknown code costs reads of the store.
    const ask = () => guard(mode, request.headers, getStore(), Date.now());
    const stopped = await ask();
    if (stopped) return reply(stopped);
    const found = await findLesson(read.body.lesson.id);
    if (!found) return reply(routeError("not_found", "There is no lesson with this code."));
    const { lesson } = found;
    const believed = read.body.believed.filter((b) => lesson.keyPoints.some((k) => k.id === b.pointId));
    return reply(await listen({ ...read.body, lesson, believed }, Date.now(), undefined, async () => (await ask()) === null));
  });
}

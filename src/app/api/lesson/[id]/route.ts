// Relative imports, as in the token route: vitest does not know the "@/" alias.
import { routeError } from "../../../../lib/model/call";
import { SAMPLE_LESSONS } from "../../../../lib/samples/lessons";
import { guard } from "../../../../lib/server/guard";
import { reply, safely } from "../../../../lib/server/http";
import { findLesson } from "../../../../lib/server/lessons";
import { getStore } from "../../../../lib/server/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return safely(async () => {
    const { id } = await params;
    // Built-in lessons cost nothing to serve, so they are not counted.
    const sample = SAMPLE_LESSONS.find((l) => l.id === id);
    if (sample) return reply({ ok: true, lesson: sample });
    const stopped = await guard("lookup", request.headers, getStore(), Date.now());
    if (stopped) return reply(stopped);
    const found = await findLesson(id);
    // Only the lesson: the teacher key beside it must never leave this way.
    return reply(found ? { ok: true, lesson: found.lesson } : routeError("not_found", "There is no lesson with this code."));
  });
}

// Relative imports, as in the token route: vitest does not know the "@/" alias.
import { buildBoard } from "../../../../lib/engine/board";
import { isOfSession } from "../../../../lib/engine/class-reports";
import { routeError } from "../../../../lib/model/call";
import { reply, safely } from "../../../../lib/server/http";
import { findLesson, sampleReports } from "../../../../lib/server/lessons";
import { getStore } from "../../../../lib/server/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return safely(async () => {
    const asked = new URL(request.url).searchParams;
    const key = asked.get("key");
    const session = asked.get("session");
    const found = await findLesson((await params).id);
    // Same answer for a wrong key and a wrong code, so codes cannot be tried out here.
    if (!found || key !== found.teacherKey) return reply(routeError("not_found", "No class board opens with this link."));
    const { lesson } = found;
    const reports = lesson.sample ? await sampleReports(lesson.id) : await getStore().listReports(lesson.id);
    return reply({ ok: true, board: buildBoard(lesson, reports, (r) => session !== null && isOfSession(r, session)) });
  });
}

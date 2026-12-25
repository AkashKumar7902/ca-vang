import { routeError } from "@/lib/model/call";
import { reply, safely } from "@/lib/server/http";
import { findLesson } from "@/lib/server/lessons";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return safely(async () => {
    const found = await findLesson((await params).id);
    // Only the lesson: the teacher key beside it must never leave this way.
    return reply(found ? { ok: true, lesson: found.lesson } : routeError("not_found", "There is no lesson with this code."));
  });
}

// Relative imports, as in the token route: vitest does not know the "@/" alias.
import { routeError } from "../../../lib/model/call";
import { keepAlive, within } from "../../../lib/server/background";
import { guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { findLesson } from "../../../lib/server/lessons";
import { ReportSchema } from "../../../lib/server/schemas";
import { getStore, MAX_REPORTS } from "../../../lib/server/store";

/** The browser gives up after 15 seconds, and the way there and back comes out of that too. */
const ROUTE_MS = 10_000;

export async function POST(request: Request) {
  const work = storeReport(request);
  const answer = await within(work, ROUTE_MS, null);
  if (answer) return answer;
  keepAlive(work); // the report can still be stored
  return reply(routeError("model_failed", "The store is slow; the report is not confirmed."));
}

function storeReport(request: Request): Promise<Response> {
  return safely(async () => {
    const read = await readBody(request, ReportSchema, 100_000);
    if (!read.ok) return reply(read);
    const report = read.body;
    const receivedAt = Date.now();

    // Before the lesson is looked up, because that already costs a storage operation.
    const store = getStore();
    const stopped = await guard("report", request.headers, store, receivedAt);
    if (stopped) return reply(stopped);

    const found = await findLesson(report.lessonId);
    if (!found) return reply(routeError("not_found", "There is no lesson with this code."));
    // The quiz must be this lesson's, one row per key point, and its totals must add up.
    const { rows, ...totals } = report.quiz;
    const count = (mark: string) => rows.filter((r) => r.mark === mark).length;
    if (
      rows.length !== found.lesson.keyPoints.length ||
      found.lesson.keyPoints.some((k) => !rows.some((r) => r.pointId === k.id)) ||
      totals.right !== count("right") ||
      totals.wrong !== count("wrong") ||
      totals.unknown !== count("unknown") ||
      totals.total !== rows.length
    ) {
      return reply(routeError("bad_request", "The quiz does not match the lesson."));
    }

    // Question and truth are the stored lesson's: what the browser sent for them is not kept.
    const ownRows = found.lesson.keyPoints.flatMap((k) =>
      rows.filter((r) => r.pointId === k.id).map((r) => ({ ...r, question: k.question, truth: k.text })),
    );
    const stored = { ...report, finishedAt: receivedAt, quiz: { rows: ownRows, ...totals } };
    const kept = await store.addReport(stored, MAX_REPORTS);
    return reply(kept ? { ok: true } : routeError("rate_limited", `This lesson already has ${MAX_REPORTS} reports.`));
  });
}

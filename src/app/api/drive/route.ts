// POST: every sentence of the visit in, one ride per junction out. It keeps nothing.
// GET: can this host read words now? Without a key, or with the day's allowance spent, the
// screen offers the ready sentences alone.
// Relative imports, as in the listening route: vitest does not know the "@/" alias.
import { connection } from "next/server";
import { z } from "zod";
import { readDrive } from "../../../lib/drive/read";
import { ASKS, type DriveHealth } from "../../../lib/drive/types";
import { hasKey, noKey, routeError } from "../../../lib/model/call";
import { dailyCap, dayKey, guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { getStore } from "../../../lib/server/store";
import type { RouteError } from "../../../lib/types";

export const maxDuration = 60;

/** Sentences over the limit still have to arrive to be answered with "too_long", but not without end. */
const MAX_BYTES = 200_000;

const DriveSchema = z.object({
  lang: z.enum(["vi", "en"]),
  said: z
    .array(
      z
        .object({ text: z.string(), via: z.enum(["spoken", "typed", "chip"]), lead: z.number().int().min(0) })
        .refine((s) => s.lead <= s.text.length, "lead: longer than the sentence"),
    )
    .min(1),
  waived: z.array(z.enum(ASKS)).max(50),
});

/** Two readings follow one another; whatever happens, the learner has an answer by then. */
const DEADLINE_MS = 45_000;
const tooLate = () =>
  new Promise<RouteError>((done) => setTimeout(() => done(routeError("model_failed", "The words were not read in time.")), DEADLINE_MS).unref?.());

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, DriveSchema, MAX_BYTES);
    if (!read.ok) return reply(read);
    // Checked before the guard, so a server without a key does not use up anyone's limit.
    if (!hasKey()) return reply(noKey());
    // Both readings use the stronger model, so each counts as one re-read before the quiz.
    const mayCall = () => guard("audit", request.headers, getStore(), Date.now());
    return reply(await Promise.race([readDrive(read.body, { mayCall }), tooLate()]));
  });
}

export async function GET() {
  // Outside safely(): at build time this never returns. See the health route.
  await connection();
  return safely(async () => {
    const health: DriveHealth = { hears: hasKey() && (await readingsLeft()) >= 2 };
    return Response.json(health, { headers: { "Cache-Control": "no-store" } });
  });
}

/** One sentence takes two calls. */
async function readingsLeft(): Promise<number> {
  const cap = dailyCap("audit");
  return cap === 0 ? 0 : cap - (await getStore().readCounter("audit", dayKey(Date.now())));
}

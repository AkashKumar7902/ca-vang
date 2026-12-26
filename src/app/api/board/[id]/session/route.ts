// A session at the front of the class, added to the lesson's class board. Of what the browser
// sends only the sentences and who said them are used: marks come from this route's own re-read.
// Relative imports, as in the token route: vitest does not know the "@/" alias.
import { classReports, emptied, sessionTally } from "../../../../../lib/engine/class-reports";
import { hasKey, noKey, routeError } from "../../../../../lib/model/call";
import { listen } from "../../../../../lib/model/listen";
import { keepAlive, within } from "../../../../../lib/server/background";
import { guard } from "../../../../../lib/server/guard";
import { readBody, reply, safely } from "../../../../../lib/server/http";
import { findLesson } from "../../../../../lib/server/lessons";
import { ClassSessionSchema } from "../../../../../lib/server/schemas";
import { getStore, MAX_REPORTS } from "../../../../../lib/server/store";
import type { Utterance } from "../../../../../lib/types";

export const maxDuration = 60;

/** As much as the re-read before the quiz takes (api/listen, "audit"). */
const MAX_SENTENCES = 400;
const MAX_CHARS = 40_000;
/** That much Vietnamese (up to 3 bytes a letter) with a name beside every sentence. */
const MAX_BYTES = 300_000;
/** The re-read may take 45 seconds. The browser gives up after 60, and the way there and back comes out of that too. */
const ROUTE_MS = 55_000;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const work = storeSession(request, params);
  const answer = await within(work, ROUTE_MS, null);
  if (answer) return answer;
  keepAlive(work); // the reports can still be stored
  return reply(routeError("model_failed", "The server is slow; the save is not confirmed."));
}

function storeSession(request: Request, params: Promise<{ id: string }>): Promise<Response> {
  return safely(async () => {
    const read = await readBody(request, ClassSessionSchema, MAX_BYTES);
    if (!read.ok) return reply(read);
    const { key, session, sentences, madeUpNames } = read.body;
    if (sentences.length > MAX_SENTENCES || sentences.reduce((n, s) => n + s.text.length, 0) > MAX_CHARS) {
      return reply(routeError("too_long", `A session holds at most ${MAX_SENTENCES} sentences and ${MAX_CHARS} characters.`));
    }
    if (!hasKey()) return reply(noKey());

    // Before the lesson is looked up, because that already costs a storage operation. A "lookup"
    // has no daily cap, so nobody without the key can use up the day's reports or re-reads here.
    const store = getStore();
    const refused = (kind: "lookup" | "report" | "audit") => guard(kind, request.headers, store, Date.now());
    const stopped = await refused("lookup");
    if (stopped) return reply(stopped);

    const found = await findLesson((await params).id);
    // Same answer for a wrong key and a wrong code, as on the board itself.
    if (!found || key !== found.teacherKey) return reply(routeError("not_found", "No class board opens with this link."));
    const { lesson } = found;
    if (lesson.sample) return reply(routeError("bad_request", "The built-in lessons store no reports."));

    const spent = (await refused("report")) ?? (await refused("audit"));
    if (spent) return reply(spent);
    const now = Date.now();
    const utterances: Utterance[] = sentences.map((s, i) => ({
      id: `u${i + 1}`,
      speakerId: `seat-${s.seat}`,
      speakerName: s.name,
      text: s.text,
      at: now,
      via: "typed", // not known here, and nothing below reads it
    }));
    // The model is shown the lesson's ideas and the sentences, never a name (model/listen.ts).
    const heard = await listen({ lesson, utterances, newUtteranceIds: [], believed: [], mode: "audit" }, now);
    if (!heard.ok) return reply(heard);

    const names = new Map(utterances.map((u) => [u.speakerId, u.speakerName]));
    const nameOf = (speakerId: string) => names.get(speakerId) ?? "";
    const reports = classReports(lesson, { id: session, utterances, claims: heard.claims }, nameOf, now, madeUpNames);

    // Everything that can refuse is asked before the first write, so a class is stored whole or not at all.
    const stored = await store.listReports(lesson.id);
    const added = reports.filter((r) => !stored.some((s) => s.id === r.id)).length;
    if (stored.length + added > MAX_REPORTS) {
      return reply(routeError("too_long", `This lesson already has ${MAX_REPORTS} reports.`));
    }
    // One was counted above. At most as many pupils as the lesson has ideas, since each idea goes to one pupil.
    for (let i = 1; i < reports.length; i++) {
      const full = await refused("report");
      if (full) return reply(full);
    }
    const writes = [...reports, ...emptied(lesson, session, stored, reports)];
    const kept = await Promise.all(writes.map((r) => store.addReport(r, MAX_REPORTS)));
    if (kept.includes(false)) return reply(routeError("too_long", `This lesson already has ${MAX_REPORTS} reports.`));
    return reply({ ok: true, ...sessionTally(heard) });
  });
}

import { hasKey, noKey, routeError } from "@/lib/model/call";
import { listen } from "@/lib/model/listen";
import { guard } from "@/lib/server/guard";
import { readBody, reply, safely } from "@/lib/server/http";
import { ListenSchema } from "@/lib/server/schemas";
import { getStore } from "@/lib/server/store";

export const maxDuration = 60;

// Live calls carry a recent window; the audit re-reads the whole session.
const LIMITS = {
  live: { utterances: 60, chars: 8_000 },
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
    const stopped = await guard("listen", request.headers, getStore(), Date.now());
    return reply(stopped ?? (await listen(read.body, Date.now())));
  });
}

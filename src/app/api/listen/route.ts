import { hasKey, noKey, routeError } from "@/lib/model/call";
import { listen } from "@/lib/model/listen";
import { guard } from "@/lib/server/guard";
import { readBody, reply, safely } from "@/lib/server/http";
import { ListenSchema } from "@/lib/server/schemas";
import { getStore } from "@/lib/server/store";

export const maxDuration = 60;

const MAX_UTTERANCES = 60;
const MAX_CHARS = 8000;

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, ListenSchema, 400_000);
    if (!read.ok) return reply(read);
    const { utterances } = read.body;
    if (utterances.length > MAX_UTTERANCES || utterances.reduce((n, u) => n + u.text.length, 0) > MAX_CHARS) {
      return reply(routeError("too_long", `A session holds at most ${MAX_UTTERANCES} turns and ${MAX_CHARS} characters.`));
    }
    // Checked before the guard, so a server without a key does not use up anyone's limit.
    if (!hasKey()) return reply(noKey());
    const stopped = await guard("listen", request.headers, getStore(), Date.now());
    return reply(stopped ?? (await listen(read.body, Date.now())));
  });
}

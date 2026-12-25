import { routeError } from "@/lib/model/call";
import { readBody, reply, safely } from "@/lib/server/http";
import { AgoraTokenSchema } from "@/lib/server/schemas";

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, AgoraTokenSchema, 2000);
    if (!read.ok) return reply(read);
    const appId = process.env.AGORA_APP_ID;
    if (!appId) return reply(routeError("not_found", "Live rooms are not set up on this server."));
    if (process.env.AGORA_APP_CERTIFICATE) {
      // TOKEN BUILDER GOES HERE (npm package "agora-token", not installed).
      // A null token would be refused by Agora when a certificate is on, so say so now.
      return reply(routeError("not_found", "AGORA_APP_CERTIFICATE is set, but this server cannot build tokens yet."));
    }
    return reply({ ok: true, appId, token: null });
  });
}

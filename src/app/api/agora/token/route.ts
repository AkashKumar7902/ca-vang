// Passes for one member into one live room: an RTC token (voices) and a
// Signaling token (messages). The member id is the user id in both, as a string.
import { RtcRole, RtcTokenBuilder, RtmTokenBuilder } from "agora-token";
// Relative paths: vitest has no "@/" alias here, and the test runs this file for real.
import { takeToken, type Bucket } from "../../../../lib/engine/limits";
import { routeError } from "../../../../lib/model/call";
import { callerId } from "../../../../lib/server/guard";
import { readBody, reply, safely } from "../../../../lib/server/http";
import { AgoraTokenSchema } from "../../../../lib/server/schemas";

/** Longer than any lesson. The browser asks for new ones shortly before the end. */
const VALID_S = 2 * 60 * 60;
/** A whole class often shares one address (the school's), so this is per class rather than per child. */
const LIMIT = { capacity: 120, refillMs: 10 * 60_000 };
const MAX_CALLERS = 5000;
/** Agora's limits, narrower than the schema: Signaling user ids up to 64 characters not starting with "_", RTC channels under 64 bytes. */
const MEMBER_ID = /^[A-Za-z0-9-][A-Za-z0-9_-]{0,63}$/;
const MAX_CHANNEL = 63;

// guard() counts model calls against the day's model budget, which a token does
// not touch; so its parts are used here with a bucket of their own.
const shared = globalThis as typeof globalThis & { __cavangAgoraBuckets?: Map<string, Bucket> };

function allowed(headers: Headers, now: number): boolean {
  const buckets = (shared.__cavangAgoraBuckets ??= new Map());
  const caller = callerId(headers);
  const { ok, bucket } = takeToken(buckets.get(caller), now, LIMIT);
  buckets.delete(caller);
  buckets.set(caller, bucket);
  if (buckets.size > MAX_CALLERS) buckets.delete(buckets.keys().next().value!);
  return ok;
}

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, AgoraTokenSchema, 2000);
    if (!read.ok) return reply(read);
    const { channel } = read.body;
    const memberId = String(read.body.uid);
    if (channel.length > MAX_CHANNEL) return reply(routeError("bad_request", `channel: at most ${MAX_CHANNEL} characters`));
    if (!MEMBER_ID.test(memberId)) return reply(routeError("bad_request", "uid: 1 to 64 letters, digits, - or _"));

    const appId = process.env.AGORA_APP_ID?.trim();
    const certificate = process.env.AGORA_APP_CERTIFICATE?.trim();
    if (!appId) return reply(routeError("not_found", "Live rooms are not set up on this server."));
    if (!allowed(request.headers, Date.now())) {
      return reply(routeError("rate_limited", "Too many calls from here. Wait a little and try again."));
    }
    if (!certificate) return reply({ ok: true, appId, rtcToken: null, rtmToken: null });

    const rtcToken = RtcTokenBuilder.buildTokenWithUserAccount(
      appId,
      certificate,
      channel,
      memberId,
      RtcRole.PUBLISHER,
      VALID_S,
      VALID_S,
    );
    const rtmToken = RtmTokenBuilder.buildToken(appId, certificate, memberId, VALID_S);
    // The builders answer "" instead of throwing when either value is malformed.
    if (!rtcToken || !rtmToken) {
      return reply(routeError("not_found", "Live rooms are set up wrongly on this server: the Agora App ID and certificate must be 32 hex characters each."));
    }
    return reply({ ok: true, appId, rtcToken, rtmToken });
  });
}

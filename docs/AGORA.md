# Agora in this app

The room for online classes, where each child has a device, is written against Agora's SDK, for voice over Agora RTC and words over Agora Signaling, and unit-tested. **It has not been run against Agora's servers**, because we had no Agora credentials during the sprint.

This page follows Agora's documentation and the type files of the installed packages, as read on 25 and 26 Dec 2026.

## What is used

| Product (package) | For | Where |
|---|---|---|
| Signaling 2.x (`agora-rtm` 2.3.0) | room messages as text, and who is present | `src/lib/client/room/agora.ts` |
| RTC voice (`agora-rtc-sdk-ng` 4.25.0) | the class hearing each other, who is speaking | `src/lib/client/room/agora-voice.ts` |
| Token builder (`agora-token` 2.0.7) | two-hour passes, made on the server | `src/app/api/agora/token/route.ts` |

- Channel for both: `room-<room id>`. User id for both: the member id, as a string. Agora recommends numbers; strings let us show who speaks without a lookup table. All users of a voice channel must use the same type, so never join with a number.
- Signaling refuses messages over 32 KB. Longer ones are cut into parts of 32,000 bytes (`agora-parts.ts`).
- `join()` succeeds when messages flow. Voices are separate: read `transport.status` (`voice`, `voiceError`, `mic`, `micError`).
- The SDK allows one Signaling client per user id for the life of a page, even after logout (seen offline with the 2.3.0 package), so the client is kept and reused.

## Set up once

1. Sign in at console.agora.io. A new account has a default project; or Projects → Create project.
2. On the project: Manage credentials. Copy the **App ID** (not the Project ID) and the **primary certificate**. Treat the certificate like a password.
3. RTC Services → Signaling: the switch must be on. Agora says it is on by default for new projects.
4. Set both on the server and restart or redeploy:
   - `AGORA_APP_ID`: 32 hex characters. Without it the route answers `not_found`.
   - `AGORA_APP_CERTIFICATE`: 32 hex characters, server only, never `NEXT_PUBLIC_`. Leave it out only if the project has no certificate enabled; the route then gives null tokens.

`/api/health` says `agora: "set"` when an App ID exists. It does not check that the App ID or certificate works. On the public address, https://ca-vang.vercel.app, it said `agora: "not_set"` on 26 Dec: no Agora key is set there, and the room links only tabs of one browser.

## Free limits and list prices (Agora's pages, 25 and 26 Dec 2026; the console has the last word)

- Signaling: **20 people connected at once**, 1 million messages a month; beyond that Agora suspends the service. So one class of 20, teacher included.
- Messages are counted per started KB, once for the sender and once per receiver. A 20 KB state to 10 others is about 220 messages, so a month allows about 4,500 such updates.
- RTC: 10,000 minutes a month, counted per person. 10 people for 45 minutes use 450.
- Past the free minutes, a 20-minute room for 13 people is 260 voice minutes: 15 to 26 US cents at Agora's two published list prices. That is a sum, not a measured bill.

## What the unit tests cover

- Cutting and joining messages; the token route in its three states with the real builders (that the tokens are well formed, not that Agora accepts them).
- The driver's own rules with stand-ins for both SDKs: leave beats an unfinished join, newest state only, own messages dropped, blocked microphone, failed voices.

They do not cover any real login, message, sound, reconnection or token renewal, any phone, or the SDKs loading in a production build.

## The first run against Agora: what to check, in order

1. `rtm.login({ token })`, then `subscribe`: error -10015 or -10012 means Signaling is off; -10005 means the token is wrong.
2. `client.join(appId, channel, token, memberId)` with a **string** id and a token from `buildTokenWithUserAccount`.
3. The presence `SNAPSHOT` event: does it arrive after `subscribe` and list everyone? The host drops members who are missing from it.
4. `volume-indicator`: is `uid` our string, and is 60 the right level for a child's voice? (`SPEAKING_LEVEL` in `agora-voice.ts`.)
5. With two devices in one room: speech recognition and the published microphone at the same time (phones may allow only one), and whether a loudspeaker makes one child's words get recognised on another child's device. Headphones avoid the second.

Known gap: anyone who can open the site can ask for a pass to any room id; there is no login.

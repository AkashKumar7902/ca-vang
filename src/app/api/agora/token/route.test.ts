import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inflateSync } from "node:zlib";
import { POST } from "./route";

// Made up; no such project.
const APP_ID = "0123456789abcdef0123456789abcdef";
const CERTIFICATE = "fedcba9876543210fedcba9876543210";

let caller = 0;
const ask = (body: unknown, ip = `10.0.0.${++caller}`) =>
  POST(new Request("http://x.test/api/agora/token", { method: "POST", headers: { "x-real-ip": ip }, body: JSON.stringify(body) }));
const good = { channel: "room-NUOC-1001", uid: "an-1" };
/** What was signed: the token is "007" + base64(deflate(signature, app id, ..., names)). */
const inside = (token: string) => inflateSync(Buffer.from(token.slice(3), "base64")).toString("latin1");

beforeEach(() => {
  vi.stubEnv("AGORA_APP_ID", "");
  vi.stubEnv("AGORA_APP_CERTIFICATE", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/agora/token", () => {
  it("says so when nothing is set", async () => {
    const res = await ask(good);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ ok: false, code: "not_found" });
  });

  it("gives null tokens for a project without a certificate", async () => {
    vi.stubEnv("AGORA_APP_ID", APP_ID);
    expect(await (await ask(good)).json()).toEqual({ ok: true, appId: APP_ID, rtcToken: null, rtmToken: null });
  });

  it("builds both tokens for this member; only the RTC one names the channel", async () => {
    vi.stubEnv("AGORA_APP_ID", APP_ID);
    vi.stubEnv("AGORA_APP_CERTIFICATE", CERTIFICATE);
    const body = await (await ask(good)).json();
    expect(body).toMatchObject({ ok: true, appId: APP_ID });
    for (const token of [body.rtcToken, body.rtmToken]) {
      expect(token).toMatch(/^007/);
      expect(inside(token)).toContain(APP_ID);
      expect(inside(token)).toContain(good.uid);
    }
    expect(inside(body.rtcToken)).toContain(good.channel);
    expect(JSON.stringify(body)).not.toContain(CERTIFICATE);
  });

  it("never passes on the empty token the builder makes from a malformed certificate", async () => {
    vi.stubEnv("AGORA_APP_ID", APP_ID);
    vi.stubEnv("AGORA_APP_CERTIFICATE", "not-hex");
    expect(await (await ask(good)).json()).toMatchObject({ ok: false, code: "not_found" });
  });

  it("refuses ids Agora would refuse, and too many calls", async () => {
    vi.stubEnv("AGORA_APP_ID", APP_ID);
    for (const bad of [{ ...good, uid: "_an" }, { ...good, uid: "Cô Lan" }, { ...good, channel: "x".repeat(64) }]) {
      expect((await ask(bad)).status).toBe(400);
    }
    const codes = new Set<number>();
    for (let i = 0; i < 121; i++) codes.add((await ask(good, "10.9.9.9")).status);
    expect([...codes]).toEqual([200, 429]);
  });
});

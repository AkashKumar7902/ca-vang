import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { callModel } from "./call";
import { MODEL_CONFIG } from "./config";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("gives up at the ceiling, tries again included, also when it is not a whole number of milliseconds", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "not a key");
  vi.spyOn(console, "info").mockImplementation(() => {});
  const silent = vi.fn((_: unknown, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))));
  vi.stubGlobal("fetch", silent);
  const from = performance.now();
  const answer = await callModel("listen-again", MODEL_CONFIG["listen-again"], z.object({}), "", "", 40.5);
  expect(answer).toMatchObject({ ok: false, code: "model_failed" });
  expect(performance.now() - from).toBeLessThan(1_000);
  expect(silent).toHaveBeenCalledTimes(1);
});

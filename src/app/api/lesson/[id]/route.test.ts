import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CALLER_LIMITS } from "../../../../lib/server/guard";
import { GET } from "./route";

const open = (id: string) =>
  GET(new Request(`http://x.test/api/lesson/${id}`, { headers: { "x-real-ip": "lookup-test" } }), { params: Promise.resolve({ id }) });

beforeEach(() => vi.stubEnv("CAVANG_STORE", "memory"));
afterEach(() => vi.unstubAllEnvs());

it("limits lookups by one address, but never the built-in lessons", async () => {
  for (let i = 0; i < CALLER_LIMITS.lookup.capacity * 2; i++) expect((await open("NUOC-1001")).status).toBe(200);
  for (let i = 0; i < CALLER_LIMITS.lookup.capacity; i++) expect((await open("NONE-0000")).status).toBe(404);
  expect((await open("NONE-0001")).status).toBe(429);
  expect((await open("NUOC-1001")).status).toBe(200);
});

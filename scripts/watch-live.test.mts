import { describe, expect, it } from "vitest";
import { line, PROBES, watch } from "./watch-live.mts";

/** A server that answers health with `model` and every sentence with `claims(sentence)`. */
function server(model: string, claims: (text: string) => unknown[] = () => []) {
  const asked: string[] = [];
  const fetcher = (async (url: URL, init?: RequestInit) => {
    asked.push(url.pathname);
    if (url.pathname === "/api/health") return Response.json({ model });
    const body = JSON.parse(String(init?.body));
    return Response.json({ ok: true, claims: claims(body.utterances[0].text) });
  }) as typeof fetch;
  return { fetcher, asked };
}

describe("watch-live", () => {
  it("passes when both sentences come back wrong and quoted", async () => {
    const { fetcher, asked } = server("connected", (text) => [{ verdict: "wrong", quote: text }]);
    expect((await watch("http://x.test", fetcher)).pass).toBe(true);
    expect(asked).toEqual(["/api/health", ...PROBES.map(() => "/api/listen")]);
  });

  it("says so and asks nothing more when the server has no key", async () => {
    const { fetcher, asked } = server("no_key");
    const result = await watch("http://x.test", fetcher);
    expect(result).toEqual({ pass: false, why: "no model key on the server, so the goldfish cannot listen" });
    expect(asked).toEqual(["/api/health"]);
  });

  it.each([
    ["nothing written", () => [], "nothing was written down"],
    ["marked right", (quote: string) => [{ verdict: "right", quote }], "not marked wrong"],
    ["other words", () => [{ verdict: "wrong", quote: "words nobody said" }], "not the visitor's words"],
  ])("fails: %s", async (_, claims, why) => {
    const result = await watch("http://x.test", server("connected", claims).fetcher);
    expect(result.pass).toBe(false);
    expect(result.why).toContain(why);
  });

  it("fails on one line when the server cannot be reached", async () => {
    const down = (async () => {
      throw new Error("connect\nrefused");
    }) as typeof fetch;
    const printed = line(await watch("http://x.test", down), new Date(0));
    expect(printed).toBe("1970-01-01T00:00:00.000Z FAIL could not ask http://x.test: connect refused");
  });
});

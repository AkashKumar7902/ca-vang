import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { drawKey } from "./drawing";
import recorded from "./recorded.json";

// A recorded session replays with no key and sends nothing: every sentence it quotes must have its picture.
const dir = fileURLToPath(new URL("../samples/recorded/", import.meta.url));

function quotes(value: unknown, found: string[] = []): string[] {
  if (!value || typeof value !== "object") return found;
  if ("quote" in value && typeof value.quote === "string") found.push(value.quote);
  Object.values(value).forEach((v) => quotes(v, found));
  return found;
}

describe("drawings for the recorded sessions", () => {
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
    it(`has every picture for ${name}`, () => {
      const missing = quotes(JSON.parse(readFileSync(dir + name, "utf8"))).filter((q) => !(drawKey(q) in recorded));
      expect(missing).toEqual([]);
    });
  }
});

import { describe, expect, it } from "vitest";
import { MAX_PARTS, Reassembler, splitMessage } from "./agora-parts";

const bytes = (s: string) => new TextEncoder().encode(s).length;
/** About 90 KB of Vietnamese, quotes, separators and emoji. */
const long = 'Nước bốc hơi | "mây" 🐠 '.repeat(2700);

describe("splitMessage and Reassembler", () => {
  it("keeps every part under Agora's 32 KB and gives the same text back, in any order", () => {
    const parts = splitMessage("a-1", long);
    expect(parts.length).toBeGreaterThan(2);
    for (const part of parts) expect(bytes(part)).toBeLessThanOrEqual(32_768);
    const box = new Reassembler();
    const results = [...parts].reverse().map((part) => box.add("an", part));
    expect(results.slice(0, -1).every((r) => r === null)).toBe(true);
    expect(results.at(-1)).toBe(long);
  });

  it("sends a short or empty message as one part", () => {
    for (const text of ["", "xin chào"]) {
      const parts = splitMessage("a", text);
      expect(parts).toHaveLength(1);
      expect(new Reassembler().add("an", parts[0])).toBe(text);
    }
  });

  it("never cuts a letter in half", () => {
    const parts = splitMessage("a", "🐠🐠🐠", 5);
    expect(parts.map((p) => p.split("|")[3])).toEqual(["🐠", "🐠", "🐠"]);
  });

  it("drops only the message that lost a part", () => {
    const box = new Reassembler();
    splitMessage("lost", "abcdef", 2).slice(1).forEach((p) => expect(box.add("an", p)).toBeNull());
    expect(splitMessage("next", "ghijkl", 2).map((p) => box.add("an", p)).at(-1)).toBe("ghijkl");
  });

  it("keeps senders apart, ignores repeated parts and nonsense", () => {
    const box = new Reassembler();
    const [first, second] = splitMessage("same", "abcd", 2);
    expect(box.add("an", first)).toBeNull();
    expect(box.add("an", first)).toBeNull();
    expect(box.add("binh", second)).toBeNull();
    expect(box.add("an", second)).toBe("abcd");
    for (const bad of ["", "hello", "x|3|2|a", "x|0|0|a", "x|0|999|a"]) expect(box.add("an", bad)).toBeNull();
  });

  it("refuses to send something absurdly large", () => {
    expect(() => splitMessage("a", "x".repeat(MAX_PARTS + 1), 1)).toThrow(RangeError);
  });
});

import { describe, expect, it } from "vitest";
import { say } from "./fixtures";
import { findQuote, normalize, words } from "./text";

describe("normalize and words", () => {
  it("keeps Vietnamese diacritics and drops case, punctuation and symbols", () => {
    expect(normalize("  Nước BỐC-HƠI, khi trời nắng!! 🌞 ")).toBe("nước bốc hơi khi trời nắng");
    expect(words("… — !")).toEqual([]);
  });
  it("gives the same result for composed and decomposed text", () => {
    expect(normalize("Đường".normalize("NFD"))).toBe("đường");
  });
});

describe("findQuote", () => {
  const said = [say("u1", "Ngày mai mẹ mà đi chợ"), say("u2", "Con ma, ở đâu?")];
  it("matches whole words only", () => {
    expect(findQuote("ma", said)).toBe("u2");
    expect(findQuote("con m", said)).toBeNull();
  });
  it("ignores punctuation and case, and returns the first match", () => {
    expect(findQuote("CON MA ở đâu", said)).toBe("u2");
    expect(findQuote("mai", [...said, say("u3", "mai nhé")])).toBe("u1");
  });
  it("finds nothing for an empty quote", () => {
    expect(findQuote("?!", said)).toBeNull();
  });
});

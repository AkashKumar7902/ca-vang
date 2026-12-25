import { describe, expect, it } from "vitest";
import { lessonCode, stripDiacritics } from "./ids";

describe("ids", () => {
  it("strips Vietnamese diacritics including đ and Đ", () => {
    expect(stripDiacritics("Đường đi của Nước")).toBe("Duong di cua Nuoc");
  });
  it("builds a code from the first word and four digits", () => {
    expect(lessonCode("Nước và mưa", () => 0.4821)).toBe("NUOC-4821");
    expect(lessonCode("  “Photosynthesis”", () => 0.0007)).toBe("PHOTO-0007");
    expect(lessonCode("3. Đất", () => 0.99999)).toBe("DAT-9999");
    expect(lessonCode("水", () => 0)).toBe("BAI-0000");
  });
});

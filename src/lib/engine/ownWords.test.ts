import { describe, expect, it } from "vitest";
import { lesson, say } from "./fixtures";
import { ownWords } from "./ownWords";

// 23 distinct words, so each case's share of matching 4-word runs is exact.
const source = "a b c d e f g h i j k l m n o p q r s t u v w";
const judge = (...texts: string[]) => ownWords(source, texts.map((t, i) => say(`u${i}`, t)));

describe("ownWords", () => {
  it("labels a child's own explanation and a read-aloud of Vietnamese text", () => {
    const own = say("u1", "trời nắng thì nước dưới ao bay lên trời hết luôn");
    expect(ownWords(lesson.sourceText, [own])).toEqual({ overlap: 0, label: "own_words" });
    expect(ownWords(lesson.sourceText, [say("u1", lesson.sourceText.toUpperCase())]).label).toBe("read_aloud");
  });

  it.each([
    // 20 words make 17 runs; n words copied from the source give n - 3 matching runs.
    [8, 5 / 17, "own_words"],
    [9, 6 / 17, "partly_read"],
    [14, 11 / 17, "partly_read"],
    [15, 12 / 17, "read_aloud"],
  ])("%i copied words of 20", (copied, overlap, label) => {
    const text = [...source.split(" ").slice(0, copied), ...Array(20 - copied).fill("z")].join(" ");
    expect(judge(text)).toEqual({ overlap, label });
  });

  it("counts exactly 0.7 as partly read", () => {
    // 13 words = 10 runs, the first 7 of them copied.
    expect(judge("a b c d e f g h i j z z z")).toEqual({ overlap: 0.7, label: "partly_read" });
  });

  it("does not judge under 8 words, or join runs across utterances", () => {
    expect(judge("a b c d e f g")).toEqual({ overlap: 0, label: "own_words" });
    expect(judge("a b c", "d e f", "g h i")).toEqual({ overlap: 0, label: "own_words" });
  });

  it("says when there is no source", () => {
    expect(ownWords("", [say("u1", source)])).toEqual({ overlap: 0, label: "no_source" });
  });
});

import { describe, expect, it } from "vitest";
import { afterSlip, denies, droppedLines, onlyTakesBack, takesBack } from "./takeback";

const cotton = "Mây là bông gòn đó, ông trời xé bông gòn ra thả lên trời";
const evaporates = "trời nắng thì nước bay hơi lên trời";

describe("takesBack", () => {
  it.each([
    ["vi", "À mình nói lộn, mây hổng phải bông gòn đâu, hơi nước lên cao bị lạnh", cotton],
    ["vi", "mây không phải là bông gòn", cotton],
    ["vi", "à mình nói lộn mây hổng phải bông gòn đâu hơi nước lên cao bị lạnh", cotton], // speech has no commas
    ["vi", "Mình nói nhầm nước hổng có bay hơi đâu", evaporates],
    ["en", "clouds aren't smoke", "Clouds are smoke"],
    ["en", "wait no, plants dont eat dirt they make their own food", "plants eat dirt with their roots"],
  ] as const)("%s: %s", (lang, text, earlier) => expect(takesBack(text, earlier, lang)).toBe(true));

  it.each([
    ["vi", "mây hổng phải bông gòn hả?", cotton], // asks
    ["vi", "mây có phải bông gòn không", cotton],
    ["vi", "mây hổng phải bông gòn trắng đâu", cotton], // denies something else
    ["vi", "mây hổng phải mưa đâu", "mây nặng quá thì mưa rơi"],
    ["vi", "ban đêm nước không bay hơi", evaporates], // both can be true
    ["vi", "nước không bay hơi", evaporates], // no slip owned up to
    ["vi", "mây hổng phải bông gòn đâu", "mây hổng phải bông gòn đâu, là hơi nước"], // says it again
    ["en", "plants don't eat dirt", "plants eat dirt with their roots"],
    ["en", "the water is not hot at night", "the water is hot"],
    ["en", "clouds are nice", "Clouds are smoke"],
  ] as const)("not %s: %s", (lang, text, earlier) => expect(takesBack(text, earlier, lang)).toBe(false));
});

describe("droppedLines", () => {
  const vi = ["trời nắng thì nước bay hơi lên trời", "mây là bông gòn", "hạt nước trong mây nặng quá thì rớt xuống thành mưa"];
  const en = ["leaves breathe in smoke through little holes", "the green in leaves catches the sun", "roots drink water and it goes up to the leaves"];
  const drops = (text: string, lines: string[], lang: "vi" | "en") => droppedLines(text, lines.map((quote) => ({ quote })), lang).map((l) => lines.indexOf(l.quote));

  it.each([
    ["Forget what I said about the leaves and the little holes, I was wrong", [0]],
    ["forget what i said about the leaves and the little holes i was wrong", [0]], // speech has no commas
    ["please ignore the part about the roots", [2]],
    ["cross out the line about the roots", [2]],
    ["take back what I just said about the green in leaves", [1]],
    ["What I said about the roots was wrong", [2]],
    ["I was wrong about the green in the leaves", [1]],
    ["the thing I told you about roots, that's not true, sorry", [2]],
  ])("%s", (text, gone) => expect(drops(text, en, "en")).toEqual(gone));

  it.each([
    ["cái mình nói về mây á, sai rồi, bỏ đi nha", [1]], // the rain line names the cloud too, but is not about it
    ["cái mình nói về mây á sai rồi bỏ đi nha", [1]],
    ["bỏ cái mình nói về mây đi nha", [1]],
    ["quên cái hồi nãy mình nói về mây đi", [1]],
    ["xóa câu mây là bông gòn đi bạn", [1]],
    ["câu mình nói hồi nãy về nước bay hơi bị sai rồi", [0]],
    ["mình nói sai về mây rồi", [1]],
    ["đừng ghi cái mình nói về mưa nha", [2]],
  ])("%s", (text, gone) => expect(drops(text, vi, "vi")).toEqual(gone));

  it.each([
    ["en", "don't forget what I said about the roots"],
    ["en", "I didn't take back what I said about the roots"],
    ["en", "should I forget what I said about the roots?"],
    ["en", "what I said about the roots is right"],
    ["en", "remember what I said about the roots"],
    ["en", "what I said about the green was right but I was wrong about the roots"], // two things at once: left to the re-read
    ["en", "forget what I said about the moon"],
    ["en", "forget it"],
    ["en", "you are wrong"],
    ["vi", "đừng quên cái mình nói về mây nha"],
    ["vi", "cái mình nói về mây là đúng đó"],
    ["vi", "mình quên cái mình nói về mây rồi"],
    ["vi", "cái mình nói về mây có sai hông?"],
    ["vi", "cái mình nói về ông trăng sai rồi"],
    ["vi", "nước mưa bỏ đi đâu hết rồi"],
    ["vi", "bỏ cái áo ướt ngoài trời nắng thì nước bay hơi lên trời"],
  ] as const)("%s, drops nothing: %s", (lang, text) => expect(drops(text, lang === "vi" ? vi : en, lang)).toEqual([]));

  it("drops nothing when it is not clear which line is meant", () => {
    expect(drops("forget what I said about the sun", ["plants eat the sun", "leaves catch the sun"], "en")).toEqual([]);
    expect(drops("forget what I said about leaves", ["leaves eat smoke", "leaves are painted green"], "en")).toEqual([0, 1]);
  });
});

describe("onlyTakesBack", () => {
  it.each([
    ["en", "I was wrong"],
    ["en", "Forget what I said about the leaves and the little holes, I was wrong"],
    ["en", "forget what i said about the leaves and the little holes i was wrong"],
    ["en", "What I said about the roots was wrong"],
    ["vi", "mình nói lộn rồi"],
    ["vi", "cái mình nói về mây á, sai rồi, bỏ đi nha"],
  ] as const)("%s: %s", (lang, text) => expect(onlyTakesBack(text, lang)).toBe(true));

  it.each([
    ["en", "I was wrong, leaves eat smoke"],
    ["en", "What I said about the roots was wrong, they drink milk"],
    ["en", "wait no they do make it"],
    ["en", "Actually plants eat dirt"],
    ["en", "plants eat dirt"],
    ["vi", "à mình nói lộn mây là hơi nước"],
    ["vi", "nước mưa bỏ đi đâu hết rồi"],
  ] as const)("not %s: %s", (lang, text) => expect(onlyTakesBack(text, lang)).toBe(false));
});

it("afterSlip: what the child says once they have corrected themself", () => {
  expect(afterSlip("People feed plants. Wait no, they do make it, in the leaves", "en")).toBe("they do make it, in the leaves");
  expect(afterSlip("mây là khói à mình nói lộn mây là hơi nước", "vi")).toBe("mây là hơi nước");
  expect(afterSlip("clouds are smoke", "en")).toBe("clouds are smoke");
  expect(afterSlip("clouds are smoke, oops", "en")).toBe("");
});

it("denies: 'không khí' is air, not a not", () => {
  expect(denies("hơi nước gặp không khí lạnh", "vi")).toBe(false);
  expect(denies("nước không có bay hơi", "vi")).toBe(true);
  expect(denies("plants don't eat", "en")).toBe(true);
});

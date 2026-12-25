import { describe, expect, it } from "vitest";
import { takesBack } from "./takeback";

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

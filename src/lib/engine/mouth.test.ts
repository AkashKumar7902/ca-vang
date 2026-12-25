import { describe, expect, it } from "vitest";
import { SAMPLE_LESSONS } from "../samples/lessons";
import { notebookLine, plainBelief, repeats, southern, unsaidWords } from "./mouth";

const water = SAMPLE_LESSONS.find((l) => l.id === "NUOC-1001")!;
const plants = SAMPLE_LESSONS.find((l) => l.id === "PLANT-1002")!;
const said = (...texts: string[]) => texts.map((text) => ({ text }));
const minh = said("nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời", "rồi mây là khói bay lên tụ lại đó");

describe("unsaidWords", () => {
  it("finds the words nobody has said, of the lesson or not", () => {
    const line = "Ồ, vậy hơi nước lên cao thì lạnh thì sao nhỉ?";
    expect(unsaidWords(line, "vi", minh)).toEqual(["cao", "lạnh"]);
    expect(unsaidWords(line, "vi", [...minh, ...said("lên cao thì lạnh lắm")])).toEqual([]);
    expect(unsaidWords("NƯỚC bay hơi, con mèo cũng vậy!", "vi", minh)).toEqual(["mèo"]);
  });

  it("allows question phrases, but counts their parts as words elsewhere", () => {
    expect(unsaidWords("Làm sao vậy bạn?", "vi", [])).toEqual([]);
    expect(unsaidWords("Ong làm hả?", "vi", [])).toEqual(["ong", "làm"]);
  });

  it("takes a dialect pair or another ending for the same word", () => {
    expect(unsaidWords("Mưa rơi vào hồ hả?", "vi", said("mưa rớt vô hồ"))).toEqual([]);
    expect(unsaidWords("The root takes water?", "en", said("roots take water"))).toEqual([]);
    expect(unsaidWords("Making food, eating dirt", "en", said("it makes food and eats dirt"))).toEqual([]);
    expect(unsaidWords("Plants need glass", "en", said("the plant feeds on gas"))).toEqual(["need", "glass"]);
  });
});

describe("repeats", () => {
  const smoke = "Còn mây là khói đó, khói bay lên cao rồi tụ lại thành mây";
  it.each([
    ["vi", "sông với biển đâu có bay hơi", "Sông với biển hổng có bay hơi"],
    ["vi", "nước mưa chảy ra sông", "nước mưa chảy ra sông, hổng có biến mất"],
    ["vi", "nước bay hơi", "nước bay hơi vào không khí"],
    ["en", "plants can't make food", "A plant can't make food, so it eats the soil"],
    ["vi", "mây là khói á bạn", smoke],
    ["vi", "nước rơi vào hồ", "nước rớt vô hồ nè"],
    ["en", "The plants eat soil!", "Plants eat the soil, that's their food"],
  ] as const)("%s: %s", (lang, text, earlier) => expect(repeats(text, earlier, lang)).toBe(true));

  it.each([
    ["vi", "mây không phải là khói", smoke],
    ["vi", "mây là bông gòn", smoke],
    ["vi", "mây hả", smoke],
    ["en", "plants do not eat soil", "Plants eat the soil, that's their food"],
    ["en", "plants eat rocks", "Plants eat the soil, that's their food"],
    ["en", "plants don't eat soil", "Plants eat the soil, that's their food"],
    // A denial, and then its opposite.
    ["vi", "Sông với biển có bay hơi á", "Sông với biển hổng có bay hơi"],
    ["vi", "Sông với biển hổng có bay hơi", "Sông với biển có bay hơi á"],
    ["vi", "cây có ăn đất đâu", "cây có ăn đất"],
    ["vi", "nước mưa hổng chảy ra sông", "nước mưa chảy ra sông, hổng có biến mất"],
    ["vi", "mây là bông gòn", "mây là khói, hổng phải bông gòn"],
    ["en", "actually plants make food", "plants can't make food"],
    ["en", "plants can't make food", "plants make food"],
  ] as const)("not %s: %s", (lang, text, earlier) => expect(repeats(text, earlier, lang)).toBe(false));
});

describe("plainBelief", () => {
  it.each([
    ["Mình biết nước bay hơi.", "Nước bay hơi."],
    ["Mình nghĩ là mây là khói.", "Mây là khói."],
    ["Mình tin rằng ông Ngô Quyền thắng.", "Ông Ngô Quyền thắng."],
    ["Mình thấy đánh xong thì hết.", "Đánh xong thì hết."],
    ["mình nghe nói có mây.", "Có mây."],
    ["Mình hiểu: mưa rơi.", "Mưa rơi."],
    ["I believe that leaves are green.", "Leaves are green."],
    ["I know thatched roofs leak.", "Thatched roofs leak."],
    ["I heard clouds are smoke.", "Clouds are smoke."],
  ])("%s", (line, plain) => expect(plainBelief(line)).toBe(plain));

  it.each(["Mây là khói.", "Mình hỏi mưa đi đâu.", "Quân mình thắng.", "Mình hiểu rồi.", "Mình biết", "I seem lost.", "It is, I think."])(
    "leaves %s alone",
    (line) => expect(plainBelief(line)).toBe(line),
  );

  it("reads letters typed as separate marks", () => {
    expect(plainBelief("Mình nghĩ mây là khói.".normalize("NFD"))).toBe("Mây là khói.");
  });
});

describe("southern", () => {
  it.each([
    ["Nước bay lên trời nhé.", "Nước bay lên trời nha."],
    ["Nước cứ đi vòng vòng nhỉ!", "Nước cứ đi vòng vòng ha!"],
    ["Hay quá! Thế mây ở đâu ra?", "Hay quá! Vậy mây ở đâu ra?"],
    ["Thế thì sao?", "Vậy thì sao?"],
    ["Bạn nói gì thế?", "Bạn nói gì vậy?"],
  ])("%s", (line, out) => expect(southern(line)).toBe(out));

  it.each(["Thế giới có nhiều nước.", "Mây làm ra như thế nào?", "Lấy cái gì thay thế?", "Vì thế mưa rơi.", "Nhà nhện."])(
    "leaves %s alone",
    (line) => expect(southern(line)).toBe(line),
  );
});

describe("notebookLine", () => {
  const note = (lesson: typeof water, sentences: string[], quote: string, fishBelieves: string) =>
    notebookLine({ quote, fishBelieves }, lesson, said(...sentences), sentences.find((t) => t.includes(quote))!);

  // Notes the model really wrote, with what was said.
  const lake = "nắng làm nước ở hồ nóng lên";
  it.each([
    [water, lake, "Nắng làm nước ở hồ nóng lên, chứ không nói gì đến việc nước bay hơi."],
    [water, lake, "Nắng làm nước ở hồ nóng lên, còn chuyện nước bay hơi thì mình chưa biết."],
    [water, "còn có vòng tuần hoàn của nước nữa đó", "Có vòng tuần hoàn của nước nhưng chưa biết nó là gì."],
    [plants, "plants make sweet stuff inside", "Plants make sweet stuff inside, but I do not know from what."],
    [plants, "the sun is hot and leaves are green", "The sun is hot and leaves are green, but I do not know yet how the sun helps the leaves."],
    [plants, "there's carbon dioxide too", "Carbon dioxide is just there too, but I don't know where it comes in."],
    [plants, "the plant does stuff with the sun", "The plant does something with the sun, but I'm not sure what."],
    [plants, "the sun is hot and leaves are green", "The sun is hot and leaves are green, and that is all I know about it."],
    [water, lake, "Nắng làm nước ở hồ nóng lên, mình chỉ biết vậy thôi."],
    [plants, "the plant does stuff with the sun", "Does the plant do something with the sun?"],
  ])("refuses a note that says something is missing", (lesson, quote, belief) => {
    expect(note(lesson, [quote], quote, belief)).toBeNull();
  });

  it("keeps not knowing when the child's sentence is about that", () => {
    const quote = "giặc đâu có biết dưới sông có cọc";
    expect(note(water, [quote], quote, "Giặc không biết dưới sông có cọc.")).toBe("Giặc không biết dưới sông có cọc.");
  });

  it("writes the child's words when the note adds a clause of its own", () => {
    const space = "the oxygen goes up to space and disappears";
    expect(note(plants, ["plants make oxygen", space], space, "Oxygen goes up to space and disappears, so plants give it away and it is gone.")).toBe(
      "The oxygen goes up to space and disappears.",
    );
  });

  it("answers with the part that teaches the idea when one sentence teaches two", () => {
    const two = "Plants give out oxygen into the air when they make their food";
    expect(note(plants, [two], two, "Plants make their own food.")).toBe("They make their food.");
    expect(note(plants, [two], two, "Plants release oxygen into the air.")).toBe("Plants give out oxygen into the air when they make their food.");
    // Several unsaid words may be other words for the part that looks left out: all of it stays.
    const cloud = "hơi nước lên cao bị lạnh, thành mấy giọt nhỏ xíu";
    expect(note(water, [cloud], cloud, "Hơi nước lên cao bị lạnh thì ngưng tụ.")).toBe("Hơi nước lên cao bị lạnh, thành mấy giọt nhỏ xíu.");
  });

  it("writes the child's words when the note holds a lesson word nobody said", () => {
    expect(note(water, [lake], lake, "Nắng làm nước ở hồ bay hơi.")).toBe("Nắng làm nước ở hồ nóng lên.");
    expect(note(water, [lake, "nó bay hơi đó"], lake, "Nắng làm nước ở hồ bay hơi.")).toBe("Nắng làm nước ở hồ bay hơi.");
  });

  it("writes the child's words when the note holds an earlier belief up as wrong", () => {
    const up = "the water goes up the stem to the leaves";
    const heard = ["plants get their food by eating dirt", up];
    const plain = "The water goes up the stem to the leaves.";
    expect(note(plants, heard, up, "Water goes up the stem to the leaves, so I now think plants get water that way, not from eating dirt.")).toBe(plain);
    const no = "the water goes up the stem not down";
    expect(note(plants, [no], no, "I think water goes up the stem, not down.")).toBe("Water goes up the stem, not down.");
  });
});

import { describe, expect, it } from "vitest";
import { SAMPLE_LESSONS } from "../samples/lessons";
import { codeLine, MAX_LINE_CHARS, plainBelief, refusals, unsaidWords } from "./mouth";

const water = SAMPLE_LESSONS.find((l) => l.id === "NUOC-1001")!;
const plants = SAMPLE_LESSONS.find((l) => l.id === "PLANT-1002")!;
const said = (...texts: string[]) => texts.map((text) => ({ text }));
const minh = said("nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời", "rồi mây là khói bay lên tụ lại đó");

describe("refusals", () => {
  it("refuses the line from the product's first screenshot, which handed over the next idea", () => {
    const line = "Ồ, vậy hơi nước lên cao thì lạnh thì sao nhỉ?";
    expect(unsaidWords(line, water, minh)).toEqual(["cao", "lạnh"]);
    expect(refusals(line, water, minh)).toEqual(["unsaid_word"]);
  });

  it("allows the same line once anybody has said those words", () => {
    const later = [...minh, ...said("lên cao thì lạnh lắm")];
    expect(refusals("Ồ, vậy hơi nước lên cao thì lạnh thì sao nhỉ?", water, later)).toEqual([]);
  });

  it("does not mind capitals, punctuation or words the lesson does not use", () => {
    expect(refusals("NƯỚC bay hơi, tuyệt vời! Con mèo thì sao?", water, minh)).toEqual([]);
  });

  it("allows question phrases, but counts their parts as words elsewhere", () => {
    expect(unsaidWords("Làm sao vậy bạn?", water, [])).toEqual([]);
    const lesson = { ...water, title: "Ong làm mật" };
    expect(unsaidWords("Làm sao vậy bạn?", lesson, [])).toEqual([]);
    expect(unsaidWords("Ong làm hả?", lesson, [])).toEqual(["ong", "làm"]);
  });

  it("covers the title and the quiz questions, and English", () => {
    expect(unsaidWords("Is it a tuần thing?", water, [])).toEqual(["tuần"]);
    expect(unsaidWords("So where does a plant's food come from?", plants, said("the plant eats"))).toEqual(["food", "come", "from"]);
  });

  it("refuses two questions and long lines, and reads ?? as one", () => {
    expect(refusals("Hả? Sao vậy?", water, [])).toEqual(["many_questions"]);
    expect(refusals("Hả??", water, [])).toEqual([]);
    expect(refusals("a".repeat(MAX_LINE_CHARS), water, [])).toEqual([]);
    expect(refusals("a".repeat(MAX_LINE_CHARS + 1), water, [])).toEqual(["too_long"]);
  });
});

describe("codeLine", () => {
  const vi = (sentences: number, newest = "mây là khói.") => codeLine("vi", { sentences, newest, allHeld: false });

  it("takes turns by the number of sentences, the same every time", () => {
    const five = [1, 2, 3, 4, 5].map((n) => vi(n));
    expect(five).toEqual([
      "Rồi sao nữa bạn?",
      "Còn gì nữa không bạn?",
      "Bạn nói «mây là khói». Rồi sao nữa?",
      "Mình chưa hiểu chỗ này. Bạn nói lại cách khác được không?",
      "Rồi sao nữa bạn?",
    ]);
  });

  it("quotes only a short sentence that is not itself a question, and never repeats itself next turn", () => {
    expect(vi(3, "a".repeat(60))).toContain("«");
    for (const newest of ["a".repeat(61), "mây là gì? là khói", " ... "]) {
      const lines = Array.from({ length: 9 }, (_, i) => vi(i + 1, newest));
      expect(lines.join()).not.toContain("«");
      expect(lines.every((line, i) => line !== lines[i + 1])).toBe(true);
    }
  });

  it("is glad, and asks nothing, when every idea is held", () => {
    expect(codeLine("vi", { sentences: 3, newest: "x", allHeld: true })).toBe("Mình ghi hết vô vở rồi nè!");
    expect(codeLine("en", { sentences: 3, newest: "x", allHeld: true })).toBe("It's all in my notebook now!");
  });

  it("asks one question at most and stays short", () => {
    for (const lang of ["vi", "en"] as const)
      for (let sentences = 0; sentences < 5; sentences++) {
        const line = codeLine(lang, { sentences, newest: "a".repeat(60), allHeld: false });
        expect(refusals(line, { ...water, keyPoints: [], title: "" }, [])).toEqual([]);
      }
  });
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

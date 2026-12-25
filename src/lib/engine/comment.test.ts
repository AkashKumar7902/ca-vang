import { describe, expect, it } from "vitest";
import type { ClassBoard, Mark, OwnWords } from "../types";
import { classComments, pupilComment } from "./comment";
import { lesson } from "./fixtures";

function pupil(marks: [Mark, Mark, Mark], ownWords: OwnWords["label"] = "own_words", name = "Lan"): ClassBoard["students"][number] {
  return {
    name,
    reportId: name,
    marks: { k1: marks[0], k2: marks[1], k3: marks[2] },
    right: marks.filter((m) => m === "right").length,
    total: 3,
    ownWords,
    attempt: 1,
  };
}

const vi = (p: ClassBoard["students"][number]) => pupilComment("vi", lesson, p);
const en = (p: ClassBoard["students"][number]) => pupilComment("en", lesson, p);

describe("pupilComment", () => {
  it("has all three parts when there is something in each", () => {
    const p = pupil(["right", "wrong", "unknown"]);
    expect(vi(p)).toBe("Giảng đúng 1/3 ý, bằng lời của mình. Cần xem lại: ngưng tụ. Chưa nhắc tới: mưa.");
    expect(en(p)).toBe("Taught 1/3 ideas right, in own words. To look at again: ngưng tụ. Not mentioned yet: mưa.");
  });

  it("is one sentence when every idea was taught right", () => {
    const p = pupil(["right", "right", "right"]);
    expect(vi(p)).toBe("Giảng đúng 3/3 ý, bằng lời của mình.");
    expect(en(p)).toBe("Taught 3/3 ideas right, in own words.");
  });

  it("leaves out the part about ideas never mentioned, or taught wrong, when there are none", () => {
    expect(vi(pupil(["right", "wrong", "right"]))).toBe("Giảng đúng 2/3 ý, bằng lời của mình. Cần xem lại: ngưng tụ.");
    expect(vi(pupil(["right", "unknown", "unknown"]))).toBe(
      "Giảng đúng 1/3 ý, bằng lời của mình. Chưa nhắc tới: ngưng tụ; mưa.",
    );
  });

  it("leaves out the count when no idea was taught right", () => {
    expect(vi(pupil(["wrong", "wrong", "unknown"]))).toBe("Cần xem lại: bay hơi; ngưng tụ. Chưa nhắc tới: mưa.");
    expect(en(pupil(["unknown", "unknown", "unknown"]))).toBe("Not mentioned yet: bay hơi; ngưng tụ; mưa.");
  });

  it("says the teaching was mostly read from the page, in place of own words", () => {
    const p = pupil(["right", "right", "unknown"], "read_aloud");
    expect(vi(p)).toBe("Giảng đúng 2/3 ý. Phần lớn đọc lại theo sách. Chưa nhắc tới: mưa.");
    expect(en(p)).toBe("Taught 2/3 ideas right. Mostly read aloud from the page. Not mentioned yet: mưa.");
    expect(vi(pupil(["wrong", "unknown", "unknown"], "read_aloud"))).toBe(
      "Phần lớn đọc lại theo sách. Cần xem lại: bay hơi. Chưa nhắc tới: ngưng tụ; mưa.",
    );
  });

  it("claims nothing about own words for a partly read session or a lesson with no page", () => {
    for (const label of ["partly_read", "no_source"] as const) {
      expect(vi(pupil(["right", "right", "right"], label))).toBe("Giảng đúng 3/3 ý.");
      expect(en(pupil(["right", "right", "right"], label))).toBe("Taught 3/3 ideas right.");
    }
  });
});

it("says of a pupil who taught in class only what they taught, not a count or what was never asked", () => {
  const front = (...marks: [Mark, Mark, Mark]) => ({ ...pupil(marks), inClass: true as const });
  expect(vi(front("right", "wrong", "unknown"))).toBe("Giảng đúng trước lớp: bay hơi. Cần xem lại: ngưng tụ.");
  expect(en(front("right", "unknown", "right"))).toBe("Taught right in class: bay hơi; mưa.");
  expect(vi(front("unknown", "wrong", "unknown"))).toBe("Cần xem lại: ngưng tụ.");
});

it("keeps a label with a comma in it apart from the next idea", () => {
  const comma = { ...lesson, keyPoints: lesson.keyPoints.map((k, i) => (i === 1 ? { ...k, label: "về sông, biển" } : k)) };
  expect(pupilComment("vi", comma, pupil(["wrong", "wrong", "wrong"]))).toBe("Cần xem lại: bay hơi; về sông, biển; mưa.");
});

describe("classComments", () => {
  it("writes one name, tab, comment line per pupil, safe to paste into a spreadsheet", () => {
    const board: ClassBoard = {
      lesson,
      students: [
        pupil(["right", "right", "right"], "own_words", "Lan"),
        pupil(["unknown", "unknown", "unknown"], "own_words", "=1+1"),
        pupil(["right", "right", "right"], "own_words", '"Tí"\tbé\nnè'),
      ],
      perPoint: [],
      reteachOrder: [],
    };
    expect(classComments("vi", board).split("\n")).toEqual([
      "Lan\tGiảng đúng 3/3 ý, bằng lời của mình.",
      "'=1+1\tChưa nhắc tới: bay hơi; ngưng tụ; mưa.",
      "'\"Tí\" bé nè\tGiảng đúng 3/3 ý, bằng lời của mình.",
    ]);
  });
});

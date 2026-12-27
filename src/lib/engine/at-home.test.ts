import { describe, expect, it } from "vitest";
import type { ClassBoard, Lesson } from "../types";
import { classHomeMessage, pupilHomeMessage } from "./at-home";

const point = (id: string) => ({ id, label: id, text: id, question: id, askTonight: `ask ${id}`, sourceQuote: id });
const lesson = { id: "T-1", title: "Water", lang: "en", keyPoints: ["a", "b", "c", "d"].map(point) } as unknown as Lesson;
const pupil = { name: "An", marks: { a: "right", b: "unknown", c: "wrong", d: "unknown" } } as unknown as ClassBoard["students"][number];
const lines = (text: string) => text.split("\n").filter((l) => l.startsWith("•"));

describe("questions for home", () => {
  it("asks about what the child got wrong first, three at most", () => {
    expect(lines(pupilHomeMessage("en", lesson, pupil))).toEqual(["• ask c", "• ask b", "• ask d"]);
  });

  it("asks a child heard in class about what that child said before the rest", () => {
    expect(lines(pupilHomeMessage("en", lesson, { ...pupil, inClass: true }))).toEqual(["• ask c", "• ask a", "• ask b"]);
  });

  it("sends the class's ideas in the board's order, with no names", () => {
    const board = { lesson, students: [pupil], perPoint: [], reteachOrder: ["d", "c", "b", "a"] } as unknown as ClassBoard;
    const text = classHomeMessage("en", board, "https://x.test/teach/T-1");
    expect(lines(text)).toEqual(["• ask d", "• ask c", "• ask b"]);
    expect(text).not.toContain("An");
    expect(text).toContain("https://x.test/teach/T-1");
  });
});

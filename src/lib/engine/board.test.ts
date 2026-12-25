import { describe, expect, it } from "vitest";
import type { Mark, SessionReport } from "../types";
import { boardToCsv, buildBoard } from "./board";
import { lesson, session } from "./fixtures";
import { runQuiz } from "./quiz";
import { buildReport } from "./report";

function report(id: string, name: string, marks: Mark[], attempt = 1, finishedAt = 0, quote = `sai ${id}`): SessionReport {
  const s = { ...session([], name), attempt };
  const blank = runQuiz(lesson, s);
  const rows = blank.rows.map((r, i) => ({ ...r, mark: marks[i], quote: marks[i] === "unknown" ? null : quote }));
  return buildReport(lesson, s, { ...blank, rows }, finishedAt, id);
}

describe("buildBoard", () => {
  it("uses the highest attempt, then the latest, and sorts by name", () => {
    const board = buildBoard(lesson, [
      report("a2", "Ân", ["right", "right", "right"], 2, 1),
      report("a1", "Ân", ["wrong", "wrong", "wrong"], 1, 9),
      report("b-old", "Bình", ["unknown", "unknown", "unknown"], 1, 1),
      report("b-new", "bình ", ["right", "unknown", "unknown"], 1, 2),
      report("d", "Đạt", ["right", "right", "unknown"]),
      { ...report("x", "Khác", ["right", "right", "right"]), lessonId: "OTHER" },
    ]);
    expect(board.students.map((s) => [s.reportId, s.right])).toEqual([["a2", 3], ["b-new", 1], ["d", 2]]);
  });

  it("orders re-teaching by wrong x2 + unknown, ties in lesson order", () => {
    const board = buildBoard(lesson, [
      report("1", "A", ["unknown", "wrong", "unknown"]),
      report("2", "B", ["unknown", "right", "unknown"]),
    ]);
    expect(board.reteachOrder).toEqual(["k1", "k2", "k3"]);
    expect(board.perPoint[1]).toMatchObject({ right: 1, wrong: 1, unknown: 0 });
    const worse = buildBoard(lesson, [report("1", "A", ["right", "unknown", "wrong"])]);
    expect(worse.reteachOrder).toEqual(["k3", "k2", "k1"]);
  });

  it("puts the most common wrong belief first", () => {
    const board = buildBoard(lesson, [
      report("1", "A", ["wrong", "right", "right"], 1, 0, "mây là khói"),
      report("2", "B", ["wrong", "right", "right"], 1, 0, "mưa từ biển"),
      report("3", "C", ["wrong", "right", "right"], 1, 0, "Mưa từ biển!"),
    ]);
    expect(board.perPoint[0].wrongQuotes.map((q) => q.studentName)).toEqual(["B", "C", "A"]);
  });
});

describe("boardToCsv", () => {
  it("writes a BOM, a header of labels and one safe row per student", () => {
    const csv = boardToCsv(buildBoard(lesson, [
      report("1", "Lê, \"Tí\"", ["right", "wrong", "unknown"]),
      report("2", "=1+1", ["unknown", "unknown", "unknown"]),
    ]));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "name,right,total,bay hơi,ngưng tụ,mưa",
      "'=1+1,0,3,unknown,unknown,unknown",
      "\"Lê, \"\"Tí\"\"\",1,3,right,wrong,unknown",
      "",
    ]);
  });
});

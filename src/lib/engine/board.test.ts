import { describe, expect, it } from "vitest";
import type { Mark, SessionReport } from "../types";
import { boardToCsv, buildBoard, neverMentioned, pupilCount } from "./board";
import { classComments } from "./comment";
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
  it("uses the latest report, whatever its attempt number, and sorts by name", () => {
    const board = buildBoard(lesson, [
      report("a-old", "Ân", ["wrong", "wrong", "wrong"], 1000, 1),
      report("a-new", "Ân", ["right", "right", "right"], 1, 9),
      report("b-old", "Bình", ["unknown", "unknown", "unknown"], 1, 1),
      report("b-new", "bình ", ["right", "unknown", "unknown"], 1, 2),
      report("d", "Đạt", ["right", "right", "unknown"]),
      { ...report("x", "Khác", ["right", "right", "right"]), lessonId: "OTHER" },
    ]);
    expect(board.students.map((s) => [s.reportId, s.right])).toEqual([["a-new", 3], ["b-new", 1], ["d", 2]]);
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

/** A report from the front of the class. */
const inClass = (id: string, name: string, marks: Mark[], finishedAt = 0, quote?: string): SessionReport => ({
  ...report(id, name, marks, 1, finishedAt, quote),
  inClass: true,
});

describe("pupils who taught in class", () => {
  it("count for what they taught, and never as having left an idea out", () => {
    const board = buildBoard(lesson, [
      report("s1", "An", ["right", "unknown", "unknown"]),
      inClass("c1", "Bảo", ["unknown", "wrong", "unknown"], 0, "mây là khói"),
      inClass("c2", "Chi", ["right", "unknown", "unknown"]),
      inClass("c0", "", ["unknown", "unknown", "unknown"]), // emptied by a later save
    ]);
    expect(board.students.map((s) => [s.name, s.inClass ?? false])).toEqual([["An", false], ["Bảo", true], ["Chi", true]]);
    expect(board.perPoint.map((p) => [p.right, p.wrong, p.unknown])).toEqual([[2, 0, 0], [0, 1, 1], [0, 0, 1]]);
    expect(board.perPoint[1].wrongQuotes).toEqual([{ quote: "mây là khói", studentName: "Bảo" }]);
    expect(neverMentioned(board.students, "k3")).toEqual(["An"]);
    expect(board.reteachOrder).toEqual(["k2", "k3", "k1"]);
  });

  it("stand beside a solo paper of the same name, and the name is counted once", () => {
    const board = buildBoard(lesson, [
      report("s1", "Bảo", ["wrong", "unknown", "unknown"], 1, 0, "mây là khói"),
      inClass("c1", "Bảo ", ["wrong", "right", "unknown"], 0, "Mây là khói!"),
    ]);
    expect(board.students.map((s) => s.reportId)).toEqual(["s1", "c1"]);
    expect(pupilCount(board.students)).toBe(1);
    // Taught alone he left idea 2 out, but he did teach it in class.
    expect(board.perPoint.map((p) => [p.right, p.wrong, p.unknown])).toEqual([[0, 1, 0], [1, 0, 0], [0, 0, 1]]);
    expect(board.perPoint[0].wrongQuotes).toHaveLength(1);
    expect(classComments("en", board).split("\n")).toEqual([
      "Bảo\tTo look at again: bay hơi. Not mentioned yet: ngưng tụ; mưa.",
      "Bảo\tTaught right in class: ngưng tụ. To look at again: bay hơi.",
    ]);
  });

  it("keep one row over several sessions: a later one adds, and replaces its own ideas only", () => {
    const board = buildBoard(lesson, [
      inClass("day2", "Số 10", ["unknown", "right", "unknown"], 2),
      inClass("day1", "Số 10", ["right", "wrong", "unknown"], 1),
      inClass("x", "Số 2", ["unknown", "unknown", "right"], 1),
    ]);
    expect(board.students.map((s) => [s.name, ...Object.values(s.marks)])).toEqual([
      ["Số 2", "unknown", "unknown", "right"],
      ["Số 10", "right", "right", "unknown"],
    ]);
  });

  it("put an idea nobody taught after the wrong ones and before the right ones", () => {
    const board = buildBoard(lesson, [inClass("c1", "An", ["right", "unknown", "unknown"]), inClass("c2", "Chi", ["unknown", "unknown", "wrong"])]);
    expect(board.perPoint[1]).toMatchObject({ right: 0, wrong: 0, unknown: 0 });
    expect(board.reteachOrder).toEqual(["k3", "k2", "k1"]);
  });

  it("of the session just taught come first and are tagged, and no count changes", () => {
    const reports = [
      report("s1", "Gia Minh", ["wrong", "right", "unknown"], 1, 0, "mây là khói"),
      report("s2", "Ân", ["wrong", "right", "unknown"], 1, 0, "mây là khói"),
      inClass("old", "Lan", ["unknown", "wrong", "unknown"], 1, "mưa là nước mắt"),
      inClass("new-1", "Gia Minh", ["wrong", "unknown", "unknown"], 2, "Mây là khói"),
      inClass("new-2", "Lan", ["wrong", "unknown", "unknown"], 2, "mây là bông gòn"),
    ];
    const board = buildBoard(lesson, reports, (r) => r.id.startsWith("new"));
    expect(board.perPoint[0].wrongQuotes).toEqual([
      { quote: "Mây là khói", studentName: "Gia Minh", justTaught: true },
      { quote: "mây là bông gòn", studentName: "Lan", justTaught: true },
      { quote: "mây là khói", studentName: "Ân" },
    ]);
    // Lan's row also holds a sentence of an earlier session, which is not "just taught".
    expect(board.perPoint[1].wrongQuotes).toEqual([{ quote: "mưa là nước mắt", studentName: "Lan" }]);
    expect(board.students.map((s) => [s.reportId, s.justTaught ?? false])).toEqual([["s2", false], ["s1", false], ["new-1", true], ["new-2", true]]);
    const counts = (b: typeof board) => [b.reteachOrder, pupilCount(b.students), b.perPoint.map((p) => [p.right, p.wrong, p.unknown])];
    expect(counts(board)).toEqual(counts(buildBoard(lesson, reports)));
  });

  it("say so when their names are made up", () => {
    const board = buildBoard(lesson, [{ ...inClass("c1", "Gia Minh", ["right", "unknown", "unknown"]), sample: true }]);
    expect(board.students[0].madeUp).toBe(true);
  });
});

describe("boardToCsv", () => {
  it("leaves empty what a pupil in class was not asked, and says who taught how", () => {
    const csv = boardToCsv(buildBoard(lesson, [
      report("s1", "Bảo", ["right", "unknown", "unknown"]),
      inClass("c1", "Bảo", ["unknown", "wrong", "unknown"]),
    ]), "en");
    expect(csv.slice(1).split("\r\n")).toEqual([
      '"name","taught","Cá Vàng\'s paper: right","Cá Vàng\'s paper: total","bay hơi","ngưng tụ","mưa"',
      '"Bảo","alone","1","3","right","unknown","unknown"',
      '"Bảo","in class","0","","","wrong",""',
      "",
    ]);
  });

  it("writes a BOM, a header of labels and one safe row per student", () => {
    const csv = boardToCsv(buildBoard(lesson, [
      report("1", "Lê, \"Tí\"", ["right", "wrong", "unknown"]),
      report("2", "=1+1", ["unknown", "unknown", "unknown"]),
    ]), "vi");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split("\r\n")).toEqual([
      '"name","Bài của Cá Vàng: số câu đúng","Bài của Cá Vàng: tổng số câu","bay hơi","ngưng tụ","mưa"',
      `"'=1+1","0","3","unknown","unknown","unknown"`,
      '"Lê, ""Tí""","1","3","right","wrong","unknown"',
      "",
    ]);
  });

  it("keeps a name in one cell for a program that also splits at a semicolon or a tab", () => {
    const none = ["unknown", "unknown", "unknown"] as const;
    const csv = boardToCsv(buildBoard(lesson, [report("1", "x;=1+1", [...none]), report("2", "y\t=1+1", [...none])]), "vi");
    expect(csv).toContain('\r\n"x;=1+1",');
    expect(csv).toContain('\r\n"y\t=1+1",');
  });
});

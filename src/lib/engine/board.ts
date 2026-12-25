// The teacher's view of a class. Everything is counted here, from the reports.
import type { ClassBoard, Lesson, Mark, SessionReport } from "../types";
import { normalize } from "./text";

const byName = new Intl.Collator("vi").compare;

/** One report per student: highest attempt, then latest. "Lan" and "lan " are one child. */
function latestPerStudent(reports: readonly SessionReport[]): SessionReport[] {
  const best = new Map<string, SessionReport>();
  for (const r of reports) {
    const key = r.studentName.normalize("NFC").trim().toLowerCase();
    const old = best.get(key);
    if (!old || r.attempt > old.attempt || (r.attempt === old.attempt && r.finishedAt > old.finishedAt)) {
      best.set(key, r);
    }
  }
  return [...best.values()].sort((a, b) => byName(a.studentName, b.studentName));
}

/** Students who said the same wrong thing are put together, biggest group first. */
function wrongQuotesFor(pointId: string, reports: SessionReport[]) {
  const groups = new Map<string, { quote: string; studentName: string }[]>();
  for (const r of reports) {
    const row = r.quiz.rows.find((x) => x.pointId === pointId);
    if (row?.mark !== "wrong" || !row.quote) continue;
    const key = normalize(row.quote);
    groups.set(key, [...(groups.get(key) ?? []), { quote: row.quote, studentName: r.studentName }]);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length).flat();
}

export function buildBoard(lesson: Lesson, reports: readonly SessionReport[]): ClassBoard {
  const latest = latestPerStudent(reports.filter((r) => r.lessonId === lesson.id));

  const students = latest.map((r) => {
    const marks: Record<string, Mark> = {};
    for (const point of lesson.keyPoints) {
      marks[point.id] = r.quiz.rows.find((x) => x.pointId === point.id)?.mark ?? "unknown";
    }
    // Counted from the marks, not copied from the report, so the row always adds up.
    const right = Object.values(marks).filter((m) => m === "right").length;
    return {
      name: r.studentName,
      reportId: r.id,
      marks,
      right,
      total: lesson.keyPoints.length,
      ownWords: r.ownWords.label,
      attempt: r.attempt,
    };
  });

  const perPoint = lesson.keyPoints.map((point) => {
    const count = (mark: Mark) => students.filter((s) => s.marks[point.id] === mark).length;
    return {
      pointId: point.id,
      right: count("right"),
      wrong: count("wrong"),
      unknown: count("unknown"),
      wrongQuotes: wrongQuotesFor(point.id, latest),
    };
  });

  // A wrong idea weighs double: it has to be unlearnt. The sort is stable, so ties keep lesson order.
  const need = (p: { wrong: number; unknown: number }) => p.wrong * 2 + p.unknown;
  const reteachOrder = [...perPoint].sort((a, b) => need(b) - need(a)).map((p) => p.pointId);

  return { lesson, students, perPoint, reteachOrder };
}

function csvCell(value: string | number): string {
  let s = String(value);
  // Names come from children; a spreadsheet must not run one as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** The BOM makes Excel read Vietnamese as UTF-8. */
export function boardToCsv(board: ClassBoard): string {
  const points = board.lesson.keyPoints;
  const table: (string | number)[][] = [
    ["name", "right", "total", ...points.map((p) => p.label)],
    ...board.students.map((s) => [s.name, s.right, s.total, ...points.map((p) => s.marks[p.id])]),
  ];
  return "\uFEFF" + table.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

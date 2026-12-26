// The teacher's view of a class. Everything is counted here, from the reports.
import { tt } from "../i18n/teacher-strings";
import type { ClassBoard, Lang, Lesson, Mark, QuizRow, SessionReport } from "../types";
import { isHeard } from "./class-reports";
import { normalize } from "./text";

/** Roll numbers in order: "Số 2" before "Số 10". */
const byName = new Intl.Collator("vi", { numeric: true }).compare;

/** "Lan" and "lan " are one child. */
const nameKey = (name: string) => name.normalize("NFC").trim().toLowerCase();

/**
 * One report per student who taught alone: the latest to reach the server. Not the highest attempt:
 * that number comes from the browser, and it starts at 1 again when a pupil starts over.
 */
function latestPerStudent(reports: readonly SessionReport[]): SessionReport[] {
  const best = new Map<string, SessionReport>();
  for (const r of reports) {
    const key = nameKey(r.studentName);
    const old = best.get(key);
    if (!old || r.finishedAt > old.finishedAt || (r.finishedAt === old.finishedAt && r.attempt > old.attempt)) {
      best.set(key, r);
    }
  }
  return [...best.values()];
}

/**
 * One report per student who taught in class. A session holds only the ideas that pupil was heard
 * on, so a later session adds to an earlier one, and replaces only the marks of its own ideas.
 */
function togetherInClass(reports: readonly SessionReport[]): SessionReport[] {
  const rows = new Map<string, SessionReport>();
  for (const r of reports.filter(isHeard).sort((a, b) => a.finishedAt - b.finishedAt)) {
    const before = rows.get(nameKey(r.studentName))?.quiz.rows ?? [];
    const merged = r.quiz.rows.map((row) =>
      row.mark === "unknown" ? (before.find((b) => b.pointId === row.pointId) ?? row) : row,
    );
    rows.set(nameKey(r.studentName), { ...r, quiz: { ...r.quiz, rows: merged } });
  }
  return [...rows.values()];
}

type Rows = ClassBoard["students"];

/** Pupils, not rows: a name can have a paper made alone and a row from class. */
export const pupilCount = (students: Rows): number => new Set(students.map((s) => nameKey(s.name))).size;

/**
 * Who taught alone and left this idea out. Not a pupil whose only row is from class: nobody asked
 * them for the other ideas. Nor one who taught this idea in class: that name did mention it.
 */
export function neverMentioned(students: Rows, pointId: string): string[] {
  const taught = new Set(students.filter((s) => s.marks[pointId] !== "unknown").map((s) => nameKey(s.name)));
  return students.filter((s) => !s.inClass && !taught.has(nameKey(s.name))).map((s) => s.name);
}

type WrongQuote = ClassBoard["perPoint"][number]["wrongQuotes"][number];

/** Students who said the same wrong thing are put together, biggest group first. The session just taught comes before all. */
function wrongQuotesFor(pointId: string, reports: SessionReport[], just: ReadonlySet<QuizRow>): WrongQuote[] {
  const groups = new Map<string, WrongQuote[]>();
  const said = reports.flatMap((r) => r.quiz.rows.filter((x) => x.pointId === pointId).map((row) => ({ r, row })));
  for (const { r, row } of said.sort((a, b) => Number(just.has(b.row)) - Number(just.has(a.row)))) {
    if (row.mark !== "wrong" || !row.quote) continue;
    const key = normalize(row.quote);
    const group = groups.get(key) ?? [];
    // The same words from the same name, alone and in class, are listed once.
    if (group.some((g) => nameKey(g.studentName) === nameKey(r.studentName))) continue;
    groups.set(key, [...group, { quote: row.quote, studentName: r.studentName, ...(just.has(row) && { justTaught: true as const }) }]);
  }
  const all = [...groups.values()].sort((a, b) => b.length - a.length).flat();
  return [...all.filter((q) => q.justTaught), ...all.filter((q) => !q.justTaught)];
}

/** `justTaught` picks the reports of the session to point out. It changes no count. */
export function buildBoard(
  lesson: Lesson,
  reports: readonly SessionReport[],
  justTaught: (r: SessionReport) => boolean = () => false,
): ClassBoard {
  const own = reports.filter((r) => r.lessonId === lesson.id);
  // Rows, not reports: a pupil's row in class can hold marks of earlier sessions too.
  const just = new Set(own.filter(justTaught).flatMap((r) => r.quiz.rows.filter((row) => row.mark !== "unknown")));
  const latest = [
    ...latestPerStudent(own.filter((r) => !r.inClass)),
    ...togetherInClass(own.filter((r) => r.inClass)),
  ].sort((a, b) => byName(a.studentName, b.studentName));

  const students: Rows = latest.map((r) => {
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
      ...(r.inClass && { inClass: true as const }),
      ...(r.inClass && r.sample && !lesson.sample && { madeUp: true as const }),
      ...(r.quiz.rows.some((row) => just.has(row)) && { justTaught: true as const }),
    };
  });

  const perPoint = lesson.keyPoints.map((point) => {
    const count = (mark: Mark) => pupilCount(students.filter((s) => s.marks[point.id] === mark));
    return {
      pointId: point.id,
      right: count("right"),
      wrong: count("wrong"),
      unknown: neverMentioned(students, point.id).length,
      wrongQuotes: wrongQuotesFor(point.id, latest, just),
    };
  });

  // A wrong idea weighs double: it has to be unlearnt. The sort is stable, so ties keep lesson order.
  // An idea with no count at all (the class taught only at the front, and nobody taught this one)
  // comes after the ideas taught wrong and before those only taught right.
  const need = (p: { right: number; wrong: number; unknown: number }) =>
    p.right + p.wrong + p.unknown === 0 ? 1 : p.wrong * 2 + p.unknown;
  const reteachOrder = [...perPoint].sort((a, b) => need(b) - need(a)).map((p) => p.pointId);

  return { lesson, students, perPoint, reteachOrder };
}

function csvCell(value: string | number): string {
  let s = String(value);
  // Names come from children; a spreadsheet must not run one as a formula. The quotes go around
  // every cell: a program that also splits at ";" or a tab would start a cell inside "x;=1+1".
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * The BOM makes Excel read Vietnamese as UTF-8. Pupils who taught in class have no total and an
 * empty cell for an idea they were not asked about; a column says who they are when there are any.
 * The two counts are headed as the goldfish's, in the reader's language: they are not the child's mark.
 */
export function boardToCsv(board: ClassBoard, lang: Lang): string {
  const points = board.lesson.keyPoints;
  const mixed = board.students.some((s) => s.inClass);
  const table: (string | number)[][] = [
    ["name", ...(mixed ? ["taught"] : []), tt(lang, "bd.csv.right"), tt(lang, "bd.csv.total"), ...points.map((p) => p.label)],
    ...board.students.map((s) => [
      s.name,
      ...(mixed ? [s.inClass ? "in class" : "alone"] : []),
      ...(s.inClass ? ["", ""] : [s.right, s.total]), // as in the grid: a pupil in class has no paper of their own
      ...points.map((p) => (s.inClass && s.marks[p.id] === "unknown" ? "" : s.marks[p.id])),
    ]),
  ];
  return "\uFEFF" + table.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

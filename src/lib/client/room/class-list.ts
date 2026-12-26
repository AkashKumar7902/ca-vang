// The class in one-screen mode: names or roll numbers, kept in this browser only.
// The engine and the server see seats ("#12"), never a name; screens look the name up.
import { beliefs } from "../../engine/claims";
import type { CrossedOut, QuizResult, QuizRow, RoomMember, Session, Utterance } from "@/lib/types";

export type ClassList = { kind: "names"; names: string[] } | { kind: "numbers"; size: number };

/** What still fits on the class screen without scrolling. */
export const MAX_CLASS = 60;
const MAX_NAME = 40;

const words = (name: string) => name.split(" ");

/**
 * One name per line, as pasted from a school's list: roll numbers in front and
 * empty lines go. A name of three words or more is cut to what a teacher calls out, the last
 * two words: "Võ Hoàng Minh Anh" becomes "Minh Anh". After the marker "Thị" or "Văn" it is the
 * last word alone: "Nguyễn Văn Bảo" becomes "Bảo", or "Văn Bảo" when the class has another Bảo.
 * When two still look the same: "N. Văn Bảo", and if that is not enough, a number is added.
 * What it returns can be parsed again and stays the same.
 */
export function parseNames(text: string): string[] {
  const full = text
    .split(/\r?\n/)
    .map((line) =>
      // Copied from a spreadsheet: the first cell with a letter in it, not the birthday beside it.
      (line.split("\t").find((cell) => /\p{L}/u.test(cell)) ?? "")
        .replace(/^\s*\d+\s*[.):,-]?\s*/, "")
        .replace(/\s+/g, " ")
        .replace(/ \(\d+\)\s*$/, "") // a number this function added
        .trim()
        .slice(0, MAX_NAME),
    )
    .filter(Boolean);
  const last = (name: string, n: number) => words(name).slice(-n).join(" ");
  const same = (a: string, b: string) => a.normalize("NFC").toLowerCase() === b.normalize("NFC").toLowerCase();
  const count = (list: string[], name: string) => list.filter((n) => same(n, name)).length;
  const marked = (name: string) => ["thị", "văn"].some((m) => same(words(name).at(-2) ?? "", m));
  const called = (name: string) => last(name, marked(name) ? 1 : 2);
  const shared = (name: string, cut: (name: string) => string) => full.filter((other) => same(cut(other), cut(name))).length > 1;
  const shown = full.map((name) => {
    if (words(name).length < 3) return name;
    if (!shared(name, called)) return called(name);
    const two = (n: string) => last(n, 2);
    return shared(name, two) ? `${name[0].toUpperCase()}. ${two(name)}` : two(name);
  });
  return shown.map((name, i) => (count(shown, name) > 1 ? `${name} (${count(shown.slice(0, i + 1), name)})` : name));
}

export function isClassList(v: unknown): v is ClassList {
  if (typeof v !== "object" || v === null) return false;
  const list = v as { kind?: unknown; names?: unknown; size?: unknown };
  const fits = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_CLASS;
  if (list.kind === "numbers") return typeof list.size === "number" && fits(list.size);
  return list.kind === "names" && Array.isArray(list.names) && fits(list.names.length) && list.names.every((n) => typeof n === "string");
}

export interface Pupil {
  id: string;
  /** 1 to N. */
  seat: number;
  /** Null when the class goes by roll numbers. */
  name: string | null;
}

export function pupilsOf(list: ClassList): Pupil[] {
  const names = list.kind === "names" ? list.names : Array.from({ length: list.size }, () => null);
  return names.map((name, i) => ({ id: `seat-${i + 1}`, seat: i + 1, name }));
}

export const seatsOf = (list: ClassList): RoomMember[] =>
  pupilsOf(list).map(({ id, seat }) => ({ id, name: `#${seat}`, role: "student" }));

/** Ids of everyone who has had a turn: said at least one sentence, on the subject or not. */
export const spokenIds = (utterances: readonly Utterance[]): Set<string> => new Set(utterances.map((u) => u.speakerId));

/** Ids of everyone the goldfish has an idea from, right or wrong: the pupils the class board gets. */
export const taughtIds = (session: Pick<Session, "claims">): Set<string> =>
  new Set([...beliefs(session).values()].map((c) => c.speakerId));

/** What to teach again: ideas taught wrong first, then ideas whose line was crossed out, then ideas nobody taught, each in lesson order. */
export function reteach(
  quiz: QuizResult,
  crossedOut: readonly CrossedOut[] = [],
): { wrong: QuizRow[]; crossed: { row: QuizRow; lines: CrossedOut[] }[]; missing: QuizRow[] } {
  const blank = quiz.rows
    .filter((r) => r.mark === "unknown")
    .map((row) => ({ row, lines: crossedOut.filter((c) => c.pointId === row.pointId) }));
  return {
    wrong: quiz.rows.filter((r) => r.mark === "wrong"),
    crossed: blank.filter((b) => b.lines.length > 0),
    missing: blank.filter((b) => b.lines.length === 0).map((b) => b.row),
  };
}

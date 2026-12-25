// The class in one-screen mode: names or roll numbers, kept in this browser only.
// The engine and the server see seats ("#12"), never a name; screens look the name up.
import type { QuizResult, QuizRow, RoomMember, Utterance } from "@/lib/types";

export type ClassList = { kind: "names"; names: string[] } | { kind: "numbers"; size: number };

/** What still fits on the class screen without scrolling. */
export const MAX_CLASS = 60;
const MAX_NAME = 40;

const words = (name: string) => name.split(" ");

/**
 * One name per line, as pasted from a school's list: roll numbers in front and
 * empty lines go. "Nguyễn Thị Phương Nghi" becomes "Phương Nghi", or "N. Phương Nghi"
 * when the class has another Phương Nghi; if that is not enough, a number is added.
 */
export function parseNames(text: string): string[] {
  const full = text
    .split(/\r?\n/)
    .map((line) =>
      // Copied from a spreadsheet: the first cell with a letter in it, not the birthday beside it.
      (line.split("\t").find((cell) => /\p{L}/u.test(cell)) ?? "")
        .replace(/^\s*\d+\s*[.):,-]?\s*/, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MAX_NAME),
    )
    .filter(Boolean);
  const short = full.map((name) => words(name).slice(-2).join(" "));
  const count = (list: string[], name: string) => list.filter((n) => n === name).length;
  const shown = full.map((name, i) =>
    count(short, short[i]) > 1 && words(name).length > 2 ? `${name[0].toUpperCase()}. ${short[i]}` : short[i],
  );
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

/** Ids of everyone who has said at least one sentence. */
export const spokenIds = (utterances: readonly Utterance[]): Set<string> => new Set(utterances.map((u) => u.speakerId));

/** What to teach again: ideas taught wrong first, then ideas nobody taught, each in lesson order. */
export function reteach(quiz: QuizResult): { wrong: QuizRow[]; missing: QuizRow[] } {
  return {
    wrong: quiz.rows.filter((r) => r.mark === "wrong"),
    missing: quiz.rows.filter((r) => r.mark === "unknown"),
  };
}

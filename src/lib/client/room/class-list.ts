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
 * empty lines go. A name of three words or more is cut to what a teacher calls out, the
 * last word: "Nguyễn Văn Bảo" becomes "Bảo", "Văn Bảo" when the class has another Bảo, and
 * "N. Văn Bảo" when it has another Văn Bảo; if that is not enough, a number is added.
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
  const shared = (name: string, n: number) => full.filter((other) => same(last(other, n), last(name, n))).length > 1;
  const shown = full.map((name) => {
    if (words(name).length < 3) return name;
    if (!shared(name, 1)) return last(name, 1);
    return shared(name, 2) ? `${name[0].toUpperCase()}. ${last(name, 2)}` : last(name, 2);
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

/** Ids of everyone who has said at least one sentence. */
export const spokenIds = (utterances: readonly Utterance[]): Set<string> => new Set(utterances.map((u) => u.speakerId));

/** What to teach again: ideas taught wrong first, then ideas nobody taught, each in lesson order. */
export function reteach(quiz: QuizResult): { wrong: QuizRow[]; missing: QuizRow[] } {
  return {
    wrong: quiz.rows.filter((r) => r.mark === "wrong"),
    missing: quiz.rows.filter((r) => r.mark === "unknown"),
  };
}

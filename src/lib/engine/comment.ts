// A comment a teacher can paste. Primary schools assess day to day by comment, not by mark
// (Circular 27/2020, Art. 4.2). Assembled from the class board: no model call, no praise, no
// pronoun, nothing the marked paper does not show.
import { tt } from "../i18n/teacher-strings";
import type { ClassBoard, Lang, Lesson, Mark } from "../types";

type Pupil = ClassBoard["students"][number];

/** A line break or a tab inside a value would split a pasted spreadsheet row. */
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Not a comma: a label can hold one ("về sông, biển"), and would read as two ideas. */
const BETWEEN_IDEAS = "; ";

/** Each sentence is left out when it has nothing to say; at least one always does. */
export function pupilComment(lang: Lang, lesson: Lesson, pupil: Pupil): string {
  const ideas = (mark: Mark) =>
    lesson.keyPoints.filter((k) => pupil.marks[k.id] === mark).map((k) => oneLine(k.label)).join(BETWEEN_IDEAS);
  const wrong = ideas("wrong");
  if (pupil.inClass) {
    // Heard on some ideas only: no count out of the whole lesson, and nothing about the ideas nobody asked for.
    const right = ideas("right");
    return [right && tt(lang, "cm.class", { ideas: right }), wrong && tt(lang, "cm.wrong", { ideas: wrong })].filter(Boolean).join(" ");
  }
  const unknown = ideas("unknown");
  const parts: string[] = [];
  // "In own words" is said only when the measure says so: not for a partly read session, and not
  // for a lesson with no page to compare against.
  if (pupil.right > 0) {
    parts.push(tt(lang, pupil.ownWords === "own_words" ? "cm.own" : "cm.right", { a: pupil.right, total: pupil.total }));
  }
  if (pupil.ownWords === "read_aloud") parts.push(tt(lang, "cm.read"));
  if (wrong) parts.push(tt(lang, "cm.wrong", { ideas: wrong }));
  if (unknown) parts.push(tt(lang, "cm.unknown", { ideas: unknown }));
  return parts.join(" ");
}

/** Names come from children; a spreadsheet must not read one as a formula or an open quote. */
function nameCell(name: string): string {
  const s = oneLine(name);
  return /^[=+\-@"]/.test(s) ? `'${s}` : s;
}

/** Name, tab, comment, one pupil per line: pastes into two spreadsheet columns. */
export function classComments(lang: Lang, board: ClassBoard): string {
  return board.students.map((s) => `${nameCell(s.name)}\t${pupilComment(lang, board.lesson, s)}`).join("\n");
}

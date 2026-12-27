// The questions that go home from the class board, built from marks the board already holds:
// no model call, no mark and no other child's words in the message.
import { tt } from "../i18n/teacher-strings";
import type { ClassBoard, Lang, Lesson, Mark } from "../types";

type Pupil = ClassBoard["students"][number];

const HOW_MANY = 3;

const ask = (lesson: Lesson, ids: string[]) =>
  ids
    .map((id) => lesson.keyPoints.find((k) => k.id === id)?.askTonight)
    .filter((q): q is string => Boolean(q))
    .slice(0, HOW_MANY)
    .map((q) => `• ${q}`);

/** For the parents' group: the ideas the class most needs again, in the board's own order. */
export function classHomeMessage(lang: Lang, board: ClassBoard, url: string): string {
  const { lesson } = board;
  return [tt(lang, "bd.home.class", { title: lesson.title }), ...ask(lesson, board.reteachOrder), tt(lang, "bd.home.link", { url })].join("\n");
}

/** For one child's parent: what the child got wrong first; a child heard in class, then what that child did say. */
export function pupilHomeMessage(lang: Lang, lesson: Lesson, pupil: Pupil): string {
  const order: Mark[] = pupil.inClass ? ["wrong", "right", "unknown"] : ["wrong", "unknown", "right"];
  const ids = lesson.keyPoints.map((k) => k.id).sort((a, b) => order.indexOf(pupil.marks[a]) - order.indexOf(pupil.marks[b]));
  return [tt(lang, "bd.home.pupil", { name: pupil.name, title: lesson.title }), ...ask(lesson, ids)].join("\n");
}

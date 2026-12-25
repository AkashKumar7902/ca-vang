// What the teacher gets after one child's quiz. Text only, never audio.
import type { Lesson, QuizResult, Session, SessionReport } from "../types";
import { ownWords } from "./ownWords";
import { words } from "./text";

export function buildReport(lesson: Lesson, session: Session, quiz: QuizResult, now: number, id: string): SessionReport {
  return {
    id,
    lessonId: lesson.id,
    studentName: session.studentName,
    attempt: session.attempt,
    quiz,
    ownWords: ownWords(lesson.sourceText, session.utterances),
    turns: session.utterances.length,
    words: session.utterances.reduce((n, u) => n + words(u.text).length, 0),
    finishedAt: now,
    sample: false, // only the shipped demo class is sample data, and it is not built here
  };
}

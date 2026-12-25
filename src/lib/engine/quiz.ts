// The goldfish sits the quiz with its beliefs and nothing else. No model involved.
import type { Lesson, QuizResult, QuizRow, Session } from "../types";
import { beliefs } from "./claims";

export function runQuiz(lesson: Lesson, session: Session): QuizResult {
  const believed = beliefs(session);
  const rows: QuizRow[] = lesson.keyPoints.map((point) => {
    const claim = believed.get(point.id);
    return {
      pointId: point.id,
      question: point.question,
      answer: claim?.fishBelieves ?? null,
      mark: claim?.verdict ?? "unknown",
      quote: claim?.quote ?? null,
      speakerId: claim?.speakerId ?? null,
      speakerName: claim?.speakerName ?? null,
      truth: point.text,
    };
  });
  const count = (mark: QuizRow["mark"]) => rows.filter((r) => r.mark === mark).length;
  return { rows, right: count("right"), wrong: count("wrong"), unknown: count("unknown"), total: rows.length };
}

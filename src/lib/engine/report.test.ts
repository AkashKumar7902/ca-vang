import { describe, expect, it } from "vitest";
import { lesson, say, session } from "./fixtures";
import { runQuiz } from "./quiz";
import { buildReport } from "./report";

describe("buildReport", () => {
  it("counts turns and words and is not sample data", () => {
    const s = session([say("u1", "Nước bốc hơi."), say("u2", "Rồi thành mây, rồi mưa!")]);
    const quiz = runQuiz(lesson, s);
    expect(buildReport(lesson, s, quiz, 5, "r1")).toEqual({
      id: "r1", lessonId: lesson.id, studentName: "Lan", attempt: 1, quiz,
      ownWords: { overlap: 0, label: "own_words" },
      turns: 2, words: 8, finishedAt: 5, sample: false,
    });
  });
});

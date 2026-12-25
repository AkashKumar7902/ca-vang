import { describe, expect, it } from "vitest";
import { addClaims, checkClaims } from "./claims";
import { lesson, propose, say, session } from "./fixtures";
import { runQuiz } from "./quiz";

describe("runQuiz", () => {
  it("marks right, wrong and unknown in lesson order", () => {
    const said = [say("u1", "mây thành mưa còn hơi nước thì biến mất")];
    const { accepted } = checkClaims(
      lesson, said,
      [propose("k3", "mây thành mưa"), propose("k2", "hơi nước thì biến mất", "wrong")],
      "live", 0,
    );
    const quiz = runQuiz(lesson, addClaims(session(said), accepted));
    expect(quiz.rows.map((r) => [r.pointId, r.mark])).toEqual([["k1", "unknown"], ["k2", "wrong"], ["k3", "right"]]);
    expect(quiz.rows[0]).toMatchObject({ answer: null, quote: null, speakerName: null, truth: lesson.keyPoints[0].text });
    expect(quiz.rows[2]).toMatchObject({ answer: "Mình tin: mây thành mưa", quote: "mây thành mưa", speakerName: "Lan" });
    expect(quiz).toMatchObject({ right: 1, wrong: 1, unknown: 1, total: 3 });
  });
});

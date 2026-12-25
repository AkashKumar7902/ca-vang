import { describe, expect, it } from "vitest";
import type { Memory, QuizResult } from "../types";
import { lesson, session } from "./fixtures";
import { dueFirst, memoryState, rememberFromQuiz, reteach, strength } from "./memory";
import { runQuiz } from "./quiz";

const DAY = 86_400_000;
const at = (stage: number, lastTaughtAt = 0, pointId = "k1"): Memory => ({
  lessonId: lesson.id, pointId, label: "bay hơi", stage, lastTaughtAt,
});

describe("strength and state", () => {
  it.each([[0, 1], [1, 3], [2, 7], [3, 16], [4, 35], [9, 35]])("stage %i halves in %i days", (stage, days) => {
    expect(strength(at(stage), days * DAY)).toBeCloseTo(0.5);
  });
  it("goes bright, fading, forgotten", () => {
    expect(memoryState(at(0), DAY)).toBe("bright");
    expect(memoryState(at(0), 2 * DAY)).toBe("fading");
    expect(memoryState(at(0), 3 * DAY)).toBe("forgotten");
    expect(strength(at(0, DAY), 0)).toBe(1);
  });
});

describe("reteach", () => {
  it("gives no credit for cramming", () => {
    expect(reteach(at(1), 1.4 * DAY)).toMatchObject({ stage: 1, lastTaughtAt: 1.4 * DAY });
  });
  it("moves up after half a half-life, even while still bright, or once faded", () => {
    expect(reteach(at(1), 1.5 * DAY).stage).toBe(2);
    expect(reteach(at(1), 30 * DAY).stage).toBe(2);
  });
});

describe("rememberFromQuiz and dueFirst", () => {
  const quiz = (marks: QuizResult["rows"][number]["mark"][]): QuizResult => {
    const blank = runQuiz(lesson, session());
    return { ...blank, rows: blank.rows.map((r, i) => ({ ...r, mark: marks[i] })) };
  };

  it("creates or reteaches for right rows and leaves the rest alone", () => {
    const old = [at(0), at(2, 0, "k2"), { ...at(3), lessonId: "OTHER" }];
    const bowl = rememberFromQuiz(lesson, quiz(["right", "wrong", "right"]), old, 2 * DAY);
    expect(bowl.map((m) => [m.lessonId, m.pointId, m.stage, m.lastTaughtAt])).toEqual([
      [lesson.id, "k1", 1, 2 * DAY],
      [lesson.id, "k2", 2, 0],
      ["OTHER", "k1", 3, 0],
      [lesson.id, "k3", 0, 2 * DAY],
    ]);
    expect(old[0].stage).toBe(0);
  });

  it("lists only fading and forgotten memories, weakest first", () => {
    const due = dueFirst([at(4, 0, "bright"), at(1, 0, "fading"), at(0, 0, "forgotten")], 5 * DAY);
    expect(due.map((m) => m.pointId)).toEqual(["forgotten", "fading"]);
  });
});

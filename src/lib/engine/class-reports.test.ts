import { expect, it } from "vitest";
import type { Claim } from "../types";
import { addClaims, checkClaims } from "./claims";
import { classReports, emptied, isHeard, isOfSession, sessionTally } from "./class-reports";
import { lesson, propose, session } from "./fixtures";

const NAMES: Record<string, string> = { "seat-1": "Lan", "seat-2": "Bảo", "seat-3": "Chi" };
const said = (id: string, seat: number, text: string) => ({
  id, text, speakerId: `seat-${seat}`, speakerName: `#${seat}`, at: 0, via: "typed" as const,
});
const utterances = [
  said("u1", 1, "Nước ở sông bốc hơi khi trời nắng"),
  said("u2", 2, "mây là khói bay lên"),
  said("u3", 3, "hôm qua mình ăn phở"),
  said("u4", 1, "mây nặng thì rớt xuống thành mưa"),
];
const heard = (...claims: Parameters<typeof propose>[]): Claim[] =>
  checkClaims(lesson, utterances, claims.map((c) => propose(...c)), "audit", 7).accepted;
const split = (claims: Claim[]) =>
  classReports(lesson, addClaims({ ...session(utterances), id: "abc" }, claims), (id) => NAMES[id], 9, false);

it("gives each kept claim to the pupil whose sentence it quotes, and nobody else a report", () => {
  const reports = split(heard(["k1", "nước ở sông bốc hơi"], ["k2", "mây là khói", "wrong"], ["k3", "rớt xuống thành mưa"]));
  expect(reports.map((r) => [r.id, r.studentName, r.quiz.rows.map((x) => x.mark), r.turns])).toEqual([
    ["class-abc-seat-1", "Lan", ["right", "unknown", "right"], 2],
    ["class-abc-seat-2", "Bảo", ["unknown", "wrong", "unknown"], 1],
  ]);
  expect(reports[1]).toMatchObject({ lessonId: lesson.id, attempt: 1, finishedAt: 9, inClass: true, sample: false });
  expect(reports[1].quiz.rows[1]).toMatchObject({ quote: "mây là khói", speakerName: "Bảo" });
  // No seat number, and no words of another pupil, in anyone's report.
  expect(JSON.stringify(reports)).not.toContain("#");
  expect(JSON.stringify(reports[0])).not.toContain("khói");
});

it("counts what a session adds: pupils and sentences the goldfish holds an idea from", () => {
  const claims = heard(["k1", "nước ở sông bốc hơi"], ["k2", "mây là khói", "wrong"], ["k3", "là khói bay lên", "wrong"]);
  expect(sessionTally({ claims })).toEqual({ pupils: 2, sentences: 2, wrong: 1 }); // one sentence, two ideas
  expect(sessionTally({ claims: [] })).toEqual({ pupils: 0, sentences: 0, wrong: 0 });
  expect([isOfSession(split(claims)[0], "abc"), isOfSession(split(claims)[0], "ab")]).toEqual([true, false]);
});

it("empties what an earlier save left for a pupil who is not in the new one", () => {
  const before = split(heard(["k1", "nước ở sông bốc hơi"], ["k2", "mây là khói", "wrong"]));
  const after = split(heard(["k1", "nước ở sông bốc hơi"]));
  const solo = { ...before[1], id: "someone-1", inClass: undefined };
  const other = { ...before[1], id: "class-abcd-seat-2" };
  const [gone, ...more] = emptied(lesson, "abc", [...before, solo, other], after);
  expect(more).toEqual([]);
  expect([gone.id, gone.studentName, isHeard(gone)]).toEqual(["class-abc-seat-2", "", false]);
  expect(JSON.stringify(gone)).not.toMatch(/khói|Bảo/);
  expect(emptied(lesson, "abc", [after[0], gone], after)).toEqual([]); // once is enough
});

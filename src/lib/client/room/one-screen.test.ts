import { expect, test } from "vitest";
import { bench, claim, heard, lesson, twoPoints } from "../test-kit";
import { isClassList, parseNames, reteach, spokenIds, type ClassList } from "./class-list";
import { OneScreenCore } from "./one-screen-core";

const list: ClassList = { kind: "names", names: ["Lan", "Minh"] };

function classroom(of = lesson) {
  const b = bench();
  const core = new OneScreenCore(of, b.deps);
  core.begin(null);
  core.start(list);
  const said = () => core.getSnapshot().state.session.utterances.map((u) => [u.speakerId, u.text]);
  return { ...b, core, said };
}

test("pasted lists: numbers go, long names shorten, namesakes stay apart", () => {
  expect(parseNames("1. Nguyễn Thị Phương Nghi\r\n\n2)\tTrần Gia Minh\t12/03/2016\n3 Lê Gia Minh\nLan\n Lan ")).toEqual([
    "Nghi",
    "T. Gia Minh",
    "L. Gia Minh",
    "Lan (1)",
    "Lan (2)",
  ]);
  // The given name alone, unless two pupils share it.
  expect(parseNames("Nguyễn Thị An\nTrần Văn Bảo\nLê Gia Bảo\nPhạm Thị Lan\nLan\nGia Minh")).toEqual([
    "An",
    "Văn Bảo",
    "Gia Bảo",
    "Thị Lan",
    "Lan",
    "Gia Minh",
  ]);
  // The list is kept as shown and read again next time.
  const shown = parseNames("Nguyễn Thị Lan\nNgô Thị Lan\nTrần Gia Minh\nLê Gia Minh\nMai\nMai\nLê Văn An");
  expect(shown).toEqual(["N. Thị Lan (1)", "N. Thị Lan (2)", "T. Gia Minh", "L. Gia Minh", "Mai (1)", "Mai (2)", "An"]);
  expect(parseNames(shown.join("\n"))).toEqual(shown);
  expect(isClassList({ kind: "numbers", size: 50 })).toBe(true);
  expect(isClassList({ kind: "numbers", size: 0 })).toBe(false);
  expect(isClassList({ kind: "names", names: [] })).toBe(false);
});

test("words go to the tapped pupil, and no name reaches the server", () => {
  const { core, calls, said } = classroom();
  core.tap("seat-1");
  expect(core.say("nước bay hơi", "typed")).toBe(true);
  expect(said()).toEqual([["seat-1", "nước bay hơi"]]);
  expect(JSON.stringify(calls[0].request)).not.toContain("Lan");
});

test("nobody tapped: nothing is credited, and the screen asks", () => {
  const { core, calls, said } = classroom();
  expect(core.say("nước bay hơi", "typed")).toBe(false);
  core.interim("mây là");
  core.say("mây là khói", "voice");
  expect(said()).toEqual([]);
  expect(calls).toHaveLength(0);
  expect(core.getSnapshot()).toMatchObject({ asking: true, missed: "mây là khói" });
  core.tap("seat-2");
  expect(core.getSnapshot()).toMatchObject({ asking: false, missed: null, activeId: "seat-2" });
});

test("a sentence belongs to whoever was tapped when it began", () => {
  const { core, said } = classroom();
  core.tap("seat-1");
  core.interim("nước bay");
  core.tap("seat-2"); // the teacher is quicker than the recogniser
  core.say("nước bay hơi", "voice");
  core.interim("");
  core.say("rồi thành mây", "voice");
  core.tap("seat-2"); // released
  core.interim("rồi");
  core.tap("seat-1"); // tapped while the sentence runs
  core.say("rồi mưa xuống", "voice");
  expect(said()).toEqual([
    ["seat-1", "nước bay hơi"],
    ["seat-2", "rồi thành mây"],
    ["seat-1", "rồi mưa xuống"],
  ]);
  expect(spokenIds(core.getSnapshot().state.session.utterances).size).toBe(2);
});

test("sentences a quiz has marked are counted, so the board can show them without names", async () => {
  const { core, calls, deps } = classroom(twoPoints);
  core.tap("seat-1");
  core.say("nước bay hơi", "typed");
  await calls[0].answer(heard([claim("wrong")]));
  const quiz = core.startQuiz();
  await calls[1].answer(heard([claim("wrong", "audit")]));
  await quiz;
  expect(core.getSnapshot().state.examined).toBe(0);
  core.teachAgain();
  core.tap("seat-2");
  core.say("rồi mưa xuống", "typed");
  expect(core.getSnapshot()).toMatchObject({ state: { examined: 1, phase: "teaching", session: { utterances: { length: 2 } } } });
  const saved = core.save();
  core.stop();
  const again = new OneScreenCore(twoPoints, deps);
  again.begin(saved);
  expect(again.getSnapshot().state.examined).toBe(1);
  again.reset();
  expect(again.getSnapshot().state.examined).toBe(0);
});

test("quiz, re-teach list, reload and restart", async () => {
  const { core, calls, deps } = classroom(twoPoints);
  core.tap("seat-1");
  core.say("nước bay hơi", "typed");
  await calls[0].answer(heard([claim("wrong")]));
  const quiz = core.startQuiz();
  await calls[1].answer(heard([claim("wrong", "audit")]));
  const { wrong, missing } = reteach(await quiz);
  expect([wrong.map((r) => r.pointId), missing.map((r) => r.pointId)]).toEqual([["k1"], ["k2"]]);
  core.finish();
  const saved = core.save();
  core.stop();
  const again = new OneScreenCore(twoPoints, deps);
  again.begin(saved);
  expect(again.getSnapshot()).toMatchObject({ list, state: { phase: "done", quiz: { wrong: 1 } } });
  expect(again.getSnapshot().state.members).toHaveLength(3);
  again.reset();
  expect(again.getSnapshot()).toMatchObject({ list: null, state: { phase: "lobby", quiz: null } });
});

test("a line taken off the board is not re-read, earns nothing, and what hung on it is dropped", async () => {
  const { core, calls, said } = classroom(twoPoints);
  core.tap("seat-1");
  core.say("nước bay hơi", "typed");
  const { utterances } = core.getSnapshot().state.session;
  await calls[0].answer(heard([{ ...claim("right"), utteranceId: utterances[0].id }]));
  core.tap("seat-2");
  core.say("mây là khói", "typed");
  const wrongTap = core.getSnapshot().state.session.utterances[1].id;
  await calls[1].answer(heard([{ ...claim("wrong", "live", "k2"), utteranceId: wrongTap }]));
  core.removeLine(wrongTap);
  const { session } = core.getSnapshot().state;
  expect(said()).toEqual([["seat-1", "nước bay hơi"]]);
  expect(session.claims.map((c) => c.pointId)).toEqual(["k1"]);
  expect(spokenIds(session.utterances).has("seat-2")).toBe(false);
  const quiz = core.startQuiz();
  expect(JSON.stringify(calls[2].request)).not.toContain("khói");
  core.removeLine(utterances[0].id); // too late: the paper is being marked
  await calls[2].answer(heard([{ ...claim("right", "audit"), utteranceId: utterances[0].id }]));
  expect((await quiz).rows.map((r) => r.mark)).toEqual(["right", "unknown"]);
  core.teachAgain();
  core.removeLine(utterances[0].id);
  expect(core.getSnapshot().state).toMatchObject({ examined: 0, session: { utterances: [], claims: [] } });
});

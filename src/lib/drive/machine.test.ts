import { expect, test } from "vitest";
import { kit, LAWFUL, reading, ride, UNLAWFUL } from "./fixtures";
import { makeReducer, marks, offered, SHOWS, start, withLead, type DriveEvent, type Machine } from "./machine";
import { ROUTE, type SceneId } from "./types";

const reduce = makeReducer(kit);
const run = (s: Machine, ...events: DriveEvent[]) => events.reduce(reduce, s);
const land = (s: Machine) => reduce(s, { type: "verdict", runKey: s.runKey });
const ready = () => run(start(kit, "vi"), { type: "introEnd" });
const chip = (scene: SceneId, n: string) => ({ type: "tap", chip: { id: `${scene}.vi.${n}`, scene, lang: "vi", label: n, say: `${scene} ${n}` } }) as const;
const say = (s: Machine, text: string) => reduce(s, { type: "say", text, via: "typed" });

test("the pre-roll: waits, drives someone else's words, tickets them", () => {
  let s = start(kit, "vi");
  expect([s.phase, s.now]).toEqual(["intro", null]);
  s = reduce(s, { type: "introGo" });
  expect([s.phase, s.now?.outcome, s.runKey, marks(s).amber]).toEqual(["intro", "fine", 1, null]);
  s = land(s);
  expect([s.phase, s.landed, marks(s).amber]).toEqual(["intro", true, "fine"]);
  s = reduce(s, { type: "introEnd" });
  expect([s.phase, s.now, s.said.length, marks(s).amber]).toEqual(["ready", null, 0, null]);
});

test("a chip drives at once, on its recording, and never waits for a reading", () => {
  let s = run(ready(), chip("amber", "1"));
  expect([s.phase, s.now?.sentence, s.said.length, s.held.amber?.outcome]).toEqual(["driving", 0, 1, "fine"]);
  expect(marks(s).amber).toBeNull(); // not before the verdict
  s = land(s);
  expect([s.phase, marks(s).amber]).toEqual(["verdict", "fine"]);
  s = land(run(s, { type: "sayAgain" }, chip("amber", "3")));
  expect([s.now?.sentence, marks(s).amber]).toEqual([1, "pass"]);
  expect(run(s, { type: "next" })).toMatchObject({ phase: "ready", scene: "red_right", now: null });
});

test("a chip tapped during the pre-roll drives", () => {
  expect(run(start(kit, "vi"), { type: "introGo" }, chip("amber", "1"))).toMatchObject({ phase: "driving", runKey: 2 });
});

test("half a rule: the question opens the dock with its own opener and answers, and is waived once answered", () => {
  let s = land(run(ready(), chip("amber", "2")));
  expect([s.phase, s.open, s.line.key, s.opener]).toEqual(["verdict", "amber_where", "ask.amber_where", "amber_where thì "]);
  expect(s.chips.map((c) => c.answers)).toEqual(["amber_where"]);
  // Gone and back: the question is still open.
  const back = run(s, { type: "goTo", scene: "crossing" }, { type: "goTo", scene: "amber" });
  expect([back.phase, back.open, back.line.key]).toEqual(["ready", "amber_where", "ask.amber_where"]);
  s = run(s, chip("amber", "a1"));
  expect([s.phase, s.waived, s.open]).toEqual(["driving", ["amber_where"], null]);
});

test("a typed sentence is read, and every junction it speaks of is driven, questions last", () => {
  let s = say(ready(), "đèn vàng thì dừng, đèn đỏ cũng dừng, vòng xuyến nhường bên phải");
  expect([s.phase, s.turn, s.now]).toEqual(["reading", 1, null]);
  expect(reduce(s, { type: "slow" }).line.key).toBe("fish.wait");
  const answer = reading([ride("amber.stall", "dừng", 0, "amber_where"), ride(LAWFUL.red_right, "dừng"), ride(UNLAWFUL.roundabout, "nhường bên phải")]);
  expect(reduce(s, { type: "read", turn: 0, reading: answer })).toBe(s); // an answer to an older sentence
  s = reduce(s, { type: "read", turn: 1, reading: answer });
  expect([s.phase, s.scene, s.queue]).toEqual(["driving", "red_right", ["roundabout", "amber"]]);
  s = land(s);
  expect([marks(s).red_right, marks(s).roundabout, marks(s).amber]).toEqual(["pass", null, null]);
  s = land(run(s, { type: "next" }));
  expect([s.scene, s.phase, s.queue]).toEqual(["roundabout", "verdict", ["amber"]]);
  s = land(run(s, { type: "next" }));
  expect([s.scene, s.open, s.queue]).toEqual(["amber", "amber_where", []]);
});

test("words about nothing on the road: the goldfish stalls here and says why; what was held stays held", () => {
  const taught = land(run(ready(), chip("amber", "3")));
  for (const [note, key] of [["orders", "fish.orders"], ["off_topic", "fish.offTopic"], [null, "ask.unclear"]] as const) {
    let s = say(taught, "cho đậu đi");
    s = reduce(s, { type: "read", turn: s.turn, reading: reading([ride(LAWFUL.amber, "cả câu", 0)], note) });
    expect(s.now).toMatchObject({ ending: "amber.stall", outcome: "ask", ask: "unclear", quote: null });
    s = land(s);
    expect([s.phase, s.line.key, s.held.amber?.outcome, s.open]).toEqual(["verdict", key, "pass", "unclear"]);
  }
});

test("a failed reading takes the sentence back, hands the words back, and keeps the question open", () => {
  const asked = land(run(ready(), chip("amber", "2")));
  let s = say(asked, "trước vạch");
  s = reduce(s, { type: "failed", turn: s.turn, code: "model_failed" });
  expect(s).toMatchObject({ phase: "ready", open: "amber_where", waived: [], draft: "trước vạch", hears: true });
  expect([s.said.length, s.line.key]).toEqual([1, "fish.missed"]);
  s = reduce(say(s, "x"), { type: "failed", turn: s.turn + 1, code: "daily_cap" });
  expect([s.hears, s.line.key]).toEqual([false, "fish.cap"]);
  expect(say(ready(), "a".repeat(301))).toMatchObject({ phase: "ready", failed: "too_long", said: [] });
});

test("the mock test drives all six on what is held, skips to the sheet, and leaves for a junction to teach", () => {
  expect(run(ready(), { type: "startTest" }).phase).toBe("ready"); // nothing to test yet
  let s = land(run(ready(), chip("red_right", "3")));
  s = reduce(s, { type: "startTest" });
  expect([s.phase, s.scene, s.now?.outcome]).toEqual(["test", "amber", "untaught"]);
  for (let i = 0; i < ROUTE.length; i += 1) {
    expect([s.phase, s.scene]).toEqual(["test", ROUTE[i]]);
    s = land(s);
    expect(marks(s)[ROUTE[i]]).toBe(ROUTE[i] === "red_right" ? "pass" : "untaught");
    s = reduce(s, { type: "done", runKey: s.runKey });
  }
  expect([s.phase, s.test?.at]).toEqual(["sheet", 6]);
  expect(run(s, { type: "closeSheet" })).toMatchObject({ phase: "ready", scene: "amber", test: null });
  expect(run(ready(), chip("amber", "1"), { type: "startTest" }, { type: "skipTest" })).toMatchObject({ phase: "sheet", test: { at: 6 } });
});

test("all six passed: the next step is the test", () => {
  const s = ROUTE.reduce((at, scene) => land(run(at, { type: "goTo", scene }, chip(scene, "3"))), ready());
  expect(run(s, { type: "next" })).toMatchObject({ phase: "test" });
});

test("a late or repeated report from the drawing changes nothing", () => {
  const s = run(ready(), chip("amber", "1"));
  expect(reduce(s, { type: "verdict", runKey: s.runKey - 1 })).toBe(s);
  const landed = land(s);
  expect(land(landed)).toBe(landed);
});

test("switching language keeps the learner's words and changes ours", () => {
  const s = land(run(ready(), chip("amber", "1")));
  const en = reduce(s, { type: "lang", lang: "en" });
  expect([en.now?.quote, en.chips[0].lang]).toEqual(["sai", "en"]);
  expect(run(start(kit, "vi"), { type: "introGo" }, { type: "lang", lang: "en" }).now?.quote).toBe("speed up");
});

test("a long visit never outgrows what can be sent", () => {
  let s = land(run(ready(), chip("amber", "1")));
  for (let i = 0; i < 40; i += 1) s = land(run(s, { type: "goTo", scene: "crossing" }, chip("crossing", "1")));
  expect(s.said.length).toBe(24);
  expect(s.said[s.held.amber!.sentence!].text).toBe("amber 1");
  expect(s.held.crossing?.sentence).toBe(23);
});

test("an answer that names no junction gets the opener in front", () => {
  expect(withLead("Nhường xe bên phải", "Vào vòng xuyến thì ")).toEqual({ text: "Vào vòng xuyến thì nhường xe bên phải", lead: 19 });
  expect(withLead("đèn vàng thì dừng", "Đèn đỏ thì ")).toEqual({ text: "đèn vàng thì dừng", lead: 0 });
  expect(withLead("I wait", "On red, ").text).toBe("On red, I wait");
  expect(withLead("den do thi dung lai", "Vào vòng xuyến thì ").lead).toBe(0);
  expect(withLead("Cá Vàng ơi dừng lại đi", "Đèn đỏ thì ").lead).toBe(11);
  expect(withLead("ưu tiên xe bên phải", "Ngã tư không đèn thì ").lead).toBe(21);
});

test("the places, the test and the school come one at a time", () => {
  const fined = land(run(ready(), chip("amber", "1")));
  expect(fined.shown).toBe(0);
  expect(land(run(fined, { type: "replay" })).shown).toBe(0); // watching it again is no second try
  expect(land(run(fined, { type: "sayAgain" }, chip("amber", "1"))).shown).toBe(SHOWS.places);
  expect(land(run(ready(), chip("amber", "2"))).shown).toBe(0);
  let s = land(run(ready(), chip("amber", "3")));
  expect(s.shown).toBe(SHOWS.places);
  s = land(run(s, { type: "next" }, chip("red_right", "1")));
  expect(s.shown).toBe(SHOWS.test);
  expect(run(s, { type: "startTest" }, { type: "skipTest" }).shown).toBe(SHOWS.school);
});

test("two ready sentences at a time: the tempting ones first, the whole rule from the second try", () => {
  const names = (s: Machine) => offered(s).map((c) => c.id.split(".")[2]);
  expect(names(ready())).toEqual(["1", "2"]);
  expect(names(run(land(run(ready(), chip("amber", "1"))), { type: "sayAgain" }))).toEqual(["2", "3"]);
  expect(names(land(run(ready(), chip("amber", "2"))))).toEqual(["a1"]);
});

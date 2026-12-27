import { expect, test } from "vitest";
import { kit, LAWFUL, reading, ride, UNLAWFUL } from "./fixtures";
import { makeReducer, marks, shows, smooth, start, withLead, type DriveEvent, type Machine } from "./machine";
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
  expect([s.phase, s.now, s.rider]).toEqual(["boarding", null, null]); // the teacher is getting in
  expect(run(s, { type: "skipTest" }).phase).toBe("sheet");
  s = reduce(s, { type: "boarded" });
  expect(s.rider).toBe("teacher");
  expect([s.phase, s.scene, s.now?.outcome]).toEqual(["test", "amber", "untaught"]);
  for (let i = 0; i < ROUTE.length; i += 1) {
    expect([s.phase, s.scene]).toEqual(["test", ROUTE[i]]);
    s = land(s);
    expect(marks(s)[ROUTE[i]]).toBe(ROUTE[i] === "red_right" ? "pass" : "untaught");
    s = reduce(s, { type: "done", runKey: s.runKey });
  }
  expect([s.phase, s.test?.at]).toEqual(["sheet", 6]);
  expect(run(s, { type: "closeSheet" })).toMatchObject({ phase: "ready", scene: "amber", test: null, rider: null, lap: 2 });
  // Once more: the teacher is still there.
  expect(run(s, { type: "startTest" })).toMatchObject({ phase: "test", scene: "amber", rider: "teacher" });
  expect(run(ready(), chip("amber", "1"), { type: "startTest" }, { type: "skipTest" })).toMatchObject({ phase: "sheet", test: { at: 6 } });
});

test("all six passed: the next step is the test", () => {
  const s = ROUTE.reduce((at, scene) => land(run(at, { type: "goTo", scene }, chip(scene, "3"))), ready());
  expect(run(s, { type: "next" })).toMatchObject({ phase: "boarding", test: { at: 0 } });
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

test("the ladder: each rung waits for its event, and what it brings is not there before", () => {
  let s = start(kit, "vi");
  const nothing = { places: false, keyboard: false, exam: false, school: false };
  expect([s.rung, shows(s)]).toEqual(["arrive", nothing]);
  s = land(run(s, { type: "introGo" }));
  expect(s.rung).toBe("arrive"); // someone else's ticket is not yours
  s = run(s, { type: "introEnd" });
  expect([s.rung, shows(s)]).toEqual(["your_turn", nothing]);
  expect(land(run(s, chip("amber", "2"))).rung).toBe("your_turn"); // half a rule is no rung
  s = land(run(s, chip("amber", "1")));
  expect([s.rung, shows(s)]).toEqual(["your_ticket", nothing]);
  s = land(run(s, { type: "sayAgain" }, chip("amber", "3")));
  expect([s.rung, shows(s)]).toEqual(["onward", { ...nothing, places: true, keyboard: true }]);
  for (const scene of ROUTE.slice(1)) {
    expect(shows(s).exam).toBe(false);
    s = land(run(s, { type: "goTo", scene }, chip(scene, "3")));
  }
  expect([s.rung, shows(s).exam, shows(s).school]).toEqual(["exam", true, false]);
  expect(land(run(s, { type: "goTo", scene: "amber" }, chip("amber", "1"))).rung).toBe("exam"); // never down again
  s = run(s, { type: "startTest" }, { type: "skipTest" });
  expect([s.rung, shows(s).school]).toEqual(["fare", true]);
  // A sheet that failed is no licence.
  const failed = run(land(run(ready(), chip("amber", "1"))), { type: "startTest" }, { type: "skipTest" });
  expect([failed.phase, failed.rung]).toEqual(["sheet", "your_ticket"]);
});

test("a rung from an earlier visit skips the pre-roll; rung 0 plays it", () => {
  expect(run(start(kit, "vi"), { type: "rung", rung: "onward" })).toMatchObject({ phase: "ready", rung: "onward" });
  expect(run(start(kit, "vi"), { type: "rung", rung: "arrive" })).toMatchObject({ phase: "intro", rung: "arrive" });
});

test("saying it again runs the street back; a question already stands at the mark", () => {
  expect(run(start(kit, "vi"), { type: "introEnd" }).rewindKey).toBe(0); // nothing was driven yet
  expect(run(start(kit, "vi"), { type: "introGo" }, { type: "introEnd" })).toMatchObject({ rewindKey: 1 });
  const fined = land(run(ready(), chip("amber", "1")));
  expect(run(fined, { type: "sayAgain" })).toMatchObject({ rewindKey: 1, phase: "ready" });
  expect(run(land(run(ready(), chip("amber", "2"))), { type: "sayAgain" }).rewindKey).toBe(0);
});

test("a refused microphone brings the field; one that heard nothing does not", () => {
  expect(run(ready(), { type: "mic", problem: "missed" }).typing).toBe(false);
  expect(run(ready(), { type: "mic", problem: "blocked" }).typing).toBe(true);
});

/** Everything taught, the exam passed, the sheet put away. */
const licensed = () => run(ROUTE.reduce((at, scene) => land(run(at, { type: "goTo", scene }, chip(scene, "3"))), ready()), { type: "startTest" }, { type: "skipTest" }, { type: "closeSheet" });
const tap = (s: Machine, n: number) => run(s, { type: "tap", chip: s.chips[n] });

test("a passed exam brings a passenger, who is driven on what the front seat says", () => {
  let s = licensed();
  expect([s.phase, s.scene, s.test, s.lap]).toEqual(["boarding", "amber", null, 2]);
  s = run(s, { type: "boarded" });
  expect([s.phase, s.rider, s.line.key]).toEqual(["ready", "student", "fish.passenger"]); // their words drove nothing
  expect(s.chips.map((c) => c.label)).toEqual(["Chạy lẹ đi em!", "cả câu"]);

  // Your own rule: through the light, straight on to the school, and a tip.
  let good = land(tap(s, 1));
  expect([good.now?.outcome, good.trip?.over]).toEqual(["pass", false]);
  good = run(good, { type: "next" });
  expect([good.phase, good.scene]).toEqual(["driving", "crossing"]);
  good = land(good);
  expect([good.trip?.over, smooth(good.trip!)]).toEqual([true, true]);
  good = run(good, { type: "next" });
  expect(good).toMatchObject({ phase: "ready", scene: "ambulance", rider: null, trip: null });
  // On round the ward, and the next one is waiting.
  expect(land(run(good, chip("ambulance", "3"), )).phase).toBe("verdict");
  expect(run(land(run(good, chip("ambulance", "3"))), { type: "next" })).toMatchObject({ phase: "boarding", scene: "amber", lap: 3 });
});

test("the passenger's words, said again from the front seat, are obeyed, fined and quoted, and teach nothing", () => {
  const s = run(licensed(), { type: "boarded" });
  for (const fined of [land(tap(s, 0)), land(say(s, "chạy lẹ đi em")), land(say(s, "Hurry up please"))]) {
    expect(fined).toMatchObject({ phase: "verdict", now: { ending: "amber.go_through", outcome: "fine", sentence: null }, rider: "student" });
    expect(fined.said).toBe(s.said);
    expect(fined.held.amber?.outcome).toBe("pass");
    const again = run(fined, { type: "sayAgain" });
    expect([again.phase, again.line.key, again.chips.length]).toEqual(["ready", "q.amber", 2]);
    const end = land(run(land(tap(again, 1)), { type: "next" }));
    expect([end.trip?.over, smooth(end.trip!)]).toEqual([true, false]);
  }
  expect(land(tap(s, 0)).now?.quote).toBe("Chạy lẹ đi em!");
  // Without a passenger the same words are read like any others.
  expect(say(ready(), "chạy lẹ đi em").phase).toBe("reading");
});

test("a licence from an earlier visit starts with a passenger; elsewhere on the strip they are gone", () => {
  const s = run(start(kit, "vi"), { type: "rung", rung: "fare" }, { type: "boarded" });
  expect([s.phase, s.scene, s.lap, s.chips.length]).toEqual(["ready", "amber", 2, 2]);
  expect(run(s, { type: "goTo", scene: "crossroads" })).toMatchObject({ rider: null, trip: null, scene: "crossroads" });
});

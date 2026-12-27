import { expect, test } from "vitest";
import { kit, LAWFUL, reading, ride, UNLAWFUL } from "./fixtures";
import { makeReducer, start, type DriveEvent, type Machine } from "./machine";
import { notesOf } from "./notes";

const reduce = makeReducer(kit);
const run = (s: Machine, ...events: DriveEvent[]) => events.reduce(reduce, s);
const land = (s: Machine) => reduce(s, { type: "verdict", runKey: s.runKey });
const INTRO = "vàng thì chạy lẹ";
const notes = (s: Machine, heard?: { text: string; lead: number }) => notesOf(s, INTRO, heard);
/** What the picture stands on the clip. */
const clip = (s: Machine) => notes(s).findLast((n) => n.state === "wet" || n.state === "clipped");
const ready = () => run(start(kit, "vi"), { type: "introEnd" });

test("the pre-roll holds one note, in someone else's hand, struck by its ticket", () => {
  let s = start(kit, "vi");
  expect(notes(s)).toMatchObject([{ sentence: -1, hand: "someone", state: "clipped", quote: null }]);
  s = run(s, { type: "introGo" });
  const [note] = notes(s);
  expect(note.text.slice(...note.quote!)).toBe("chạy lẹ");
  expect(notes(land(s))[0].state).toBe("struck");
  expect(notes(run(s, { type: "introEnd" }))).toEqual([]);
});

test("the note on the clip is the sentence being read, then the one being driven", () => {
  let s = run(ready(), { type: "say", text: "nhường xe bên trái", via: "spoken" });
  expect(clip(s)).toMatchObject({ sentence: 0, state: "wet", lead: "amber thì ".length });
  s = run(s, { type: "say", text: "x", via: "typed" }); // not while it reads
  s = reduce(s, { type: "read", turn: 1, reading: reading([ride(LAWFUL.amber, "xe bên trái"), ride(UNLAWFUL.roundabout, "nhường xe")]) });
  let note = clip(s)!;
  expect([note.state, note.scene, note.text.slice(...note.quote!)]).toEqual(["clipped", "amber", "xe bên trái"]);
  s = land(s);
  expect(notes(s)).toMatchObject([{ state: "kept", scene: "amber" }]);
  s = run(s, { type: "next" });
  note = clip(s)!;
  expect([note.sentence, note.scene, note.text.slice(...note.quote!)]).toEqual([0, "roundabout", "nhường xe"]);
  s = land(s);
  expect(notes(s)[0].state).toBe("struck");
  expect(notes(run(s, { type: "sayAgain" }))[0]).toMatchObject({ state: "kept", scene: "amber" }); // it still holds the yellow light
});

test("words being spoken are a wet note after the others", () => {
  const s = land(run(ready(), { type: "tap", chip: { id: "amber.vi.1", scene: "amber", lang: "vi", label: "sai", say: "amber sai" } }));
  expect(notes(run(s, { type: "sayAgain" }), { text: "đèn vàng thì dừ", lead: 0 })).toMatchObject([
    { sentence: 0, state: "struck" },
    { sentence: 1, state: "wet", text: "đèn vàng thì dừ" },
  ]);
});

import { expect, test } from "vitest";
import { SpeakOnce } from "./paper-voice";

const loading = { ready: false, marked: false, shown: false };
const teaching = { ready: true, marked: false, shown: false };
const marking = { ready: true, marked: true, shown: false };
const shown = { ready: true, marked: true, shown: true };
const said = (...moments: (typeof shown)[]) => {
  const once = new SpeakOnce();
  return moments.map((m) => once.due(m));
};

test("speaks once, when the line appears", () => {
  expect(said(loading, teaching, marking, shown, shown)).toEqual([false, false, false, true, false]);
});

test("a paper restored from storage stays silent; the one after it speaks", () => {
  expect(said(loading, marking, shown, teaching, marking, shown)).toEqual([false, false, false, false, false, true]);
});

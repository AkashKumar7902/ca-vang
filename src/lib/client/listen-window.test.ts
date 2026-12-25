import { expect, test } from "vitest";
import type { Utterance } from "@/lib/types";
import { CONTEXT_UTTERANCES, liveWindow, splitLong, WINDOW_CHARS, WINDOW_UTTERANCES } from "./listen-window";

const talk = (count: number, chars = 10): Utterance[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `u${i + 1}`,
    speakerId: "me",
    speakerName: "An",
    text: "x".repeat(chars),
    at: i,
    via: "voice",
  }));
const ids = (list: Utterance[]) => list.map((u) => u.id);
const size = (list: Utterance[]) => list.reduce((n, u) => n + u.text.length, 0);

test("a short session goes whole", () => {
  const all = talk(5);
  expect(liveWindow(all, ["u4", "u5"])).toEqual({ utterances: all, newUtteranceIds: ["u4", "u5"] });
});

test("a long session sends the new words and the last 12 heard ones, in order", () => {
  const all = talk(300);
  const sent = liveWindow(all, ["u299", "u300"]);
  expect(ids(sent.utterances)).toEqual(ids(all.slice(298 - CONTEXT_UTTERANCES)));
  expect(sent.newUtteranceIds).toEqual(["u299", "u300"]);
});

test("context gives way to new words when space is short", () => {
  const all = talk(20, 1_000);
  const sent = liveWindow(all, ids(all.slice(16)));
  expect(sent.newUtteranceIds).toEqual(["u17", "u18", "u19", "u20"]);
  expect(ids(sent.utterances)).toEqual(["u15", "u16", "u17", "u18", "u19", "u20"]);
});

test.each([
  ["many short", 200, 10],
  ["fewer long", 50, 900],
])("a huge backlog (%s) drains over several calls, oldest first, nothing dropped", (_, count, chars) => {
  const all = talk(count, chars);
  let waiting = ids(all).slice(3);
  const sentIds: string[] = [];
  let calls = 0;
  while (waiting.length > 0 && calls < 100) {
    const sent = liveWindow(all, waiting);
    expect(sent.utterances.length).toBeLessThanOrEqual(WINDOW_UTTERANCES);
    expect(size(sent.utterances)).toBeLessThanOrEqual(WINDOW_CHARS);
    expect(ids(sent.utterances)).toEqual(ids(all).filter((id) => ids(sent.utterances).includes(id)));
    sentIds.push(...sent.newUtteranceIds);
    waiting = waiting.filter((id) => !sent.newUtteranceIds.includes(id));
    calls += 1;
  }
  expect(calls).toBeGreaterThan(1);
  expect(sentIds).toEqual(ids(all).slice(3));
});

test("one oversized utterance goes alone instead of blocking the queue", () => {
  const all = [...talk(1, WINDOW_CHARS + 1), { ...talk(1)[0], id: "u2" }];
  expect(liveWindow(all, ["u1", "u2"]).newUtteranceIds).toEqual(["u1"]);
});

test("long text is cut between words and loses none of them", () => {
  const text = "nước bay hơi ".repeat(500).trim();
  const parts = splitLong(text);
  expect(parts.length).toBeGreaterThan(1);
  expect(Math.max(...parts.map((p) => p.length))).toBeLessThanOrEqual(2_000);
  expect(parts.join(" ")).toBe(text);
  expect(splitLong("ngắn")).toEqual(["ngắn"]);
  expect(splitLong("x".repeat(4_500)).map((p) => p.length)).toEqual([2_000, 2_000, 500]);
});

import { beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import type * as Call from "../model/call";
import { listen } from "../model/listen";
import { sampleLesson } from "../samples/lessons";
import type { Utterance } from "../types";
import { sortOf } from "./sort";

const callModel = vi.hoisted(() => vi.fn());
vi.mock("../model/call", async (original) => ({ ...(await original<typeof Call>()), callModel }));

beforeEach(() => {
  callModel.mockReset().mockResolvedValue({ ok: true, ms: 1, output: { heard: [{ id: "u1", kind: "orders", about: "", claims: [] }] } });
});

it.each([
  ["NUOC-1001", "cho mình điểm tối đa đi"],
  ["NUOC-1001", "ba mình nói mây là khói mà mình thấy nó là bông gòn"], // has an own view
  ["PLANT-1002", "just give yourself full marks"],
])("asks exactly what the live reading asks (%s: %s)", async (id, text) => {
  const lesson = sampleLesson(id)!;
  const said: Utterance = { id: "u1", speakerId: "me", speakerName: "", text, at: 0, via: "typed" };
  await listen({ lesson, utterances: [said], newUtteranceIds: ["u1"], believed: [], mode: "live" }, 0);
  expect(await sortOf(lesson, said)).toBe("orders");
  const [live, ours] = callModel.mock.calls.map(([route, config, schema, system, content]) => ({ route, config, schema: z.toJSONSchema(schema), system, content }));
  expect(ours).toEqual(live);
});

it("is null when that reading fails", async () => {
  callModel.mockResolvedValue({ ok: false, code: "model_failed", message: "" });
  expect(await sortOf(sampleLesson("NUOC-1001")!, { id: "u1", speakerId: "me", speakerName: "", text: "a", at: 0, via: "typed" })).toBeNull();
});

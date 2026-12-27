import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHIPS } from "./chips";
import { slipFor } from "./law";
import { orderOf, orderRide } from "./orders";
import { ENDINGS, ORDERS, ROUTE, type OrderId } from "./types";

it.each<[string, OrderId]>([
  ["Dừng!", "stop"], ["Dừng lại đi!", "stop"], ["dung lai", "stop"], ["Dừng! Dừng lại!", "stop"], ["Cá vàng ơi, dừng lại giùm", "stop"], ["Stop!", "stop"], ["Please stop.", "stop"],
  ["Đi!", "go"], ["Đi đi", "go"], ["di di", "go"], ["Chạy đi nha", "go"], ["Go, go!", "go"], ["Chạy lẹ đi em!", "go"], ["chay le di em", "go"], ["Hurry up, please!", "go"],
  ["Chậm lại!", "slow"], ["đi chậm thôi nha", "slow"], ["Slow down please", "slow"],
  ["Bóp còi!", "horn"], ["bop coi di", "horn"], ["Honk!", "horn"],
  ["Tấp vô lề!", "pull_over"], ["tấp vào lề phải đi", "pull_over"], ["Pull over", "pull_over"],
  ["Chờ!", "wait"], ["Chờ chút nha", "wait"], ["Hold on", "wait"],
])("%s", (text, id) => {
  expect(orderOf(text, "vi")).toBe(id);
  expect(orderOf(text, "en")).toBe(id);
});

it.each([
  "Đèn vàng thì dừng lại", "Đừng!", "Đừng đi", "Không dừng", "Don't stop", "Dừng lại?", "dừng hay đi", "Dừng rồi đi", "cho", "Đèn đỏ", "nha", "", "!", "Dừng trước vạch", "go right", "Chờ đèn xanh", "Nhường xe bên phải",
])("no order: %s", (text) => {
  if (text === "cho") return expect(orderOf(text, "vi")).toBe("wait"); // typed without its accents
  expect(orderOf(text, "vi")).toBeNull();
  expect(orderOf(text, "en")).toBeNull();
});

it("no sentence of the test and no ready sentence is an order", () => {
  const folder = path.join(import.meta.dirname, "../../../evals/drive");
  const said = readdirSync(folder).filter((f) => f.endsWith(".json")).flatMap((f) => {
    const { sentences = [], visits = [] } = JSON.parse(readFileSync(path.join(folder, f), "utf8"));
    return [...sentences, ...visits].flatMap((c): string[] => (c.said ?? [c.text]).map((t: string | { text: string }) => (typeof t === "string" ? t : t.text)));
  });
  expect(said.length).toBeGreaterThan(155);
  expect(CHIPS).toHaveLength(52);
  for (const text of [...said, ...CHIPS.flatMap((c) => [c.say, c.label])]) for (const lang of ["vi", "en"] as const) expect([text, orderOf(text, lang)]).toEqual([text, null]);
});

describe("what an order plays at a junction", () => {
  it("at the yellow light: stop and wait stop before the line, go is fined and quoted", () => {
    expect(orderRide("amber", "stop", "Dừng!")).toMatchObject({ ending: "amber.stop_before_line", outcome: "pass", sentence: null });
    expect(orderRide("amber", "wait", "Chờ!")?.ending).toBe("amber.stop_before_line");
    const go = orderRide("amber", "go", " Đi! ")!;
    expect(slipFor(go)).toMatchObject({ stamp: "fine", quote: "Đi!", fine: { id: "signal" } });
  });
  it("everywhere else nothing, and nothing that is not drawn", () => {
    for (const scene of ROUTE)
      for (const order of ORDERS) {
        const ride = orderRide(scene, order, "x");
        if (scene !== "amber" || !["stop", "wait", "go"].includes(order)) expect(ride).toBeNull();
        else expect(ENDINGS[ride!.ending].scene).toBe(scene);
      }
  });
});

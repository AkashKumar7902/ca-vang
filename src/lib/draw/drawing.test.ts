import { describe, expect, it } from "vitest";
import { drawKey, parseDrawing } from "./drawing";

describe("parseDrawing", () => {
  it("keeps plain shapes and their known attributes", () => {
    const d = parseDrawing('<svg viewBox="0 0 240 160"><circle cx="10" cy="12" r="5" fill="#ffb44a"/><path d="M1 2 L3 4" stroke="red"/></svg>');
    expect(d).toEqual([
      { tag: "circle", attrs: { cx: "10", cy: "12", r: "5", fill: "#ffb44a" } },
      { tag: "path", attrs: { d: "M1 2 L3 4" } },
    ]);
  });

  it("drops scripts, handlers, links and anything it does not know", () => {
    const d = parseDrawing('<svg><script>alert(1)</script><image href="x"/><circle cx="1" cy="1" r="1" onload="x()" fill="url(#a)" style="x"/><rect x="1" y="1" width="2" height="2" href="y"/></svg>');
    expect(d).toEqual([
      { tag: "circle", attrs: { cx: "1", cy: "1", r: "1" } },
      { tag: "rect", attrs: { x: "1", y: "1", width: "2", height: "2" } },
    ]);
  });

  it("says nothing for an empty or unusable reply", () => {
    expect(parseDrawing("<svg></svg>")).toBeNull();
    expect(parseDrawing("I cannot draw that")).toBeNull();
  });

  it("has one key for one sentence", () => {
    expect(drawKey("Clouds  are cotton wool.")).toBe(drawKey("clouds are cotton wool"));
  });
});

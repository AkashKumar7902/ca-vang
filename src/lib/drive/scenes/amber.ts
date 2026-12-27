// The light turns yellow as the goldfish arrives.
import type { LightStep, Script } from "../types";
import { PATHS as P, REST } from "./paths";

const EARLY: readonly LightStep[] = [
  [0, "green", "red", 3],
  [0.5, "green", "red", 2],
  [1, "green", "red", 1],
  [1.5, "amber", "red", null],
  [2.9, "red", "red", null],
  [3.3, "red", "green", null],
];
/** 0.3 later, so the goldfish is already over the line when the yellow comes. */
const LATE: readonly LightStep[] = [
  [0, "green", "red", 3],
  [0.6, "green", "red", 2],
  [1.2, "green", "red", 1],
  [1.8, "amber", "red", null],
  [3.2, "red", "red", null],
  [3.6, "red", "green", null],
];
/** For driving on through: the red comes while the goldfish is still in the middle, and the others set off. */
const CAUGHT: readonly LightStep[] = [...EARLY.slice(0, 4), [2.25, "red", "red", null], [2.35, "red", "green", null]];

export const AMBER = {
  "amber.go_through": {
    ending: "amber.go_through",
    lights: CAUGHT,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FK,
        stops: [[0, 460], [0.2, 460], [1.5, 502], [1.95, 546], [2.46, 660], [2.9, 788], [3.5, 915], [4.3, REST.FK], [9, REST.FK]],
        blink: [{ side: "right", from: 3, to: 4.6 }],
        look: [[4.2, "back"]],
      },
      { id: "b1", kind: "bike", path: P.E, stops: [[0, 758], [3.2, 758], [5, 1140], [6.8, 1680]] },
      { id: "c1", kind: "car", path: P.W, stops: [[0, 740], [2.35, 740], [2.8, 812], [3.05, 830], [3.55, 830], [5.2, 1060], [7.2, 1680]] },
    ],
    cues: [
      { t: 1.95, name: "flash" },
      { t: 2.45, name: "horn", actor: "c1" },
      { t: 2.75, name: "screech", actor: "c1" },
      { t: 3.4, name: "whistle" },
    ],
    verdictAt: 3.6,
    end: 5.4,
  },
  "amber.stop_before_line": {
    ending: "amber.stop_before_line",
    lights: EARLY,
    tracks: [
      { id: "fish", kind: "fish", path: P.F, stops: [[0, 460], [0.2, 460], [1.5, 502], [2.6, 540], [9, 540]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0, 758], [3.4, 758], [5.6, 1420], [6.5, 1680]] },
      { id: "c1", kind: "car", path: P.W, stops: [[0, 740], [3.5, 740], [5.9, 1440], [6.7, 1680]] },
    ],
    cues: [],
    verdictAt: 4,
    end: 5.9,
  },
  "amber.stop_anywhere": {
    ending: "amber.stop_anywhere",
    lights: LATE,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.F,
        stops: [[0, 460], [0.2, 460], [1.8, 612], [2.5, 710], [9, 710]],
        look: [[4.7, "left"], [5.05, "right"], [5.4, "back"], [5.75, "left"], [6.1, "right"]],
      },
      { id: "b1", kind: "bike", path: P.E, stops: [[0, 758], [3.8, 758], [4.6, 844], [9, 844]] },
      { id: "c1", kind: "car", path: P.W, stops: [[0, 740], [3.9, 740], [4.7, 824], [9, 824]] },
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[2, 0], [4, 390], [9, 390]] },
    ],
    cues: [
      { t: 4.7, name: "horn", actor: "b1" },
      { t: 5, name: "horn", actor: "c1" },
      { t: 5.3, name: "horn", actor: "c2" },
      { t: 5.7, name: "horn", actor: "b1" },
      { t: 6, name: "horn", actor: "c1" },
    ],
    verdictAt: 5.1,
    end: 6.8,
  },
  "amber.stall": {
    ending: "amber.stall",
    lights: EARLY,
    tracks: [
      { id: "fish", kind: "fish", path: P.F, stops: [[0, 460], [0.2, 460], [1.3, 494], [9, 494]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0, 758], [3.4, 758], [5.6, 1420], [6.5, 1680]] },
      { id: "c1", kind: "car", path: P.W, stops: [[0, 740], [3.5, 740], [5.9, 1440], [6.7, 1680]] },
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[1.2, 0], [3.2, 364], [9, 364]] },
    ],
    cues: [
      { t: 1.45, name: "question", actor: "fish" },
      { t: 1.7, name: "ask" },
      { t: 3.5, name: "horn", actor: "c2" },
      { t: 4.3, name: "horn", actor: "c2" },
    ],
    verdictAt: 1.7,
    end: 5.9,
  },
} as const satisfies Record<string, Script>;

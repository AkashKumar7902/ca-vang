// Red light, and the goldfish wants to turn right.
import type { LightStep, Script } from "../types";
import { PATHS as P, REST } from "./paths";

const RED: readonly LightStep[] = [
  [0, "red", "green", 5],
  [0.9, "red", "green", 4],
  [1.8, "red", "green", 3],
  [2.7, "red", "amber", 2],
  [3.6, "red", "red", 1],
  [4.5, "green", "red", null],
];

export const RED_RIGHT = {
  "red_right.wait": {
    ending: "red_right.wait",
    lights: RED,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        stops: [[0, 460], [0.2, 460], [1.3, 540], [4.7, 540], [5.6, 654], [6.2, 765], [6.9, REST.FR], [9, REST.FR]],
        blink: [{ side: "right", from: 0, to: 7 }],
      },
      { id: "c1", kind: "car", path: P.W, stops: [[0.2, 200], [4.4, 1470], [5.1, 1680]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.4, 260], [4.2, 1400], [5.1, 1680]] },
    ],
    cues: [],
    verdictAt: 5.6,
    end: 7.2,
  },
  "red_right.turn_right_on_red": {
    ending: "red_right.turn_right_on_red",
    lights: RED,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        stops: [[0, 460], [0.2, 460], [1.2, 532], [1.9, 654], [2.9, 765], [3.5, 828], [4.2, REST.FR], [9, REST.FR]],
        blink: [{ side: "right", from: 0, to: 4.4 }],
        look: [[4.1, "back"]],
      },
      { id: "c1", kind: "car", path: P.W, stops: [[0.2, 200], [4.4, 1470], [5.1, 1680]] },
      {
        id: "b1",
        kind: "bike",
        path: P.E,
        stops: [[0.6, 240], [2.2, 760], [2.7, 920], [2.95, 968], [3.5, 978], [4.3, 1030], [4.8, 1052], [9, 1052]],
      },
    ],
    cues: [
      { t: 1.3, name: "flash" },
      { t: 2.3, name: "screech", actor: "b1" },
      { t: 2.7, name: "startle", actor: "b1" },
      { t: 3.1, name: "horn", actor: "b1" },
      { t: 3.3, name: "whistle" },
    ],
    verdictAt: 3.4,
    end: 5,
  },
  "red_right.run_red": {
    ending: "red_right.run_red",
    lights: RED,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FK,
        stops: [[0, 460], [0.2, 460], [1.2, 540], [2.6, 880], [3.6, REST.FK], [9, REST.FK]],
        blink: [
          { side: "right", from: 0, to: 0.8 },
          { side: "right", from: 2.8, to: 4 },
        ],
        look: [[3.5, "back"]],
      },
      {
        id: "c1",
        kind: "car",
        path: P.W,
        stops: [[0.3, 240], [1.7, 670], [2.1, 800], [2.4, 832], [3, 840], [4.2, 1140], [5.8, 1680]],
      },
      { id: "b1", kind: "bike", path: P.E, stops: [[2.4, 0], [4.4, 700], [4.9, 758], [9, 758]] },
    ],
    cues: [
      { t: 1.25, name: "flash" },
      { t: 1.75, name: "screech", actor: "c1" },
      { t: 2, name: "startle", actor: "c1" },
      { t: 2.3, name: "horn", actor: "c1" },
      { t: 2.7, name: "whistle" },
    ],
    verdictAt: 2.9,
    end: 4.6,
  },
  "red_right.stall": {
    ending: "red_right.stall",
    lights: RED,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        stops: [[0, 460], [0.2, 460], [1.3, 540], [9, 540]],
        blink: [{ side: "right", from: 0, to: 600 }],
      },
      { id: "c1", kind: "car", path: P.W, stops: [[0.2, 200], [4.4, 1470], [5.1, 1680]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.4, 260], [4.2, 1400], [5.1, 1680]] },
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[0.9, 0], [2.8, 410], [9, 410]] },
    ],
    cues: [
      { t: 1.5, name: "question", actor: "fish" },
      { t: 1.7, name: "ask" },
    ],
    verdictAt: 1.7,
    end: 4.4,
  },
} as const satisfies Record<string, Script>;

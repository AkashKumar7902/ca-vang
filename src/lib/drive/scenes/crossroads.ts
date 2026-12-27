// No lights, no signs: a car from the right, a motorbike from the left.
import type { Script } from "../types";
import { PATHS as P, REST } from "./paths";

export const CROSSROADS = {
  "crossroads.yield_right": {
    ending: "crossroads.yield_right",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FK,
        stops: [[0, 460], [0.2, 460], [1.5, 635], [2.9, 635], [3.6, 740], [4.2, 865], [5.1, REST.FK], [9, REST.FK]],
        look: [[1, "right"], [2.9, "ahead"]],
        blink: [{ side: "right", from: 4.1, to: 5.4 }],
      },
      { id: "c1", kind: "car", path: P.W, stops: [[0.2, 240], [1.4, 600], [2.9, 1060], [4.2, 1440], [5, 1680]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.5, 240], [1.9, 710], [2.5, 830], [4.3, 830], [5.6, 1240], [7, 1680]] },
    ],
    cues: [],
    verdictAt: 4.2,
    end: 5.8,
  },
  "crossroads.yield_left": {
    ending: "crossroads.yield_left",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FK,
        stops: [[0, 460], [0.2, 460], [1.5, 635], [2.6, 635], [3.3, 760], [3.9, 890], [4.7, REST.FK], [9, REST.FK]],
        look: [[1, "left"], [2.6, "ahead"], [4.6, "back"]],
        blink: [{ side: "right", from: 3.8, to: 5 }],
      },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.2, 240], [2.6, 1000], [4, 1440], [4.8, 1680]] },
      {
        id: "c1",
        kind: "car",
        path: P.W,
        stops: [[1.4, 240], [2.8, 670], [3.2, 800], [3.5, 832], [4.1, 840], [5.2, 1140], [6.8, 1680]],
      },
    ],
    cues: [
      { t: 2.85, name: "screech", actor: "c1" },
      { t: 3.1, name: "startle", actor: "c1" },
      { t: 3.4, name: "horn", actor: "c1" },
      { t: 3.7, name: "whistle" },
    ],
    verdictAt: 3.9,
    end: 5.6,
  },
  "crossroads.go_first": {
    ending: "crossroads.go_first",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FK,
        stops: [[0, 460], [0.2, 460], [1.2, 570], [2, 800], [2.6, 925], [3.3, REST.FK], [9, REST.FK]],
        look: [[3.2, "back"]],
        blink: [{ side: "right", from: 2.5, to: 3.6 }],
      },
      {
        id: "c1",
        kind: "car",
        path: P.W,
        stops: [[0.2, 240], [1.4, 670], [1.8, 800], [2.1, 832], [2.7, 840], [4, 1140], [5.6, 1680]],
      },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.9, 240], [2.3, 710], [2.9, 830], [3.2, 830], [4.4, 1240], [5.8, 1680]] },
    ],
    cues: [
      { t: 1.45, name: "screech", actor: "c1" },
      { t: 1.7, name: "startle", actor: "c1" },
      { t: 2, name: "horn", actor: "c1" },
      { t: 2.4, name: "whistle" },
    ],
    verdictAt: 2.6,
    end: 4.2,
  },
  "crossroads.stall": {
    ending: "crossroads.stall",
    tracks: [
      { id: "fish", kind: "fish", path: P.F, stops: [[0, 460], [0.2, 460], [1.4, 570], [9, 570]] },
      { id: "c1", kind: "car", path: P.W, stops: [[0.2, 240], [3.4, 1340], [4.4, 1680]] },
      { id: "b1", kind: "bike", path: P.E, stops: [[0.5, 240], [3.6, 1240], [5, 1680]] },
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[1.1, 0], [3, 420], [9, 420]] },
    ],
    cues: [
      { t: 1.5, name: "question", actor: "fish" },
      { t: 1.7, name: "ask" },
      { t: 3.5, name: "horn", actor: "c2" },
    ],
    verdictAt: 1.7,
    end: 4.4,
  },
} as const satisfies Record<string, Script>;

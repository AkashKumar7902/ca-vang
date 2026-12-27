// A roundabout sign, and a motorbike already going round, coming from the left.
import type { Script } from "../types";
import { PATHS as P, REST } from "./paths";

export const ROUNDABOUT = {
  "roundabout.yield_left": {
    ending: "roundabout.yield_left",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.RF,
        stops: [[0, 460], [0.2, 460], [1.5, 510], [3.3, 510], [4.2, 660], [5, 840], [6.2, REST.RF], [9, REST.RF]],
        look: [[1, "left"], [3.3, "ahead"]],
        blink: [{ side: "right", from: 4.7, to: 6.4 }],
      },
      { id: "b1", kind: "bike", path: P.RL, stops: [[0.2, 540], [1.4, 800], [2.6, 1000], [3.6, 1240], [4.8, 1640], [5.2, 1730]] },
      { id: "c1", kind: "car", path: P.RR, stops: [[1.2, 240], [2.8, 714], [5.6, 714], [6.6, 1000], [7.4, 1340], [8.4, 1730]] },
    ],
    cues: [],
    verdictAt: 5,
    end: 6.8,
  },
  "roundabout.yield_right": {
    ending: "roundabout.yield_right",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.RF,
        stops: [[0, 460], [0.2, 460], [1.5, 510], [3, 510], [3.8, 640], [4.6, 790], [5.4, 965], [6.1, REST.RF], [9, REST.RF]],
        look: [[1, "right"], [3, "ahead"], [6, "back"]],
        blink: [{ side: "right", from: 4.7, to: 6.3 }],
      },
      { id: "c1", kind: "car", path: P.RR, stops: [[0.2, 240], [1.5, 670], [2.3, 860], [3.3, 1140], [4.6, 1640], [5.2, 1880]] },
      {
        id: "b1",
        kind: "bike",
        path: P.RL,
        stops: [[1.8, 440], [2.8, 720], [3.3, 850], [3.7, 945], [4, 960], [4.5, 966], [5.3, 1120], [6.1, 1360], [7, 1640]],
      },
    ],
    cues: [
      { t: 3.35, name: "screech", actor: "b1" },
      { t: 3.6, name: "startle", actor: "b1" },
      { t: 3.9, name: "horn", actor: "b1" },
      { t: 4.2, name: "whistle" },
    ],
    verdictAt: 4.4,
    end: 6.8,
  },
  "roundabout.go_in": {
    ending: "roundabout.go_in",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.RF,
        stops: [[0, 460], [0.2, 460], [1.2, 570], [1.9, 710], [2.8, 925], [3.6, REST.RF], [9, REST.RF]],
        look: [[3.5, "back"]],
        blink: [{ side: "right", from: 2.5, to: 3.9 }],
      },
      {
        id: "b1",
        kind: "bike",
        path: P.RL,
        stops: [[0.2, 540], [1, 760], [1.5, 920], [1.9, 975], [2.3, 990], [3, 1070], [4.2, 1540], [4.8, 1730]],
      },
      { id: "c1", kind: "car", path: P.RR, stops: [[1.8, 240], [3.3, 714], [3.6, 714], [4.6, 1040], [6.4, 1730]] },
    ],
    cues: [
      { t: 1.5, name: "screech", actor: "b1" },
      { t: 1.7, name: "startle", actor: "b1" },
      { t: 2, name: "horn", actor: "b1" },
      { t: 2.5, name: "whistle" },
    ],
    verdictAt: 2.7,
    end: 4.4,
  },
  "roundabout.stall": {
    ending: "roundabout.stall",
    tracks: [
      { id: "fish", kind: "fish", path: P.RF, stops: [[0, 460], [0.2, 460], [1.3, 502], [9, 502]] },
      { id: "b1", kind: "bike", path: P.RL, stops: [[0.2, 540], [1.4, 800], [2.6, 1000], [3.6, 1240], [4.8, 1640], [5.2, 1730]] },
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[1.1, 0], [3, 392], [9, 392]] },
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

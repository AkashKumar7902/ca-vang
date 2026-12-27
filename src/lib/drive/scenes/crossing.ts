// Green light, turning right across a zebra with people on it.
import type { LightStep, Script, Track } from "../types";
import { PATHS as P, REST } from "./paths";

const GREEN: readonly LightStep[] = [
  [0, "green", "red", 9],
  [1, "green", "red", 8],
  [2, "green", "red", 7],
  [3, "green", "red", 6],
  [4, "green", "red", 5],
  [5, "green", "red", 4],
  [6, "green", "red", 3],
];
/** The crossing road waits at its red light throughout. */
const WAITING: readonly Track[] = [
  { id: "b1", kind: "bike", path: P.E, stops: [[0, 758]] },
  { id: "c1", kind: "car", path: P.W, stops: [[0, 740]] },
];

export const CROSSING = {
  "crossing.wait_for_people": {
    ending: "crossing.wait_for_people",
    lights: GREEN,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        stops: [[0, 460], [0.2, 460], [1.4, 654], [2.1, 685], [4.4, 685], [5.2, 795], [6, REST.FR], [9, REST.FR]],
        blink: [{ side: "right", from: 0, to: 6.2 }],
        look: [[2, "right"], [2.8, "ahead"], [3.4, "left"], [4.2, "ahead"]],
      },
      { id: "w1", kind: "hat", path: P.P1, stops: [[0, 0], [0.4, 0], [4.2, 184], [9, 184]] },
      { id: "w2", kind: "walker", path: P.P2, stops: [[0, 0], [0.3, 0], [3.3, 184], [9, 184]] },
      ...WAITING,
    ],
    cues: [],
    verdictAt: 5,
    end: 6.6,
  },
  "crossing.honk_and_go": {
    ending: "crossing.honk_and_go",
    lights: GREEN,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        // 13 further on than the other right turns, so the walkers can finish crossing behind it.
        stops: [[0, 460], [0.2, 460], [1.4, 654], [2, 710], [2.6, 780], [3.3, 852], [3.9, REST.FR + 13], [9, REST.FR + 13]],
        blink: [{ side: "right", from: 0, to: 4.1 }],
        look: [[3.8, "back"]],
      },
      { id: "w1", kind: "hat", path: P.P1, stops: [[0, 0], [0.4, 0], [1.2, 12], [3.4, 12], [6.4, 184], [9, 184]] },
      { id: "w2", kind: "walker", path: P.P2, stops: [[0, 0], [0.3, 0], [1.6, 62], [3.4, 62], [5, 184], [9, 184]] },
      ...WAITING,
    ],
    cues: [
      { t: 1.5, name: "horn", actor: "fish" },
      { t: 1.6, name: "startle", actor: "w1" },
      { t: 1.9, name: "startle", actor: "w2" },
      { t: 2, name: "horn", actor: "fish" },
      { t: 3, name: "whistle" },
    ],
    verdictAt: 3.2,
    end: 4.8,
  },
  "crossing.stall": {
    ending: "crossing.stall",
    lights: GREEN,
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.FR,
        stops: [[0, 460], [0.2, 460], [1.3, 540], [9, 540]],
        blink: [{ side: "right", from: 0, to: 600 }],
      },
      { id: "w1", kind: "hat", path: P.P1, stops: [[0, 0], [0.4, 0], [4.2, 184], [9, 184]] },
      { id: "w2", kind: "walker", path: P.P2, stops: [[0, 0], [0.3, 0], [3.3, 184], [9, 184]] },
      ...WAITING,
      { id: "c2", kind: "car", tint: "grey", path: P.F, stops: [[0.9, 0], [2.8, 410], [9, 410]] },
    ],
    cues: [
      { t: 1.5, name: "question", actor: "fish" },
      { t: 1.7, name: "ask" },
      { t: 3.2, name: "horn", actor: "c2" },
      { t: 3.9, name: "horn", actor: "c2" },
    ],
    verdictAt: 1.7,
    end: 4.6,
  },
} as const satisfies Record<string, Script>;

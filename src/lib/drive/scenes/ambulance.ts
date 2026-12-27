// An ambulance comes up from behind. It is in the mirror from the first picture, or there would be no question.
import type { Script } from "../types";
import { PATHS as P, REST } from "./paths";

export const AMBULANCE = {
  "ambulance.give_way": {
    ending: "ambulance.give_way",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.AF,
        stops: [[0, 460], [0.2, 460], [1.2, 530], [2.4, 591], [4.6, 591], [5.4, 660], [6.2, 840], [7.1, REST.AF], [9, REST.AF]],
        blink: [
          { side: "right", from: 0.9, to: 2.6 },
          { side: "left", from: 4.5, to: 5.6 },
          { side: "right", from: 6.2, to: 7.3 },
        ],
        look: [[0.9, "back"], [1.6, "ahead"], [2.9, "left"], [3.7, "ahead"]],
      },
      { id: "amb", kind: "ambulance", path: P.AM, stops: [[0, 290], [0.7, 290], [2.4, 430], [3.4, 770], [4.3, 1100], [5.2, 1500], [5.6, 1680]] },
      { id: "c1", kind: "car", path: P.S, stops: [[0.6, 240], [1.8, 470], [2.4, 540], [4.4, 540], [5.6, 880], [7.6, 1520]] },
    ],
    cues: [
      { t: 0.8, name: "siren" },
      { t: 5, name: "siren_off" },
    ],
    verdictAt: 4.2,
    end: 7.3,
  },
  "ambulance.keep_going": {
    ending: "ambulance.keep_going",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.F,
        stops: [[0, 460], [0.2, 460], [1, 520], [2.4, 800], [3.4, 935], [4.2, 985], [9, 985]],
        look: [[4.1, "back"]],
      },
      { id: "amb", kind: "ambulance", path: P.A0, stops: [[0, 290], [0.7, 290], [2, 500], [2.6, 780], [3.3, 915], [4.4, 999], [9, 999]] },
      { id: "c1", kind: "car", path: P.S, stops: [[0.6, 240], [2, 540], [2.7, 640], [9, 640]] },
    ],
    cues: [
      { t: 0.8, name: "siren" },
      { t: 3, name: "horn", actor: "amb" },
      { t: 3.7, name: "horn", actor: "amb" },
      { t: 4.4, name: "horn", actor: "amb" },
    ],
    verdictAt: 3.4,
    end: 5.2,
  },
  "ambulance.move_left": {
    ending: "ambulance.move_left",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.AL,
        stops: [[0, 460], [0.2, 460], [1.2, 530], [2.3, 592], [9, 592]],
        blink: [{ side: "left", from: 0.9, to: 600 }],
        look: [[3.3, "back"]],
      },
      { id: "amb", kind: "ambulance", path: P.A0, stops: [[0, 290], [0.7, 290], [2.2, 420], [3, 590], [3.6, 608], [4.4, 610], [9, 610]] },
      { id: "c1", kind: "car", path: P.S, stops: [[0.6, 240], [1.8, 470], [2.4, 540], [9, 540]] },
    ],
    cues: [
      { t: 0.8, name: "siren" },
      { t: 2.6, name: "screech", actor: "amb" },
      { t: 3.4, name: "horn", actor: "amb" },
      { t: 4, name: "horn", actor: "amb" },
    ],
    verdictAt: 3.8,
    end: 5.2,
  },
  "ambulance.stall": {
    ending: "ambulance.stall",
    tracks: [
      {
        id: "fish",
        kind: "fish",
        path: P.F,
        stops: [[0, 460], [0.2, 460], [1, 520], [2.2, 592], [9, 592]],
        look: [[0.9, "back"]],
      },
      { id: "amb", kind: "ambulance", path: P.A0, stops: [[0, 290], [0.7, 290], [2.4, 400], [3.4, 585], [4.4, 592], [9, 592]] },
      { id: "c1", kind: "car", path: P.S, stops: [[0.6, 240], [1.8, 470], [2.4, 540], [9, 540]] },
    ],
    cues: [
      { t: 0.8, name: "siren" },
      { t: 2.3, name: "question", actor: "fish" },
      { t: 2.5, name: "ask" },
      { t: 3.6, name: "horn", actor: "amb" },
      { t: 4.3, name: "horn", actor: "amb" },
    ],
    verdictAt: 2.5,
    end: 4.8,
  },
} as const satisfies Record<string, Script>;

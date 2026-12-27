// What the slip of paper says after a ride: the law's sentence, where it stands, and the fine.
// The sentences are spans of the lesson's text, which is the law's own (Law 36/2024/QH15 as
// amended, consolidated text 55/VBHN-VPQH); law.test.ts holds them to it. The amounts come
// from FINES in types.ts and from nowhere else.
import { ENDINGS, FINES, LICENCE_POINTS, type Both, type Fine, type FineId, type LawQuote, type Ride, type SceneId, type Slip, type StampId, type TestTotals } from "./types";

const article = (a: number, k: number): Both => ({ vi: `Điều ${a}, khoản ${k}`, en: `Art. ${a}(${k})` });

export const LAW: Record<SceneId, LawQuote> = {
  amber: {
    text: { vi: "Tín hiệu đèn màu vàng phải dừng lại trước vạch dừng", en: "On a yellow light, stop before the stop line." },
    cite: article(11, 4),
  },
  red_right: {
    text: { vi: "Tín hiệu đèn màu đỏ là cấm đi", en: "A red light means no going." },
    cite: article(11, 4),
  },
  crossroads: {
    text: {
      vi: "không có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên phải",
      en: "Where there is no roundabout sign, give way to vehicles coming from the right.",
    },
    cite: article(22, 2),
  },
  roundabout: {
    text: {
      vi: "có báo hiệu đi theo vòng xuyến, phải nhường đường cho xe đi đến từ bên trái",
      en: "Where there is a roundabout sign, give way to vehicles coming from the left.",
    },
    cite: article(22, 3),
  },
  crossing: {
    text: {
      vi: "Khi chuyển hướng, người lái xe, người điều khiển xe máy chuyên dùng phải nhường đường cho người đi bộ",
      en: "When turning, the driver must give way to people on foot.",
    },
    cite: article(15, 3),
  },
  ambulance: {
    text: {
      vi: "phải giảm tốc độ, đi sát lề đường bên phải hoặc dừng lại để nhường đường",
      en: "Slow down, keep to the right-hand kerb or stop, to give way.",
    },
    cite: article(27, 5),
  },
};

/** For the goldfish that stopped in the middle of the junction: the half of the rule it was not told. */
export const PAST_THE_LINE: LawQuote = {
  text: {
    vi: "trường hợp đang đi trên vạch dừng hoặc đã đi qua vạch dừng mà tín hiệu đèn màu vàng thì được đi tiếp",
    en: "If you are on or past the stop line when it turns yellow, you may keep going.",
  },
  cite: article(11, 4),
};

export function fineFor(id: FineId): Fine {
  const { minVnd, maxVnd, points, clause } = FINES[id];
  return {
    id,
    minVnd,
    maxVnd,
    points,
    cite: { vi: `Nghị định 168/2024, Điều 6, khoản ${clause}`, en: `Decree 168/2024, Art. 6(${clause})` },
  };
}

const STAMPS: Partial<Record<Ride["outcome"], StampId>> = { pass: "pass", fine: "fine", wrong: "fail" };

/** The paper for a ride that drove. A ride that ended in a question has none, and asking for it is a mistake in the caller. */
export function slipFor(ride: Ride): Slip {
  const stamp = STAMPS[ride.outcome];
  if (!stamp || ride.quote === null) throw new Error(`No slip for a ride that ended in "${ride.outcome}".`);
  const fine = ENDINGS[ride.ending].fine;
  return {
    scene: ride.scene,
    stamp,
    quote: ride.quote,
    law: ride.ending === "amber.stop_anywhere" ? PAST_THE_LINE : LAW[ride.scene],
    fine: stamp === "fine" && fine ? fineFor(fine) : null,
  };
}

/**
 * The foot of the test sheet. Every breach is fined, so the fines add up; of the points only the
 * largest deduction applies when breaches are dealt with together (Decree 168/2024, Art. 50(1)(b)).
 */
export function totals(rides: readonly Ride[]): TestTotals {
  const fines = rides.flatMap((r) => {
    const id = r.outcome === "fine" ? ENDINGS[r.ending].fine : null;
    return id ? [FINES[id]] : [];
  });
  const pointsLost = Math.max(0, ...fines.map((f) => f.points));
  return {
    passed: rides.filter((r) => r.outcome === "pass").length,
    fineMinVnd: fines.reduce((n, f) => n + f.minVnd, 0),
    fineMaxVnd: fines.reduce((n, f) => n + f.maxVnd, 0),
    pointsLost,
    pointsLeft: LICENCE_POINTS - pointsLost,
  };
}

// Money on a shift. Two kinds that must never be mixed up: fares and tips are play money, made
// up here; fines are the decree's, taken from FINES as a range and never as one figure.
import { totals } from "./law";
import type { Ride } from "./types";

/** Made-up money. The mark goes with the amount, so a fine cannot be passed where a fare is meant, nor the other way round. */
export interface PlayMoney {
  play: true;
  vnd: number;
}
/** From the decree: no less than, no more than. */
export interface FineRange {
  minVnd: number;
  maxVnd: number;
}

/** The meter: the first stretch at one price, then for every 100 m begun. Our numbers, no real company's. */
const METER = { firstMetres: 500, firstVnd: 12_000, stepMetres: 100, stepVnd: 2_000 };
const TIP_VND = 5_000;

const play = (vnd: number): PlayMoney => ({ play: true, vnd });

export function fare(metres: number): PlayMoney {
  const steps = Math.ceil(Math.max(0, metres - METER.firstMetres) / METER.stepMetres);
  return play(METER.firstVnd + steps * METER.stepVnd);
}

/** For a smooth trip only: every junction on the way driven clean. A fine, a stop in the middle or a question on the way, and there is none. */
export const tip = (rides: readonly Ride[]): PlayMoney => play(rides.every((r) => r.outcome === "pass") ? TIP_VND : 0);

export interface Tin {
  /** Fares and tips in the tin, before any fine. */
  takings: PlayMoney;
  /** The shift's fines added up; null when there are none. */
  fines: FineRange | null;
  /** What the takings do not cover ("Nợ"); null when they cover even the highest fine. */
  owed: FineRange | null;
}

/** The fare tin at any moment of a shift. */
export function tin(money: readonly PlayMoney[], rides: readonly Ride[]): Tin {
  const takings = play(money.reduce((n, m) => n + m.vnd, 0));
  const { fineMinVnd, fineMaxVnd } = totals(rides);
  if (fineMaxVnd === 0) return { takings, fines: null, owed: null };
  const short = (vnd: number) => Math.max(0, vnd - takings.vnd);
  return {
    takings,
    fines: { minVnd: fineMinVnd, maxVnd: fineMaxVnd },
    owed: short(fineMaxVnd) > 0 ? { minVnd: short(fineMinVnd), maxVnd: short(fineMaxVnd) } : null,
  };
}

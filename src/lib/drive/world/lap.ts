// One lap of the ward: which place follows which, how much street lies between them, and what the sky
// does. Pure: the same day and lap always give the same weather, so a ride can be shown again.
import { ROUTE, type Light, type SceneId, type Sky } from "../types";

/** The lap starts and ends in the driving school's yard. */
export type PlaceId = "yard" | SceneId;

export interface Leg {
  place: PlaceId;
  /** Metres of street from this place to the next one. */
  street: number;
  /** Which way the taxi leaves this place. */
  leaves: "straight" | "right";
  /** Where it stands on the painted map of the ward: a square of side 1, north up. */
  at: readonly [x: number, y: number];
}

export const LAP: readonly Leg[] = [
  { place: "yard", street: 60, leaves: "straight", at: [0.16, 0.86] },
  { place: "amber", street: 120, leaves: "straight", at: [0.16, 0.5] },
  { place: "red_right", street: 60, leaves: "right", at: [0.16, 0.15] },
  { place: "crossroads", street: 90, leaves: "straight", at: [0.47, 0.15] },
  { place: "roundabout", street: 90, leaves: "straight", at: [0.84, 0.15] },
  { place: "crossing", street: 80, leaves: "right", at: [0.84, 0.52] },
  { place: "ambulance", street: 120, leaves: "straight", at: [0.84, 0.86] },
];

export const leg = (place: PlaceId): Leg => LAP.find((each) => each.place === place)!;

/** The place after this one; after the last, the yard. */
export const after = (place: PlaceId): PlaceId => LAP[(LAP.findIndex((each) => each.place === place) + 1) % LAP.length].place;

/** Metres of street between places in one lap, the junctions themselves not counted. */
export const LAP_STREET = LAP.reduce((sum, { street }) => sum + street, 0);

export const seconds = (metres: number, kmh: number) => metres / (kmh / 3.6);

/** lesson: being taught. exam: the silent lap. shift: passengers. */
export type Drive = "lesson" | "exam" | "shift";

export interface When {
  /** 1 on the first day this device was used. */
  day: number;
  /** 1 for the first lap of the day. */
  lap: number;
  drive: Drive;
  place: PlaceId;
}

export interface Air {
  light: Light;
  sky: Sky;
}

/** From the second lap on a shower comes over, for this many places in a row. */
const SHOWER = 3;

export function air({ day, lap, drive, place }: When): Air {
  return { light: lightOf(day, lap, drive), sky: raining(day, lap, drive, place) ? "rain" : "clear" };
}

function lightOf(day: number, lap: number, drive: Drive): Light {
  if (drive === "exam") return "dusk"; // golden hour
  if (drive === "shift") return "night";
  return day > 1 && lap === 1 ? "dawn" : "afternoon";
}

/**
 * The first lap of every day is dry, and so is every exam: nothing new while something else is being asked.
 * After that a shower starts somewhere on the lap, one place further on each time.
 */
function raining(day: number, lap: number, drive: Drive, place: PlaceId): boolean {
  if (drive === "exam" || place === "yard") return false;
  const here = ROUTE.indexOf(place);
  /** Places since the shower of that lap began; one that starts late goes on into the next lap. */
  const since = (of: number) => (lap - of) * ROUTE.length + here - ((day * 2 + of) % ROUTE.length);
  return [lap, lap - 1].some((of) => of >= 2 && since(of) >= 0 && since(of) < SHOWER);
}

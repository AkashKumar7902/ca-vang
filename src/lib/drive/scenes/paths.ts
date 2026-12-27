// The lines the traffic drives along: SVG path data in world units. An actor's nose points along its path.
// Only M, H, V, Q, C and circular A are used; player.ts measures them without a browser.

export const PATHS = {
  /** The goldfish, straight north. */
  F: "M35 760 V-760",
  /** The goldfish, straight north, then in to the right-hand kerb once it is past the junction. */
  FK: "M35 760 V-70 C35 -125 43 -125 43 -180 V-760",
  /** The goldfish, turning right into the east arm. */
  FR: "M35 760 V106 A71 71 0 0 1 106 35 H960",
  /** Eastbound, from the goldfish's left. */
  E: "M-960 35 H960",
  /** Westbound, from the goldfish's right. */
  W: "M960 -35 H-960",
  /** Oncoming, southbound. */
  S: "M-35 -760 V760",
  /** Roundabout: the goldfish, in from the south, round the east side, out to the north. */
  RF: "M35 760 V226 Q35 160 62 107 A124 124 0 0 0 62 -107 Q35 -160 35 -226 V-760",
  /** Roundabout: from the west, round the south side, out to the east. */
  RL: "M-960 35 H-226 Q-160 35 -107 62 A124 124 0 0 0 107 62 Q160 35 226 35 H960",
  /** Roundabout: from the east, round the north side, out to the west. */
  RR: "M960 -35 H226 Q160 -35 107 -62 A124 124 0 0 0 -107 -62 Q-160 -35 -226 -35 H-960",
  /** The walker in the nón lá: south kerb to north kerb of the east arm. */
  P1: "M138 92 V-92",
  /** The second walker: north kerb to south kerb. */
  P2: "M108 -92 V92",
  /** Ambulance: the goldfish pulls in to the kerb, comes back out, and pulls in again past the junction. */
  AF: "M35 760 V290 C35 250 44 250 44 210 V120 C44 80 35 80 35 40 V-70 C35 -125 43 -125 43 -180 V-760",
  /** Ambulance: the goldfish drifts onto the centre line. */
  AL: "M35 760 V290 C35 250 6 250 6 210 V-760",
  /** The ambulance, swinging left round the stopped goldfish. */
  AM: "M35 900 V470 C35 410 -16 410 -16 350 V60 C-16 0 35 0 35 -60 V-760",
  /** The ambulance, straight. */
  A0: "M35 900 V-760",
} as const;

/** Where the goldfish's car ends a ride that went through: on FK, FR, RF and AF. In view on a phone and a laptop, clear of the slip. */
export const REST = { FK: 985, FR: 858, RF: 1053, AF: 986.4 } as const;

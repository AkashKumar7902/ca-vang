// The contract for the driving version, "Cá Vàng học lái".
//
// A learner driver says a road rule; the goldfish drives through a junction on exactly
// those words; wrong words end in a ticket that quotes them and the law. This file is
// what the three builders share: the scene builder (the drawings and their timelines),
// the engine builder (words in, rides out) and the screen builder (the one screen).
// It was written before any of them started. Change it only through the integrator,
// never from inside one lane. The design it serves is drive-design.md in the ideas folder.
//
// Four rules hold everywhere and are worth more than any line below:
//  1. The goldfish drives only what was said. The model that picks an ending is never
//     told the correct rule, and no text written by a model reaches the screen.
//  2. Every quote shown is a continuous span of one sentence the learner said.
//  3. Nothing is drawn hitting anything. The worst ending is a near miss.
//  4. A fine is printed only from FINES below, which copies Decree 168/2024/NĐ-CP, Art. 6.
//
// Only types and small fixed tables live here. No logic, no strings for the screen.
import type { Lang, Mood, RouteError } from "@/lib/types";

/* ------------------------------------------------------------------ junctions */

/** The six junctions, in the order of the test route. */
export const ROUTE = ["amber", "red_right", "crossroads", "roundabout", "crossing", "ambulance"] as const;
export type SceneId = (typeof ROUTE)[number];

/** The lesson the words are read against (src/lib/samples/drive.ts). Its text is the law's own. */
export const DRIVE_LESSON_ID = "LAI-1005";

/** The three drawn junctions. Six scenes share them. */
export type MapId = "signal" | "plain" | "roundabout";

export interface SceneFacts {
  /** The key idea of the lesson this junction examines. k6 (overtaking) has no junction; claims on it are ignored. */
  point: "k1" | "k2" | "k3" | "k4" | "k5" | "k7";
  map: MapId;
}

export const SCENES: Record<SceneId, SceneFacts> = {
  amber: { point: "k1", map: "signal" }, // the light turns yellow as the goldfish arrives
  red_right: { point: "k2", map: "signal" }, // red light, the goldfish wants to turn right
  crossroads: { point: "k3", map: "plain" }, // no lights, no signs: a car from the right, a motorbike from the left
  roundabout: { point: "k4", map: "roundabout" }, // a motorbike already going round, coming from the left
  crossing: { point: "k5", map: "signal" }, // green light, turning right across a zebra with people on it
  ambulance: { point: "k7", map: "plain" }, // an ambulance comes up from behind
};

/* ------------------------------------------------------------------ what the picker may answer */

/**
 * The ids the ending picker chooses from, per junction. They are the ids of the tested
 * prompt (ideas/drive/drive-ending-batch.mts); do not rename them. The picker may also
 * answer "not_said" (the words say nothing about this junction) or "none_of_these".
 */
export const PICKS = {
  amber: ["stop_before_line", "go_through", "stop_anywhere", "go_only_if_past_line"],
  red_right: ["wait", "turn_right_on_red", "run_red"],
  crossroads: ["yield_right", "yield_left", "go_first"],
  roundabout: ["yield_left", "yield_right", "go_in"],
  crossing: ["wait_for_people", "honk_and_go"],
  ambulance: ["give_way", "keep_going", "move_left"],
} as const satisfies Record<SceneId, readonly string[]>;

export type PickId<S extends SceneId = SceneId> = (typeof PICKS)[S][number] | "not_said" | "none_of_these";

/* ------------------------------------------------------------------ endings (what can be drawn) */

/** Which line of the decree a wrong ending falls under. */
export type FineId = "signal" | "priority" | "pedestrian" | "emergency";

/**
 * lawful: drives the junction as the law says. unlawful: drives it as the wrong words say.
 * stall: the goldfish stops short with a question mark and a queue forms behind it; used
 * when the words are not enough to drive on, or nobody has said anything about this junction.
 */
export type EndingKind = "lawful" | "unlawful" | "stall";

export interface EndingFacts {
  scene: SceneId;
  kind: EndingKind;
  /** null for lawful and stall endings, and for a wrong ending with no fine we are sure of. */
  fine: FineId | null;
}

/**
 * Every ending that has a timeline. The id is "<scene>.<pick>", or "<scene>.stall".
 * One pick has no ending of its own: amber "go_only_if_past_line" is half a rule and
 * always becomes the question "amber_before_line" (see HALF_PICKS).
 */
export const ENDINGS = {
  "amber.stop_before_line": { scene: "amber", kind: "lawful", fine: null },
  "amber.go_through": { scene: "amber", kind: "unlawful", fine: "signal" },
  // Stops dead in the middle of the junction. Wrong, but no fine is printed: see the design, "Open questions".
  "amber.stop_anywhere": { scene: "amber", kind: "unlawful", fine: null },
  "amber.stall": { scene: "amber", kind: "stall", fine: null },

  "red_right.wait": { scene: "red_right", kind: "lawful", fine: null },
  "red_right.turn_right_on_red": { scene: "red_right", kind: "unlawful", fine: "signal" },
  "red_right.run_red": { scene: "red_right", kind: "unlawful", fine: "signal" },
  "red_right.stall": { scene: "red_right", kind: "stall", fine: null },

  "crossroads.yield_right": { scene: "crossroads", kind: "lawful", fine: null },
  "crossroads.yield_left": { scene: "crossroads", kind: "unlawful", fine: "priority" },
  "crossroads.go_first": { scene: "crossroads", kind: "unlawful", fine: "priority" },
  "crossroads.stall": { scene: "crossroads", kind: "stall", fine: null },

  "roundabout.yield_left": { scene: "roundabout", kind: "lawful", fine: null },
  "roundabout.yield_right": { scene: "roundabout", kind: "unlawful", fine: "priority" },
  "roundabout.go_in": { scene: "roundabout", kind: "unlawful", fine: "priority" },
  "roundabout.stall": { scene: "roundabout", kind: "stall", fine: null },

  "crossing.wait_for_people": { scene: "crossing", kind: "lawful", fine: null },
  "crossing.honk_and_go": { scene: "crossing", kind: "unlawful", fine: "pedestrian" },
  "crossing.stall": { scene: "crossing", kind: "stall", fine: null },

  "ambulance.give_way": { scene: "ambulance", kind: "lawful", fine: null },
  "ambulance.keep_going": { scene: "ambulance", kind: "unlawful", fine: "emergency" },
  "ambulance.move_left": { scene: "ambulance", kind: "unlawful", fine: "emergency" },
  "ambulance.stall": { scene: "ambulance", kind: "stall", fine: null },
} as const satisfies Record<string, EndingFacts>;

export type EndingId = keyof typeof ENDINGS;

/** The stall ending of a junction. */
export type StallId = `${SceneId}.stall`;

/* ------------------------------------------------------------------ fines */

/**
 * Decree 168/2024/NĐ-CP, Article 6 (cars). Amounts in đồng, points out of LICENCE_POINTS.
 *  signal      cl. 9(b)  "Không chấp hành hiệu lệnh của đèn tín hiệu giao thông"            points: cl. 16(b)
 *  priority    cl. 5(o)  not giving way to the right (no roundabout sign) / to the left (roundabout)  points: cl. 16(a)
 *  pedestrian  cl. 5(l)  turning without giving way to people on a marked crossing        no points
 *  emergency   cl. 6(b)  not giving way to, or obstructing, a priority vehicle on duty    points: cl. 16(b)
 * A breach that causes an accident is fined far more (cl. 10); it is never printed because nothing is ever hit.
 */
export const FINES: Record<FineId, { minVnd: number; maxVnd: number; points: number; clause: 5 | 6 | 9 }> = {
  signal: { minVnd: 18_000_000, maxVnd: 20_000_000, points: 4, clause: 9 },
  priority: { minVnd: 4_000_000, maxVnd: 6_000_000, points: 2, clause: 5 },
  pedestrian: { minVnd: 4_000_000, maxVnd: 6_000_000, points: 0, clause: 5 },
  emergency: { minVnd: 6_000_000, maxVnd: 8_000_000, points: 4, clause: 6 },
};

/** A licence holds 12 points (Law 36/2024/QH15, Art. 58). */
export const LICENCE_POINTS = 12;

/* ------------------------------------------------------------------ questions the goldfish asks instead of driving */

/**
 * Half a rule does not earn a clean ride. When the words would drive a junction lawfully
 * but leave out the part the junction is there to test, the goldfish stops and asks.
 *  amber_where        "stop on yellow" with no word about the line
 *  amber_before_line  only "past the line, keep going": what if not yet at the line?
 *  red_turn           "stop on red" with no word about turning
 *  ambulance_how      "give way" with no word about how or which side
 *  unclear            words about this junction that cannot be driven, or the two readings disagree
 *  untaught           nobody has said anything about this junction
 */
export const ASKS = ["amber_where", "amber_before_line", "red_turn", "ambulance_how", "unclear", "untaught"] as const;
export type AskId = (typeof ASKS)[number];

/** The lawful ending each word gate guards. The word lists are in the design and in src/lib/drive/gates.ts. */
export const GATED = {
  amber_where: "amber.stop_before_line",
  red_turn: "red_right.wait",
  ambulance_how: "ambulance.give_way",
} as const satisfies Partial<Record<AskId, EndingId>>;

/** Picks that are half a rule by themselves: they always become a question. */
export const HALF_PICKS = { amber: { go_only_if_past_line: "amber_before_line" } } as const satisfies Partial<
  Record<SceneId, Record<string, AskId>>
>;

/* ------------------------------------------------------------------ a ride */

/**
 * pass      lawful ending, stamp ĐẠT.
 * fine      unlawful ending with a fine, round red seal PHẠT.
 * wrong     unlawful ending with no fine printed, stamp KHÔNG ĐẠT.
 * ask       stall; the goldfish asks `ask`.
 * untaught  stall; nobody has said anything about this junction.
 */
export type Outcome = "pass" | "fine" | "wrong" | "ask" | "untaught";

/**
 * What the goldfish does at one junction, given everything said so far. Decided by code
 * (src/lib/drive/combine.ts) from two readings of the words; a ride holds ids and the
 * learner's own words, never text to show.
 *
 * Always true (combine.test.ts proves it for every case):
 *  pass      ENDINGS[ending].kind is "lawful"; ask is null; quote is set.
 *  fine      kind is "unlawful" and ENDINGS[ending].fine is set; ask is null; quote is set.
 *  wrong     kind is "unlawful" and ENDINGS[ending].fine is null; ask is null; quote is set.
 *  ask       ending is the junction's stall; ask is set and is not "untaught".
 *  untaught  ending is the junction's stall; ask is "untaught"; quote and sentence are null.
 */
export interface Ride {
  scene: SceneId;
  ending: EndingId;
  outcome: Outcome;
  /**
   * The learner's words this ride comes from: a continuous span of said[sentence].text,
   * lying wholly after its `lead`. null when untaught, and for an "unclear" stall made by the screen.
   */
  quote: string | null;
  /** Index into the sentences said so far. */
  sentence: number | null;
  ask: AskId | null;
}

/** One sentence of the visit. */
export interface Said {
  text: string;
  via: "spoken" | "typed" | "chip";
  /**
   * How many characters at the start of `text` the app put there and the learner did not
   * say (the opener added in front of a spoken answer to a question). 0 otherwise.
   * The screen shows those characters dimmed; a quote never reaches into them.
   */
  lead: number;
}

/* ------------------------------------------------------------------ the slip of paper */

export interface Both {
  vi: string;
  en: string;
}

export interface LawQuote {
  /** vi: the law's own words, a span of the lesson's sourceText, shown in quote marks. en: a plain rendering, shown without quote marks. */
  text: Both;
  /** e.g. "Điều 11, khoản 4" / "Art. 11(4)". */
  cite: Both;
}

export interface Fine {
  id: FineId;
  minVnd: number;
  maxVnd: number;
  points: number;
  /** e.g. "Nghị định 168/2024, Điều 6, khoản 9" / "Decree 168/2024, Art. 6(9)". */
  cite: Both;
}

export type StampId = "pass" | "fine" | "fail";

/** What the paper shows after a ride that drove (pass, fine, wrong). Built by slipFor(ride) in src/lib/drive/law.ts. */
export interface Slip {
  scene: SceneId;
  stamp: StampId;
  /** The learner's words, as in Ride.quote. */
  quote: string;
  law: LawQuote;
  /** Set only with stamp "fine". */
  fine: Fine | null;
}

/* ------------------------------------------------------------------ the route (POST /api/drive, GET /api/drive) */

export const DRIVE_LIMITS = { sentences: 24, chars: 300 } as const;

export interface DriveRequest {
  lang: Lang;
  /** Every sentence of the visit, oldest first, chips included. The whole list is read again each time, so a learner can take words back. */
  said: Said[];
  /** Questions the learner has already answered: their word gates no longer apply. */
  waived: AskId[];
}

export interface DriveReading {
  ok: true;
  /** One ride per junction: what the goldfish would do there now. */
  rides: Record<SceneId, Ride>;
  /** Set when the newest sentence gives the goldfish orders about marks, or is about nothing on the road. Only picks the goldfish's line. */
  note: "orders" | "off_topic" | null;
  ms: number;
}

export type DriveResponse = DriveReading | RouteError;

/** GET /api/drive. false: no key on this host, or today's allowance is spent; the screen then offers the recorded chips only. */
export interface DriveHealth {
  hears: boolean;
}

/* ------------------------------------------------------------------ chips and recordings */

/** A ready-made sentence a visitor can tap. Its ride was recorded in advance from the real route, never written by hand. */
export interface Chip {
  id: string; // "<scene>.<lang>.<n>": n is 1, 2, 3 for the three ready sentences, a1, a2 for answers to a question
  scene: SceneId;
  lang: Lang;
  /** What the chip shows: the part after the opener. */
  label: string;
  /** The whole sentence that is said. */
  say: string;
  /** Set on a chip that answers a question: it is offered only while that question is open. */
  answers?: AskId;
}

export interface RecordedRide {
  chip: string;
  recordedAt: string;
  ride: Ride;
}

/* ------------------------------------------------------------------ the screen's state (src/lib/drive/useDrive.ts) */

/**
 * intro    the first eight seconds: someone else's wrong words are driven and fined. Any tap ends it.
 * ready    the goldfish waits at the start mark and asks; the say-dock is open.
 * reading  the words are being read; the goldfish thinks at the start mark.
 * driving  a ride is playing; the say-dock is away and the junction has the screen.
 * boarding somebody gets into the back: the teacher for the exam (`test` is set), or a passenger.
 * verdict  the ride is over: the slip is out (pass, fine, wrong) or the goldfish has asked (ask, untaught).
 * test     the six junctions are driven back to back.
 * sheet    the test sheet is up.
 */
export type Phase = "intro" | "ready" | "reading" | "driving" | "verdict" | "boarding" | "test" | "sheet";

/** What the goldfish says now: a key under "drive.fish." in the strings, written by code. */
export interface FishLine {
  key: string;
  mood: Mood;
}

export interface TestRun {
  /** true: the recorded sample test, someone else's words. */
  sample: boolean;
  /** One per junction, in ROUTE order. */
  rides: Ride[];
  /** The junction being driven; rides.length once all are done. */
  at: number;
}

/**
 * The foot of the test sheet. One test is one drive, so its breaches are sanctioned together:
 * every breach is fined (the fines add up), but only the largest points deduction applies
 * (Decree 168/2024, Art. 50(1)(b)). Never add the points up.
 */
export interface TestTotals {
  passed: number; // of ROUTE.length
  /** Sums over the rides whose outcome is "fine". */
  fineMinVnd: number;
  fineMaxVnd: number;
  /** The largest single deduction among those rides; 0 when none. */
  pointsLost: number;
  /** LICENCE_POINTS - pointsLost. */
  pointsLeft: number;
}

export interface DriveState {
  phase: Phase;
  hears: boolean;
  /** The junction on screen. */
  scene: SceneId;
  said: Said[];
  /** The latest ride at each junction; null until something was said about it. */
  held: Record<SceneId, Ride | null>;
  /** The ride playing or just ended. null in ready and reading. */
  now: Ride | null;
  /** Goes up by one each time a ride starts. The Junction restarts when it changes. */
  runKey: number;
  /** Junctions still to drive after `now`, when one sentence taught several. */
  queue: SceneId[];
  /** The question left open at this junction, if the last ride here was an ask. */
  open: AskId | null;
  waived: AskId[];
  line: FishLine;
  /** What the field holds before the learner types; ends in a space. */
  opener: string;
  chips: Chip[];
  test: TestRun | null;
  /** The last call failed this way; the goldfish says so in its own words. */
  failed: RouteError["code"] | null;
  /** The highest rung of the unlock ladder reached on this device. */
  rung?: Rung;
}

export interface DriveActions {
  say(text: string, via: "spoken" | "typed"): void;
  tap(chip: Chip): void;
  /** Show another junction (from the route strip). */
  goTo(scene: SceneId): void;
  /** Close the slip and open the say-dock at this junction. */
  sayAgain(): void;
  /** Play the last ride again. */
  replay(): void;
  /** Go to the next junction that has not passed; when all have, same as startTest. */
  next(): void;
  /** Drives what is held; with nothing held, drives the recorded sample. */
  startTest(): void;
  skipTest(): void;
  closeSheet(): void;
  /** The Junction reports back. */
  rideVerdict(runKey: number): void;
  rideDone(runKey: number): void;
}

/* ------------------------------------------------------------------ the drawing (src/components/drive/Junction.tsx) */

/** Things that happen in a timeline besides movement. The Junction draws and sounds them; the screen may listen. */
export type CueName =
  | "flash" // the enforcement camera fires: a white burst at the camera, shutter sound
  | "whistle" // sound only
  | "horn" // three short strokes ahead of `actor`, horn sound
  | "screech" // `actor` brakes hard: short skid marks behind it, tyre sound
  | "siren" // siren starts; the ambulance's beacons are always lit
  | "siren_off"
  | "question" // a "?" pops above `actor` and stays
  | "startle" // a "!" pops above `actor` for 0.8 s
  | "ask"; // nothing drawn: the moment the screen shows the goldfish's question

export interface JunctionProps {
  scene: SceneId;
  /** null: the waiting picture, which is t = 0 of every ending of this scene, with the bowl's water moving. */
  ending: EndingId | null;
  /** A new value plays `ending` again from t = 0. */
  runKey: number;
  /** Read only while `ending` is null: three dots rise from the bowl. */
  thinking?: boolean;
  /** 1 by default. */
  speed?: number;
  /** "still": no motion; draws t = 0 while `ending` is null and the last frame otherwise. Used for reduced motion. */
  mode?: "play" | "still";
  muted: boolean;
  /** What is drawn, in words, for a screen reader. The screen builds it from the strings. */
  label: string;
  onCue?(name: CueName, actor: string | undefined): void;
  /** Once per run, at Script.verdictAt. */
  onVerdict?(runKey: number): void;
  /** Once per run, at Script.end. */
  onDone?(runKey: number): void;
  className?: string;
}

/* ------------------------------------------------------------------ the bigger world (world-design.md section 14) */

/** Words for now, not for always. Matched in code from closed lists; never sent to a model; never a note. */
export const ORDERS = ["stop", "go", "slow", "horn", "pull_over", "wait"] as const;
export type OrderId = (typeof ORDERS)[number];

/** One sentence the goldfish holds, as paper in the car. The screen builds these from `said` and `held`. */
export interface Note {
  /** Index into DriveState.said; -1 for the pre-roll's note. */
  sentence: number;
  scene: SceneId;
  /** The sentence as said, opener included. */
  text: string;
  /** As Said.lead: the characters the app put in front; drawn pale. */
  lead: number;
  /** Where the quote sits in `text`, once a ride has used it; underlined. */
  quote: readonly [from: number, to: number] | null;
  hand: "you" | "someone";
  /**
   * wet: being written, or written and not yet read.   clipped: read; its ride is next or playing.
   * kept: passed; lies on the shelf.                    struck: fined, wrong or taken back.
   * pale: forgotten overnight; the words still show.
   */
  state: "wet" | "clipped" | "kept" | "struck" | "pale";
  /** With "wet": how much of `text` has been written, 0 to 1. */
  written?: number;
}

export type Light = "afternoon" | "dusk" | "night" | "dawn";
export type Sky = "clear" | "rain";
export type RiderId = "teacher" | "student" | "grandmother" | "nurse" | "tourist" | "friend";

/** What the 3D Junction takes. Everything new is optional, so today's screen still compiles. */
export interface WorldProps extends JunctionProps {
  /** Oldest first. The newest wet or clipped note stands on the clip; up to eight others lie on the shelf. */
  notes?: readonly Note[];
  light?: Light; // "afternoon"
  sky?: Sky; // "clear"
  /** How the car comes to this junction: up the street from the last one, behind one sweep of the wipers, or simply there. */
  approach?: "street" | "wipe" | "none";
  /** The microphone is open: lift off to 12 km/h on the approach and duck the street's sound. */
  listening?: boolean;
  /** Seconds waited at the mark, for words or for a reading: the countdown box and the horn behind. */
  idle?: number;
  /** A new value runs the street back to the mark in 0.9 s. No cue fires on the way. */
  rewindKey?: number;
  /** Who sits in the back, seen in the mirror. */
  rider?: RiderId | null;
  /** Set while the taxi stands somewhere for somebody; no ending is played then. */
  halt?: HaltId | null;
  /** The passenger gets out where this ride ends: glad, or shaken by it. */
  alights?: "glad" | "shaken" | null;
  /** "sat": whoever was waited for sits in the back. "off": the taxi may drive on. */
  onHalt?(step: "sat" | "off"): void;
  /** An order heard during this ride, and the second of the ride it was heard at. */
  order?: { id: OrderId; at: number } | null;
  /** A ticket is under the wiper. */
  ticket?: StampId | null;
  /** "low": no mirror, half the swarm. The world also drops by itself when frames run slow. */
  quality?: "full" | "low";
  /** Where the screen may hang things, in CSS pixels from the picture's top left. Only when something moved. */
  onAnchors?(anchors: Anchors): void;
  /** The pole's photograph, taken at the "flash" cue: a data URL, 480 × 300. */
  onPhoto?(url: string): void;
  /** Every word the picture is showing that a visitor could read: the note on the clip, a noise word, the tape. */
  onWords?(words: readonly string[]): void;
}

export interface Anchors {
  bowl: { x: number; y: number };
  clip: { x: number; y: number; w: number };
  wiper: { x: number; y: number };
  mirror: { x: number; y: number };
}

/**
 * The taxi stands and somebody gets in or out, instead of coming to a junction.
 * exam: into the school's yard, where the teacher gets in.   parked: in the yard, the sheet being read.
 * fare: at the kerb before the yellow light, where a passenger gets in.
 */
export type HaltId = "exam" | "parked" | "fare";

/** One passenger's way: where they get in, the places they pass, and what was driven with them in the back. */
export interface Trip {
  /** Index into TRIP (machine.ts). */
  at: number;
  /** Rides that drove, right or wrong, in order. */
  rides: Ride[];
  /** They have arrived. */
  over: boolean;
}

/** The ladder of section 1.4. DriveState gains `rung: Rung`, the highest reached; it is saved on the device. */
export const RUNGS = ["arrive", "your_turn", "your_ticket", "onward", "exam", "fare", "order", "wallet", "night", "day_two"] as const;
export type Rung = (typeof RUNGS)[number];

/* ------------------------------------------------------------------ timelines (src/lib/drive/scenes/*.ts) */

/**
 * The world, in its own units. North is up; the goldfish always arrives from the south
 * and drives up the screen, so its left is the viewer's left. Vietnam drives on the right.
 * The Junction fits SAFE into its box and shows more road around it, never bars.
 */
export const WORLD = {
  /** Everything that matters happens inside this box: x from -300 to 300, y from -360 to 360. */
  safe: { x: -300, y: -360, w: 600, h: 720 },
  /** Roads are two lanes, 70 each; the junction centre is 0,0. */
  lane: 70,
  /** Lane centres: the goldfish's lane (northbound) is x = +35, oncoming x = -35; traffic from its right runs west on y = -35, from its left runs east on y = +35. */
  mid: 35,
  /** Where the goldfish's car waits before a ride: its centre. */
  start: { x: 35, y: 300 },
  /** The far edge of the stop line on the signal map; a car stopped at it has its centre at y = 220. */
  stopLine: 166,
  /** Length × width: car 96 × 50, motorbike 60 × 24, ambulance 116 × 54, person 22 across. */
  car: { l: 96, w: 50 },
  bike: { l: 60, w: 24 },
  ambulance: { l: 116, w: 54 },
  /** No two bodies ever come closer than this. scripts.test.ts samples every timeline 30 times a second. */
  gap: 6,
} as const;

export type ActorKind = "fish" | "car" | "bike" | "ambulance" | "walker" | "hat";
export type Lamp = "green" | "amber" | "red";

/**
 * At `t` seconds the actor is `s` units along its path. The player draws one smooth curve
 * through the stops that never runs backwards (monotone cubic, Fritsch-Carlson), so speed
 * changes gently by itself. Two stops with the same `s` mean standing still between them;
 * every actor that starts at rest repeats its first `s` (e.g. [0, 220], [0.2, 220]).
 */
export type Stop = readonly [t: number, s: number];

export interface Track {
  /** "fish" for the goldfish's car: exactly one in every script. */
  id: string;
  kind: ActorKind;
  /** SVG path data in world units. The actor's nose points along it. */
  path: string;
  /** Times ascending. An actor whose first stop is later than 0 is not drawn before it. */
  stops: readonly Stop[];
  /** Body colour for car and bike. */
  tint?: string;
  blink?: readonly { side: "left" | "right"; from: number; to: number }[];
  /** Fish only: which way the goldfish faces in its bowl from time t. Default ahead. */
  look?: readonly (readonly [t: number, dir: "ahead" | "left" | "right" | "back"])[];
}

/** From `t`: the lamp the goldfish faces, the lamp the crossing road faces, and the number on the countdown (null: dark). */
export type LightStep = readonly [t: number, ns: Lamp, ew: Lamp, count?: number | null];

export interface Cue {
  t: number;
  name: CueName;
  actor?: string;
}

/**
 * One ending, complete from t = 0. Every script of a scene draws the same picture at
 * t = 0, so a ride can start from the waiting picture without a jump.
 */
export interface Script {
  ending: EndingId;
  tracks: readonly Track[];
  /** Signal map only. */
  lights?: readonly LightStep[];
  cues: readonly Cue[];
  /** When the stamp falls, or the question is asked. */
  verdictAt: number;
  /** When the ride is over. Between 3.5 and 7.5 seconds. */
  end: number;
}

/** src/lib/drive/scenes/index.ts exports SCRIPTS of this type: every ending, no gaps. */
export type Scripts = Record<EndingId, Script>;

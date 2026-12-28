// The driving screen's state, as one pure function: (state, event) -> state.
// Nothing here waits, fetches or reads a clock; useDrive.ts does that and sends the events.
//
// Read it in this order: the state (DriveState in types.ts, plus its own fields), the ladder,
// the events, then `reduce`, one case per event.
import type { Lang, Mood, RouteError } from "@/lib/types";
import { namesJunction } from "./gates";
import {
  DRIVE_LIMITS,
  ENDINGS,
  ROUTE,
  RUNGS,
  type AskId,
  type Chip,
  type DriveReading,
  type DriveState,
  type FishLine,
  type Outcome,
  type Ride,
  type Said,
  type SceneId,
  type Rung,
  type StallId,
  type RiderId,
  type TestRun,
} from "./types";

/** The ready-made data the machine needs, passed in so the tests can bring their own. */
export interface Kit {
  chipsFor(scene: SceneId, lang: Lang, open: AskId | null): Chip[];
  /** What the field holds before anything is typed; ends in a space. */
  opener(scene: SceneId, lang: Lang, open: AskId | null): string;
  recorded(chipId: string, sentence: number): Ride;
  intro(lang: Lang): Ride;
}

export interface Machine extends DriveState {
  lang: Lang;
  /** The ride on screen has reached its verdict: the stamp may fall, the mark may show. */
  landed: boolean;
  /** The highest rung reached; saved on the device. What a rung brings into view is in `shows`. */
  rung: Rung;
  /** Which lap of the ward this is: the light and the weather go by it. */
  lap: number;
  /** Who sits in the back. */
  rider: RiderId | null;
  /** The device has been asked how far the visitor had come. */
  known: boolean;
  /** Typing is offered: the microphone was refused. */
  typing: boolean;
  /** Goes up when the street is to run back to the mark. */
  rewindKey: number;
  /** Junctions whose new ride has not been watched yet: their mark on the strip waits for it. */
  unseen: SceneId[];
  /** What the newest reading noticed about the sentence itself. */
  note: DriveReading["note"];
  /** Goes up with every sentence sent off; an answer to an older one is dropped. */
  turn: number;
  /** What to go back to when the reading fails. */
  undo: Pick<DriveState, "said" | "open" | "waived"> | null;
  /** Typed words handed back after a failure, so nobody types them twice. */
  draft: string | null;
}

/* ------------------------------------------------------------------ the ladder: one new thing at a time */

export const reached = (s: Machine, rung: Rung) => RUNGS.indexOf(s.rung) >= RUNGS.indexOf(rung);
const climb = (s: Machine, rung: Rung): Machine => (reached(s, rung) ? s : { ...s, rung });

/** What each rung brings into view. Anything not listed is always there. */
export const shows = (s: Machine) => ({
  /** Where the goldfish is, by name, and the other junctions behind it. */
  places: reached(s, "onward"),
  /** A way to type for somebody whose microphone works. */
  keyboard: reached(s, "onward"),
  exam: reached(s, "exam") && taught(s),
  school: reached(s, "fare"),
});

export type DriveEvent =
  | { type: "introGo" } // the pre-roll's car pulls away
  | { type: "boarded" } // whoever was waited for sits in the back
  | { type: "rung"; rung: Rung } // reached on an earlier visit, or asked for in the address
  | { type: "introEnd" } // any tap or key
  | { type: "hears"; hears: boolean }
  | { type: "lang"; lang: Lang }
  | { type: "say"; text: string; via: "spoken" | "typed" }
  | { type: "slow" } // the reading has taken over six seconds
  | { type: "read"; turn: number; reading: DriveReading }
  | { type: "failed"; turn: number; code: RouteError["code"] }
  | { type: "mic"; problem: "blocked" | "missed" }
  | { type: "tap"; chip: Chip }
  | { type: "goTo"; scene: SceneId }
  | { type: "sayAgain" }
  | { type: "replay" }
  | { type: "next" }
  | { type: "startTest" }
  | { type: "skipTest" }
  | { type: "closeSheet" }
  | { type: "restart" }
  | { type: "verdict"; runKey: number }
  | { type: "done"; runKey: number };

const none = <T,>(): Record<SceneId, T | null> =>
  Object.fromEntries(ROUTE.map((scene) => [scene, null])) as Record<SceneId, T | null>;

/* ------------------------------------------------------------------ small questions about a state */

export const taught = (s: DriveState) => ROUTE.some((scene) => s.held[scene] !== null);
export const allPassed = (s: DriveState) => ROUTE.every((scene) => s.held[scene]?.outcome === "pass");

/** The first junction after `from`, going round the route, that has not been passed. */
export function nextUnpassed(s: DriveState, from: SceneId): SceneId | null {
  const start = ROUTE.indexOf(from);
  for (let i = 1; i <= ROUTE.length; i += 1) {
    const scene = ROUTE[(start + i) % ROUTE.length];
    if (s.held[scene]?.outcome !== "pass") return scene;
  }
  return null;
}

/** The first junction of the route that has not been passed. */
export const firstUnpassed = (s: DriveState): SceneId => ROUTE.find((x) => s.held[x]?.outcome !== "pass") ?? ROUTE[0];

/** The small mark on each icon of the strip. A ride being watched gives its mark away only at its verdict. */
export function marks(s: Machine): Record<SceneId, Outcome | null> {
  const out = none<Outcome>();
  if (s.phase === "intro") {
    if (s.now && s.landed) out[s.now.scene] = s.now.outcome;
    return out;
  }
  if (s.test && (s.phase === "test" || s.phase === "sheet")) {
    s.test.rides.forEach((ride, i) => {
      if (i < s.test!.at || (i === s.test!.at && s.landed)) out[ride.scene] = ride.outcome;
    });
    return out;
  }
  for (const scene of ROUTE) if (!s.unseen.includes(scene)) out[scene] = s.held[scene]?.outcome ?? null;
  return out;
}

const stall = (scene: SceneId) => `${scene}.stall` as StallId;
const untaught = (scene: SceneId): Ride => ({
  scene,
  ending: stall(scene),
  outcome: "untaught",
  quote: null,
  sentence: null,
  ask: "untaught",
});

/** The mock test's six rides: what is held, and a stall where nothing was said. */
export const heldRides = (s: DriveState): Ride[] => ROUTE.map((scene) => s.held[scene] ?? untaught(scene));

/* ------------------------------------------------------------------ the goldfish's line */

const line = (key: string, mood: Mood = "idle"): FishLine => ({ key, mood });
const asks = (scene: SceneId, open: AskId | null) => (open ? line(`ask.${open}`, "curious") : line(`q.${scene}`, "curious"));

/** A ride that drove needs no words: the goldfish's face and the paper say it. A stall asks. */
function stallLine(s: Machine, ride: Ride): FishLine {
  if (ride.quote === null && s.note === "orders") return line("fish.orders");
  if (ride.quote === null && s.note === "off_topic") return line("fish.offTopic");
  return line(`ask.${ride.ask ?? "unclear"}`, "curious");
}

const FAILED: Record<RouteError["code"], string> = {
  model_failed: "fish.missed",
  model_refused: "fish.missed",
  bad_request: "fish.missed",
  not_found: "fish.missed",
  rate_limited: "fish.slow",
  daily_cap: "fish.cap",
  no_key: "fish.cap",
  too_long: "fish.long",
};

/* ------------------------------------------------------------------ an answer without its junction */

// An answer is often only its second half ("nhường xe bên phải"). If it names no junction,
// the junction's opener is put in front of it, dimmed, so the words can be read alone.
/** "Ưu tiên xe bên phải" is an answer at any junction; only "xe ưu tiên" is an ambulance. */
const standsAlone = (said: string) => namesJunction(said.normalize("NFC").replace(/(?<!xe )ưu tiên/giu, " "));

export function withLead(text: string, opener: string): Pick<Said, "text" | "lead"> {
  const said = text.trim();
  if (!said || standsAlone(said)) return { text: said, lead: 0 };
  const first = said.split(/\s/, 1)[0];
  // Recognisers start with a capital; in mid sentence it reads as a mistake. "I" keeps its own.
  const rest = /^I\b/.test(first) || (first.length > 1 && first === first.toUpperCase()) ? said : said[0].toLowerCase() + said.slice(1);
  return { text: opener + rest, lead: opener.length };
}

/* ------------------------------------------------------------------ keeping the list of sentences short enough to send */

/** When the visit is full, the oldest sentence no junction leans on makes room. */
function room(said: Said[], held: DriveState["held"]): Pick<DriveState, "said" | "held"> {
  if (said.length < DRIVE_LIMITS.sentences) return { said, held };
  const used = new Set(ROUTE.map((scene) => held[scene]?.sentence));
  const drop = Math.max(0, said.findIndex((_, i) => !used.has(i)));
  const shifted = { ...held };
  for (const scene of ROUTE) {
    const ride = held[scene];
    if (ride && ride.sentence !== null && ride.sentence > drop) shifted[scene] = { ...ride, sentence: ride.sentence - 1 };
  }
  return { said: said.filter((_, i) => i !== drop), held: shifted };
}

/* ------------------------------------------------------------------ the machine */

export function start(kit: Kit, lang: Lang): Machine {
  return {
    phase: "intro",
    lang,
    hears: true,
    scene: "amber",
    said: [],
    held: none<Ride>(),
    now: null,
    runKey: 0,
    landed: false,
    queue: [],
    unseen: [],
    rung: "arrive",
    lap: 1,
    rider: null,
    known: false,
    typing: false,
    rewindKey: 0,
    note: null,
    open: null,
    waived: [],
    line: asks("amber", null),
    opener: kit.opener("amber", lang, null),
    chips: kit.chipsFor("amber", lang, null),
    test: null,
    failed: null,
    turn: 0,
    undo: null,
    draft: null,
  };
}

export function makeReducer(kit: Kit) {
  /** The field and the ready sentences that belong to a junction and its open question. */
  const dock = (s: Machine): Machine => ({
    ...s,
    opener: kit.opener(s.scene, s.lang, s.open),
    chips: kit.chipsFor(s.scene, s.lang, s.open),
  });

  /** The goldfish waits at a junction. A question left open there is still open. */
  const wait = (s: Machine, scene: SceneId, open: AskId | null): Machine =>
    dock({ ...s, phase: "ready", scene, open, line: asks(scene, open), now: null, landed: false, queue: [], unseen: [], test: null, note: null, failed: null, draft: null });

  /** The street runs back along the ride on screen. A ride that ended in a question already stands at the mark. */
  const rewind = (s: Machine): Machine =>
    s.now && ENDINGS[s.now.ending].kind !== "stall" ? { ...s, rewindKey: s.rewindKey + 1 } : s;

  const openAt = (s: Machine, scene: SceneId) => {
    const ride = s.held[scene];
    return ride?.outcome === "ask" ? ride.ask : null;
  };

  const ride = (s: Machine, now: Ride, phase: "intro" | "driving" | "test" = "driving"): Machine => ({
    ...s,
    phase,
    scene: now.scene,
    now,
    runKey: s.runKey + 1,
    landed: false,
    failed: null,
    draft: null,
  });

  /** Drives the next junction the newest sentence spoke about. */
  const drive = (s: Machine, queue: SceneId[]): Machine => ride({ ...s, queue: queue.slice(1) }, s.held[queue[0]]!);

  /** The taxi stands, and somebody gets into the back. */
  const board = (s: Machine): Machine => ({ ...s, phase: "boarding", now: null, landed: false, queue: [], unseen: [], open: null, note: null, failed: null, draft: null, rider: null });

  /** The exam. The teacher gets in first; for a second try they are still there. */
  const test = (s: Machine): Machine => {
    if (!taught(s)) return s;
    const run: TestRun = { sample: false, rides: heldRides(s), at: 0 };
    return s.phase === "sheet" ? ride({ ...board(s), rider: "teacher", test: run }, run.rides[0], "test") : { ...board(s), test: run };
  };

  /** Six passed on one sheet: the lessons are over. */
  const sheet = (s: Machine, run: TestRun): Machine => {
    const seen: Machine = { ...s, phase: "sheet", test: { ...run, at: run.rides.length } };
    return run.rides.every((ride) => ride.outcome === "pass") ? climb(seen, "fare") : seen;
  };

  /** Adds a sentence, and closes the question it answers. */
  const add = (s: Machine, sentence: Said): Machine => {
    const { said, held } = room(s.said, s.held);
    return {
      ...s,
      held,
      said: [...said, sentence],
      waived: s.open && !s.waived.includes(s.open) ? [...s.waived, s.open] : s.waived,
      open: null,
      note: null,
      test: null,
    };
  };

  /** The lessons from the start, with nothing taught. The counters go on, so that no late report is believed. */
  const restart = (s: Machine): Machine => {
    const { hears, typing, runKey, turn, rewindKey } = s;
    return climb(wait({ ...start(kit, s.lang), hears, typing, runKey, turn, rewindKey, known: true }, "amber", null), "your_turn");
  };

  return function reduce(s: Machine, e: DriveEvent): Machine {
    switch (e.type) {
      case "introGo":
        return s.phase === "intro" && !s.now ? ride(s, kit.intro(s.lang), "intro") : s;
      case "rung": {
        const at = { ...s, rung: e.rung, known: true };
        if (s.phase !== "intro" || e.rung === "arrive") return at;
        return wait(at, "amber", null);
      }
      case "boarded":
        if (s.phase !== "boarding") return s;
        return s.test ? ride({ ...s, rider: "teacher" }, s.test.rides[0], "test") : s;
      case "introEnd":
        return s.phase === "intro" ? climb(wait(rewind(s), "amber", null), "your_turn") : s;

      case "hears":
        return { ...s, hears: e.hears };

      case "lang": {
        if (e.lang === s.lang) return s;
        const next = dock({ ...s, lang: e.lang, draft: null });
        // Someone else's words are ours to translate; the learner's own stay as they were said.
        if (s.phase === "intro" && s.now) return { ...next, now: kit.intro(e.lang) };
        return next;
      }

      case "say": {
        const text = e.text.trim();
        if (!text || s.phase === "reading") return s;
        const sentence: Said = { ...withLead(text, s.opener), via: e.via };
        const undo = { said: s.said, open: s.open, waived: s.waived };
        if (sentence.text.length > DRIVE_LIMITS.chars) {
          return { ...wait(s, s.scene, s.open), failed: "too_long", line: line(FAILED.too_long, "confused"), draft: e.via === "typed" ? text : null };
        }
        return { ...add(s, sentence), phase: "reading", now: null, landed: false, queue: [], unseen: [], failed: null, draft: null, turn: s.turn + 1, undo };
      }

      case "slow":
        return s.phase === "reading" ? { ...s, line: line("fish.wait", "thinking") } : s;

      case "failed": {
        if (s.phase !== "reading" || e.turn !== s.turn) return s;
        const newest = s.said[s.said.length - 1];
        const back = wait({ ...s, ...s.undo, undo: null }, s.scene, s.undo?.open ?? null);
        const spent = e.code === "daily_cap" || e.code === "no_key";
        return {
          ...back,
          hears: spent ? false : s.hears,
          failed: e.code,
          line: line(FAILED[e.code], "confused"),
          draft: newest?.via === "typed" ? newest.text.slice(newest.lead) : null,
        };
      }

      case "read": {
        if (s.phase !== "reading" || e.turn !== s.turn) return s;
        const newest = s.said.length - 1;
        const { rides, note } = e.reading;
        const held = { ...s.held };
        for (const scene of ROUTE) if (rides[scene].outcome !== "untaught") held[scene] = rides[scene];
        const spokeOf = ROUTE.filter((scene) => rides[scene].outcome !== "untaught" && rides[scene].sentence === newest);
        // Route order, but a question comes last: it needs an answer, and must not cut off a ride.
        const all = [...spokeOf.filter((x) => rides[x].outcome !== "ask"), ...spokeOf.filter((x) => rides[x].outcome === "ask")];
        const queue = all;
        const next: Machine = { ...s, held, note, undo: null, unseen: queue };
        if (queue.length > 0) return drive(next, queue);
        return ride(next, { ...untaught(s.scene), outcome: "ask", ask: "unclear", sentence: newest });
      }

      case "mic":
        return s.phase === "ready" || s.phase === "verdict" || s.phase === "intro"
          ? { ...(s.phase === "intro" ? wait(s, "amber", null) : s), typing: s.typing || e.problem === "blocked", line: line(e.problem === "blocked" ? "fish.micBlocked" : "fish.missed", "confused") }
          : s;

      case "tap": {
        if (s.phase === "reading") return s;
        const next = add(s, { text: e.chip.say, via: "chip", lead: 0 });
        const now = kit.recorded(e.chip.id, next.said.length - 1);
        return ride({ ...next, held: { ...next.held, [now.scene]: now }, queue: [], unseen: [now.scene] }, now);
      }

      case "goTo":
        return s.phase === "reading" ? s : wait({ ...s, rider: null }, e.scene, openAt(s, e.scene));
      case "sayAgain":
        return s.phase === "reading" ? s : wait(rewind(s), s.scene, null);
      case "replay":
        return s.now ? ride(s, s.now, s.phase === "intro" ? "intro" : "driving") : s;

      case "next": {
        if (s.phase === "reading") return s;
        if (s.queue.length > 0) return drive(s, s.queue);
        const scene = nextUnpassed(s, s.scene);
        return scene ? wait(s, scene, openAt(s, scene)) : test(s);
      }

      case "startTest":
        return s.phase === "reading" ? s : test(s);
      case "skipTest":
        return (s.phase === "test" || s.phase === "boarding") && s.test ? sheet(s, s.test) : s;
      case "closeSheet": {
        const [scene, lap] = [firstUnpassed(s), s.lap + 1];
        return wait({ ...s, lap, rider: null }, scene, openAt(s, scene));
      }

      case "restart":
        return restart(s);

      case "verdict": {
        if (e.runKey !== s.runKey || !s.now || s.landed) return s;
        if (s.phase === "intro") return { ...s, landed: true };
        if (s.phase === "test") return { ...s, landed: true };
        if (s.phase !== "driving") return s;
        const { scene, outcome, ask } = s.now;
        const seen: Machine = { ...s, phase: "verdict", landed: true, unseen: s.unseen.filter((x) => x !== scene) };
        const landed =
          outcome === "pass" ? climb(seen, allPassed(seen) ? "exam" : "onward") : outcome === "fine" || outcome === "wrong" ? climb(seen, "your_ticket") : seen;
        return ENDINGS[s.now.ending].kind === "stall" ? dock({ ...landed, line: stallLine(s, s.now), open: outcome === "untaught" ? "untaught" : (ask ?? "unclear") }) : landed;
      }

      case "done": {
        if (e.runKey !== s.runKey || s.phase !== "test" || !s.test) return s;
        const at = s.test.at + 1;
        const moved = { ...s, test: { ...s.test, at } };
        return at < s.test.rides.length ? ride(moved, s.test.rides[at], "test") : sheet(moved, moved.test);
      }
    }
  };
}

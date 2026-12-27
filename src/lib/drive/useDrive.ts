"use client";
// Joins the driving screen's state (machine.ts) to the outside: the clock, the microphone,
// the route that reads the words, the language and the sound switch.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { useSound } from "@/lib/client/blips";
import { useSpeech } from "@/lib/client/speech";
import { readJson, writeStored } from "@/lib/client/storage";
import { useLang } from "@/lib/i18n/useLang";
import { chipsFor, hurry, introRide, openerFor, recorded } from "./chips";
import { getHears, postDrive } from "./client";
import { allPassed, makeReducer, start, withLead, working, type Kit, type Machine } from "./machine";
import { RUNGS, type DriveActions, type Rung, type SceneId } from "./types";

const kit: Kit = {
  chipsFor,
  opener: (scene, lang, open) => openerFor(scene, open, lang),
  recorded,
  intro: introRide,
  hurry,
};
const reduce = makeReducer(kit);

/** Everything this device remembers, in one place. */
const SAVED = "cavang.drive.saved";
/** The pre-roll: time to read the headline, then the car pulls away. */
const INTRO_GO_MS = 2200;
/** Nobody touched its ticket: the visitor's turn begins by itself. */
const INTRO_END_MS = 4200;
/** Without a world by now (a slow line, a machine without 3D) the pre-roll begins all the same. */
const WORLD_MS = 7000;
const SLOW_MS = 6000;
/** A pass needs no button: the stamp is seen, and the taxi drives on. */
const ONWARD_MS = 2000;
/** The passenger has arrived: the taxi comes to a stand, they get out and say so. */
const FAREWELL_MS = 5200;
/** Up the street to a new place, before it asks there. */
const ARRIVES_MS = 3500;
/** Its light is green for this long yet, and "yellow light" would be untrue. */
const TURNS_MS = 1800;
/** A visitor who has been here before opens at the question: up the street from a standstill, until the light turns. */
const OPENS_MS = 4800;
/** How long the street takes to run back to the mark. */
export const REWIND_MS = 900;
/** Shorter than this a press on the microphone is a tap, and it listens until it is quiet. */
const TAP_MS = 350;
/** The microphone goes off by itself after this much quiet, or when nobody says a word. */
const QUIET_MS = 2000;
const SILENT_MS = 8000;
/** With reduced motion each junction of the test is one still picture, held this long. */
const STILL_MS = 1600;

const isSaved = (v: unknown): v is { rung: Rung } =>
  typeof v === "object" && v !== null && "rung" in v && (RUNGS as readonly unknown[]).includes(v.rung);

const REDUCED = "(prefers-reduced-motion: reduce)";
const onReduced = (change: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

/** Is the say-dock on screen? (On a phone the pre-roll keeps it away.) */
export const dockOpen = (s: Machine) =>
  s.phase === "ready" || s.phase === "intro" || (s.phase === "verdict" && (s.now?.outcome === "ask" || s.now?.outcome === "untaught"));

export interface DriveVoice {
  listening: boolean;
  /** The words so far, as they will be sent; `lead` as Said.lead. */
  text: string;
  lead: number;
  /** On or off, for a key and for a screen reader. */
  press(): void;
  /** A finger goes down and comes up. `hold`: it was already held long enough to mean it. */
  down(hold?: boolean): void;
  up(): void;
}

export interface Drive {
  state: Machine;
  actions: DriveActions;
  /** Any tap or key while the pre-roll plays. */
  endIntro(): void;
  /** null when this browser cannot listen. */
  mic: DriveVoice | null;
  still: boolean;
  /** The visitor turned the sound off. */
  muted: boolean;
  /** No sound just now, for whatever reason. */
  quiet: boolean;
  /** The street is running back to the mark. */
  rewinding: boolean;
  /** Driving up to a new place: it does not ask yet. */
  arriving: boolean;
  /** Whoever was waited for sits in the back. */
  boarded(): void;
  /** Whole seconds the goldfish has waited at the mark, for words or for a reading. */
  idle: number;
  toggleSound(): void;
  setLang(lang: Machine["lang"]): void;
}

/** `there`: the world is on screen, so the pre-roll may begin. */
export function useDrive(picture: "seat" | "above" | null): Drive {
  const there = picture !== null;
  const [lang, setLang] = useLang();
  const [state, dispatch] = useReducer(reduce, "vi" as const, (first) => start(kit, first));
  const { muted, toggle } = useSound();
  const still = useSyncExternalStore(onReduced, () => matchMedia(REDUCED).matches, () => false);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  useEffect(() => dispatch({ type: "lang", lang }), [lang]);

  useEffect(() => {
    let here = true;
    void getHears().then((hears) => here && dispatch({ type: "hears", hears }));
    return () => {
      here = false;
    };
  }, []);

  /* ---------------- how far the visitor has come, kept on this device */

  const { phase, runKey, turn, scene, rung, landed, rewindKey, known } = state;
  useEffect(() => {
    // ?fresh=1 starts again; ?rung=6 opens at a rung.
    const asked = new URLSearchParams(location.search);
    const number = asked.get("rung");
    const saved = asked.has("fresh") ? null : readJson(SAVED, isSaved);
    const from = (number !== null && RUNGS[Number(number)]) || (saved?.rung ?? "arrive");
    dispatch({ type: "rung", rung: from });
  }, []);
  useEffect(() => {
    if (known) writeStored(SAVED, JSON.stringify({ rung }));
  }, [known, rung]);

  /* ---------------- the pre-roll, once a device */

  const waiting = known && phase === "intro" && state.now === null;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => dispatch({ type: "introGo" }), there ? INTRO_GO_MS : WORLD_MS);
    return () => clearTimeout(timer);
  }, [waiting, there]);
  const shown = phase === "intro" && landed;
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => dispatch({ type: "introEnd" }), INTRO_END_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  /* ---------------- back to the mark, on to the next, and waiting there */

  const [ran, setRan] = useState(0);
  const rewinding = !still && ran !== rewindKey;
  useEffect(() => {
    const timer = setTimeout(() => setRan(rewindKey), still ? 0 : REWIND_MS);
    return () => clearTimeout(timer);
  }, [rewindKey, still]);

  // The exam has its own button: it is not something to be driven into.
  const onward = phase === "verdict" && state.now?.outcome === "pass" && (state.queue.length > 0 || !allPassed(state) || working(state));
  const arrived = state.trip?.over ?? false;
  useEffect(() => {
    if (!onward) return;
    const timer = setTimeout(() => dispatch({ type: "next" }), arrived ? FAREWELL_MS : ONWARD_MS);
    return () => clearTimeout(timer);
  }, [onward, arrived, runKey]);

  // Where the picture cannot show somebody getting in, it is over after a moment.
  const boarding = phase === "boarding";
  useEffect(() => {
    if (!boarding || (picture === "seat" && !still)) return;
    const timer = setTimeout(() => dispatch({ type: "boarded" }), picture === null && !still ? WORLD_MS : STILL_MS);
    return () => clearTimeout(timer);
  }, [boarding, picture, still]);

  // It drives up to a new place first, and asks once it stands there: one thing at a time.
  const [stands, setStands] = useState<SceneId | null>(null);
  const arriving = picture !== "above" && !still && stands !== scene && phase === "ready";
  const takes = !arriving ? 0 : picture === null ? WORLD_MS : stands === null ? OPENS_MS : ARRIVES_MS + (scene === "amber" ? TURNS_MS : 0);
  useEffect(() => {
    if (!known) return;
    // From the kerb it sets off anew, wherever it stood before.
    const timer = setTimeout(() => setStands(boarding ? null : scene), takes);
    return () => clearTimeout(timer);
  }, [known, scene, takes, boarding]);

  const atMark = !rewinding && !arriving && (phase === "ready" || phase === "reading");
  const [idle, setIdle] = useState(0);
  useEffect(() => {
    if (!atMark) return;
    const timer = setInterval(() => setIdle((s) => s + 1), 1000);
    return () => {
      clearInterval(timer);
      setIdle(0);
    };
  }, [atMark, scene]);

  /* ---------------- reading what was said */

  useEffect(() => {
    if (phase !== "reading") return;
    const { lang: spokenIn, said, waived } = latest.current;
    let here = true;
    const slow = setTimeout(() => dispatch({ type: "slow" }), SLOW_MS);
    void postDrive({ lang: spokenIn, said, waived }).then((answer) => {
      if (here) dispatch(answer.ok ? { type: "read", turn, reading: answer } : { type: "failed", turn, code: answer.code });
    });
    return () => {
      here = false;
      clearTimeout(slow);
    };
  }, [phase, turn]);

  /* ---------------- reduced motion: the drawing runs no clock, so the verdict is given here */

  useEffect(() => {
    if (!still || runKey === 0) return;
    dispatch({ type: "verdict", runKey });
    const timer = setTimeout(() => dispatch({ type: "done", runKey }), STILL_MS);
    return () => clearTimeout(timer);
  }, [still, runKey]);

  /* ---------------- the microphone */

  const finals = useRef("");
  const quiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Goes up when a turn at the microphone is over, so that its late words are dropped. */
  const take = useRef(0);
  /** Words that arrive are for this turn. */
  const live = useRef(false);
  const [heard, setHeard] = useState("");
  const finish = useRef<() => void>(() => {});
  /** When the finger went down; null when nobody is holding. Holding, a pause for thought ends nothing. */
  const holding = useRef<number | null>(null);
  const hush = (ms: number) => {
    clearTimeout(quiet.current);
    if (holding.current !== null) return;
    quiet.current = setTimeout(() => finish.current(), ms);
  };
  const speech = useSpeech({
    lang,
    onInterim: (words) => {
      if (!words || !live.current) return;
      setHeard(`${finals.current} ${words}`.trim());
      hush(QUIET_MS);
    },
    onFinal: (words) => {
      if (!live.current) return;
      finals.current = `${finals.current} ${words}`.trim();
      setHeard(finals.current);
      hush(QUIET_MS);
    },
  });
  const { supported, listening, error, start: listen, stop } = speech;

  useEffect(() => {
    finish.current = () => {
      clearTimeout(quiet.current);
      const mine = ++take.current;
      void stop().then(() => {
        clearTimeout(quiet.current); // the last words may have set it again
        if (mine !== take.current) return;
        live.current = false;
        const text = finals.current;
        finals.current = "";
        setHeard("");
        dispatch(text ? { type: "say", text, via: "spoken" } : { type: "mic", problem: "missed" });
      });
    };
  }, [stop]);

  /** Off, and whatever was heard is forgotten. */
  const drop = useCallback(() => {
    take.current += 1;
    live.current = false;
    holding.current = null;
    clearTimeout(quiet.current);
    finals.current = "";
    setHeard("");
    void stop();
  }, [stop]);

  const press = useCallback(() => {
    if (listening) return finish.current();
    take.current += 1;
    live.current = true;
    finals.current = "";
    setHeard("");
    listen();
    hush(SILENT_MS);
  }, [listening, listen]);

  const down = useCallback(
    (hold = false) => {
      if (listening) return finish.current(); // a second tap
      holding.current = performance.now() - (hold ? TAP_MS : 0);
      press();
    },
    [listening, press],
  );
  const up = useCallback(() => {
    if (holding.current === null) return;
    const held = performance.now() - holding.current >= TAP_MS;
    holding.current = null;
    if (held) finish.current();
    else hush(SILENT_MS);
  }, []);

  // The goldfish drove off, or the visitor went to another junction: nobody is dictating any more.
  const open = dockOpen(state);
  useEffect(() => {
    if (open) return drop;
  }, [open, scene, lang, drop]);

  useEffect(() => {
    if (!error || listening) return;
    clearTimeout(quiet.current);
    dispatch({ type: "mic", problem: error === "network" ? "missed" : "blocked" });
  }, [error, listening]);

  // Space is the microphone too, unless it is busy being a space or pressing a button.
  const canTalk = supported && open && phase !== "intro" && state.hears && !rewinding && !arriving;
  useEffect(() => {
    if (!canTalk) return;
    const free = (e: KeyboardEvent) => e.code === "Space" && !(e.target as Element).closest("input, a, button:not([data-voice])");
    const onDown = (e: KeyboardEvent) => {
      if (!free(e)) return;
      e.preventDefault();
      if (!e.repeat) down();
    };
    const onUp = (e: KeyboardEvent) => {
      if (!free(e)) return;
      e.preventDefault(); // or the button under the key would be pressed as well
      up();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", up);
    };
  }, [canTalk, down, up]);

  /* ---------------- what the screen can do */

  const actions = useMemo<DriveActions>(
    () => ({
      say: (text, via) => dispatch({ type: "say", text, via }),
      tap: (chip) => dispatch({ type: "tap", chip }),
      goTo: (to) => dispatch({ type: "goTo", scene: to }),
      sayAgain: () => dispatch({ type: "sayAgain" }),
      replay: () => dispatch({ type: "replay" }),
      next: () => dispatch({ type: "next" }),
      startTest: () => dispatch({ type: "startTest" }),
      skipTest: () => dispatch({ type: "skipTest" }),
      closeSheet: () => dispatch({ type: "closeSheet" }),
      rideVerdict: (key) => dispatch({ type: "verdict", runKey: key }),
      rideDone: (key) => dispatch({ type: "done", runKey: key }),
    }),
    [],
  );
  const boarded = useCallback(() => dispatch({ type: "boarded" }), []);
  const endIntro = useCallback(() => dispatch({ type: "introEnd" }), []);

  return {
    state,
    actions,
    endIntro,
    boarded,
    mic: supported ? { listening, ...withLead(heard, state.opener), press, down, up } : null,
    still,
    muted,
    // The horns behind the goldfish must not be heard as an answer.
    quiet: muted || listening || phase === "sheet",
    rewinding,
    arriving,
    idle,
    toggleSound: toggle,
    setLang,
  };
}

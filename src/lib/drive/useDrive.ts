"use client";
// Joins the driving screen's state (machine.ts) to the outside: the clock, the microphone,
// the route that reads the words, the language and the sound switch.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { useSound } from "@/lib/client/blips";
import { useSpeech } from "@/lib/client/speech";
import { readStored, writeStored } from "@/lib/client/storage";
import { useLang } from "@/lib/i18n/useLang";
import { chipsFor, introRide, openerFor, recorded, sampleTest } from "./chips";
import { getHears, postDrive } from "./client";
import { makeReducer, start, withLead, type Kit, type Machine } from "./machine";
import type { DriveActions } from "./types";

const kit: Kit = {
  chipsFor,
  opener: (scene, lang, open) => openerFor(scene, open, lang),
  recorded,
  intro: introRide,
  sampleTest,
};
const reduce = makeReducer(kit);

const SEEN = "cavang.drive.seen";
const UNLOCKED = "cavang.drive.unlocked";
/** The pre-roll: a breath, then the car pulls away. */
const INTRO_GO_MS = 1100;
/** Without a world by now (a slow line, a machine without 3D) the pre-roll begins all the same. */
const WORLD_MS = 7000;
const SLOW_MS = 6000;
/** The microphone goes off by itself after this much quiet, or when nobody says a word. */
const QUIET_MS = 2000;
const SILENT_MS = 8000;
/** With reduced motion each junction of the test is one still picture, held this long. */
const STILL_MS = 1600;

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
  /** The words so far, as they will be sent. */
  heard: string;
  press(): void;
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
  toggleSound(): void;
  setLang(lang: Machine["lang"]): void;
}

/** `there`: the world is on screen, so the pre-roll may begin. */
export function useDrive(there: boolean): Drive {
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

  /* ---------------- the pre-roll, once a visit */

  const { phase, runKey, turn, scene } = state;
  const waiting = phase === "intro" && state.now === null;
  useEffect(() => {
    if (!waiting) return;
    if (readStored(SEEN, "session") === "1") return dispatch({ type: "introEnd" });
    const timer = setTimeout(() => dispatch({ type: "introGo" }), there ? INTRO_GO_MS : WORLD_MS);
    return () => clearTimeout(timer);
  }, [waiting, there]);
  useEffect(() => {
    if (!waiting) writeStored(SEEN, "1", "session");
  }, [waiting]);

  // Back from the school's board: what had come into view stays.
  const { unlocked } = state;
  useEffect(() => {
    if (unlocked) writeStored(UNLOCKED, "1", "session");
    else if (readStored(UNLOCKED, "session") === "1") dispatch({ type: "unlock" });
  }, [unlocked]);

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
  const hush = (ms: number) => {
    clearTimeout(quiet.current);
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
  const endIntro = useCallback(() => dispatch({ type: "introEnd" }), []);

  return {
    state,
    actions,
    endIntro,
    mic: supported ? { listening, heard: heard && withLead(heard, state.opener).text, press } : null,
    still,
    muted,
    // The horns behind the goldfish must not be heard as an answer.
    quiet: muted || listening || phase === "sheet",
    toggleSound: toggle,
    setLang,
  };
}

"use client";
// The goldfish's voice: short soft blips, one per syllable. No speech synthesis.
//
//   const blip = playBlips(reply.text, reply.mood, lesson.lang);
//   await blip.done;      // resolves when finished, cancelled, muted or not allowed
//   blip.cancel();
//   const { muted, toggle } = useSound();   // remembered in this browser
//
// Silent until the person has clicked or typed something on the page, as browsers
// demand. A new phrase cuts off the one before: there is only one goldfish.
import { useCallback } from "react";
import type { Lang, Mood } from "@/lib/types";
import { guessLang, planBlips } from "./blip-plan";
import { readStored, useStored, writeStored } from "./storage";

const MUTED_KEY = "cavang.muted";
const PEAK_GAIN = 0.06;
const ATTACK = 0.008;

export interface PlayingBlips {
  done: Promise<void>;
  cancel(): void;
}

let context: AudioContext | null = null;
let playing: PlayingBlips | null = null;

const silence = (): PlayingBlips => ({ done: Promise.resolve(), cancel: () => {} });

function hadGesture(): boolean {
  // Every current browser has userActivation; without it, silence is the safe answer.
  return typeof navigator !== "undefined" && navigator.userActivation?.hasBeenActive === true;
}

export function playBlips(text: string, mood: Mood, lang: Lang = guessLang(text)): PlayingBlips {
  playing?.cancel();
  if (!hadGesture() || typeof AudioContext === "undefined" || readStored(MUTED_KEY) === "1") return silence();
  const blips = planBlips(text, mood, lang, Math.random);
  if (blips.length === 0) return silence();

  try {
    context ??= new AudioContext();
    const audio = context;
    if (audio.state !== "running") void audio.resume().catch(() => {});
    const out = audio.createGain();
    out.connect(audio.destination);
    const start = audio.currentTime + 0.03;
    const voices = blips.map((blip) => {
      const tone = audio.createOscillator();
      tone.type = mood === "confused" || mood === "delighted" ? "triangle" : "sine";
      const from = start + blip.at;
      const to = from + blip.length;
      tone.frequency.setValueAtTime(blip.hz, from);
      tone.frequency.exponentialRampToValueAtTime(blip.hz * 1.06, to); // a tiny chirp, like a bubble
      const envelope = audio.createGain();
      envelope.gain.setValueAtTime(0, from);
      envelope.gain.linearRampToValueAtTime(PEAK_GAIN, from + ATTACK);
      envelope.gain.exponentialRampToValueAtTime(0.0001, to); // zero is not allowed here
      tone.connect(envelope).connect(out);
      tone.start(from);
      tone.stop(to + 0.01);
      return tone;
    });

    let finish = () => {};
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const last = blips[blips.length - 1];
    const timer = setTimeout(end, (last.at + last.length + 0.08) * 1000);
    const phrase: PlayingBlips = {
      done,
      cancel() {
        const now = audio.currentTime;
        out.gain.setValueAtTime(out.gain.value, now);
        out.gain.linearRampToValueAtTime(0, now + 0.02); // fade, or it clicks
        for (const tone of voices) tone.stop(now + 0.03);
        end();
      },
    };
    function end() {
      clearTimeout(timer);
      if (playing === phrase) playing = null;
      setTimeout(() => out.disconnect(), 100);
      finish();
    }
    playing = phrase;
    return phrase;
  } catch {
    return silence(); // no sound device must not break the lesson
  }
}

export function useSound(): { muted: boolean; toggle(): void } {
  const muted = useStored(MUTED_KEY) === "1";
  const toggle = useCallback(() => {
    const mute = readStored(MUTED_KEY) !== "1";
    writeStored(MUTED_KEY, mute ? "1" : null);
    if (mute) playing?.cancel();
  }, []);
  return { muted, toggle };
}

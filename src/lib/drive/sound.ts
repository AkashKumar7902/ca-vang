"use client";
// Every sound of the drive, made here in code: no audio files. Under everything lies the street: a low
// hum, horns far off, bikes going by. The cues stand on top of it, each on the side it comes from.
// Silent until the person has touched the page, as browsers demand, and whenever setMuted(true).
import type { ActorKind, CueName } from "./types";

type Sound = CueName | "stamp" | "paper" | "rewind" | "door" | "tape";

/** All of it, and what is left while somebody is talking to the goldfish. */
const LOUD = 0.55;
const MURMUR = 0.1;
/** The street under the cues. */
const BED = { hum: 0.04, engines: 0.013 };
/** Seconds between two horns far off, and how long after a cue there is none. */
const FAR = { least: 4, most: 9, after: 1.5 };
/** Seconds the street takes to come up; it never starts with a pop. */
const RISES = 0.8;

interface Desk {
  audio: AudioContext;
  out: GainNode;
  /** Everything but the cues themselves: it goes dull while the clock is slow. */
  air: BiquadFilterNode;
  /** The street and the motor: up while they are on screen, half as loud under a paper that lands. */
  street: GainNode;
  under: GainNode;
  noise: AudioBuffer;
  /** When it was made, on the page's clock. */
  born: number;
}

let desk: Desk | null = null;
let muted = false;
let ducked = false;
let up = false;
let siren: { stop(): void; side: StereoPannerNode | null } | null = null;
let engine: { gain: GainNode; tones: OscillatorNode[]; filter: BiquadFilterNode } | null = null;
let bed: GainNode | null = null;
let shower: GainNode | null = null;
let rains = false;
let halted = false;
let nextFar = 0;
let lastCue = -9;
let lastPass = -9;

const level = () => (muted ? 0 : ducked ? MURMUR : LOUD);
const between = (low: number, high: number) => low + (high - low) * Math.random();

function ready(): Desk | null {
  if (muted || typeof AudioContext === "undefined" || navigator.userActivation?.hasBeenActive !== true) return null;
  try {
    if (!desk) {
      const audio = new AudioContext();
      // Catches what would be too loud and leaves the rest alone.
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 10;
      limiter.ratio.value = 12;
      limiter.release.value = 0.18;
      const out = audio.createGain();
      out.gain.value = level();
      out.connect(limiter).connect(audio.destination);
      const air = audio.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = CLEAR;
      const [street, under] = [audio.createGain(), audio.createGain()];
      street.gain.value = 0;
      street.connect(under).connect(air).connect(out);
      const noise = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      desk = { audio, out, air, street, under, noise, born: performance.now() };
    }
    if (desk.audio.state !== "running" && !document.hidden) void desk.audio.resume().catch(() => {});
    return desk;
  } catch {
    return null; // no sound device must not stop the car
  }
}

/**
 * Waits for the first touch, wherever on the page it lands: some browsers start sound only inside the touch
 * itself. A page that is put away falls silent and comes back as it was. Returns how to stop.
 */
export function listen(): () => void {
  const wake = () => void ready();
  const away = () => {
    if (document.hidden) void desk?.audio.suspend().catch(() => {});
    else wake();
  };
  const touches = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
  for (const touch of touches) window.addEventListener(touch, wake, { capture: true, passive: true });
  document.addEventListener("visibilitychange", away);
  return () => {
    for (const touch of touches) window.removeEventListener(touch, wake, { capture: true });
    document.removeEventListener("visibilitychange", away);
  };
}

/* ------------------------------------------------------------------ the pieces */

interface Tone {
  at?: number;
  for: number;
  hz: number;
  to?: number;
  type?: OscillatorType;
  loud: number;
  soft?: number;
}

function tone({ audio }: Desk, where: AudioNode, { at = 0, for: length, hz, to, type = "sine", loud, soft }: Tone) {
  const from = audio.currentTime + 0.01 + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, from);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, from + length);
  gain.gain.setValueAtTime(0, from);
  gain.gain.linearRampToValueAtTime(loud, from + 0.012);
  gain.gain.setValueAtTime(loud, from + Math.max(0.013, length - 0.05));
  gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
  if (soft) {
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = soft;
    osc.connect(filter).connect(gain);
  } else osc.connect(gain);
  gain.connect(where);
  osc.start(from);
  osc.stop(from + length + 0.02);
  return osc;
}

interface Hiss {
  at?: number;
  for: number;
  kind: BiquadFilterType;
  hz: number;
  to: number;
  loud: number;
  q?: number;
  /** Seconds it takes to swell; at once if left out. */
  rise?: number;
}

function hiss({ audio, noise }: Desk, where: AudioNode, { at = 0, for: length, kind, hz, to, loud, q = 1, rise = 0 }: Hiss) {
  const from = audio.currentTime + 0.01 + at;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = kind;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(hz, from);
  filter.frequency.exponentialRampToValueAtTime(to, from + length);
  if (rise) {
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.exponentialRampToValueAtTime(loud, from + rise);
  } else gain.gain.setValueAtTime(loud, from);
  gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
  source.connect(filter).connect(gain).connect(where);
  source.start(from, Math.random() * 2);
  source.stop(from + length + 0.02);
}

/** A place between the ears, -1 to 1, on the way to `where`. */
function beside({ audio }: Desk, side: number, where: AudioNode): AudioNode {
  if (!side || !audio.createStereoPanner) return where;
  const pan = audio.createStereoPanner();
  pan.pan.value = side;
  pan.connect(where);
  return pan;
}

const HORNS: Partial<Record<ActorKind, [number, number]>> = { bike: [690, 860], car: [415, 523], fish: [560, 700], ambulance: [277, 349] };

function horn(to: Desk, where: AudioNode, who: ActorKind, loud: number, tune = 1) {
  for (const at of [0, 0.19]) for (const hz of HORNS[who] ?? HORNS.car!) tone(to, where, { at, for: at ? 0.26 : 0.13, hz: hz * tune, type: "sawtooth", loud, soft: hz * 4 });
}

/* ------------------------------------------------------------------ the cues */

/** `who` picks the horn; `side`: where it comes from, -1 (left) to 1. */
export function play(name: Sound, who?: ActorKind, side = 0) {
  if (name === "siren_off") return stopSiren();
  const to = ready();
  // Asleep for longer than it takes to wake: what is asked for now must not all be heard at once later.
  if (!to || (to.audio.state !== "running" && performance.now() - to.born > 600)) return;
  const { audio } = to;
  if (name !== "startle" && name !== "ask") lastCue = audio.currentTime;
  const here = beside(to, side, to.out);
  switch (name) {
    case "flash": // the shutter: open, and shut again
      hiss(to, here, { for: 0.05, kind: "highpass", hz: 2600, to: 4600, loud: 0.8 });
      tone(to, here, { for: 0.05, hz: 420, to: 180, loud: 0.25 });
      hiss(to, here, { at: 0.08, for: 0.1, kind: "highpass", hz: 1600, to: 3800, loud: 0.55 });
      break;
    case "whistle":
      for (const [at, length] of [[0, 0.16], [0.21, 0.42]]) {
        const from = audio.currentTime + 0.01 + at;
        const note = tone(to, here, { at, for: length, hz: 2260, loud: 0.12, type: "triangle" });
        const [pea, depth] = [audio.createOscillator(), audio.createGain()];
        pea.frequency.value = 31;
        depth.gain.value = 130;
        pea.connect(depth).connect(note.frequency);
        pea.start(from);
        pea.stop(from + length);
        hiss(to, here, { at, for: length, kind: "bandpass", hz: 2500, to: 2300, loud: 0.1, q: 3 });
      }
      break;
    case "horn":
      horn(to, here, who ?? "car", 0.2);
      break;
    case "screech": // it slides down as the street slows
      hiss(to, here, { for: 0.62, kind: "bandpass", hz: 2600, to: 1150, loud: 1.3, q: 9 });
      tone(to, here, { for: 0.5, hz: 1240, to: 640, type: "sawtooth", loud: 0.09, soft: 2600 });
      break;
    case "question":
      tone(to, here, { for: 0.1, hz: 440, to: 520, loud: 0.2 });
      tone(to, here, { at: 0.12, for: 0.17, hz: 560, to: 900, loud: 0.22 });
      break;
    case "stamp":
      stepBack(to);
      tone(to, here, { for: 0.2, hz: 150, to: 46, loud: 0.8 });
      tone(to, here, { for: 0.07, hz: 520, to: 210, loud: 0.3, type: "triangle" });
      hiss(to, here, { for: 0.09, kind: "lowpass", hz: 1500, to: 240, loud: 0.7 });
      break;
    case "paper": // slapped under the wiper
      stepBack(to);
      hiss(to, here, { for: 0.12, kind: "bandpass", hz: 1900, to: 700, loud: 0.6, q: 0.8 });
      tone(to, here, { for: 0.09, hz: 210, to: 90, loud: 0.4 });
      break;
    case "door": // thin old metal, and the whole car behind it
      tone(to, here, { for: 0.16, hz: 130, to: 52, loud: 0.6 });
      hiss(to, here, { for: 0.08, kind: "bandpass", hz: 900, to: 380, loud: 0.5, q: 1.4 });
      tone(to, here, { at: 0.05, for: 0.05, hz: 1500, to: 900, loud: 0.05, type: "triangle" });
      break;
    case "tape": // pulled off its roll, torn, and pressed down
      hiss(to, here, { for: 0.34, kind: "bandpass", hz: 1500, to: 4200, loud: 0.3, q: 2.4, rise: 0.06 });
      hiss(to, here, { at: 0.36, for: 0.05, kind: "highpass", hz: 3000, to: 5000, loud: 0.35 });
      tone(to, here, { at: 0.42, for: 0.08, hz: 190, to: 90, loud: 0.35 });
      break;
    case "rewind":
      tone(to, here, { for: 0.85, hz: 1300, to: 260, type: "sawtooth", loud: 0.045, soft: 2400 });
      for (let i = 0; i < 9; i++) hiss(to, here, { at: i * 0.09, for: 0.05, kind: "bandpass", hz: 3200 - i * 220, to: 1200, loud: 0.16, q: 3 });
      break;
    case "siren": {
      stopSiren();
      const osc = audio.createOscillator();
      const swing = audio.createOscillator();
      const depth = audio.createGain();
      const gain = audio.createGain();
      const pan = audio.createStereoPanner?.() ?? null;
      osc.type = "triangle";
      osc.frequency.value = 760;
      swing.type = "square";
      swing.frequency.value = 0.9;
      depth.gain.value = 130;
      swing.connect(depth).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.11, audio.currentTime + 1.6);
      if (pan) {
        pan.pan.value = side;
        osc.connect(gain).connect(pan).connect(to.air);
      } else osc.connect(gain).connect(to.air);
      osc.start();
      swing.start();
      siren = {
        side: pan,
        stop() {
          gain.gain.cancelScheduledValues(audio.currentTime);
          gain.gain.setTargetAtTime(0.0001, audio.currentTime, 0.18);
          osc.stop(audio.currentTime + 1);
          swing.stop(audio.currentTime + 1);
        },
      };
      break;
    }
  }
}

function stopSiren() {
  siren?.stop();
  siren = null;
}

/** The ambulance has moved: its siren comes from there now. */
export function moveSiren(side: number) {
  if (siren?.side && desk) siren.side.pan.setTargetAtTime(side, desk.audio.currentTime, 0.1);
}

/** Half as loud while a paper lands, and slowly back. */
function stepBack({ audio, under }: Desk) {
  const now = audio.currentTime;
  under.gain.cancelScheduledValues(now);
  under.gain.setTargetAtTime(0.5, now, 0.05);
  under.gain.setTargetAtTime(1, now + 0.5, 0.33);
}

/* ------------------------------------------------------------------ the street */

/** The low hum of a street with many small engines in it, a little different in each ear, coming and going. */
function layBed(to: Desk): GainNode {
  const { audio, noise, street } = to;
  const all = audio.createGain();
  all.connect(street);
  for (const [side, rate, swells] of [[-0.6, 1, 0.071], [0.6, 0.83, 0.113]]) {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const [gain, swing, depth] = [audio.createGain(), audio.createOscillator(), audio.createGain()];
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    filter.type = "lowpass";
    filter.frequency.value = 400;
    gain.gain.value = BED.hum;
    swing.frequency.value = swells;
    depth.gain.value = BED.hum * 0.35;
    swing.connect(depth).connect(gain.gain);
    source.connect(filter).connect(gain).connect(beside(to, side, all));
    source.start();
    swing.start();
    // engines far off: what is left of the street in a telephone's small speaker
    const engines = audio.createBiquadFilter();
    const soft = audio.createGain();
    engines.type = "bandpass";
    engines.frequency.value = 560;
    engines.Q.value = 0.8;
    soft.gain.value = BED.engines;
    for (const hz of [83 * rate, 107 * rate]) {
      const [osc, drift, range] = [audio.createOscillator(), audio.createOscillator(), audio.createGain()];
      osc.type = "sawtooth";
      osc.frequency.value = hz;
      drift.frequency.value = hz / 700;
      range.gain.value = hz * 0.07;
      drift.connect(range).connect(osc.frequency);
      osc.connect(engines);
      osc.start();
      drift.start();
    }
    engines.connect(soft).connect(beside(to, side, all));
  }
  return all;
}

/** Rain on a canvas roof: a soft roar, a hiss on the road, and drops that drum at no fixed beat. It lies under the street and falls silent with it. */
function layRain({ audio, noise, street }: Desk): GainNode {
  const all = audio.createGain();
  all.gain.value = 0;
  all.connect(street);
  for (const [kind, hz, q, loud, rate] of [["bandpass", 480, 0.6, 0.1, 0.7], ["highpass", 3800, 0.5, 0.022, 1]] as const) {
    const [source, filter, gain] = [audio.createBufferSource(), audio.createBiquadFilter(), audio.createGain()];
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    filter.type = kind;
    filter.frequency.value = hz;
    filter.Q.value = q;
    gain.gain.value = loud;
    source.connect(filter).connect(gain).connect(all);
    source.start();
  }
  // three seconds of single drops, over and over
  const drops = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
  const data = drops.getChannelData(0);
  for (let i = 0; i < 90; i++) {
    const [from, hz, loud] = [Math.floor(Math.random() * (data.length - 2400)), between(260, 760), between(0.2, 1)];
    for (let k = 0; k < 2400; k++) data[from + k] += loud * Math.exp(-k / 260) * Math.sin((2 * Math.PI * hz * k) / audio.sampleRate);
  }
  const [patter, soft] = [audio.createBufferSource(), audio.createGain()];
  patter.buffer = drops;
  patter.loop = true;
  soft.gain.value = 0.05;
  patter.connect(soft).connect(all);
  patter.start();
  return all;
}

/** It rains, or no longer. Heard while the street is. */
export function rain(on: boolean) {
  rains = on;
}

const CLEAR = 18000;
/** How dull the street sounds, in Hz, while its clock runs at `slow` of full speed. */
export function dull(slow: number): number {
  const [from, to, u] = slow >= 0.6 ? [2500, CLEAR, (slow - 0.6) / 0.4] : [900, 2500, (slow - 0.12) / 0.48];
  return from * (to / from) ** Math.min(1, Math.max(0, u));
}

/**
 * The street and the little car's motor. Call it every frame the street is shown; it starts itself.
 * `effort`: 0 idling, 1 flat out. `slow`: how fast the clock of the ride runs, 1 as it happened.
 * `busy`: something is about to be heard that nothing may be mistaken for.
 */
export function motor(effort: number, slow = 1, busy = false) {
  const to = ready();
  if (!to) return;
  const { audio, street, air } = to;
  const now = audio.currentTime;
  if (!engine) {
    const gain = audio.createGain();
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    gain.gain.value = 0;
    const tones = [0, 1].map((i) => {
      const osc = audio.createOscillator();
      osc.type = i ? "square" : "sawtooth";
      osc.connect(filter);
      osc.start();
      return osc;
    });
    filter.connect(gain).connect(street);
    engine = { gain, tones, filter };
    bed = layBed(to);
  }
  if (!up) {
    up = true;
    street.gain.cancelScheduledValues(now);
    street.gain.setTargetAtTime(1, now, RISES / 3);
    nextFar = Math.max(nextFar, now + between(2, 5));
  }
  if (rains) shower ??= layRain(to);
  shower?.gain.setTargetAtTime(rains ? 1 : 0, now, 0.9);
  const hz = 34 + 62 * effort;
  engine.tones[0].frequency.setTargetAtTime(hz, now, 0.07);
  engine.tones[1].frequency.setTargetAtTime(hz * 0.5, now, 0.07);
  engine.filter.frequency.setTargetAtTime(190 + 520 * effort, now, 0.08);
  engine.gain.gain.setTargetAtTime(0.028 + 0.042 * effort, now, 0.1);

  air.frequency.setTargetAtTime(dull(slow), now, 0.03);
  bed!.gain.setTargetAtTime(slow < 0.5 ? 0.25 : 1, now, slow < 0.5 ? 0.05 : 0.12);
  if (slow < 0.3 && !halted) tone(to, to.out, { for: 0.34, hz: 90, to: 45, loud: 0.3 });
  halted = slow < 0.5 && (halted || slow < 0.3);

  if (busy || now - lastCue < FAR.after) nextFar = Math.max(nextFar, now + 0.4);
  else if (now >= nextFar) {
    nextFar = now + between(FAR.least, FAR.most);
    const away = audio.createBiquadFilter();
    away.type = "lowpass";
    away.frequency.value = 1200;
    away.connect(beside(to, between(0.3, 0.8) * (Math.random() < 0.5 ? -1 : 1), street));
    horn(to, away, Math.random() < 0.65 ? "bike" : "car", 0.022 * 10 ** (between(-3, 3) / 20), between(0.95, 1.05));
  }
}

/** Somebody rides past the window on this side, `near` 0 to 1. */
export function goBy(side: number, near = 1) {
  const to = ready();
  if (!to || !up || to.audio.currentTime - lastPass < 0.5) return;
  lastPass = to.audio.currentTime;
  const here = beside(to, side, to.street);
  hiss(to, here, { for: 0.6, kind: "bandpass", hz: 1100, to: 420, loud: 0.12 + 0.1 * near, q: 1.2, rise: 0.2 });
  tone(to, here, { at: 0.06, for: 0.45, hz: 172, to: 118, type: "sawtooth", loud: 0.02 + 0.02 * near, soft: 900 });
}

/** The street is off the screen: whatever goes on sounding stops. */
export function hush() {
  stopSiren();
  up = false;
  halted = false;
  if (!desk) return;
  desk.street.gain.cancelScheduledValues(desk.audio.currentTime);
  desk.street.gain.setTargetAtTime(0, desk.audio.currentTime, 0.08);
}

/** Everything steps back while somebody is talking to the goldfish. */
export function duck(on: boolean) {
  ducked = on;
  desk?.out.gain.setTargetAtTime(level(), desk.audio.currentTime, 0.08);
}

export function setMuted(value: boolean) {
  muted = value;
  desk?.out.gain.setTargetAtTime(level(), desk.audio.currentTime, value ? 0.03 : 0.08);
  if (value) hush();
  else ready();
}

"use client";
// Every sound of the drive, made here in code: no audio files. Silent until the person has touched the
// page, as browsers demand, and whenever setMuted(true).
import type { ActorKind, CueName } from "./types";

type Sound = CueName | "stamp" | "paper" | "rewind";

let context: AudioContext | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
let ducked = false;
const LOUD = 0.55;
let siren: { stop(): void } | null = null;
let engine: { gain: GainNode; tones: OscillatorNode[]; filter: BiquadFilterNode } | null = null;

function ready(): AudioContext | null {
  if (muted || typeof AudioContext === "undefined" || navigator.userActivation?.hasBeenActive !== true) return null;
  try {
    if (!context) {
      context = new AudioContext();
      const limiter = context.createDynamicsCompressor();
      out = context.createGain();
      out.gain.value = ducked ? 0.1 : LOUD;
      out.connect(limiter).connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (context.state !== "running") void context.resume().catch(() => {});
    return context;
  } catch {
    return null; // no sound device must not stop the car
  }
}

interface Tone {
  at?: number;
  for: number;
  hz: number;
  to?: number;
  type?: OscillatorType;
  loud: number;
  soft?: number;
}

function tone(audio: AudioContext, { at = 0, for: length, hz, to, type = "sine", loud, soft }: Tone) {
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
  gain.connect(out!);
  osc.start(from);
  osc.stop(from + length + 0.02);
}

function hiss(audio: AudioContext, at: number, length: number, kind: BiquadFilterType, hz: number, to: number, loud: number, q = 1) {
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
  gain.gain.setValueAtTime(loud, from);
  gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
  source.connect(filter).connect(gain).connect(out!);
  source.start(from, Math.random() * 0.5);
  source.stop(from + length + 0.02);
}

const HORNS: Partial<Record<ActorKind, [number, number]>> = { bike: [690, 860], car: [415, 523], fish: [560, 700], ambulance: [277, 349] };

/** `who` picks the horn. */
export function play(name: Sound, who?: ActorKind) {
  if (name === "siren_off") return stopSiren();
  const audio = ready();
  if (!audio || !out) return;
  switch (name) {
    case "flash":
      hiss(audio, 0, 0.05, "highpass", 3200, 5200, 0.7);
      hiss(audio, 0.07, 0.09, "highpass", 1800, 4200, 0.45);
      break;
    case "whistle":
      for (const [at, length] of [[0, 0.16], [0.21, 0.42]]) {
        for (let i = 0; i < length / 0.03; i++) tone(audio, { at: at + i * 0.03, for: 0.034, hz: i % 2 ? 2380 : 2140, loud: 0.09, type: "triangle" });
      }
      break;
    case "horn":
      for (const at of [0, 0.19]) for (const hz of HORNS[who ?? "car"] ?? HORNS.car!) tone(audio, { at, for: at ? 0.26 : 0.13, hz, type: "sawtooth", loud: 0.13, soft: hz * 4 });
      break;
    case "screech":
      hiss(audio, 0, 0.42, "bandpass", 2600, 1500, 0.55, 9);
      tone(audio, { for: 0.36, hz: 1240, to: 820, type: "sawtooth", loud: 0.05, soft: 2600 });
      break;
    case "question":
      tone(audio, { for: 0.1, hz: 440, to: 520, loud: 0.2 });
      tone(audio, { at: 0.12, for: 0.17, hz: 560, to: 900, loud: 0.22 });
      break;
    case "startle":
      break;
    case "stamp":
      tone(audio, { for: 0.2, hz: 150, to: 46, loud: 0.95 });
      hiss(audio, 0, 0.09, "lowpass", 1500, 240, 0.85);
      break;
    case "paper": // slapped under the wiper
      hiss(audio, 0, 0.12, "bandpass", 1900, 700, 0.8, 0.8);
      tone(audio, { for: 0.09, hz: 210, to: 90, loud: 0.4 });
      break;
    case "rewind":
      tone(audio, { for: 0.85, hz: 1300, to: 260, type: "sawtooth", loud: 0.045, soft: 2400 });
      for (let i = 0; i < 9; i++) hiss(audio, i * 0.09, 0.05, "bandpass", 3200 - i * 220, 1200, 0.16, 3);
      break;
    case "siren": {
      stopSiren();
      const osc = audio.createOscillator();
      const swing = audio.createOscillator();
      const depth = audio.createGain();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.value = 760;
      swing.type = "square";
      swing.frequency.value = 0.9;
      depth.gain.value = 130;
      swing.connect(depth).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.11, audio.currentTime + 1.6);
      osc.connect(gain).connect(out);
      osc.start();
      swing.start();
      siren = {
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

/** The little car's motor: `effort` 0 idling, 1 flat out. Call it every frame; it starts itself. */
export function motor(effort: number) {
  const audio = ready();
  if (!audio || !out) return;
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
    filter.connect(gain).connect(out);
    engine = { gain, tones, filter };
  }
  const now = audio.currentTime;
  const hz = 34 + 62 * effort;
  engine.tones[0].frequency.setTargetAtTime(hz, now, 0.07);
  engine.tones[1].frequency.setTargetAtTime(hz * 0.5, now, 0.07);
  engine.filter.frequency.setTargetAtTime(190 + 520 * effort, now, 0.08);
  engine.gain.gain.setTargetAtTime(0.055 + 0.05 * effort, now, 0.1);
}

/** Stops whatever is still sounding: the siren and the motor. */
export function hush() {
  stopSiren();
  if (engine && context) engine.gain.gain.setTargetAtTime(0, context.currentTime, 0.08);
}

/** Everything steps back while somebody is talking to the goldfish. */
export function duck(on: boolean) {
  if (out && context) out.gain.setTargetAtTime(on ? 0.1 : LOUD, context.currentTime, 0.08);
  ducked = on;
}

export function setMuted(value: boolean) {
  muted = value;
  if (value) hush();
}

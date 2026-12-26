// The film's sound, made here from numbers: the product's own tones again, and a quiet bed of our own
// for the second file. No recording and no third-party audio is used anywhere.
import type { Tone } from "./script.ts";

export const RATE = 48000;
const db = (level: number) => 10 ** (level / 20);

/** The product's tones peak at 0.06 of full scale (-24 dB), set for a laptop in a room. The film raises them to this. */
export const TONES_PEAK_DB = -9;
/** The bed's mean level where nothing is played over it. */
export const BED_MEAN_DB = -30;
/** How much further the bed goes down under a tone or a voice. */
const DUCK_DB = -9;

const ATTACK = 0.008;

/** The envelope and the chirp are those of src/lib/client/blips.ts. */
export function productSound(tones: Tone[], total: number): Float32Array {
  const track = new Float32Array(Math.ceil(total * RATE));
  const peak = db(TONES_PEAK_DB);
  for (const tone of tones) {
    const n = Math.floor(tone.length * RATE);
    const from = Math.round(tone.t * RATE);
    let turn = 0;
    for (let i = 0; i < n && from + i < track.length; i++) {
      const t = i / RATE;
      turn += (tone.hz * 1.06 ** (t / tone.length)) / RATE;
      const wave = tone.type === "triangle" ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * turn)) : Math.sin(2 * Math.PI * turn);
      const level = t < ATTACK ? t / ATTACK : (0.0001 / 0.06) ** ((t - ATTACK) / (tone.length - ATTACK));
      track[from + i] += wave * level * peak;
    }
  }
  return track;
}

/** The same numbers at every build, so that a rebuild sounds the same. */
export function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** D major pentatonic: D E F# A B. No note of it clashes with another. */
const HZ = { D3: 146.83, E3: 164.81, A3: 220, B3: 246.94, D4: 293.66, E4: 329.63, Fs4: 369.99, A4: 440, B4: 493.88, D5: 587.33 };
type Note = keyof typeof HZ;
/** One low note held under four slow ones; eight seconds each. */
const BARS: [low: Note, high: Note[]][] = [
  ["D3", ["A3", "D4", "Fs4", "A4"]],
  ["B3", ["D4", "Fs4", "B4", "A4"]],
  ["E3", ["B3", "E4", "A4", "Fs4"]],
  ["A3", ["E4", "D4", "B4", "D5"]],
];
const BAR = 8;

/** Interleaved left and right. `over`: what is played over it (tones, a voice), mono, which it makes room for. */
export function bed(total: number, over: Float32Array[]): Float32Array {
  const length = Math.ceil(total * RATE);
  const sides = [new Float32Array(length), new Float32Array(length)];
  const random = dice(7);

  function play(at: number, hz: number, loud: number, attack: number, hold: number, release: number, pan: number) {
    const from = Math.round(at * RATE);
    const n = Math.round((attack + hold + release) * RATE);
    const gains = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
    for (let i = 0; i < n && from + i < length; i++) {
      const t = i / RATE;
      const rise = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
      const left = Math.max(0, t - attack - hold) / release;
      const fall = left > 0 ? 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, left)) : 1;
      const turn = 2 * Math.PI * hz * t;
      // Two strings a hair apart, and a little of the notes above, so it is not a bare test tone.
      const wave = 0.5 * Math.sin(turn * 0.9992) + 0.5 * Math.sin(turn * 1.0008) + 0.16 * Math.sin(2 * turn) + 0.05 * Math.sin(3 * turn);
      for (const side of [0, 1]) sides[side][from + i] += wave * rise * fall * loud * gains[side];
    }
  }
  for (let bar = 0; bar * BAR < total; bar++) {
    const [low, high] = BARS[bar % BARS.length];
    play(bar * BAR, HZ[low], 0.5, 2.2, 3.4, 4, 0);
    high.forEach((note, i) => {
      const late = random() * 0.25;
      play(bar * BAR + i * 2 + late, HZ[note], 0.55 + random() * 0.2, 0.7, 0.5, 3.2, (i % 2 ? 1 : -1) * 0.35);
    });
  }

  // To the level asked for, then down under what is played over it, then in and out at the two ends.
  let sum = 0;
  for (const side of sides) for (const v of side) sum += v * v;
  const gain = db(BED_MEAN_DB) / Math.sqrt(sum / (2 * length));
  const busy = loudness(over, length);
  const out = new Float32Array(length * 2);
  let duck = 0;
  for (let i = 0; i < length; i++) {
    const aim = busy[Math.min(length - 1, i + Math.round(0.12 * RATE))]; // a little before the sound it makes room for
    duck += (aim - duck) * (aim > duck ? 1 / (0.09 * RATE) : 1 / (0.7 * RATE));
    const t = i / RATE;
    const ends = Math.min(1, t / 2, (total - t) / 3.5);
    const level = gain * db(DUCK_DB * duck) * Math.max(0, ends);
    out[2 * i] = sides[0][i] * level;
    out[2 * i + 1] = sides[1][i] * level;
  }
  return out;
}

/** 1 where one of the tracks can be heard, 0 elsewhere; gaps between two syllables count as heard. */
function loudness(tracks: Float32Array[], length: number): Uint8Array {
  const busy = new Uint8Array(length);
  const step = Math.round(0.02 * RATE);
  const bridge = Math.round(0.3 * RATE);
  for (const track of tracks) {
    let until = -1;
    for (let from = 0; from < length; from += step) {
      let peak = 0;
      for (let i = from; i < Math.min(from + step, track.length); i++) peak = Math.max(peak, Math.abs(track[i]));
      if (peak > 0.01) until = from + step + bridge;
      if (from < until) busy.fill(1, from, Math.min(length, from + step));
    }
  }
  return busy;
}

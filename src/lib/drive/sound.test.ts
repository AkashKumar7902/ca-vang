import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

/** As much of a sound card as sound.ts touches: every value remembers where it was last sent. */
class Param {
  value = 0;
  target = 0;
  setValueAtTime(to: number) { this.value = this.target = to; }
  linearRampToValueAtTime(to: number) { this.target = to; }
  exponentialRampToValueAtTime(to: number) { this.target = to; }
  setTargetAtTime(to: number) { this.target = to; }
  cancelScheduledValues() {}
}
class Piece {
  gain = new Param();
  frequency = new Param();
  playbackRate = new Param();
  pan = new Param();
  Q = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  release = new Param();
  type = "";
  connect(to: unknown) { return to; }
  start() { started++; }
  stop() {}
}
let started = 0;
let cards: Card[] = [];
class Card {
  state = "running";
  currentTime = 1;
  sampleRate = 100;
  destination = {};
  gains: Piece[] = [];
  pans: Piece[] = [];
  constructor() { cards.push(this); }
  createGain() { const made = new Piece(); this.gains.push(made); return made; }
  createStereoPanner() { const made = new Piece(); this.pans.push(made); return made; }
  createOscillator() { return new Piece(); }
  createBiquadFilter() { return new Piece(); }
  createDynamicsCompressor() { return new Piece(); }
  createBufferSource() { return new Piece(); }
  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  resume = async () => void (this.state = "running");
  suspend = async () => void (this.state = "suspended");
}

let touched = false;
let page: EventTarget & { hidden: boolean };
let sound: typeof import("./sound");
/** The gain everything goes through is the first one made; the street's is the second. */
const out = () => cards[0].gains[0].gain;
const street = () => cards[0].gains[1].gain;

beforeEach(async () => {
  [touched, started, cards] = [false, 0, []];
  page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("AudioContext", Card);
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", { userActivation: { get hasBeenActive() { return touched; } } });
  vi.resetModules();
  sound = await import("./sound");
});
afterEach(() => vi.unstubAllGlobals());

describe("the first touch", () => {
  test("nothing is made before it, whatever is asked for", () => {
    sound.listen();
    sound.play("horn", "car", 0.5);
    sound.motor(1);
    sound.goBy(1);
    expect(cards).toHaveLength(0);
  });

  test("it wakes the sound, and the street comes up from silence", () => {
    sound.listen();
    touched = true;
    window.dispatchEvent(new Event("pointerdown"));
    expect(cards).toHaveLength(1);
    expect(street().value).toBe(0);
    sound.motor(0.5);
    expect(street().value).toBe(0);
    expect(street().target).toBe(1);
  });

  test("once nobody listens any more, a touch does nothing", () => {
    sound.listen()();
    touched = true;
    window.dispatchEvent(new Event("pointerdown"));
    expect(cards).toHaveLength(0);
  });
});

describe("the mute button", () => {
  test("a muted page never starts a sound", () => {
    touched = true;
    sound.setMuted(true);
    sound.play("whistle");
    sound.motor(1);
    expect(cards).toHaveLength(0);
  });

  test("it silences what is sounding and starts nothing new until it is pressed again", () => {
    touched = true;
    sound.motor(1);
    expect(out().value).toBeGreaterThan(0);
    sound.setMuted(true);
    expect(out().target).toBe(0);
    expect(street().target).toBe(0);
    const before = started;
    sound.play("screech");
    sound.motor(1);
    expect(started).toBe(before);
    sound.setMuted(false);
    sound.motor(1);
    expect(out().target).toBeGreaterThan(0);
    expect(street().target).toBe(1);
  });
});

test("a page that is put away falls silent and comes back", async () => {
  sound.listen();
  touched = true;
  sound.motor(1);
  page.hidden = true;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(cards[0].state).toBe("suspended");
  page.hidden = false;
  page.dispatchEvent(new Event("visibilitychange"));
  expect(cards[0].state).toBe("running");
});

test("a horn comes from the side it is on", () => {
  touched = true;
  sound.play("horn", "car", -0.7);
  expect(cards[0].pans.map((p) => p.pan.value)).toEqual([-0.7]);
});

test("the slower the clock, the duller the street", () => {
  const heard = [0, 0.12, 0.4, 0.6, 0.8, 1].map((slow) => sound.dull(slow));
  expect(heard).toEqual([...heard].sort((a, b) => a - b));
  expect(heard.at(-1)).toBeCloseTo(18000);
});

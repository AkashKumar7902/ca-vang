import { expect, test } from "vitest";
import { SpeechLoop, type Recognition } from "./speech-loop";
import { FakeClock } from "./test-kit";

function begin() {
  const clock = new FakeClock();
  const made: Recognition[] = [];
  const finals: string[] = [];
  const make = () => {
    const session = { start() {}, stop() {}, abort() {}, onspeechstart: null, onresult: null, onerror: null, onend: null } as unknown as Recognition;
    made.push(session);
    return session;
  };
  const loop = new SpeechLoop(make, { interim: () => {}, final: (t) => finals.push(t) }, clock);
  return { clock, made, finals, loop };
}
const said = (text: string, isFinal: boolean) => ({ resultIndex: 0, results: [{ isFinal, length: 1, 0: { transcript: text } }] });

test("restarts when the browser ends the session; a repeated final counts once", () => {
  const { clock, made, finals, loop } = begin();
  loop.start();
  made[0].onresult?.(said(" xin chào ", true));
  made[0].onresult?.(said(" xin chào ", true));
  made[0].onend?.();
  clock.advance(250);
  expect(made).toHaveLength(2);
  expect(finals).toEqual(["xin chào"]);
  expect(loop.getSnapshot()).toEqual({ listening: true, error: null, missed: false });
});

test("denied stops for good; network errors back off, then give up", () => {
  const denied = begin();
  denied.loop.start();
  denied.made[0].onerror?.({ error: "not-allowed" });
  denied.made[0].onend?.();
  denied.clock.advance(60_000);
  expect(denied.made).toHaveLength(1);
  expect(denied.loop.getSnapshot()).toEqual({ listening: false, error: "denied", missed: false });

  const { clock, made, loop } = begin();
  loop.start();
  for (let i = 0; i < 6; i += 1) {
    made[i].onerror?.({ error: "network" });
    made[i].onend?.();
    clock.advance(300);
    expect(made).toHaveLength(i + 1); // slower than a normal restart
    clock.advance(10_000);
  }
  expect(made).toHaveLength(6);
  expect(loop.getSnapshot()).toEqual({ listening: false, error: "network", missed: false });
});

test("stop resolves after the last words, even if the browser never says end", async () => {
  const { clock, made, finals, loop } = begin();
  loop.start();
  made[0].onresult?.(said("nước bay", false));
  const stopped = loop.stop();
  clock.advance(1_500);
  await stopped;
  expect(finals).toEqual(["nước bay"]);
  clock.advance(10_000);
  expect(made).toHaveLength(1);
});

const missed = ({ loop }: ReturnType<typeof begin>) => loop.getSnapshot().missed;

test("turned off without one word: missed, until the next start or a keystroke", () => {
  const b = begin();
  b.loop.start();
  b.made[0].onspeechstart?.();
  void b.loop.stop();
  expect(missed(b)).toBe(false); // the last words may still come
  b.made[0].onend?.();
  expect(b.loop.getSnapshot()).toEqual({ listening: false, error: null, missed: true });
  b.loop.start();
  expect(missed(b)).toBe(false);
  void b.loop.stop();
  b.made[1].onend?.();
  expect(missed(b)).toBe(true);
  b.loop.forget();
  expect(missed(b)).toBe(false);
});

test("the browser ends without words while the microphone stays on: missed after speech, not after silence", () => {
  const b = begin();
  b.loop.start();
  b.made[0].onerror?.({ error: "no-speech" });
  b.made[0].onend?.();
  expect(missed(b)).toBe(false);
  b.clock.advance(1_000);
  b.made[1].onspeechstart?.();
  b.made[1].onend?.();
  expect(b.loop.getSnapshot()).toEqual({ listening: true, error: null, missed: true });
  b.clock.advance(1_000);
  expect(missed(b)).toBe(true); // the browser's own restart is not a new turn
  b.made[2].onresult?.(said("nước", false));
  expect(missed(b)).toBe(false);
});

test("words were recognised: not missed, however the turn ends", () => {
  const b = begin();
  b.loop.start();
  b.made[0].onresult?.(said("nước bay hơi", true));
  b.made[0].onend?.();
  b.clock.advance(250);
  void b.loop.stop();
  b.made[1].onend?.();
  expect(missed(b)).toBe(false);

  const kept = begin(); // never finalised by the browser, kept by us
  kept.loop.start();
  kept.made[0].onspeechstart?.();
  kept.made[0].onresult?.(said("nước", false));
  void kept.loop.stop();
  kept.made[0].onend?.();
  expect(kept.finals).toEqual(["nước"]);
  expect(missed(kept)).toBe(false);
});

test("stopped between two browser sessions, or twice", () => {
  const b = begin();
  void b.loop.stop(); // never started
  expect(missed(b)).toBe(false);
  b.loop.start();
  b.made[0].onend?.();
  void b.loop.stop();
  expect(missed(b)).toBe(true);
  b.loop.forget();
  void b.loop.stop();
  expect(missed(b)).toBe(false);
});

test("a session that ends after the next press does not speak for that press", () => {
  const b = begin();
  b.loop.start();
  b.made[0].onspeechstart?.();
  void b.loop.stop();
  b.loop.start();
  b.made[0].onend?.();
  expect(missed(b)).toBe(false);
});

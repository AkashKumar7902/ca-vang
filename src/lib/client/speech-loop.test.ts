import { expect, test } from "vitest";
import { SpeechLoop, type Recognition } from "./speech-loop";
import { FakeClock } from "./test-kit";

function begin() {
  const clock = new FakeClock();
  const made: Recognition[] = [];
  const finals: string[] = [];
  const make = () => {
    const session = { start() {}, stop() {}, abort() {}, onresult: null, onerror: null, onend: null } as unknown as Recognition;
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
  expect(loop.getSnapshot()).toEqual({ listening: true, error: null });
});

test("denied stops for good; network errors back off, then give up", () => {
  const denied = begin();
  denied.loop.start();
  denied.made[0].onerror?.({ error: "not-allowed" });
  denied.made[0].onend?.();
  denied.clock.advance(60_000);
  expect(denied.made).toHaveLength(1);
  expect(denied.loop.getSnapshot()).toEqual({ listening: false, error: "denied" });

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
  expect(loop.getSnapshot()).toEqual({ listening: false, error: "network" });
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

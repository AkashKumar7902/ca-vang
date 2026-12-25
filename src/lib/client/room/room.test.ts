import { expect, test } from "vitest";
import type { RoomMember, RoomMessage } from "@/lib/types";
import { bench, claim, deaf, heard, lesson } from "../test-kit";
import { GuestCore } from "./guest-core";
import { HostCore } from "./host-core";

const teacher: RoomMember = { id: "t", name: "Cô Lan", role: "teacher" };
const an: RoomMember = { id: "a", name: "An", role: "student" };

function room() {
  const b = bench();
  const host = new HostCore(lesson, teacher, b.deps);
  const guest = new GuestCore(an, b.deps);
  const net = { lose: 0, says: 0 };
  const toHost = (msg: RoomMessage) => {
    if (msg.t === "say") {
      net.says += 1;
      if (net.lose-- > 0) return;
    }
    host.receive(msg);
  };
  host.begin(null, guest.receive);
  guest.begin(toHost);
  guest.hello();
  return { ...b, host, guest, net };
}

test("a guest's words go through the host to one call, and the reply comes back", async () => {
  const { host, guest, calls } = room();
  expect(guest.say("sớm quá", "typed")).toBe(false); // lobby
  host.startTeaching();
  expect(guest.say("nước bay hơi", "typed")).toBe(true);
  expect(calls[0].request.utterances[0]).toMatchObject({ speakerId: "a", speakerName: "An" });
  expect(guest.getSnapshot().unconfirmed).toEqual([]);
  await calls[0].answer(heard([claim("right")]));
  expect(guest.getSnapshot().state).toMatchObject({ mood: "curious", session: { claims: [{ verdict: "right" }] } });
});

test("room quiz: a successful audit withdraws a live claim, a failed one does not", async () => {
  for (const [audit, mark] of [[heard(), "unknown"], [deaf, "right"]] as const) {
    const { host, guest, calls } = room();
    host.startTeaching();
    guest.say("nước bay hơi", "typed");
    await calls[0].answer(heard([claim("right")]));
    const quiz = host.startQuiz();
    guest.say("còn mây nữa", "voice"); // while the audit runs
    await calls[1].answer(audit);
    await quiz;
    const state = guest.getSnapshot().state;
    expect(state?.quiz?.rows[0].mark).toBe(mark);
    expect(state?.session.claims).toHaveLength(mark === "right" ? 1 : 0);
    expect(state?.session.utterances).toHaveLength(2);
    expect(host.getSnapshot()).toMatchObject({ auditFailed: !audit.ok, waiting: 1 });
  }
});

test("lost words are sent again; repeats and strangers add nothing", () => {
  const { host, guest, net, clock } = room();
  host.startTeaching();
  net.lose = 1;
  guest.say("nước bay hơi", "voice");
  expect(guest.getSnapshot().unconfirmed).toHaveLength(1);
  clock.advance(2_000);
  expect(guest.getSnapshot().unconfirmed).toEqual([]);
  clock.advance(10_000);
  expect(net.says).toBe(2);
  const [utterance] = host.getSnapshot().state.session.utterances;
  host.receive({ t: "say", utterance });
  host.receive({ t: "say", utterance: { ...utterance, id: "x", speakerId: "stranger" } });
  expect(host.getSnapshot().state.session.utterances).toHaveLength(1);
});

test("a reloaded host outranks the old state and learns its guests again", () => {
  const { host, guest, deps, clock } = room();
  host.startTeaching();
  guest.say("nước bay hơi", "voice");
  const saved = host.save();
  host.stop();
  clock.advance(3_000);
  const again = new HostCore(lesson, teacher, deps);
  guest.begin(again.receive);
  again.begin(saved, guest.receive);
  expect(again.getSnapshot().state.members).toEqual([teacher, an]);
  expect(guest.getSnapshot().state).toMatchObject({ phase: "teaching", rev: again.getSnapshot().state.rev });
  expect(guest.getSnapshot().state?.session.utterances).toHaveLength(1);
});

test("older states are ignored", () => {
  const { host, guest } = room();
  const old = host.getSnapshot().state;
  host.startTeaching();
  guest.receive({ t: "state", state: old });
  expect(guest.getSnapshot().state?.phase).toBe("teaching");
});

test("a removed line stays away: a call still out is ignored, a repeat is refused, other words are heard", async () => {
  const { host, guest, calls, deps } = room();
  host.startTeaching();
  guest.say("đồ ngốc", "typed");
  guest.say("nước bay hơi", "typed"); // waits for the first call
  const [rude, good] = host.getSnapshot().state.session.utterances;
  host.removeLine(rude.id);
  expect(calls[1].request.utterances.map((u) => u.id)).toEqual([good.id]);
  await calls[0].answer(heard([{ ...claim("wrong"), utteranceId: rude.id }]));
  expect(host.getSnapshot().state.session.claims).toEqual([]);
  await calls[1].answer(heard([{ ...claim("right"), utteranceId: good.id }]));
  host.receive({ t: "say", utterance: rude });
  expect(guest.getSnapshot().state?.session).toMatchObject({ utterances: [{ id: good.id }], claims: [{ verdict: "right" }] });
  const again = new HostCore(lesson, teacher, deps);
  again.begin(host.save(), () => {});
  again.receive({ t: "hello", member: an });
  again.receive({ t: "say", utterance: rude });
  expect(again.getSnapshot().state.session.utterances).toHaveLength(1);
});

test("a pupil whose removed line was never confirmed stops sending it", () => {
  const { host, guest } = room();
  host.startTeaching();
  guest.begin(() => {}); // cut off from the teacher
  guest.say("đồ ngốc", "typed");
  const [utterance] = guest.getSnapshot().unconfirmed;
  const { state } = host.getSnapshot();
  guest.receive({ t: "state", state: { ...state, rev: state.rev + 1, removed: [utterance.id] } });
  expect(guest.getSnapshot().unconfirmed).toEqual([]);
});

test("the goldfish does not go on quoting the board as it was", async () => {
  const { host, guest, calls } = room();
  host.startTeaching();
  guest.say("đồ ngốc", "typed");
  await calls[0].answer({ ...heard(), reply: { mood: "curious", text: "«đồ ngốc». Rồi sao nữa bạn?", asksAbout: null } });
  host.removeLine(host.getSnapshot().state.session.utterances[0].id);
  expect(JSON.stringify(guest.getSnapshot().state)).not.toContain("ngốc");
});

test("every part of a long line goes with it", () => {
  const { host } = room();
  host.startTeaching();
  host.say("nước bay hơi lên trời ".repeat(100), "voice");
  const parts = host.getSnapshot().state.session.utterances;
  expect(parts.length).toBeGreaterThan(1);
  host.removeLine(parts[1].id);
  expect(host.getSnapshot().state.session.utterances).toEqual([]);
});

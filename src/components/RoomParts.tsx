"use client";
// What the teacher's and the pupils' room screens share.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Bowl, type PebbleTone } from "@/components/Bowl";
import type { NotebookLine } from "@/components/Notebook";
import { Bubble, ChalkLine, MicButton } from "@/components/TeachScreen";
import type { AgoraStatus, AgoraTransport } from "@/lib/client/room/agora";
import type { Pupil } from "@/lib/client/room/class-list";
import type { RoomTransport } from "@/lib/client/room/transport";
import { reaction } from "@/lib/client/reaction";
import type { Speech } from "@/lib/client/speech";
import { beliefs as beliefsOf } from "@/lib/engine/claims";
import { rt, type RoomStringKey } from "@/lib/i18n/room-strings";
import { t, type StringKey } from "@/lib/i18n/strings";
import type { Claim, Lang, Lesson, Mood, RoomMember, RoomState, RouteError } from "@/lib/types";

/** How this tab reaches the others: tabs of one browser, or Agora. */
export type RoomLink = { kind: "tabs"; transport: RoomTransport } | { kind: "agora"; transport: AgoraTransport };

const never = () => () => {};
const none = () => null;

/** Null while the room only links tabs: there are no voices to report on. */
export function useVoices(link: RoomLink): AgoraStatus | null {
  const status = link.kind === "agora" ? link.transport.status : null;
  return useSyncExternalStore<AgoraStatus | null>(status?.subscribe ?? never, status?.getSnapshot ?? none, status?.getSnapshot ?? none);
}

/** Always visible: how the room is connected, said only as far as it is true. */
export function NetStrip({
  lang,
  link,
  voices,
  joinError,
  children,
}: {
  lang: Lang;
  link: RoomLink;
  voices: AgoraStatus | null;
  joinError: string | null;
  children?: ReactNode;
}) {
  return (
    <div className="cv-room__net" role="status">
      {children}
      {link.kind === "agora" && voices ? (
        <AgoraLine lang={lang} transport={link.transport} status={voices} />
      ) : (
        <p>
          {t(lang, "room.tabs")}
        </p>
      )}
      {link.kind === "tabs" && joinError && <p>{rt(lang, "net.joinFailed", { why: joinError })}</p>}
    </div>
  );
}

// Written from docs/AGORA.md and the transport's own files; never run against Agora.
function AgoraLine({ lang, transport, status }: { lang: Lang; transport: AgoraTransport; status: AgoraStatus }) {
  const { messages, messagesError, voice, voiceError, mic, micError, playbackBlocked } = status;
  if (messages === "failed") {
    const why = messagesError?.message ?? "";
    const key: RoomStringKey =
      messagesError?.code === "same_member" ? "net.sameMember" : messagesError?.code === "connection_lost" ? "net.lost" : "net.joinFailed";
    return <p>{rt(lang, key, { why })}</p>;
  }
  const micProblem: RoomStringKey | null =
    mic !== "failed" || voice === "failed"
      ? null
      : micError?.code === "mic_blocked"
        ? "voice.mic.blocked"
        : micError?.code === "mic_missing"
          ? "voice.mic.missing"
          : "voice.mic.failed";
  const wanted = mic === "on" || mic === "starting";
  return (
    <>
      <p>
        {voice === "connected"
          ? t(lang, "room.agora")
          : voice === "failed"
            ? rt(lang, "voice.failed", { why: voiceError?.message ?? "" })
            : rt(lang, `voice.${voice}`)}{" "}
        {voice === "failed" && messages === "connected" && rt(lang, "voice.textOk")}
        {voice === "connected" && voiceError && rt(lang, "voice.oneLost")}{" "}
        {messages === "reconnecting" && rt(lang, "net.reconnecting")}
        {messagesError?.code === "send_failed" && rt(lang, "net.sendFailed")} {micProblem && rt(lang, micProblem)}
      </p>
      {voice === "connected" && (
        <button type="button" className="cv-btn cv-btn--small" aria-pressed={mic === "on"} onClick={() => void transport.setMic(!wanted)}>
          {rt(lang, mic === "on" ? "voice.mic.off" : mic === "starting" ? "voice.mic.starting" : "voice.mic.on")}
        </button>
      )}
      {playbackBlocked && (
        <button type="button" className="cv-btn cv-btn--small" onClick={() => transport.resumePlayback()}>
          {rt(lang, "voice.resume")}
        </button>
      )}
    </>
  );
}

/** Everything the goldfish shows, worked out from the room state the same way on every screen. */
export function fishView(lang: Lang, lesson: Lesson, state: RoomState, revealed: boolean) {
  const { quiz, session, phase } = state;
  const beliefs = beliefsOf(session);
  const known = beliefs.size;
  const total = lesson.keyPoints.length;
  const marking = phase === "quiz" && !quiz;
  const held = Boolean(quiz) && !revealed; // the pen is still marking: give nothing away

  let line: string;
  let mood: Mood = state.mood;
  if (marking) {
    line = t(lang, "quiz.marking");
    mood = "thinking";
  } else if (quiz) {
    const felt = reaction(quiz);
    line = t(lesson.lang, felt.key, { n: quiz.wrong });
    mood = felt.mood;
  } else if (state.lastReply) {
    line = state.lastReply.text;
  } else {
    const next = session.attempt > 1 ? lesson.keyPoints.find((k) => !beliefs.has(k.id)) : undefined;
    line = next ? t(lesson.lang, "fish.missing", { q: next.question }) : t(lesson.lang, "fish.greet");
  }

  if (held) mood = "thinking";

  const pebbles = lesson.keyPoints
    .filter((k) => beliefs.has(k.id))
    .map((k) => {
      const mark = held ? undefined : quiz?.rows.find((r) => r.pointId === k.id)?.mark;
      const tone: PebbleTone = mark === "right" || mark === "wrong" ? mark : "plain";
      return { id: k.id, tone };
    });
  // Newest words first: with a whole class teaching, the latest line must not be below the fold.
  // By the sentence that taught it, since a re-read gives all its claims the same time.
  const said = new Map(session.utterances.map((u, i) => [u.id, i]));
  const notebook: NotebookLine[] = [...beliefs.values()]
    .sort((a, b) => (said.get(b.utteranceId) ?? -1) - (said.get(a.utteranceId) ?? -1))
    .map((c) => ({ id: c.pointId, text: c.fishBelieves, by: c.speakerName }));
  const label = known === 0 ? t(lang, "teach.knows.0") : t(lang, "teach.knows", { n: known, total });
  return { beliefs, known, total, marking, held, line, mood, pebbles, notebook, label };
}

export type FishView = ReturnType<typeof fishView>;

/** Purple handwriting is the goldfish speaking; anything the app says about it (`problem`, marking) is plain text. */
export function RoomFish({ view, problem }: { view: FishView; problem?: ReactNode }) {
  return (
    <div className="cv-fishbox">
      <Bubble tone={problem || view.marking ? "problem" : "plain"} held={view.held}>{problem ?? view.line}</Bubble>
      <Bowl mood={view.mood} known={view.known} total={view.total} pebbles={view.pebbles} label={view.label} />
      <p className="cv-knows">{view.label}</p>
    </div>
  );
}

/** The chalkboard with everyone's words, newest at the bottom. */
export function RoomBoard({
  lang,
  state,
  talking,
  heard,
  extra,
  count,
  emptyText,
  children,
}: {
  lang: Lang;
  state: RoomState;
  /** Names of the people talking now. */
  talking: string[];
  /** My own unfinished sentence. */
  heard: string;
  /** My lines the teacher's tab has not confirmed, and how many. */
  extra?: ReactNode;
  count: number;
  emptyText: string;
  /** The tray with the microphone. */
  children: ReactNode;
}) {
  const { utterances, claims } = state.session;
  const chalk = useRef<HTMLDivElement>(null);
  const lines = utterances.length + count;
  useEffect(() => {
    // Only the board scrolls, never the page: on a phone the teacher may be reading further down.
    if (chalk.current) chalk.current.scrollTop = chalk.current.scrollHeight;
  }, [lines, heard]);
  return (
    <section className="cv-board" aria-label={rt(lang, "board.label")}>
      <div className="cv-chalk cv-hand" ref={chalk}>
        {lines === 0 && !heard && <p className="cv-chalk__empty">{emptyText}</p>}
        {utterances.map((u) => (
          <ChalkLine key={u.id} utterance={u} claims={claims} showName />
        ))}
        {extra}
        {heard && <p className="cv-chalk__line cv-chalk__line--heard">{heard}</p>}
      </div>
      <div className="cv-room__hints">
        <p className="cv-room__talking">
          {talking.length > 0 ? rt(lang, "board.talking", { names: talking.join(", ") }) : rt(lang, "board.quiet")}
        </p>
        {claims.length > 0 && <p className="cv-board__key">{t(lang, "teach.heard")}</p>}
      </div>
      {children}
    </section>
  );
}

/** Microphone and typing box. `onSend` answers false when the words were not taken. */
export function RoomTray({
  lang,
  lessonLang,
  speech,
  onSend,
  note,
  disabled,
  placeholder,
}: {
  lang: Lang;
  lessonLang: Lang;
  speech: Speech;
  onSend(text: string): boolean;
  note?: string;
  disabled?: boolean;
  /** Instead of "Or type your teaching here". */
  placeholder?: string;
}) {
  const [typed, setTyped] = useState("");
  const micProblem: StringKey | null = !speech.supported
    ? "teach.mic.unsupported"
    : speech.error === "denied" || speech.error === "no_mic"
      ? "teach.mic.denied"
      : speech.error
        ? "teach.mic.network"
        : null;

  function send(event: FormEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (text && !disabled && onSend(text)) setTyped("");
  }

  return (
    <div className="cv-tray">
      {speech.supported && !disabled && (
        <MicButton
          listening={speech.listening}
          onClick={() => (speech.listening ? void speech.stop() : speech.start())}
          label={t(lang, speech.listening ? "teach.mic.stop" : "teach.mic.start")}
        />
      )}
      <form className="cv-tray__type" onSubmit={send}>
        <label className="cv-sr" htmlFor="cv-typed">
          {placeholder ?? t(lang, "teach.type")}
        </label>
        <input
          id="cv-typed"
          className="cv-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={placeholder ?? t(lang, "teach.type")}
          autoComplete="off"
          lang={lessonLang}
        />
        <button type="submit" className="cv-btn cv-btn--small" disabled={disabled || !typed.trim()}>
          {t(lang, "teach.send")}
        </button>
      </form>
      {note && (
        <p className="cv-tray__note" role="alert">
          {note}
        </p>
      )}
      {micProblem && <p className="cv-tray__note">{t(lang, micProblem)}</p>}
    </div>
  );
}

/** Names behind ids, from both ways of knowing who talks: recognised words and, with Agora, the voice itself. */
export function talkingNames(members: RoomMember[], ...idLists: (string[] | undefined)[]): string[] {
  const ids = new Set(idLists.flatMap((list) => list ?? []));
  return members.filter((m) => ids.has(m.id)).map((m) => m.name);
}

/** One screen: the name on the class list, or "Number 12" when the class goes by roll numbers. */
export const pupilName = (lang: Lang, pupil: Pupil) => pupil.name ?? rt(lang, "one.number", { n: pupil.seat });

/** Why the goldfish did not hear the last words, or null. */
export function hearingProblem(error: RouteError | null): StringKey | null {
  if (!error) return null;
  if (error.code === "no_key") return "teach.deaf";
  if (error.code === "daily_cap") return "teach.cap";
  return error.code === "rate_limited" ? "teach.limit" : "teach.failed";
}

const NAMES_ON_PAPER = 6;

/** "Taught by" on the paper: everyone who said something. */
export function taughtBy(lang: Lang, state: RoomState): string {
  const names = [...new Map(state.session.utterances.map((u) => [u.speakerId, u.speakerName])).values()];
  const shown = names.slice(0, NAMES_ON_PAPER).join(", ");
  const more = names.length - NAMES_ON_PAPER;
  return more > 0 ? rt(lang, "quiz.more", { names: shown, n: more }) : shown;
}

/** One row per pupil: how many of the goldfish's beliefs came from their words. */
export function whoTaught(state: RoomState, beliefs: Map<string, Claim>) {
  const here = state.members.filter((m) => m.role === "student");
  const rows = new Map(here.map((m) => [m.id, { id: m.id, name: m.name, here: true, spoke: false, ideas: 0 }]));
  const teachers = new Set(state.members.filter((m) => m.role === "teacher").map((m) => m.id));
  for (const u of state.session.utterances) {
    if (teachers.has(u.speakerId)) continue;
    const row = rows.get(u.speakerId) ?? { id: u.speakerId, name: u.speakerName, here: false, spoke: true, ideas: 0 };
    rows.set(u.speakerId, { ...row, spoke: true });
  }
  for (const claim of beliefs.values()) {
    const row = rows.get(claim.speakerId);
    if (row) row.ideas += 1;
  }
  return [...rows.values()];
}

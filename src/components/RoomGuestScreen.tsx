"use client";
// A pupil's screen of a live room. Everything shown comes from the teacher's
// tab (room.state), except this pupil's own words on their way there.
import { useEffect, useState } from "react";
import { Bowl } from "@/components/Bowl";
import { Notebook } from "@/components/Notebook";
import { Paper } from "@/components/Paper";
import { useRevealed } from "@/components/reveal";
import {
  fishView,
  NetStrip,
  RoomBoard,
  RoomFish,
  roomPaper,
  RoomTray,
  talkingNames,
  useVoices,
  type RoomLink,
} from "@/components/RoomParts";
import { ChalkLine } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { useRoomGuest } from "@/lib/client/room/guest";
import type { RoomTransport } from "@/lib/client/room/transport";
import { useSpeech } from "@/lib/client/speech";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang, Lesson, RoomMember, Utterance } from "@/lib/types";

/** The guest hook sends a sentence four times, two seconds apart, then stops. */
const GAVE_UP_MS = 9_000;

/** How long a new arrival waits for the first state before the teacher is said to be away. */
const CONNECTING_MS = 2_000;

/** The hook keeps the last state when the teacher's tab closes, so listen for the goodbye here. */
function useTeacherGone(transport: RoomTransport, teacherId: string | undefined): boolean {
  const [goneId, setGoneId] = useState<string | null>(null);
  useEffect(() => {
    if (!teacherId) return;
    const offMessage = transport.onMessage((msg) => {
      if (msg.t === "bye" && msg.memberId === teacherId) setGoneId(teacherId);
      if (msg.t === "state") setGoneId(null);
    });
    const offPeers = transport.onPeers?.((ids) => setGoneId(ids.includes(teacherId) ? null : teacherId));
    return () => {
      offMessage();
      offPeers?.();
    };
  }, [transport, teacherId]);
  return goneId !== null && goneId === teacherId;
}

function UnsentLine({ lang, utterance }: { lang: Lang; utterance: Utterance }) {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLost(true), GAVE_UP_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="cv-room__unsent">
      <ChalkLine utterance={utterance} claims={[]} showName />
      <span>{rt(lang, lost ? "say.lost" : "say.sending")}</span>
    </div>
  );
}

export function RoomGuestScreen({ lesson, link, me }: { lesson: Lesson; link: RoomLink; me: RoomMember }) {
  const [lang] = useLang();
  const room = useRoomGuest(lesson.id, link.transport, me);
  const voices = useVoices(link);
  const [heard, setHeard] = useState("");
  const [refused, setRefused] = useState(false);
  const { state } = room;
  const revealed = useRevealed(state?.quiz);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), CONNECTING_MS);
    return () => clearTimeout(timer);
  }, []);
  const gone = useTeacherGone(link.transport, state?.members.find((m) => m.role === "teacher")?.id);

  function say(text: string, via: Utterance["via"]): boolean {
    const taken = room.say(text, via);
    setRefused(!taken);
    return taken;
  }
  const speech = useSpeech({
    lang: lesson.lang,
    onInterim: (text) => {
      setHeard(text);
      room.interim(text);
    },
    onFinal: (text) => void say(text, "voice"),
  });

  // The teacher has closed the talk: stop listening. The last words still get through while the paper is marked.
  const teaching = state?.phase === "teaching";
  const { stop, forget } = speech;
  useEffect(() => {
    if (!teaching) void stop().then(forget);
  }, [teaching, stop, forget]);

  const net = (
    <NetStrip lang={lang} link={link} voices={voices} joinError={room.joinError}>
      {gone && <p className="cv-room__alert">{rt(lang, "teacher.gone")}</p>}
    </NetStrip>
  );

  if (!state || state.phase === "lobby") {
    const pupils = state?.members.filter((m) => m.role === "student") ?? [];
    return (
      <div className="cv-page cv-room">
        <TopBar title={lesson.title} />
        {net}
        <main className="cv-room__lobby">
          <Bowl mood="idle" known={0} total={lesson.keyPoints.length} label={t(lang, "teach.knows.0")} />
          <h1>{state ? t(lang, "room.waiting") : rt(lang, room.joinError ? "net.unchecked" : waited ? "lobby.noTeacher" : "net.connecting")}</h1>
          {state && (
            <section className="cv-room__joined" aria-live="polite">
              <h2>{rt(lang, "lobby.count", { n: pupils.length })}</h2>
              <ul>
                {pupils.map((m) => (
                  <li key={m.id}>
                    {m.name}
                    {m.id === me.id && ` (${rt(lang, "lobby.you")})`}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      </div>
    );
  }

  const view = fishView(lang, lesson, state, revealed);

  if (state.quiz) {
    // A successful re-read replaces every claim, so one left from the talk means it did not run.
    const auditFailed = state.session.claims.some((c) => c.source === "live");
    return (
      <div className="cv-page cv-room">
        <TopBar title={lesson.title} />
        {net}
        <main className="cv-quiz">
          <Paper
            lang={lang}
            lesson={lesson}
            {...roomPaper(lang, state, state.quiz)}
            showWho
            crossedOut={state.session.crossedOut}
            addedLate={state.session.addedLate}
            note={auditFailed ? t(lang, "quiz.audit.failed") : undefined}
            revealed={revealed}
          />
          <div className="cv-quiz__side">
            <RoomFish view={view} />
            <p>{rt(lang, state.phase === "done" ? "done.line" : "quiz.waitTeacher")}</p>
            {refused && <p role="alert">{rt(lang, "say.closed")}</p>}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="cv-page cv-room cv-room--teach cv-room--guest">
      <TopBar title={lesson.title} />
      {net}
      <main className="cv-teach">
        <RoomBoard
          lang={lang}
          state={state}
          emptyText={t(lang, "teach.empty", { title: lesson.title })}
          talking={talkingNames(state.members, room.speakingIds, voices?.speakingIds)}
          heard={heard}
          missed={speech.missed && !view.marking}
          count={room.unconfirmed.length}
          extra={room.unconfirmed.map((u) => (
            <UnsentLine key={u.id} lang={lang} utterance={u} />
          ))}
        >
          <RoomTray
            lang={lang}
            lessonLang={lesson.lang}
            speech={speech}
            disabled={view.marking}
            onSend={(text) => say(text, "typed")}
            note={refused ? rt(lang, "say.closed") : undefined}
          />
        </RoomBoard>
        <aside className="cv-side">
          <RoomFish view={view} problem={state.mood === "deaf" && !view.marking ? rt(lang, "fish.deaf") : undefined} />
          <Notebook title={t(lang, "teach.notebook")} lines={view.notebook} emptyText={t(lang, "teach.notebook.empty")} newestFirst />
        </aside>
      </main>
    </div>
  );
}

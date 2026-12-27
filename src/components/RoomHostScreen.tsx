"use client";
// The teacher's screen of a live room: the only tab that calls the model.
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Notebook } from "@/components/Notebook";
import { Paper } from "@/components/Paper";
import { useRevealed } from "@/components/reveal";
import {
  fishView,
  hearingProblem,
  NetStrip,
  RoomBoard,
  RoomFish,
  roomPaper,
  RoomTray,
  talkingNames,
  TeacherOnly,
  useFishPaperVoice,
  useFishVoice,
  useVoices,
  whoTaught,
  type RoomLink,
} from "@/components/RoomParts";
import { TopBar } from "@/components/TopBar";
import { useSound } from "@/lib/client/blips";
import { useRoomHost } from "@/lib/client/room/host";
import { useSpeech } from "@/lib/client/speech";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang, Lesson, RoomMember } from "@/lib/types";

const never = () => () => {};

function PupilLink({ lang, lessonId }: { lang: Lang; lessonId: string }) {
  const origin = useSyncExternalStore(never, () => window.location.origin, () => "");
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const url = `${origin}/room/${encodeURIComponent(lessonId)}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("failed"); // plain-http pages have no clipboard
    }
  }

  return (
    <div className="cv-room__invite">
      <h2>{t(lang, "room.invite")}</h2>
      <p className="cv-room__url">{url}</p>
      <button type="button" className="cv-btn" onClick={copy}>
        {t(lang, copied === "yes" ? "make.copied" : "make.copy")}
      </button>
      {copied === "failed" && <p role="status">{rt(lang, "copy.failed")}</p>}
    </div>
  );
}

/** One-computer trial only: each link is a pupil of its own (…?as=, see RoomScreen.tsx). */
function TrialPupils({ lang, lessonId }: { lang: Lang; lessonId: string }) {
  return (
    <div className="cv-room__try">
      <p>{rt(lang, "trial.line")}</p>
      {(["a", "b"] as const).map((as, i) => (
        <a key={as} className="cv-btn" href={`/room/${encodeURIComponent(lessonId)}?as=${as}`} target="_blank" rel="noopener">
          {rt(lang, "trial.pupil", { n: i + 1 })}
        </a>
      ))}
    </div>
  );
}

export function RoomHostScreen({ lesson, link, me }: { lesson: Lesson; link: RoomLink; me: RoomMember }) {
  const [lang] = useLang();
  const room = useRoomHost(lesson, link.transport, me);
  const voices = useVoices(link);
  const sound = useSound();
  const [heard, setHeard] = useState("");
  const [closing, setClosing] = useState(false);
  const speech = useSpeech({
    lang: lesson.lang,
    onInterim: (text) => {
      setHeard(text);
      room.interim(text);
    },
    onFinal: (text) => room.say(text, "voice"),
  });
  const { state } = room;
  const { quiz, phase } = state;
  const revealed = useRevealed(quiz);
  const view = fishView(lang, lesson, state, revealed);

  // The goldfish's voice comes from this tab only: a class of phones blipping
  // together would be heard by every microphone. A reply restored after a
  // reload stays silent anyway, as the page has had no click yet.
  useFishVoice(state, lesson.lang);
  useFishPaperVoice(state, view, revealed, lesson.lang);

  async function startQuiz() {
    setClosing(true);
    await speech.stop(); // the last words arrive while stopping
    speech.forget();
    setHeard("");
    await room.startQuiz();
    setClosing(false);
  }

  const problem = hearingProblem(room.error);
  const net = <NetStrip lang={lang} link={link} voices={voices} joinError={room.joinError} />;
  const pupils = state.members.filter((m) => m.role === "student");

  if (phase === "lobby") {
    return (
      <div className="cv-page cv-room">
        <TopBar title={lesson.title} />
        {net}
        <main className="cv-room__lobby">
          <h1>{t(lang, "room.lead")}</h1>
          {/* The link would let nobody in from another device while the room only links tabs. */}
          {link.kind === "tabs" ? <TrialPupils lang={lang} lessonId={lesson.id} /> : <PupilLink lang={lang} lessonId={lesson.id} />}
          <section className="cv-room__joined" aria-live="polite">
            <h2>{pupils.length > 0 ? rt(lang, "lobby.count", { n: pupils.length }) : rt(lang, "lobby.none")}</h2>
            <ul>
              {pupils.map((m) => (
                <li key={m.id}>{m.name}</li>
              ))}
            </ul>
          </section>
          <button type="button" className="cv-btn cv-btn--go cv-btn--quiz" onClick={room.startTeaching}>
            {t(lang, "room.start")}
          </button>
        </main>
      </div>
    );
  }

  const rows = whoTaught(state, view.beliefs);
  if (quiz) {
    const left = quiz.total - quiz.right;
    const done = phase === "done";
    return (
      <div className="cv-page cv-room">
        <TopBar title={lesson.title} />
        {net}
        <main className="cv-quiz">
          <div className="cv-one__paper">
            <Paper
            sketch="quick"
              lang={lang}
              lesson={lesson}
              {...roomPaper(lang, state, quiz)}
              showWho
              crossedOut={state.session.crossedOut}
              addedLate={state.session.addedLate}
              note={room.auditFailed ? t(lang, "quiz.audit.failed") : undefined}
              revealed={revealed}
            />
            {revealed && (
              <TeacherOnly
                lang={lang}
                lesson={lesson}
                quiz={quiz}
                nameOf={(row) => row.speakerName ?? ""}
                silent={rows.filter((r) => !r.spoke).map((r) => r.name)}
              />
            )}
          </div>
          <div className="cv-quiz__side">
            <RoomFish view={view} />
            {revealed && (
              <div className="cv-actions">
                {done ? (
                  <>
                    <p>{rt(lang, "done.line")}</p>
                    <button type="button" className="cv-btn" onClick={room.reset}>
                      {t(lang, "teach.restart")}
                    </button>
                    <Link href="/" className="cv-btn">
                      {t(lang, "quiz.home")}
                    </Link>
                  </>
                ) : (
                  <>
                    {left > 0 && (
                      <button type="button" className="cv-btn cv-btn--go" onClick={room.teachAgain}>
                        {rt(lang, "again.fish")}
                      </button>
                    )}
                    <button type="button" className={`cv-btn ${left === 0 ? "cv-btn--go" : ""}`} onClick={room.finish}>
                      {t(lang, "quiz.done")}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  const busy = closing || view.marking;
  return (
    <div className="cv-page cv-room cv-room--teach cv-room--host">
      <TopBar title={lesson.title}>
        <button type="button" className="cv-btn cv-btn--small" aria-pressed={!sound.muted} onClick={sound.toggle}>
          {t(lang, sound.muted ? "teach.sound.on" : "teach.sound.off")}
        </button>
      </TopBar>
      {net}
      <main className="cv-teach">
        <RoomBoard
          lang={lang}
          state={state}
          emptyText={rt(lang, "board.empty")}
          talking={talkingNames(state.members, room.speakingIds, voices?.speakingIds)}
          heard={heard}
          missed={speech.missed && !busy}
          count={0}
          onRemove={busy ? undefined : room.removeLine}
        >
          <RoomTray
            lang={lang}
            lessonLang={lesson.lang}
            speech={speech}
            disabled={busy}
            onSend={(text) => {
              room.say(text, "typed");
              return true;
            }}
          />
        </RoomBoard>
        <aside className="cv-side">
          <RoomFish
            view={view}
            problem={
              problem && !busy ? (
                <>
                  {t(lang, problem)}{" "}
                  {room.waiting > 0 && (
                    <button type="button" className="cv-link" onClick={room.retry}>
                      {t(lang, "teach.retry")}
                    </button>
                  )}
                </>
              ) : undefined
            }
          />
          <Notebook title={t(lang, "teach.notebook")} lines={view.notebook} emptyText={t(lang, "teach.notebook.empty")} newestFirst />
          <section className="cv-room__who" aria-label={t(lang, "room.who")}>
            <h2>{t(lang, "room.who")}</h2>
            <p>
              {rows.length > 0
                ? rt(lang, "who.spoke", { n: rows.filter((r) => r.spoke).length, total: rows.length })
                : rt(lang, "who.nobody")}
            </p>
            <ul>
              {rows.map((r) => (
                <li key={r.id} className={r.spoke ? "" : "cv-room__silent"}>
                  <span>{r.name}</span>
                  <span>
                    {!r.spoke ? t(lang, "room.silent") : r.ideas > 0 ? rt(lang, "who.ideas", { n: r.ideas }) : rt(lang, "who.noIdea")}
                    {!r.here && `, ${rt(lang, "who.left")}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <button
            type="button"
            className="cv-btn cv-btn--go cv-btn--quiz"
            disabled={view.known === 0 || busy}
            onClick={() => void startQuiz()}
          >
            {t(lang, view.known === 0 ? "teach.quiz.wait" : "room.quiz")}
          </button>
        </aside>
      </main>
    </div>
  );
}

"use client";
// One computer at the front, no pupil devices. Built to be read from the back of
// a classroom: the board, the goldfish and the class list all fit one screen.
import { useState, type CSSProperties } from "react";
import { isSampleClass, RoomClassSetup } from "@/components/RoomClassSetup";
import { RoomOneResult } from "@/components/RoomOneResult";
import {
  fishView,
  hearingProblem,
  pupilName,
  RemovableLine,
  RoomFish,
  RoomTray,
  useFishPaperVoice,
  useFishVoice,
  useNewestInView,
} from "@/components/RoomParts";
import { RoomToBoard } from "@/components/RoomToBoard";
import { useRevealed } from "@/components/reveal";
import { ChalkLine, MissedLine } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { useSound } from "@/lib/client/blips";
import { pupilsOf, spokenIds, type ClassList } from "@/lib/client/room/class-list";
import { useBoardSave } from "@/lib/client/room/class-to-board";
import { useOneScreen } from "@/lib/client/room/one-screen";
import type { OneScreenCore, OneScreenSnapshot } from "@/lib/client/room/one-screen-core";
import { useSpeech } from "@/lib/client/speech";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lesson } from "@/lib/types";

export function RoomOneScreen({ lesson, teacherKey, choosePath }: { lesson: Lesson; teacherKey: string; choosePath: string }) {
  const [lang] = useLang();
  const [room, core] = useOneScreen(lesson);
  const { list, state } = room;
  const [saving, save] = useBoardSave(lesson, teacherKey, state.session);
  // Here, not in the result screen, so that going back to the paper does not hide the result again.
  const revealed = useRevealed(state.quiz);
  useFishPaperVoice(state, fishView(lang, lesson, state, revealed), revealed, lesson.lang);
  if (!list || state.phase === "lobby") {
    return <RoomClassSetup lesson={lesson} choosePath={choosePath} onStart={(given) => core.start(given)} />;
  }
  if (state.quiz) {
    const toBoard = <RoomToBoard lesson={lesson} teacherKey={teacherKey} list={list} state={state} saving={saving} onSave={save} />;
    return (
      <RoomOneResult lesson={lesson} list={list} room={room} core={core} revealed={revealed} toBoard={toBoard} onBoard={saving.is === "saved"} />
    );
  }
  return <Teaching lesson={lesson} list={list} room={room} core={core} />;
}

function Teaching({ lesson, list, room, core }: { lesson: Lesson; list: ClassList; room: OneScreenSnapshot; core: OneScreenCore }) {
  const [lang] = useLang();
  const sound = useSound();
  const [heard, setHeard] = useState("");
  const [closing, setClosing] = useState(false);
  const speech = useSpeech({
    lang: lesson.lang,
    onInterim: (text) => {
      setHeard(text);
      core.interim(text);
    },
    onFinal: (text) => void core.say(text, "voice"),
  });
  const { state, activeId } = room;
  const { utterances, claims } = state.session;
  const view = fishView(lang, lesson, state, false);
  const problem = hearingProblem(room.error);
  const busy = closing || view.marking;
  const pupils = pupilsOf(list);
  const byId = new Map(pupils.map((p) => [p.id, p]));
  const active = activeId ? byId.get(activeId) : undefined;
  const spoken = spokenIds(utterances);

  useFishVoice(state, lesson.lang);
  const chalk = useNewestInView(`${utterances.length} ${heard} ${room.missed ?? ""} ${speech.missed}`);

  async function startQuiz() {
    setClosing(true);
    await speech.stop(); // the last words arrive while stopping
    speech.forget();
    setHeard("");
    await core.startQuiz(); // the paper replaces this screen
  }

  function tap(id: string) {
    core.tap(id);
    // With the microphone off the teacher is about to type.
    if (!speech.listening) document.getElementById("cv-typed")?.focus();
  }

  return (
    <div className="cv-page cv-room cv-room--teach cv-one">
      <TopBar title={isSampleClass(list) ? `${lesson.title} · ${t(lang, "board.sample")}` : lesson.title}>
        <button type="button" className="cv-btn cv-btn--small" aria-pressed={!sound.muted} onClick={sound.toggle}>
          {t(lang, sound.muted ? "teach.sound.on" : "teach.sound.off")}
        </button>
      </TopBar>
      <main className="cv-one__main">
        <section className="cv-board" aria-label={rt(lang, "board.label")}>
          <h1 className="cv-one__now" data-asking={(!active && room.asking) || undefined} aria-live="polite">
            {active ? rt(lang, "one.now", { name: pupilName(lang, active) }) : rt(lang, "one.tap")}
          </h1>
          <div className="cv-chalk cv-hand" ref={chalk}>
            {utterances.length === 0 && !heard && !room.missed && !speech.missed && (
              <p className="cv-chalk__empty">{rt(lang, "one.empty", { title: lesson.title })}</p>
            )}
            {utterances.map((u, i) => {
              const by = i < (state.examined ?? 0) ? undefined : byId.get(u.speakerId);
              return (
                <div key={u.id} className="cv-one__said">
                  {by && <span className="cv-chalk__who">{pupilName(lang, by)}</span>}
                  <RemovableLine lang={lang} text={u.text} onRemove={busy ? undefined : () => core.removeLine(u.id)}>
                    <ChalkLine utterance={u} claims={claims} />
                  </RemovableLine>
                </div>
              );
            })}
            {heard && <p className="cv-chalk__line cv-chalk__line--heard">{heard}</p>}
            {speech.missed && !busy && <MissedLine lang={lang} />}
            {room.missed && !heard && <p className="cv-one__missed">{rt(lang, "one.missed", { text: room.missed })}</p>}
          </div>
          {claims.length > 0 && <p className="cv-board__key">{t(lang, "teach.heard")}</p>}
          <RoomTray
            lang={lang}
            lessonLang={lesson.lang}
            speech={speech}
            disabled={busy}
            onSend={(text) => core.say(text, "typed")}
            placeholder={rt(lang, "one.type")}
          />
        </section>

        <aside className="cv-side">
          <RoomFish
            view={view}
            problem={
              problem && !busy ? (
                <>
                  {t(lang, problem)}{" "}
                  {room.waiting > 0 && (
                    <button type="button" className="cv-link" onClick={core.retry}>
                      {t(lang, "teach.retry")}
                    </button>
                  )}
                </>
              ) : undefined
            }
          />
          <div className="cv-one__foot">
            <p className="cv-one__count">{rt(lang, "one.count", { n: spoken.size, total: pupils.length })}</p>
            <button type="button" className="cv-btn cv-btn--go cv-btn--quiz" disabled={view.known === 0 || busy} onClick={() => void startQuiz()}>
              {t(lang, view.known === 0 ? "teach.quiz.wait" : "room.quiz")}
            </button>
          </div>
        </aside>

        <ul
          className="cv-one__class"
          aria-label={rt(lang, "list.title")}
          data-asking={(!active && room.asking) || undefined}
          data-kind={list.kind}
          style={{ "--cols": columns(pupils.length) } as CSSProperties}
        >
          {pupils.map((p) => (
            <li key={p.id}>
              <button type="button" className="cv-chip" aria-pressed={p.id === activeId} disabled={busy} onClick={() => tap(p.id)}>
                <span data-long={(p.name?.length ?? 0) > 16 || undefined}>{p.name ?? p.seat}</span>
                {spoken.has(p.id) && (
                  <svg className="cv-chip__tick" viewBox="0 0 12 12" role="img" aria-label={rt(lang, "one.spoke")}>
                    <path d="M2 6.5 5 9.5 10 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                )}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

/** Four rows for a class of up to 52, five above that. */
function columns(pupils: number): number {
  return Math.max(8, Math.ceil(pupils / (pupils > 52 ? 5 : 4)));
}

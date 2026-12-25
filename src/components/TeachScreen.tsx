"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Bowl, type PebbleTone } from "@/components/Bowl";
import { Notebook } from "@/components/Notebook";
import { Paper, ParentCard } from "@/components/Paper";
import { useRevealed } from "@/components/reveal";
import { TopBar } from "@/components/TopBar";
import { playBlips, useSound } from "@/lib/client/blips";
import { useBowl } from "@/lib/client/bowl";
import { useTeachSession } from "@/lib/client/session";
import { useSpeech } from "@/lib/client/speech";
import { ownWords } from "@/lib/engine/ownWords";
import { t, type StringKey } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Claim, Lesson, Mood, Utterance } from "@/lib/types";

/** The child's words in chalk, with the part the goldfish wrote down underlined. */
export function ChalkLine({ utterance, claims, showName }: { utterance: Utterance; claims: Claim[]; showName?: boolean }) {
  let body: ReactNode = utterance.text;
  const quote = claims.find((c) => c.utteranceId === utterance.id)?.quote;
  if (quote) {
    const at = utterance.text.toLowerCase().indexOf(quote.toLowerCase());
    if (at >= 0) {
      body = (
        <>
          {utterance.text.slice(0, at)}
          <mark>{utterance.text.slice(at, at + quote.length)}</mark>
          {utterance.text.slice(at + quote.length)}
        </>
      );
    }
  }
  return (
    <p className="cv-chalk__line">
      {showName && <span className="cv-chalk__who">{utterance.speakerName}: </span>}
      {body}
    </p>
  );
}

export function MicButton({ listening, onClick, label }: { listening: boolean; onClick(): void; label: string }) {
  return (
    <button type="button" className={`cv-mic ${listening ? "cv-mic--on" : ""}`} aria-pressed={listening} onClick={onClick}>
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        {listening ? (
          <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
        ) : (
          <>
            <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span>{label}</span>
    </button>
  );
}

/** `held`: takes its place on the page but is neither seen nor read out yet. */
export function Bubble({ children, tone, held }: { children: ReactNode; tone?: "plain" | "problem"; held?: boolean }) {
  if (held) {
    return (
      <div className="cv-bubble cv-hand cv-bubble--held" aria-hidden="true">
        {children}
      </div>
    );
  }
  return (
    <div className={`cv-bubble cv-hand ${tone === "problem" ? "cv-bubble--problem" : ""}`} role="status" aria-live="polite">
      {children}
    </div>
  );
}

export function TeachScreen({ lesson, studentName }: { lesson: Lesson; studentName: string }) {
  const [lang] = useLang();
  const teach = useTeachSession(lesson, studentName);
  const [heard, setHeard] = useState("");
  const [typed, setTyped] = useState("");
  const sound = useSound();
  const bowl = useBowl();
  const speech = useSpeech({
    lang: lesson.lang,
    onInterim: (text) => {
      setHeard(text);
      teach.interim(text);
    },
    onFinal: (text) => teach.say(text, "voice"),
  });

  // The goldfish's voice: blips for each new thing it says, never for one restored from storage.
  const spoken = useRef(teach.lastReply);
  useEffect(() => {
    if (!teach.ready || teach.lastReply === spoken.current) return;
    spoken.current = teach.lastReply;
    if (teach.lastReply) playBlips(teach.lastReply.text, teach.lastReply.mood, lesson.lang);
  }, [teach.ready, teach.lastReply, lesson.lang]);

  const chalkEnd = useRef<HTMLDivElement>(null);
  const turns = teach.session.utterances.length;
  useEffect(() => {
    chalkEnd.current?.scrollIntoView({ block: "nearest" });
  }, [turns, heard]);

  const known = teach.beliefs.size;
  const total = lesson.keyPoints.length;
  const quiz = teach.quiz;
  const revealed = useRevealed(quiz);
  const marked = revealed ? quiz : null; // nothing beside the paper may tell the result before the pen does

  const pebbles = useMemo(
    () =>
      lesson.keyPoints
        .filter((k) => teach.beliefs.has(k.id))
        .map((k) => {
          const mark = marked?.rows.find((r) => r.pointId === k.id)?.mark;
          const tone: PebbleTone = mark === "right" ? "right" : mark === "wrong" ? "wrong" : "plain";
          return { id: k.id, tone };
        }),
    [lesson.keyPoints, teach.beliefs, marked],
  );
  const notebook = useMemo(
    () => [...teach.beliefs.values()].sort((a, b) => a.at - b.at).map((c) => ({ id: c.pointId, text: c.fishBelieves })),
    [teach.beliefs],
  );

  // What the goldfish says: its last model reply, or one of four fixed lines chosen by code.
  let line: string;
  let mood: Mood = teach.mood;
  if (teach.quizRunning) {
    line = t(lang, "quiz.marking");
    mood = "thinking";
  } else if (quiz) {
    line = t(lesson.lang, quiz.right === quiz.total ? "fish.allright" : "fish.someWrong");
    mood = quiz.right === quiz.total ? "delighted" : "confused";
  } else if (teach.lastReply) {
    line = teach.lastReply.text;
  } else if (teach.session.attempt > 1 && known < total) {
    const next = lesson.keyPoints.find((k) => !teach.beliefs.has(k.id));
    line = next ? t(lesson.lang, "fish.missing", { q: next.question }) : t(lesson.lang, "fish.greet");
  } else {
    line = t(lesson.lang, "fish.greet");
  }

  const problem: StringKey | null = teach.error
    ? teach.error.code === "no_key"
      ? "teach.deaf"
      : teach.error.code === "daily_cap"
        ? "teach.cap"
        : teach.error.code === "rate_limited"
          ? "teach.limit"
          : "teach.failed"
    : null;
  const micProblem: StringKey | null = !speech.supported
    ? "teach.mic.unsupported"
    : speech.error === "denied" || speech.error === "no_mic"
      ? "teach.mic.denied"
      : speech.error === "network" || speech.error === "unsupported"
        ? "teach.mic.network"
        : null;

  function send(event: FormEvent) {
    event.preventDefault();
    const text = typed.trim();
    if (!text) return;
    teach.say(text, "typed");
    setTyped("");
  }

  async function startQuiz() {
    await speech.stop(); // the last words arrive while stopping
    setHeard("");
    const result = await teach.startQuiz();
    bowl.remember(lesson, result);
    if (!lesson.sample) void teach.sendReport();
  }

  const held = Boolean(quiz) && !revealed;
  if (held) mood = "thinking";

  const label = known === 0 ? t(lang, "teach.knows.0") : t(lang, "teach.knows", { n: known, total });
  const fish = (
    <div className="cv-fishbox">
      <Bubble tone={problem ? "problem" : "plain"} held={held}>
        {problem ? (
          <>
            {t(lang, problem)}{" "}
            <button type="button" className="cv-link" onClick={teach.retry}>
              {t(lang, "teach.retry")}
            </button>
          </>
        ) : (
          line
        )}
      </Bubble>
      <Bowl mood={problem === "teach.deaf" && !held ? "deaf" : mood} known={known} total={total} pebbles={pebbles} label={label} />
      <p className="cv-knows">{label}</p>
    </div>
  );

  if (quiz) {
    const own = ownWords(lesson.sourceText, teach.session.utterances);
    const left = quiz.total - quiz.right;
    return (
      <div className="cv-page">
        <TopBar title={lesson.title} />
        <main className="cv-quiz">
          <Paper
            lang={lang}
            lesson={lesson}
            quiz={quiz}
            taughtBy={studentName}
            ownWords={own.label}
            note={teach.auditFailed ? t(lang, "quiz.audit.failed") : undefined}
            revealed={revealed}
          />
          <div className="cv-quiz__side">
            {fish}
            {revealed && (
              <>
                <div className="cv-actions">
                  {left > 0 && (
                    <button type="button" className="cv-btn cv-btn--go" onClick={teach.teachAgain}>
                      {t(lang, "quiz.again", { n: left })}
                    </button>
                  )}
                  <Link href="/" className="cv-btn">
                    {t(lang, "quiz.home")}
                  </Link>
                </div>
                <ParentCard lang={lang} lesson={lesson} quiz={quiz} childName={studentName} />
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="cv-page cv-page--fit">
      <TopBar title={lesson.title}>
        <button type="button" className="cv-btn cv-btn--small" aria-pressed={!sound.muted} onClick={sound.toggle}>
          {t(lang, sound.muted ? "teach.sound.on" : "teach.sound.off")}
        </button>
      </TopBar>
      <main className="cv-teach">
        <section className="cv-board" aria-label={t(lang, "teach.you")}>
          <div className="cv-chalk cv-hand">
            {turns === 0 && !heard && <p className="cv-chalk__empty">{t(lang, "teach.empty", { title: lesson.title })}</p>}
            {teach.session.utterances.map((u) => (
              <ChalkLine key={u.id} utterance={u} claims={teach.session.claims} />
            ))}
            {heard && <p className="cv-chalk__line cv-chalk__line--heard">{heard}</p>}
            <div ref={chalkEnd} />
          </div>
          {teach.session.claims.length > 0 && <p className="cv-board__key">{t(lang, "teach.heard")}</p>}
          {lesson.sourceText && (
            <details className="cv-book">
              <summary>{t(lang, "teach.book")}</summary>
              <p>{lesson.sourceText}</p>
              <p className="cv-book__note">{t(lang, "teach.book.note")}</p>
            </details>
          )}
          <div className="cv-tray">
            {speech.supported && (
              <MicButton
                listening={speech.listening}
                onClick={() => (speech.listening ? void speech.stop() : speech.start())}
                label={t(lang, speech.listening ? "teach.mic.stop" : "teach.mic.start")}
              />
            )}
            <form className="cv-tray__type" onSubmit={send}>
              <label className="cv-sr" htmlFor="cv-typed">
                {t(lang, "teach.type")}
              </label>
              <input
                id="cv-typed"
                className="cv-input"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={t(lang, "teach.type")}
                autoComplete="off"
                lang={lesson.lang}
              />
              <button type="submit" className="cv-btn cv-btn--small" disabled={!typed.trim()}>
                {t(lang, "teach.send")}
              </button>
            </form>
            {micProblem && <p className="cv-tray__note">{t(lang, micProblem)}</p>}
          </div>
        </section>
        <aside className="cv-side">
          {fish}
          <Notebook title={t(lang, "teach.notebook")} lines={notebook} emptyText={t(lang, "teach.notebook.empty")} />
          <button type="button" className="cv-btn cv-btn--quiz" disabled={known === 0 || teach.quizRunning} onClick={startQuiz}>
            {t(lang, known === 0 ? "teach.quiz.wait" : "teach.quiz")}
          </button>
        </aside>
      </main>
    </div>
  );
}

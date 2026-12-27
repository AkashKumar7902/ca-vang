"use client";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Bowl, type PebbleTone } from "@/components/Bowl";
import { Notebook } from "@/components/Notebook";
import { Paper, ParentCard } from "@/components/Paper";
import { useRevealed } from "@/components/reveal";
import { TopBar } from "@/components/TopBar";
import { playBlips, useSound } from "@/lib/client/blips";
import { useBowl } from "@/lib/client/bowl";
import { THINKS_AFTER_MS, useLasting } from "@/lib/client/lasting";
import { useModelOut } from "@/lib/client/model-out";
import { usePaperVoice } from "@/lib/client/paper-voice";
import { reaction } from "@/lib/client/reaction";
import { recordedDay, type Recording } from "@/lib/client/replay";
import { useRecordedTeaching, useTeachSession } from "@/lib/client/session";
import { useSpeech } from "@/lib/client/speech";
import { ownWords } from "@/lib/engine/ownWords";
import { quoteSpan } from "@/lib/engine/text";
import { t, type StringKey } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import { recordedLessonFor } from "@/lib/samples/recorded";
import { tryOuts } from "@/lib/samples/tryout";
import type { Claim, Lang, Lesson, Mood, Utterance } from "@/lib/types";

/** The child's words in chalk, with every part the goldfish wrote down underlined. */
export function ChalkLine({ utterance, claims, showName }: { utterance: Utterance; claims: Claim[]; showName?: boolean }) {
  const { text } = utterance;
  // One sentence can teach several ideas, and their quotes can overlap.
  const spans = claims
    .filter((c) => c.utteranceId === utterance.id)
    .map((c) => quoteSpan(c.quote, text))
    .filter((span) => span !== null)
    .sort((a, b) => a.start - b.start);
  const body: ReactNode[] = [];
  let done = 0;
  for (const { start, end } of spans) {
    if (end <= done) continue;
    const from = Math.max(start, done);
    body.push(text.slice(done, from), <mark key={from}>{text.slice(from, end)}</mark>);
    done = end;
  }
  body.push(text.slice(done));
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

/** In place of the words, when the microphone gave none. The box to type in is under the board. */
export function MissedLine({ lang }: { lang: Lang }) {
  return (
    <p className="cv-chalk__missed" role="status">
      {t(lang, "teach.mic.missed")}
    </p>
  );
}

/**
 * `held`: takes its place on the page but is neither seen nor read out yet.
 * `thought`: shown in place of what the goldfish said last, which keeps its place, so nothing on the page moves.
 */
export function Bubble({ children, tone, held, thought }: { children: ReactNode; tone?: "plain" | "problem"; held?: boolean; thought?: string }) {
  if (held) {
    return (
      <div className="cv-bubble cv-hand cv-bubble--held" aria-hidden="true">
        {children}
      </div>
    );
  }
  return (
    <>
      {thought && (
        <p className="cv-thought cv-hand" role="status">
          {thought}
        </p>
      )}
      <div className={`cv-bubble cv-hand ${tone === "problem" ? "cv-bubble--problem" : ""}`} role="status" aria-live="polite">
        {children}
      </div>
    </>
  );
}

/** Sentences to tap instead of typing. A tap says the sentence exactly as if it had been typed. */
function TryTray({ sentences, used, onSay }: { sentences: string[]; used: Set<string>; onSay(text: string): void }) {
  const [lang] = useLang();
  const row = useRef<HTMLUListElement>(null);
  const next = sentences.findIndex((text) => !used.has(text));
  useEffect(() => {
    // On a phone the slips are one sliding row: bring the next one in.
    const slip = row.current?.children[next];
    if (next > 0 && slip instanceof HTMLElement) row.current?.scrollTo({ left: slip.offsetLeft - 10, behavior: "smooth" });
  }, [next]);
  return (
    <div className="cv-try" role="group" aria-labelledby="cv-try-label">
      <p className="cv-try__label">
        <b id="cv-try-label">{t(lang, "try.label")}</b>
      </p>
      <ul className="cv-try__row" ref={row}>
        {sentences.map((text) => (
          <li key={text}>
            <button type="button" className="cv-try__chip" disabled={used.has(text)} onClick={() => onSay(text)}>
              {text}
              {used.has(text) && <span className="cv-sr"> ({t(lang, "try.used")})</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** With a `recording`, the screen plays that session back and nothing is sent. */
export function TeachScreen({
  lesson,
  studentName,
  recording,
}: {
  lesson: Lesson;
  studentName: string;
  recording?: Recording;
}) {
  const [lang] = useLang();
  const teach = useTeachSession(lesson, studentName, recording);
  const allSaid = useRecordedTeaching(teach, recording);
  const modelOut = useModelOut(lesson.sample && !recording);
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
  // Both change the board's height: a longer notebook above it on a phone, and coming back from the paper.
  const wrote = teach.session.claims;
  const onPaper = teach.quiz !== null;
  useEffect(() => {
    chalkEnd.current?.scrollIntoView({ block: "nearest" });
  }, [turns, heard, wrote, onPaper, speech.missed]);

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

  // What the goldfish says: its answer to the last sentence (engine/reply.ts), or a fixed line. No model writes either.
  let line: string;
  let mood: Mood = teach.mood;
  if (teach.quizRunning) {
    line = t(lang, "quiz.marking");
    mood = "thinking";
  } else if (quiz) {
    const felt = reaction(quiz, teach.session);
    // Whoever watches a recording taught nothing, so it is not thanked or asked to look again.
    line = t(lesson.lang, recording ? "fish.recorded" : felt.key, { n: quiz.wrong });
    mood = felt.mood;
  } else if (teach.lastReply) {
    line = teach.lastReply.text;
  } else if (teach.session.attempt > 1) {
    // Never taught comes first, then what was marked wrong.
    const untaught = lesson.keyPoints.find((k) => !teach.beliefs.has(k.id));
    const next = untaught ?? lesson.keyPoints.find((k) => teach.beliefs.get(k.id)?.verdict === "wrong");
    line = next
      ? t(lesson.lang, untaught ? "fish.missing" : "fish.fix", { q: next.question })
      : t(lesson.lang, "fish.greet");
  } else {
    line = t(lesson.lang, "fish.greet");
  }

  usePaperVoice({ ready: teach.ready, marked: onPaper, shown: revealed, line, mood, lang: lesson.lang });

  // On a marked paper the note under it says what failed. Before the first sentence, health already tells.
  const failure = quiz ? null : (teach.error?.code ?? (turns === 0 ? modelOut : null));
  const problem: StringKey | null = failure
    ? failure === "no_key"
      ? "teach.deaf"
      : failure === "daily_cap"
        ? "teach.cap"
        : failure === "rate_limited"
          ? "teach.limit"
          : "teach.failed"
    : null;
  const unreachable = failure === "no_key" || failure === "daily_cap";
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
    speech.forget();
    setHeard("");
    const result = await teach.startQuiz();
    if (recording) return; // nobody taught this visitor's own goldfish
    bowl.remember(lesson, result);
    if (!lesson.sample) void teach.sendReport();
  }

  const thinks = useLasting(teach.mood === "thinking" && !teach.quizRunning && !quiz, THINKS_AFTER_MS, line);
  const held = Boolean(quiz) && !revealed;
  if (held) mood = "thinking";

  const label = known === 0 ? t(lang, "teach.knows.0") : t(lang, "teach.knows", { n: known, total });
  const fish = (
    <div className="cv-fishbox">
      <Bubble tone={problem ? "problem" : "plain"} held={held} thought={thinks ? t(lesson.lang, "fish.thinks") : undefined}>
        {problem ? (
          <>
            {t(lang, problem)}{" "}
            {teach.waiting > 0 && (
              <button type="button" className="cv-link" onClick={teach.retry}>
                {t(lang, "teach.retry")}
              </button>
            )}
            {unreachable && (
              <Link href={`/teach/${recordedLessonFor(lesson)}?recorded=1`} className="cv-btn cv-btn--go cv-btn--small cv-bubble__go">
                {t(lang, "recorded.watch")}
              </Link>
            )}
          </>
        ) : (
          line
        )}
      </Bubble>
      <Bowl mood={problem === "teach.deaf" && !held ? "deaf" : mood} known={known} total={total} pebbles={pebbles} label={label} />
      <p className="cv-knows">{label}</p>
    </div>
  );

  const banner = recording && (
    <p className="cv-recorded" role="note">
      {t(lang, "recorded.banner", { date: recordedDay(recording, lang) })}
    </p>
  );

  if (quiz) {
    const own = ownWords(lesson.sourceText, teach.session.utterances);
    const left = quiz.total - quiz.right;
    return (
      <div className="cv-page">
        <TopBar title={lesson.title} />
        {banner}
        <main className="cv-quiz">
          <Paper
            sketch="quick"
            lang={lang}
            lesson={lesson}
            quiz={quiz}
            taughtBy={studentName}
            ownWords={own.label}
            because={recording && t(lang, "recorded.because")}
            crossedOut={teach.session.crossedOut}
            addedLate={teach.session.addedLate}
            note={teach.auditFailed ? t(lang, "quiz.audit.failed") : undefined}
            revealed={revealed}
          />
          <div className="cv-quiz__side">
            {fish}
            {revealed && (
              <>
                <div className="cv-actions">
                  {recording && (
                    <button type="button" className="cv-btn cv-btn--go" onClick={teach.reset}>
                      {t(lang, "recorded.again")}
                    </button>
                  )}
                  {!recording && left > 0 && (
                    <button type="button" className="cv-btn cv-btn--go" onClick={teach.teachAgain}>
                      {t(lang, "quiz.again")}
                    </button>
                  )}
                  <Link href="/" className="cv-btn">
                    {t(lang, "quiz.home")}
                  </Link>
                </div>
                {/* The pupil of a recording is made up: there is no parent to tell. */}
                {!recording && <ParentCard lang={lang} lesson={lesson} quiz={quiz} childName={studentName} />}
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  const sentences = tryOuts(lesson).map((s) => s.text);
  const used = new Set(teach.session.utterances.map((u) => u.text));
  const allTried = sentences.length > 0 && sentences.every((text) => used.has(text)); // the quiz is the one thing left
  const stillPlaying = recording !== undefined && !allSaid && !teach.quizRunning;

  return (
    <div className="cv-page cv-page--fit">
      <TopBar title={lesson.title}>
        <button
          type="button"
          className="cv-btn cv-btn--small cv-btn--icon"
          aria-label={t(lang, sound.muted ? "teach.sound.on" : "teach.sound.off")}
          title={t(lang, sound.muted ? "teach.sound.on" : "teach.sound.off")}
          onClick={sound.toggle}
        >
          <Icon name={sound.muted ? "soundOff" : "soundOn"} />
        </button>
      </TopBar>
      {banner}
      <main className="cv-teach">
        <section className="cv-board" aria-label={t(lang, "teach.you")}>
          <div className="cv-chalk cv-hand">
            {turns === 0 && !heard && !speech.missed && <p className="cv-chalk__empty">{t(lang, "teach.empty", { title: lesson.title })}</p>}
            {teach.session.utterances.map((u) => (
              <ChalkLine key={u.id} utterance={u} claims={teach.session.claims} />
            ))}
            {heard && <p className="cv-chalk__line cv-chalk__line--heard">{heard}</p>}
            {speech.missed && <MissedLine lang={lang} />}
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
          {!recording && !(allTried && teach.session.attempt > 1) && sentences.length > 0 && (
            <TryTray
              sentences={sentences}
              used={used}
              onSay={(text) => {
                speech.forget();
                teach.say(text, "typed");
              }}
            />
          )}
          <div className="cv-tray">
            {speech.supported && !recording && (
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
                onChange={(e) => {
                  setTyped(e.target.value);
                  speech.forget();
                }}
                placeholder={recording ? "" : t(lang, "teach.type")}
                autoComplete="off"
                lang={lesson.lang}
                disabled={Boolean(recording)}
                aria-describedby={recording ? "cv-typing-off" : undefined}
              />
              <button type="submit" className="cv-btn cv-btn--small" disabled={!typed.trim()}>
                {t(lang, "teach.send")}
              </button>
            </form>
            {recording && (
              <p className="cv-tray__note" id="cv-typing-off">
                {t(lang, "recorded.typing")}
              </p>
            )}
            {micProblem && !recording && <p className="cv-tray__note">{t(lang, micProblem)}</p>}
            {/* Said where the microphone is pressed, because it is a child's voice. */}
            {speech.supported && !recording && !micProblem && <p className="cv-tray__note">{t(lang, "teach.mic.privacy")}</p>}
          </div>
        </section>
        <aside className="cv-side">
          {fish}
          <Notebook title={t(lang, "teach.notebook")} lines={notebook} emptyText="" picture={teach.session.claims.at(-1)?.quote} />
          <button
            type="button"
            className={`cv-btn cv-btn--quiz ${allTried || allSaid ? "cv-btn--go" : ""}`}
            disabled={known === 0 || teach.quizRunning || stillPlaying}
            onClick={startQuiz}
          >
            {t(lang, stillPlaying ? "recorded.wait" : known === 0 ? "teach.quiz.wait" : "teach.quiz")}
          </button>
        </aside>
      </main>
    </div>
  );
}

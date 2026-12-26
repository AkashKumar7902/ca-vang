"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Bowl } from "@/components/Bowl";
import { Paper } from "@/components/Paper";
import { useRevealed } from "@/components/reveal";
import { Bubble } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { NAME_KEY } from "@/components/TeachGate";
import { useBowl } from "@/lib/client/bowl";
import { clearIfMarked } from "@/lib/client/session";
import { readStored } from "@/lib/client/storage";
import { BRAND } from "@/lib/brand";
import { canHear, readSentence } from "@/lib/dare/ask";
import { carry } from "@/lib/dare/carry";
import { DARE } from "@/lib/dare/config";
import { dare, dareTitle, markedLine, MAX_DARE_CHARS, nothingLine, wroteLine, type Outcome } from "@/lib/dare/dare";
import { recordedDare } from "@/lib/dare/recorded";
import { markWord, t, type StringKey } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import { SAMPLE_LESSONS, sampleLesson } from "@/lib/samples/lessons";
import type { Memory, MemoryState, RouteError } from "@/lib/types";

const STATE_WORD: Record<MemoryState, StringKey> = {
  bright: "home.bowl.bright",
  fading: "home.bowl.fading",
  forgotten: "home.bowl.forgotten",
};

/** What the goldfish still remembers, days later: the reason to come back and teach again. */
function Remembered() {
  const [lang] = useLang();
  const bowl = useBowl();
  const days = bowl.timeShiftDays;
  const shiftKey: StringKey = days === 0 ? "home.bowl.shift.today" : days === 1 ? "home.bowl.shift.one" : "home.bowl.shift";
  const byLesson = new Map<string, Memory[]>();
  for (const m of bowl.memories) byLesson.set(m.lessonId, [...(byLesson.get(m.lessonId) ?? []), m]);

  return (
    <section className="cv-home__section" aria-labelledby="cv-remembered">
      <h2 id="cv-remembered" className="cv-home__h2">
        {t(lang, "home.bowl")}
      </h2>
      {bowl.memories.length === 0 ? (
        <p className="cv-home__quiet">{t(lang, "home.bowl.empty")}</p>
      ) : (
        <>
          {[...byLesson].map(([lessonId, memories]) => {
            const due = memories.some((m) => bowl.stateOf(m) !== "bright");
            return (
              <div key={lessonId} className="cv-mem">
                <p className="cv-mem__title">{sampleLesson(lessonId)?.title ?? lessonId}</p>
                <ul className="cv-mem__list">
                  {memories.map((m) => {
                    const state = bowl.stateOf(m);
                    return (
                      <li key={m.pointId} className={`cv-mem__item cv-mem__item--${state}`}>
                        <span className="cv-mem__dot" aria-hidden="true" />
                        {m.label} <small>{t(lang, STATE_WORD[state])}</small>
                      </li>
                    );
                  })}
                </ul>
                {due && (
                  <Link href={`/teach/${lessonId}`} className="cv-btn cv-btn--small">
                    {t(lang, "home.bowl.again")}
                  </Link>
                )}
              </div>
            );
          })}
          <label className="cv-shift">
            <span>{t(lang, shiftKey, { n: days })}</span>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={bowl.timeShiftDays}
              onChange={(e) => bowl.setTimeShiftDays(Number(e.target.value))}
            />
          </label>
        </>
      )}
    </section>
  );
}

/** The goldfish on the first screen: what it says and the water in its bowl fit what it still remembers. */
function HeroFish() {
  const [lang] = useLang();
  const bowl = useBowl();
  const forgotten = bowl.due.filter((m) => bowl.stateOf(m) === "forgotten");
  const lessonId = forgotten[0]?.lessonId;
  const known = bowl.memories.length - forgotten.length;
  const line = lessonId
    ? t(lang, "fish.forgot", {
        title: sampleLesson(lessonId)?.title ?? lessonId,
        n: forgotten.filter((m) => m.lessonId === lessonId).length,
      })
    : known > 0
      ? t(lang, "fish.remembers", { n: known })
      : t(lang, "fish.greet");
  return (
    <div className="cv-fishbox cv-hero__fish">
      <Bubble>{line}</Bubble>
      <Bowl mood={lessonId ? "sleepy" : "curious"} known={known} total={Math.max(6, bowl.memories.length)} label={bowl.memories.length > 0 ? line : t(lang, "teach.knows.0")} />
    </div>
  );
}

type Marked = Extract<Outcome, { kind: "paper" }>;

/** The goldfish says it has written the sentence down before the paper comes. */
const WROTE_MS = 700;
/** A recorded answer takes a moment, as a live one does. */
const RECORDED_MS = 1_100;
/** Seconds the answer stands alone on the paper, long enough to be read before it is marked. */
const PEN_WAIT = 0.8;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const DEAF: Partial<Record<RouteError["code"], StringKey>> = { no_key: "teach.deaf", daily_cap: "teach.cap", rate_limited: "teach.limit" };

/** Each sentence in a span of its own, so that a line breaks between two of them first. */
const sentences = (text: string) =>
  text.split(/(?<=\.) /).map((sentence) => (
    <Fragment key={sentence}>
      <span>{sentence}</span>{" "}
    </Fragment>
  ));

const toEnd = (input: HTMLInputElement) => input.setSelectionRange(input.value.length, input.value.length);

/**
 * The first thing a visitor does: one sentence to the goldfish, and the paper it writes with it.
 * What is asked, and whether this is here at all, is set in lib/dare/config.ts.
 */
function Dare({ title, startTry, first }: { title: StringKey; startTry(): void; first: string }) {
  const [lang] = useLang();
  const router = useRouter();
  const ask = DARE.asks[lang];
  /** Null: the opening words of the page's language. */
  const [typed, setTyped] = useState<string | null>(null);
  /** False once the server says it cannot read a new sentence: the chips then play what was recorded. */
  const [hears, setHears] = useState(true);
  const [reading, setReading] = useState<"no" | "once" | "again">("no");
  /** In place of the question, after a sentence that taught nothing or was not heard. */
  const [line, setLine] = useState<Extract<Outcome, { kind: "nothing" }> | { kind: "problem"; says: StringKey } | null>(null);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [handedIn, setHandedIn] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const fish = useRef<HTMLDivElement>(null);
  const quiz = marked && handedIn ? marked.quiz : null;
  const revealed = useRevealed(quiz, PEN_WAIT);
  const busy = reading !== "no";
  const value = typed ?? ask.opens;

  useEffect(() => {
    let live = true;
    void canHear().then((yes) => live && setHears(yes));
    return () => {
      live = false;
    };
  }, []);

  // The caret waits behind the opening words. Not on a phone, where it would bring up the keyboard.
  useEffect(() => {
    if (!field.current || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    field.current.focus({ preventScroll: true });
    toEnd(field.current);
  }, [lang, hears]);

  useEffect(() => {
    if (!marked) return;
    const timer = setTimeout(() => setHandedIn(true), WROTE_MS);
    return () => clearTimeout(timer);
  }, [marked]);

  // The field is gone, and with it the focus: the paper takes it.
  useEffect(() => {
    if (handedIn) result.current?.focus({ preventScroll: true });
  }, [handedIn]);

  // On a small screen as much of the paper as fits, but never at the cost of what the goldfish says.
  useEffect(() => {
    if (!fish.current || (!handedIn && !line)) return;
    const room = fish.current.getBoundingClientRect().top - 8;
    const below = (result.current?.getBoundingClientRect().bottom ?? 0) + 12 - window.innerHeight;
    const by = Math.min(room, Math.max(0, below));
    if (by !== 0) window.scrollBy({ top: by, behavior: "smooth" });
  }, [handedIn, line]);

  async function teach(sentence: string) {
    const text = sentence.trim();
    if (busy) return;
    if (text === "" || text === ask.opens.trim()) {
      field.current?.focus();
      return;
    }
    const fromRecording = async (lessonId: string) => {
      await wait(RECORDED_MS);
      return recordedDare(lessonId, text);
    };
    setTyped(sentence);
    setLine(null);
    setReading("once");
    let answer = await dare(
      text,
      lang,
      async (lessonId) => (hears ? await readSentence(lessonId, text) : null) ?? (await fromRecording(lessonId)) ?? { ok: false, code: "no_key", message: "" },
      () => setReading("again"),
    );
    if ("ok" in answer && DEAF[answer.code]) {
      setHears(false);
      // A chip has its recorded answer, so the visitor who tapped it still gets a paper.
      const reading = recordedDare(ask.lessonId, text);
      if (reading) answer = await dare(text, lang, async () => reading, () => {});
    }
    setReading("no");
    if ("ok" in answer) {
      setLine({ kind: "problem", says: DEAF[answer.code] ?? "teach.failed" });
    } else if (answer.kind === "nothing") {
      setLine(answer);
      setTyped(null);
    } else {
      setMarked(answer);
    }
  }

  function askAgain() {
    flushSync(() => {
      setMarked(null);
      setHandedIn(false);
      setTyped(null);
      setLine(null);
    });
    field.current?.focus();
    if (field.current) toEnd(field.current);
  }

  function wholeLesson() {
    if (!marked) return;
    carry({ lessonId: marked.lesson.id, text: marked.text, claims: marked.claims });
    router.push(`/teach/${marked.lesson.id}?try=1`); // the sentence is never in the address
  }

  const said = line && (line.kind === "problem" ? t(lang, line.says) : nothingLine(lang, ask, line.text, line.sort));
  const says = marked ? (revealed ? markedLine : wroteLine)(lang, marked) : (said ?? ask.bubble);
  const row = marked?.quiz.rows[0];
  const mood = busy ? "thinking" : !marked ? "curious" : !revealed ? "delighted" : row?.mark === "wrong" ? "confused" : "delighted";
  const total = marked?.lesson.keyPoints.length ?? 6;
  const tone = !revealed ? "plain" : row?.mark === "wrong" ? "wrong" : "right";

  return (
    <section className="cv-hero cv-dare">
      <p className="cv-hero__kicker">{t(lang, "home.kicker")}</p>
      <div className="cv-fishbox cv-hero__fish" ref={fish}>
        <Bubble tone={line?.kind === "problem" ? "problem" : "plain"} thought={busy ? t(lang, reading === "again" ? "home.dare.reread" : "fish.thinks") : undefined}>
          {says}
        </Bubble>
        <Bowl
          mood={mood}
          known={marked ? 1 : 0}
          total={total}
          pebbles={marked ? [{ id: marked.claim.pointId, tone }] : []}
          label={marked ? t(lang, "teach.knows", { n: 1, total }) : t(lang, "teach.knows.0")}
        />
      </div>
      <h1 className="cv-hand">{sentences(t(lang, title))}</h1>
      <div className="cv-dare__stage">
        {!hears && (
          <p className="cv-dare__recorded" role="note">
            {t(lang, "home.dare.recorded")}
          </p>
        )}
        {marked && quiz ? (
          <div className="cv-dare__result" ref={result} data-revealed={revealed || undefined} tabIndex={-1} role="group" aria-label={t(lang, "quiz.title")}>
            <Paper lang={lang} lesson={marked.lesson} quiz={quiz} taughtBy={t(lang, "teach.defaultName")} revealed={revealed} penWait={PEN_WAIT} />
            <p className="cv-sr" role="status">
              {revealed && row && `${markWord(lang, row.mark)}. ${t(lang, "quiz.because")} ${row.quote}. ${row.mark === "wrong" ? `${t(lang, "quiz.truth")} ${row.truth}` : ""}`}
            </p>
            <div className="cv-home__row">
              <button type="button" className="cv-btn cv-btn--go" onClick={askAgain}>
                {t(lang, "home.dare.again")}
              </button>
              <button type="button" className="cv-btn" onClick={wholeLesson}>
                {t(lang, "home.dare.whole", { n: total })}
              </button>
            </div>
          </div>
        ) : (
          <>
            {hears && (
              <form
                className="cv-dare__form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void teach(value);
                }}
              >
                <label className="cv-sr" htmlFor="cv-dare">
                  {ask.bubble}
                </label>
                <input
                  id="cv-dare"
                  ref={field}
                  className="cv-input"
                  value={value}
                  onChange={(e) => setTyped(e.target.value)}
                  // Untouched, the opening words are there to be gone on with, not to be replaced.
                  onFocus={(e) => typed === null && toEnd(e.currentTarget)}
                  onClick={({ currentTarget: at }) => typed === null && at.selectionStart === at.selectionEnd && toEnd(at)}
                  maxLength={MAX_DARE_CHARS}
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="send"
                  disabled={busy || marked !== null}
                />
                <button type="submit" className="cv-btn cv-btn--go" disabled={busy || marked !== null}>
                  {t(lang, "home.dare.go")}
                </button>
              </form>
            )}
            <div className="cv-dare__chips" role="group" aria-labelledby="cv-dare-or">
              <p id="cv-dare-or">{t(lang, hears ? "home.dare.or" : "try.label")}</p>
              <ul>
                {ask.chips.map((chip) => (
                  <li key={chip}>
                    <button type="button" className="cv-try__chip" disabled={busy || marked !== null} onClick={() => void teach(ask.opens + chip)}>
                      {hears ? chip : ask.opens + chip}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {hears && <p className="cv-dare__small">{sentences(t(lang, "home.dare.small"))}</p>}
          </>
        )}
        {/* Under a paper there are two ways on already; it is a third only when no new sentence can be read. */}
        {!(quiz && hears) && (
          <Link href={`/teach/${first}?try=1`} className="cv-btn cv-dare__try" onClick={startTry}>
            {t(lang, "home.try")}
          </Link>
        )}
      </div>
    </section>
  );
}

export function HomeScreen() {
  const [lang] = useLang();
  const router = useRouter();
  const [code, setCode] = useState("");
  const first = lang === "vi" ? "NUOC-1001" : "PLANT-1002";

  const title = dareTitle(DARE.mode);

  // A visitor asks for a fresh try, not for the paper marked last time.
  const startTry = () => clearIfMarked(first, readStored(NAME_KEY) ?? t(sampleLesson(first)!.lang, "teach.defaultName"));

  function open(event: FormEvent) {
    event.preventDefault();
    const id = code.trim().toUpperCase();
    if (id) router.push(`/teach/${encodeURIComponent(id)}`);
  }

  return (
    <div className="cv-page">
      <TopBar />
      <main className="cv-home">
        {title ? (
          <Dare title={title} first={first} startTry={startTry} />
        ) : (
          <section className="cv-hero">
            <div className="cv-hero__words">
              <p className="cv-hero__kicker">{t(lang, "home.kicker")}</p>
              <h1 className="cv-hand">{t(lang, "home.title")}</h1>
              <p className="cv-hero__lead">{t(lang, "home.lead")}</p>
              <div className="cv-hero__go">
                <Link href={`/teach/${first}?try=1`} className="cv-btn cv-btn--go cv-btn--big" onClick={startTry}>
                  {t(lang, "home.try")}
                </Link>
              </div>
            </div>
            <HeroFish />
          </section>
        )}

        <ol className="cv-steps cv-hand">
          <li>{t(lang, "home.how1")}</li>
          <li>{t(lang, "home.how2")}</li>
          <li>{t(lang, "home.how3")}</li>
        </ol>

        <section className="cv-home__section" aria-labelledby="cv-pick">
          <h2 id="cv-pick" className="cv-home__h2">
            {t(lang, "home.pick")}
          </h2>
          <ul className="cv-labels">
            {SAMPLE_LESSONS.map((lesson) => (
              <li key={lesson.id}>
                <Link href={`/teach/${lesson.id}`} className="cv-label">
                  <span className="cv-label__grade">{lesson.grade}</span>
                  <span className="cv-label__title cv-hand">{lesson.title}</span>
                  <span className="cv-label__code">
                    {lesson.id} · {t(lang, "home.sample")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <form className="cv-code" onSubmit={open}>
            <label htmlFor="cv-code">{t(lang, "home.code")}</label>
            <input
              id="cv-code"
              className="cv-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="NUOC-1001"
              autoCapitalize="characters"
              autoComplete="off"
            />
            <button type="submit" className="cv-btn" disabled={!code.trim()}>
              {t(lang, "home.code.go")}
            </button>
          </form>
        </section>

        <Remembered />

        <section className="cv-home__section" aria-labelledby="cv-teachers">
          <h2 id="cv-teachers" className="cv-home__h2">
            {t(lang, "home.teachers")}
          </h2>
          <p className="cv-home__quiet">{t(lang, "home.teachers.lead")}</p>
          <div className="cv-home__row">
            <Link href="/make" className="cv-btn">
              {t(lang, "make.title")}
            </Link>
            <Link href={`/board/${first}?key=sample`} className="cv-btn">
              {t(lang, "home.board.sample")}
            </Link>
            <Link href={`/room/${first}?key=sample`} className="cv-btn">
              {t(lang, "home.room.sample")}
            </Link>
          </div>
        </section>

        <footer className="cv-foot">
          <p>{t(lang, "home.foot")}</p>
          <p>
            {BRAND.name} · {t(lang, "home.credits")}
          </p>
        </footer>
      </main>
    </div>
  );
}

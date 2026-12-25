"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bowl } from "@/components/Bowl";
import { Bubble } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { NAME_KEY } from "@/components/TeachGate";
import { useBowl } from "@/lib/client/bowl";
import { clearIfMarked } from "@/lib/client/session";
import { readStored } from "@/lib/client/storage";
import { BRAND } from "@/lib/brand";
import { t, type StringKey } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import { SAMPLE_LESSONS, sampleLesson } from "@/lib/samples/lessons";
import type { Memory, MemoryState } from "@/lib/types";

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

export function HomeScreen() {
  const [lang] = useLang();
  const router = useRouter();
  const [code, setCode] = useState("");
  const first = lang === "vi" ? "NUOC-1001" : "PLANT-1002";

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

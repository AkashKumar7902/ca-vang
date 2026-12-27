"use client";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Bowl } from "@/components/Bowl";
import { Bubble, TeachScreen } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { getLesson, isRouteError } from "@/lib/client/api";
import { useStored, writeStored } from "@/lib/client/storage";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import { sampleLesson } from "@/lib/samples/lessons";
import { recordingOf } from "@/lib/samples/recorded";
import type { Lesson } from "@/lib/types";

export const NAME_KEY = "cavang.name";

/** Finds a lesson by its code: built in, or made by a teacher and fetched. */
export function useLesson(id: string): Lesson | "loading" | "missing" {
  const builtIn = sampleLesson(id);
  const [fetched, setFetched] = useState<{ id: string; lesson: Lesson | "missing" } | null>(null);
  useEffect(() => {
    if (builtIn) return;
    let live = true;
    void getLesson(id).then((r) => {
      if (live) setFetched({ id, lesson: isRouteError(r) ? "missing" : r.lesson });
    });
    return () => {
      live = false;
    };
  }, [id, builtIn]);
  if (builtIn) return builtIn;
  return fetched && fetched.id === id ? fetched.lesson : "loading";
}

/** Asks who is teaching before the session starts: another name is another session. */
export function NameStep({ lesson, onDone, goLabel }: { lesson: Lesson; onDone(name: string): void; goLabel?: string }) {
  const [lang] = useLang();
  const stored = useStored(NAME_KEY);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? stored ?? "";

  function submit(event: FormEvent) {
    event.preventDefault();
    // Built-in lessons report to nobody, so a name is a courtesy there, not a requirement.
    const name = value.trim().slice(0, 60) || (lesson.sample ? t(lang, "teach.defaultName") : "");
    if (!name) return;
    writeStored(NAME_KEY, name);
    onDone(name);
  }

  return (
    <div className="cv-page">
      <TopBar title={lesson.title} />
      <main className="cv-name">
        <div className="cv-fishbox">
          <Bubble>{t(lesson.lang, "teach.name.ask")}</Bubble>
          <Bowl mood="curious" known={0} total={lesson.keyPoints.length} label={t(lang, "teach.knows.0")} />
        </div>
        <form onSubmit={submit} className="cv-name__form">
          <label htmlFor="cv-name" className="cv-sr">
            {t(lang, "teach.name")}
          </label>
          <input
            id="cv-name"
            className="cv-input"
            value={value}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={60}
            placeholder={t(lang, "teach.name")}
            autoComplete="given-name"
            required={!lesson.sample}
          />
          <button type="submit" className="cv-btn cv-btn--go">
            {goLabel ?? t(lang, "teach.name.go")}
          </button>
        </form>
      </main>
    </div>
  );
}

/**
 * /teach/CODE asks for a name first. Two forms for a visitor, built-in lessons only:
 *   ?try=1       straight to the board, under the stored name or the default one
 *   ?recorded=1  plays the recorded session of this lesson, if it has one
 */
export function TeachGate() {
  const { id } = useParams<{ id: string }>();
  const [lang] = useLang();
  const search = useSearchParams();
  const lesson = useLesson(decodeURIComponent(id));
  const stored = useStored(NAME_KEY);
  const [confirmed, setConfirmed] = useState<string | null>(null);

  if (lesson === "loading" || lesson === "missing") {
    return (
      <div className="cv-page">
        <TopBar />
        <p className="cv-loading">{t(lang, lesson === "loading" ? "common.loading" : "common.notfound")}</p>
      </div>
    );
  }
  const recording = lesson.sample && search.has("recorded") ? recordingOf(lesson.id) : undefined;
  if (recording) {
    return <TeachScreen key={`${lesson.id}:recorded`} lesson={lesson} studentName={recording.speakerName} recording={recording} />;
  }
  // A class shares devices, so a teacher's lesson always asks; a built-in lesson asks once.
  // The default name is the lesson's, not the screen's: another name would be another session.
  const unasked = search.has("try") ? t(lesson.lang, "teach.defaultName") : null;
  const name = confirmed ?? (lesson.sample ? (stored ?? unasked) : null);
  if (!name) return <NameStep lesson={lesson} onDone={setConfirmed} />;
  return <TeachScreen key={`${lesson.id}:${name}`} lesson={lesson} studentName={name} />;
}

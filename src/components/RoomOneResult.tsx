"use client";
// After the quiz on the class screen: the paper, then what to teach again.
// The class sees who taught a right answer; a wrong one is "a classmate".
// Names behind mistakes are only in the closed section for the teacher.
import Link from "next/link";
import { useState } from "react";
import { Paper } from "@/components/Paper";
import { isSampleClass } from "@/components/RoomClassSetup";
import { fishView, pupilName, RoomFish } from "@/components/RoomParts";
import { TopBar } from "@/components/TopBar";
import { pupilsOf, reteach, spokenIds, type ClassList, type Pupil } from "@/lib/client/room/class-list";
import type { OneScreenCore, OneScreenSnapshot } from "@/lib/client/room/one-screen-core";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang, Lesson, QuizResult } from "@/lib/types";

function classPaper(lang: Lang, quiz: QuizResult, byId: Map<string, Pupil>): QuizResult {
  const name = (id: string) => {
    const pupil = byId.get(id);
    return pupil ? (pupil.name ?? rt(lang, "one.number.who", { n: pupil.seat })) : rt(lang, "one.someone");
  };
  return {
    ...quiz,
    rows: quiz.rows.map((row) => ({
      ...row,
      speakerName: row.speakerId === null ? null : row.mark === "right" ? name(row.speakerId) : rt(lang, "one.someone"),
    })),
  };
}

export function RoomOneResult({
  lesson,
  list,
  room,
  core,
  revealed,
}: {
  lesson: Lesson;
  list: ClassList;
  room: OneScreenSnapshot;
  core: OneScreenCore;
  revealed: boolean;
}) {
  const [lang] = useLang();
  const [paperAgain, setPaperAgain] = useState(false);
  const { state } = room;
  const { quiz, session } = state;
  if (!quiz) return null;
  const pupils = pupilsOf(list);
  const spoken = spokenIds(session.utterances);
  const left = quiz.total - quiz.right;
  const title = isSampleClass(list) ? `${lesson.title} · ${t(lang, "board.sample")}` : lesson.title;
  const teacher = <TeacherOnly lang={lang} lesson={lesson} quiz={quiz} pupils={pupils} spoken={spoken} />;

  if (state.phase === "done" && !paperAgain) {
    return (
      <div className="cv-page cv-room cv-one">
        <TopBar title={title} />
        <main className="cv-again">
          <Reteach lang={lang} lesson={lesson} quiz={quiz} />
          {teacher}
          <div className="cv-again__go">
            <button type="button" className="cv-btn" onClick={() => setPaperAgain(true)}>
              {rt(lang, "again.paper")}
            </button>
            <button type="button" className="cv-btn" onClick={() => core.reset()}>
              {t(lang, "teach.restart")}
            </button>
            <Link href="/" className="cv-btn">
              {t(lang, "quiz.home")}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="cv-page cv-room cv-one">
      <TopBar title={title} />
      <main className="cv-quiz">
        <div className="cv-one__paper">
          <Paper
            lang={lang}
            lesson={lesson}
            quiz={classPaper(lang, quiz, new Map(pupils.map((p) => [p.id, p])))}
            // A number, not the names: with few speakers, a list of them would point at whoever was wrong.
            taughtBy={rt(lang, "one.taughtBy", { n: spoken.size })}
            showWho
            note={room.auditFailed ? t(lang, "quiz.audit.failed") : undefined}
            revealed={revealed}
          />
          {revealed && teacher}
        </div>
        <div className="cv-quiz__side">
          <RoomFish view={fishView(lang, lesson, state, revealed)} />
          {revealed && (
            <div className="cv-actions">
              {left > 0 && (
                <button type="button" className="cv-btn cv-btn--go" onClick={core.teachAgain}>
                  {t(lang, "quiz.again", { n: left })}
                </button>
              )}
              <button
                type="button"
                className={`cv-btn ${left === 0 ? "cv-btn--go" : ""}`}
                onClick={() => {
                  setPaperAgain(false);
                  core.finish();
                }}
              >
                {rt(lang, "again.title")}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function TeacherOnly({
  lang,
  lesson,
  quiz,
  pupils,
  spoken,
}: {
  lang: Lang;
  lesson: Lesson;
  quiz: QuizResult;
  pupils: Pupil[];
  spoken: Set<string>;
}) {
  const { wrong } = reteach(quiz);
  const silent = pupils.filter((p) => !spoken.has(p.id));
  return (
    <details className="cv-only">
      <summary>
        <b>{rt(lang, "teacher.title")}</b>
        <span>{rt(lang, "teacher.line")}</span>
      </summary>
      <h3>{rt(lang, "teacher.wrong")}</h3>
      {wrong.length === 0 && <p>{rt(lang, "teacher.wrong.none")}</p>}
      <ul>
        {wrong.map((row) => {
          const by = pupils.find((p) => p.id === row.speakerId);
          return (
            <li key={row.pointId}>
              <b>{by && pupilName(lang, by)}:</b> <q lang={lesson.lang}>{row.quote}</q>
            </li>
          );
        })}
      </ul>
      <h3>{silent.length > 0 ? rt(lang, "teacher.silent", { n: silent.length }) : rt(lang, "teacher.silent.none")}</h3>
      <p>{silent.map((p) => p.name ?? p.seat).join(", ")}</p>
    </details>
  );
}

/** Pure code from the paper: ideas taught wrong first, then ideas nobody taught. */
function Reteach({ lang, lesson, quiz }: { lang: Lang; lesson: Lesson; quiz: QuizResult }) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const { wrong, missing } = reteach(quiz);

  async function copy() {
    const lines = [
      `${rt(lang, "again.title")}: ${lesson.title}`,
      ...(wrong.length ? ["", rt(lang, "again.wrong")] : []),
      ...wrong.flatMap((r) => [`• ${r.truth}`, `  ${rt(lang, "again.said")} “${r.quote}”`]),
      ...(missing.length ? ["", rt(lang, "again.missing")] : []),
      ...missing.map((r) => `• ${r.truth}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied("yes");
    } catch {
      setCopied("failed"); // plain-http pages have no clipboard
    }
  }

  return (
    <article className="cv-again__sheet">
      <h1>{rt(lang, "again.title")}</h1>
      {wrong.length + missing.length === 0 && <p>{rt(lang, "again.none")}</p>}
      {wrong.length > 0 && (
        <section>
          <h2>{rt(lang, "again.wrong")}</h2>
          <ol lang={lesson.lang}>
            {wrong.map((row) => (
              <li key={row.pointId}>
                <p className="cv-again__idea">{row.truth}</p>
                <p lang={lang}>
                  {rt(lang, "again.said")} <q lang={lesson.lang}>{row.quote}</q>
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {missing.length > 0 && (
        <section>
          <h2>{rt(lang, "again.missing")}</h2>
          <ol lang={lesson.lang} start={wrong.length + 1}>
            {missing.map((row) => (
              <li key={row.pointId}>
                <p className="cv-again__idea">{row.truth}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      <footer>
        <p>
          <b>{rt(lang, "again.unsaved")}</b> {wrong.length + missing.length > 0 && rt(lang, "again.keep")}
        </p>
        {wrong.length + missing.length > 0 && (
          <button type="button" className="cv-btn cv-btn--paper cv-btn--small" onClick={copy}>
            {copied === "yes" ? t(lang, "make.copied") : rt(lang, "again.copy")}
          </button>
        )}
        {copied === "failed" && <p role="status">{rt(lang, "again.copy.failed")}</p>}
      </footer>
    </article>
  );
}

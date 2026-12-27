"use client";
// After the quiz on the class screen: the paper, then what to teach again.
// The class sees who taught a right answer; a wrong one is "a classmate".
// Names behind mistakes are only in the closed section for the teacher.
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Paper } from "@/components/Paper";
import { isSampleClass } from "@/components/RoomClassSetup";
import { classPaper, fishView, pupilName, RoomFish, TeacherOnly } from "@/components/RoomParts";
import { TopBar } from "@/components/TopBar";
import { pupilsOf, reteach, spokenIds, taughtIds, type ClassList } from "@/lib/client/room/class-list";
import type { OneScreenCore, OneScreenSnapshot } from "@/lib/client/room/one-screen-core";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { CrossedOut, Lang, Lesson, QuizResult, QuizRow } from "@/lib/types";

export function RoomOneResult({
  lesson,
  list,
  room,
  core,
  revealed,
  toBoard,
  onBoard,
}: {
  lesson: Lesson;
  list: ClassList;
  room: OneScreenSnapshot;
  core: OneScreenCore;
  revealed: boolean;
  /** The way to the teacher's class board (RoomToBoard.tsx). */
  toBoard: ReactNode;
  /** This paper has been added to it. */
  onBoard: boolean;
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
  const byId = new Map(pupils.map((p) => [p.id, p]));
  const pupilOf = (row: QuizRow) => byId.get(row.speakerId ?? "");
  const teacher = (
    <TeacherOnly
      lang={lang}
      lesson={lesson}
      quiz={quiz}
      nameOf={(row) => {
        const by = pupilOf(row);
        return by ? pupilName(lang, by) : "";
      }}
      silent={pupils.filter((p) => !spoken.has(p.id)).map((p) => p.name ?? p.seat)}
    />
  );

  if (state.phase === "done" && !paperAgain) {
    return (
      <div className="cv-page cv-room cv-one">
        <TopBar title={title} />
        <main className="cv-again">
          <Reteach lang={lang} lesson={lesson} quiz={quiz} crossedOut={session.crossedOut} onBoard={onBoard} />
          {toBoard}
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
            sketch="quick"
            lang={lang}
            lesson={lesson}
            quiz={classPaper(lang, quiz, (row) => {
              const by = pupilOf(row);
              return by ? (by.name ?? rt(lang, "one.number.who", { n: by.seat })) : rt(lang, "one.someone");
            })}
            // A number, not the names: with few speakers, a list of them would point at whoever was wrong.
            taughtBy={rt(lang, "one.taughtBy", { n: taughtIds(session).size })}
            showWho
            crossedOut={session.crossedOut}
            addedLate={session.addedLate}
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
                  {rt(lang, "again.fish")}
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
          {revealed && toBoard}
        </div>
      </main>
    </div>
  );
}

/** Pure code from the paper: ideas taught wrong first, then lines crossed out, then ideas nobody taught. */
function Reteach({
  lang,
  lesson,
  quiz,
  crossedOut,
  onBoard,
}: {
  lang: Lang;
  lesson: Lesson;
  quiz: QuizResult;
  crossedOut?: CrossedOut[];
  onBoard: boolean;
}) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);
  const { wrong, crossed, missing } = reteach(quiz, crossedOut);
  const some = wrong.length + crossed.length + missing.length > 0;

  async function copy() {
    const lines = [
      `${rt(lang, "again.title")}: ${lesson.title}`,
      ...(wrong.length ? ["", rt(lang, "again.wrong")] : []),
      ...wrong.flatMap((r) => [`• ${r.truth}`, `  ${rt(lang, "again.said")} “${r.quote}”`]),
      ...(crossed.length ? ["", t(lang, "quiz.crossed")] : []),
      ...crossed.flatMap(({ row, lines }) => [`• ${row.truth}`, ...lines.map((c) => `  “${c.quote}”`)]),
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
      {!some && <p>{rt(lang, "again.none")}</p>}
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
      {crossed.length > 0 && (
        <section>
          <h2>{t(lang, "quiz.crossed")}</h2>
          <ol lang={lesson.lang} start={wrong.length + 1}>
            {crossed.map(({ row, lines }) => (
              <li key={row.pointId}>
                <p className="cv-again__idea">{row.truth}</p>
                {lines.map((c) => (
                  <p key={c.utteranceId} lang={lang}>
                    <q className="cv-again__crossed" lang={lesson.lang}>
                      {c.quote}
                    </q>{" "}
                    {t(lang, c.takenBack ? "quiz.crossed.told" : "quiz.crossed.why")}
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </section>
      )}
      {missing.length > 0 && (
        <section>
          <h2>{rt(lang, "again.missing")}</h2>
          <ol lang={lesson.lang} start={wrong.length + crossed.length + 1}>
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
          {!onBoard && <b>{rt(lang, lesson.sample ? "again.sample" : "again.unsaved")}</b>}{" "}
          {some && rt(lang, "again.keep")}
        </p>
        {some && (
          <button type="button" className="cv-btn cv-btn--paper cv-btn--small" onClick={copy}>
            {copied === "yes" ? t(lang, "make.copied") : rt(lang, "again.copy")}
          </button>
        )}
        {copied === "failed" && <p role="status">{rt(lang, "again.copy.failed")}</p>}
      </footer>
    </article>
  );
}

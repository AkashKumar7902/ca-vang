"use client";
import { Sketch } from "@/components/Sketch";
import { useState, type CSSProperties } from "react";
import { penStyle } from "@/components/reveal";
import { BRAND } from "@/lib/brand";
import { markWord, ownWordsLabel, remark, t } from "@/lib/i18n/strings";
import type { CrossedOut, Lang, Lesson, Mark, OwnWords, QuizResult, QuizRow } from "@/lib/types";

// The teacher's pen. Letters first (Vietnamese teachers write Đ and S), colour second.
const GLYPH: Record<Lang, Record<Mark, string>> = {
  vi: { right: "Đ", wrong: "S", unknown: "?" },
  en: { right: "✓", wrong: "✗", unknown: "?" },
};

/**
 * The goldfish's marked quiz. Purple handwriting is the goldfish's answer, which
 * is only ever something it was taught; red is the marking, and every mark names
 * the words that caused it.
 */
export function Paper({
  lang,
  lesson,
  quiz,
  taughtBy,
  ownWords,
  showWho,
  because,
  crossedOut = [],
  addedLate = [],
  note,
  revealed,
  penWait = 0,
  brief = false,
  sketch,
}: {
  lang: Lang;
  lesson: Lesson;
  quiz: QuizResult;
  taughtBy: string;
  ownWords?: OwnWords["label"];
  /** Live rooms: name the child whose words taught each answer. */
  showWho?: boolean;
  /** In place of "Because you said:", when the reader is not the one who taught. */
  because?: string;
  /** Notebook lines the child took back, or the reading before the quiz did not keep. */
  crossedOut?: CrossedOut[];
  /** Ideas whose line that reading added. */
  addedLate?: string[];
  note?: string;
  /** The one-question paper of the first screen: no header lines, no remark. */
  brief?: boolean;
  /** Draw what the goldfish pictured beside a wrong answer: "fine" on the first screen, every row there. */
  sketch?: "fine" | "quick";
  /** The score has been inked. */
  revealed: boolean;
  /** Seconds the answers stand alone before the pen comes. Give useRevealed the same. */
  penWait?: number;
}) {
  // Only reading off the page is worth a teacher's eye; "in own words" is what was asked for.
  const own = ownWords && ownWords !== "own_words" ? ownWordsLabel(lang, ownWords) : "";
  const isCrossed = (row: QuizRow) => row.mark === "unknown" && crossedOut.some((c) => c.pointId === row.pointId);
  return (
    <article className={brief ? "cv-paper cv-paper--brief" : "cv-paper"} style={penStyle(quiz.rows.length, penWait)} data-revealed={revealed || undefined}>
      <header className="cv-paper__head">
        {!brief && <p className="cv-paper__grade-line">{lesson.grade}</p>}
        <h2>{t(lang, "quiz.title")}</h2>
        {!brief && (
        <dl>
          <div>
            <dt>{t(lang, "quiz.pupil")}</dt>
            <dd className="cv-hand cv-paper__ink">{BRAND.name}</dd>
          </div>
          <div>
            <dt>{t(lang, "quiz.lesson")}</dt>
            <dd>{lesson.title}</dd>
          </div>
          <div>
            <dt>{t(lang, "quiz.taughtBy")}</dt>
            <dd>{taughtBy}</dd>
          </div>
        </dl>
        )}
      </header>

      <div className="cv-paper__marking">
        <div className="cv-paper__box">
          <span className="cv-paper__box-label">{t(lang, "quiz.score")}</span>
          <strong className="cv-score cv-hand">
            {quiz.right}/{quiz.total}
          </strong>
        </div>
        {/* One question: the score has said it all. */}
        {!brief && (
          <div className="cv-paper__box">
            <span className="cv-paper__box-label">{t(lang, "quiz.remark")}</span>
            <p className="cv-remark cv-hand">{remark(lang, quiz, quiz.rows.filter(isCrossed).length)}</p>
            {own && <p className="cv-paper__own">{own}</p>}
          </div>
        )}
      </div>

      <ol className="cv-paper__rows">
        {quiz.rows.map((row, i) => (
          <li key={row.pointId} className={`cv-q cv-q--${row.mark}`} style={{ "--i": i } as CSSProperties}>
            <span className="cv-q__mark cv-hand" aria-hidden="true">
              {GLYPH[lang][row.mark]}
            </span>
            <div className="cv-q__body">
              <p className="cv-q__question">
                <b>{t(lang, "quiz.q", { i: i + 1 })}</b> {row.question}
              </p>
              <p className="cv-q__answer cv-hand">{row.answer ?? t(lesson.lang, isCrossed(row) ? "quiz.idk.crossed" : "quiz.idk")}</p>
              {sketch && row.quote && (sketch === "fine" || row.mark === "wrong") && <Sketch text={row.quote} fine={sketch === "fine"} />}
              <div className="cv-q__marking">
                <p className="cv-q__why">
                  {/* "I don't know" above has already said "never taught" to anyone who can see it. */}
                  <strong className={row.mark === "unknown" && !isCrossed(row) ? "cv-sr" : undefined}>
                    {isCrossed(row) ? t(lang, "quiz.crossed.mark") : markWord(lang, row.mark)}
                  </strong>
                  {row.quote && (
                    <>
                      {" · "}
                      {showWho && row.speakerName
                        ? t(lang, "quiz.because.who", { who: row.speakerName })
                        : (because ?? t(lang, "quiz.because"))}{" "}
                      <q>{row.quote}</q>
                    </>
                  )}
                </p>
                {addedLate.includes(row.pointId) && <p className="cv-q__added">{t(lang, "quiz.added")}</p>}
                {row.mark === "wrong" && (
                  <p className="cv-q__truth">
                    {t(lang, "quiz.truth")} {row.truth}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {crossedOut.length > 0 && (
        <section className="cv-paper__crossed">
          <h3>{t(lang, "quiz.crossed")}</h3>
          <ul>
            {crossedOut.map((c) => (
              <li key={`${c.pointId} ${c.utteranceId}`}>
                <q lang={lesson.lang}>{c.quote}</q> {t(lang, c.takenBack ? "quiz.crossed.told" : "quiz.crossed.why")}
              </li>
            ))}
          </ul>
        </section>
      )}
      {note && <p className="cv-paper__note">{note}</p>}
    </article>
  );
}

/** Three questions for the dinner table, the ones the goldfish could not answer first. */
export function ParentCard({
  lang,
  lesson,
  quiz,
  childName,
}: {
  lang: Lang;
  lesson: Lesson;
  quiz: QuizResult;
  childName: string;
}) {
  const [copied, setCopied] = useState(false);
  const order: Mark[] = ["wrong", "unknown", "right"];
  const picked = [...quiz.rows]
    .sort((a, b) => order.indexOf(a.mark) - order.indexOf(b.mark))
    .slice(0, 3)
    .map((row) => lesson.keyPoints.find((k) => k.id === row.pointId)?.askTonight)
    .filter((q): q is string => Boolean(q));
  // With no name typed the session carries "Bạn" or "You", which in this message would mean the parent.
  const unnamed = childName === t("vi", "teach.defaultName") || childName === t("en", "teach.defaultName");
  const name = unnamed ? t(lang, "quiz.parent.child") : childName;
  const lead = t(lang, "quiz.parent.lead", { name, title: lesson.title });

  async function share() {
    const text = [lead, ...picked.map((q) => `• ${q}`)].join("\n");
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // Closing the share sheet is not an error worth showing.
    }
  }

  return (
    <aside className="cv-parent">
      <h3 className="cv-hand">{t(lang, "quiz.parent")}</h3>
      <ul>
        {picked.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      <button type="button" className="cv-btn cv-btn--paper cv-btn--small" onClick={share}>
        {copied ? t(lang, "quiz.shared") : t(lang, "quiz.share")}
      </button>
    </aside>
  );
}

"use client";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { ClassLink } from "@/components/MakeScreen";
import { TopBar } from "@/components/TopBar";
import { getBoard, isRouteError } from "@/lib/client/api";
import { DRIVE_LESSON_ID } from "@/lib/drive/types";
import { lastAdded, withClassInTab } from "@/lib/client/room/class-to-board";
import { boardToCsv, neverMentioned, pupilCount } from "@/lib/engine/board";
import { classHomeMessage, pupilHomeMessage } from "@/lib/engine/at-home";
import { classComments, pupilComment } from "@/lib/engine/comment";
import { normalize } from "@/lib/engine/text";
import { markWord, ownWordsLabel, t } from "@/lib/i18n/strings";
import { justTaughtLine, tt } from "@/lib/i18n/teacher-strings";
import { useLang } from "@/lib/i18n/useLang";
import type { ClassBoard, Lang, Mark } from "@/lib/types";

const SHOWN_QUOTES = 3;
const SHOWN_IDEAS = 3;
const MARKS: Mark[] = ["right", "wrong", "unknown"];

// The marks of the quiz paper, except "never taught": a dash, because most cells may be that.
const GLYPH: Record<Lang, Record<Mark, string>> = {
  vi: { right: "Đ", wrong: "S", unknown: "–" },
  en: { right: "✓", wrong: "✗", unknown: "–" },
};

interface Heard {
  key: string;
  quote: string;
  names: string[];
  justTaught: boolean;
}

/**
 * Pupils who said the same thing stand behind one quote, so three quotes are three different ideas.
 * The session just taught keeps its own quote, so that its tag is true of every name beside it.
 */
function sameWords(quotes: ClassBoard["perPoint"][number]["wrongQuotes"]): Heard[] {
  const groups = new Map<string, Heard>();
  for (const { quote, studentName, justTaught = false } of quotes) {
    const key = `${justTaught ? "just" : "before"} ${normalize(quote)}`;
    const group = groups.get(key);
    if (group) group.names.push(studentName);
    else groups.set(key, { key, quote, names: [studentName], justTaught });
  }
  return [...groups.values()];
}

/** Pupils' own words, in chalk on a piece of board. */
function Said({ heard }: { heard: Heard[] }) {
  const [lang] = useLang();
  return (
    <ul>
      {heard.map((h) => (
        <li key={h.key}>
          <q className="cv-hand">{h.quote}</q> <span>{h.names.join(", ")}</span>{" "}
          {h.justTaught && <b className="cv-bd__just">{tt(lang, "bd.just")}</b>}
        </li>
      ))}
    </ul>
  );
}

const ideaId = (pointId: string) => `idea-${pointId}`;

function ReteachRow({ board, pointId, place }: { board: ClassBoard; pointId: string; place: number }) {
  const [lang] = useLang();
  const point = board.lesson.keyPoints.find((k) => k.id === pointId);
  const count = board.perPoint.find((p) => p.pointId === pointId);
  if (!point || !count) return null;
  const heard = sameWords(count.wrongQuotes);
  const shown = Math.max(SHOWN_QUOTES, heard.filter((h) => h.justTaught).length); // these come first, and are never folded
  const more = heard.slice(shown);
  const missed = neverMentioned(board.students, pointId);
  // Shorter than the others where pupils who taught in class were not asked, so that one right
  // answer out of thirty pupils does not look like a whole class. Full length when all taught alone.
  const counted = count.wrong + count.unknown + count.right;
  const share = Math.min(1, counted / pupilCount(board.students));
  return (
    <li className="cv-bd__point" id={ideaId(pointId)}>
      <div className="cv-bd__what">
        <h3 lang={board.lesson.lang}>
          {place}. {point.text}
        </h3>
        <p className="cv-bd__counts">
          {counted === 0 && <span>{tt(lang, "bd.class.nobody")}</span>}
          {(["wrong", "right"] as const)
            .filter((mark) => count[mark] > 0)
            .map((mark) => (
              <span key={mark} className={`cv-bd__n--${mark}`}>
                {t(lang, `board.${mark}`, { n: count[mark] })}
              </span>
            ))}
        </p>
        {counted > 0 && (
          <div className="cv-bd__bar" aria-hidden="true" style={{ width: `${share * 100}%`, maxWidth: share * 420 }}>
            {(["wrong", "unknown", "right"] as const).map((mark) => (
              <i key={mark} className={`cv-bd__part--${mark}`} style={{ flexGrow: count[mark] }} hidden={count[mark] === 0} />
            ))}
          </div>
        )}
        {missed.length > 0 && (
          <details>
            <summary>{t(lang, "board.unknown", { n: missed.length })}</summary>
            <p>{missed.join(", ")}</p>
          </details>
        )}
      </div>
      {heard.length > 0 && (
        <div className="cv-bd__said">
          <Said heard={heard.slice(0, shown)} />
          {more.length > 0 && (
            <details>
              <summary>{tt(lang, "bd.more", { n: more.flatMap((h) => h.names).length })}</summary>
              <Said heard={more} />
            </details>
          )}
        </div>
      )}
    </li>
  );
}

const ALL = "all";
const HOME = "home:";

function selectAll(box: HTMLTextAreaElement | null) {
  box?.focus(); // also scrolls the box into view from a row far down
  box?.select();
}

/** Comments go to this device's clipboard and nowhere else; nothing is kept. */
function useCommentCopy(board: ClassBoard, lang: Lang) {
  // Which control was pressed last: a pupil's report id, or ALL.
  const [last, setLast] = useState<{ what: string; lang: Lang; ok: boolean } | null>(null);
  const textFor = (what: string) => {
    if (what === ALL) return classComments(lang, board);
    const home = what.startsWith(HOME);
    const pupil = board.students.find((s) => s.reportId === (home ? what.slice(HOME.length) : what));
    if (!pupil) return "";
    return home ? pupilHomeMessage(lang, board.lesson, pupil) : pupilComment(lang, board.lesson, pupil);
  };
  async function copy(what: string) {
    try {
      await navigator.clipboard.writeText(textFor(what));
      setLast({ what, lang, ok: true });
    } catch {
      setLast({ what, lang, ok: false }); // plain-http pages have no clipboard
    }
  }
  return {
    copy,
    copied: (what: string) => last?.ok === true && last.what === what && last.lang === lang,
    ok: last?.ok === true,
    byHand: last && !last.ok ? textFor(last.what) : null,
  };
}

/** The message for the parents' group: three questions on what the class most needs again, and no names. */
function ForParents({ board }: { board: ClassBoard }) {
  const [lang] = useLang();
  const [done, setDone] = useState<{ lang: Lang; text: string | null } | null>(null);
  async function copy() {
    const text = classHomeMessage(lang, board, `${window.location.origin}/teach/${encodeURIComponent(board.lesson.id)}`);
    try {
      await navigator.clipboard.writeText(text);
      setDone({ lang, text: null });
    } catch {
      setDone({ lang, text }); // plain-http pages have no clipboard
    }
  }
  const copied = done?.lang === lang && done.text === null;
  return (
    <>
      <button type="button" className="cv-btn" onClick={() => void copy()}>
        <Icon name={copied ? "done" : "home"} /> {tt(lang, copied ? "bd.cm.copied" : "bd.home")}
      </button>
      {done?.text && (
        <div className="cv-bd__byhand">
          <p role="alert">{tt(lang, "bd.cm.failed")}</p>
          <textarea ref={selectAll} readOnly rows={5} value={done.text} />
        </div>
      )}
    </>
  );
}

function Grid({ board }: { board: ClassBoard }) {
  const [lang] = useLang();
  const points = board.lesson.keyPoints;
  // Whichever of right / never taught fills most cells is printed quietly, so the exceptions stand out.
  const cells = board.students.filter((s) => !s.inClass).flatMap((s) => points.map((p) => s.marks[p.id]));
  const many = (mark: Mark) => cells.filter((m) => m === mark).length;
  const quiet: Mark = many("right") >= many("unknown") ? "right" : "unknown";
  const cell = (mark: Mark) => `cv-bd__mark cv-bd__mark--${mark} ${mark === quiet ? "cv-bd__mark--quiet" : ""}`;
  const comments = useCommentCopy(board, lang);

  return (
    <details className="cv-paper cv-bd__grid">
      <summary>
        <h2 id="cv-grid">{tt(lang, "bd.grid")}</h2>
      </summary>
      <p className="cv-bd__legend">
        {MARKS.map((mark) => (
          <span key={mark}>
            <b className={cell(mark)}>{GLYPH[lang][mark]}</b> {tt(lang, `bd.key.${mark}`)}
          </span>
        ))}
      </p>
      {board.students.some((s) => s.inClass) && <p className="cv-bd__legend">{tt(lang, "bd.class.key")}</p>}
      <div className="cv-bd__comments">
        <button type="button" className="cv-btn cv-btn--paper cv-btn--small" onClick={() => void comments.copy(ALL)}>
          {tt(lang, comments.copied(ALL) ? "bd.cm.copied" : "bd.cm.all")}
        </button>
        <span className="cv-sr" role="status">
          {comments.ok ? tt(lang, "bd.cm.copied") : ""}
        </span>
        {comments.byHand !== null && (
          <div className="cv-bd__byhand">
            <p role="alert">{tt(lang, "bd.cm.failed")}</p>
            <textarea key={comments.byHand} ref={selectAll} readOnly rows={4} value={comments.byHand} />
          </div>
        )}
      </div>
      <p className="cv-bd__swipe">{tt(lang, "bd.swipe", { n: points.length })}</p>
      <div className="cv-bd__scroll" tabIndex={0} role="region" aria-labelledby="cv-grid">
        <table>
          <thead>
            <tr>
              <th scope="col">{t(lang, "board.pupil")}</th>
              <th scope="col">{tt(lang, "bd.paper")}</th>
              {points.map((p) => (
                <th key={p.id} scope="col" lang={board.lesson.lang}>
                  {p.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.students.map((s) => (
              <tr key={s.reportId}>
                <th scope="row">
                  <div className="cv-bd__who">
                    <div>
                      <span className="cv-bd__name">{s.name}</span>
                      {s.justTaught && <b className="cv-bd__just">{tt(lang, "bd.just")}</b>}
                      {s.inClass && (
                        <span className="cv-bd__own">
                          {tt(lang, "bd.class")}
                          {s.madeUp && ` · ${tt(lang, "bd.madeup")}`}
                        </span>
                      )}
                      {/* Not for a pupil in class: one sentence is too little to judge reading aloud by. */}
                      {!s.inClass && (s.ownWords === "read_aloud" || s.ownWords === "partly_read") && (
                        <span className={`cv-bd__own cv-bd__own--${s.ownWords}`}>{ownWordsLabel(lang, s.ownWords)}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="cv-bd__copy"
                      title={tt(lang, "bd.cm.copy")}
                      aria-label={tt(lang, comments.copied(s.reportId) ? "bd.cm.copied" : "bd.cm.copy.for", { name: s.name })}
                      onClick={() => void comments.copy(s.reportId)}
                    >
                      <Icon name={comments.copied(s.reportId) ? "done" : "copy"} />
                    </button>
                    <button
                      type="button"
                      className="cv-bd__copy"
                      title={tt(lang, "bd.home.copy")}
                      aria-label={tt(lang, comments.copied(HOME + s.reportId) ? "bd.cm.copied" : "bd.home.copy.for", { name: s.name })}
                      onClick={() => void comments.copy(HOME + s.reportId)}
                    >
                      <Icon name={comments.copied(HOME + s.reportId) ? "done" : "home"} />
                    </button>
                  </div>
                </th>
                {/* The goldfish's mark, not the child's. A pupil in class taught it only some of the paper, so there is none. */}
                <td className="cv-bd__paper">
                  {!s.inClass && (
                    <>
                      <b>
                        {s.right}/{s.total}
                      </b>
                    </>
                  )}
                </td>
                {points.map((p) =>
                  s.inClass && s.marks[p.id] === "unknown" ? (
                    <td key={p.id}>
                      <span className="cv-sr">{tt(lang, "bd.class.blank")}</span>
                    </td>
                  ) : (
                    <td key={p.id}>
                      <span className={cell(s.marks[p.id])} aria-hidden="true">
                        {GLYPH[lang][s.marks[p.id]]}
                      </span>
                      <span className="cv-sr">{markWord(lang, s.marks[p.id])}</span>
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function downloadCsv(board: ClassBoard, lang: Lang) {
  const url = URL.createObjectURL(new Blob([boardToCsv(board, lang)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${board.lesson.id}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000); // some browsers read the file after the click returns
}

/** The board itself, without the fetching (the development page shows it with made-up data). */
export function BoardView({ board, boardKey }: { board: ClassBoard; boardKey: string }) {
  const [lang] = useLang();
  const { lesson, students } = board;
  const empty = students.length === 0;
  const driving = lesson.id === DRIVE_LESSON_ID;
  const pupils = pupilCount(students);
  const allRight = !empty && board.perPoint.every((p) => p.right > 0 && p.wrong + p.unknown === 0);
  // A pupil taught in class was heard on some ideas only, so "the whole class" would claim too much.
  const allRightLine = tt(lang, students.some((s) => s.inClass) ? "bd.class.allright" : "bd.allright");
  const taughtInTab = lesson.sample && students.some((s) => s.inClass); // the server never stores one for these lessons
  const sampleLine = !taughtInTab
    ? t(lang, "board.sample")
    : tt(lang, students.every((s) => s.inClass) ? "bd.tab.only" : "bd.tab");
  const just = students.some((s) => s.justTaught) && board.justTaught;
  const justWrong = board.reteachOrder.find((id) => board.perPoint.some((p) => p.pointId === id && p.wrongQuotes.some((q) => q.justTaught)));

  // The link in the header must not point into the fold.
  const open = Math.max(SHOWN_IDEAS, justWrong ? board.reteachOrder.indexOf(justWrong) + 1 : 0);
  const rows = (from: number, to?: number) =>
    board.reteachOrder.slice(from, to).map((id, i) => <ReteachRow key={id} board={board} pointId={id} place={from + i + 1} />);

  return (
    <main className="cv-bd">
      <header className="cv-bd__head">
        <div>
          <h1 lang={lesson.lang}>{lesson.title}</h1>
          <p>
            {t(lang, "board.title")} ·{" "}
            <b>{pupils === 1 ? tt(lang, "bd.count.one") : t(lang, "board.count", { n: pupils })}</b>
          </p>
          {just && <p>{justWrong ? <a href={`#${ideaId(justWrong)}`}>{justTaughtLine(lang, just)}</a> : justTaughtLine(lang, just)}</p>}
          {lesson.sample && <p className="cv-bd__sample">{sampleLine}</p>}
        </div>
        <div className="cv-mk__buttons">
          {/* A driving class is grown people and has no room of its own: neither school button belongs. */}
          {!empty && !driving && <ForParents board={board} />}
          {!driving && (
          <Link
            href={`/room/${encodeURIComponent(lesson.id)}?key=${encodeURIComponent(boardKey)}`}
            className={`cv-btn ${empty ? "" : "cv-btn--go"}`}
          >
            {tt(lang, "bd.room")}
          </Link>
          )}
          {!empty && (
            <button type="button" className="cv-btn" aria-label={t(lang, "board.csv")} onClick={() => downloadCsv(board, lang)}>
              <Icon name="download" /> CSV
            </button>
          )}
        </div>
      </header>

      {empty ? (
        <section className="cv-paper cv-bd__empty">
          <h2>{t(lang, "board.none")}</h2>
          <p>{tt(lang, "bd.empty.share")}</p>
          <ClassLink lessonId={lesson.id} />
        </section>
      ) : (
        <>
          <section className="cv-paper cv-bd__first" aria-labelledby="cv-first">
            <h2 id="cv-first">{allRight ? allRightLine : t(lang, "board.first")}</h2>
            <ol>{rows(0, open)}</ol>
            {board.reteachOrder.length > open && (
              <details className="cv-bd__rest">
                <summary>{tt(lang, "bd.more.ideas", { n: board.reteachOrder.length - open })}</summary>
                <ol>{rows(open)}</ol>
              </details>
            )}
          </section>
          <Grid board={board} />
        </>
      )}
    </main>
  );
}

type Answer = ClassBoard | "missing" | "failed";

export function BoardScreen() {
  const { id: rawId } = useParams<{ id: string }>();
  const id = decodeURIComponent(rawId);
  const query = useSearchParams();
  const key = query.get("key") ?? "";
  const fromClass = query.has("taught"); // opened from the class screen (RoomToBoard.tsx)
  const [lang] = useLang();
  const [tries, setTries] = useState(0);
  const [fetched, setFetched] = useState<{ asked: string; answer: Answer } | null>(null);
  const asked = `${id}?${key}#${tries}`;

  useEffect(() => {
    let live = true;
    const added = fromClass ? lastAdded(id) : null;
    void getBoard(id, key, added?.session).then((r) => {
      if (!live) return;
      // Only the server's own "not found" may say so; a dropped connection is a different sentence.
      const answer = !isRouteError(r) ? withClassInTab({ ...r.board, justTaught: added?.tally }) : r.code === "not_found" ? "missing" : "failed";
      setFetched({ asked, answer });
    });
    return () => {
      live = false;
    };
  }, [id, key, fromClass, asked]);

  const answer = fetched?.asked === asked ? fetched.answer : "loading";
  return (
    <div className="cv-page">
      <TopBar title={typeof answer === "string" ? undefined : answer.lesson.title} />
      {typeof answer !== "string" ? (
        <BoardView board={answer} boardKey={key} />
      ) : answer === "loading" ? (
        <p className="cv-loading">{t(lang, "common.loading")}</p>
      ) : (
        <main className="cv-loading cv-bd__problem">
          <h1>{answer === "missing" ? t(lang, "common.notfound") : tt(lang, "bd.failed")}</h1>
          {answer === "missing" ? (
            <>
              <p>{tt(lang, "bd.badlink")}</p>
              <Link href="/make" className="cv-btn">
                {tt(lang, "bd.mine")}
              </Link>
            </>
          ) : (
            <button type="button" className="cv-btn cv-btn--go" onClick={() => setTries(tries + 1)}>
              {tt(lang, "bd.retry")}
            </button>
          )}
        </main>
      )}
    </div>
  );
}

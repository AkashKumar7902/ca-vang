"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import { Bowl } from "@/components/Bowl";
import { Bubble } from "@/components/TeachScreen";
import { TopBar } from "@/components/TopBar";
import { isRouteError, makeLesson } from "@/lib/client/api";
import { parseJson, readJson, useStored, writeStored } from "@/lib/client/storage";
import { t } from "@/lib/i18n/strings";
import { makeProblem, tt } from "@/lib/i18n/teacher-strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lang, Lesson, MakeLessonRequest, RouteError } from "@/lib/types";

const MAX_TEXT = 12_000; // the route refuses more
const PHOTO_SIDE = 1600;
const PHOTO_QUALITY = 0.8;

// ---------- lessons made in this browser ----------

const MINE_KEY = "cavang.lessons";

interface MadeLesson {
  id: string;
  title: string;
  teacherKey: string;
  createdAt: number;
}

function isMade(v: unknown): v is MadeLesson {
  const m = v as MadeLesson | null;
  return typeof m?.id === "string" && typeof m.title === "string" && typeof m.teacherKey === "string" && typeof m.createdAt === "number";
}
const isList = (v: unknown): v is unknown[] => Array.isArray(v);

/** The board key exists nowhere else, so an old entry is never dropped to make room. */
function rememberLesson(lesson: Lesson, teacherKey: string) {
  const old = (readJson(MINE_KEY, isList) ?? []).filter(isMade).filter((m) => m.id !== lesson.id);
  const made: MadeLesson = { id: lesson.id, title: lesson.title, teacherKey, createdAt: lesson.createdAt };
  writeStored(MINE_KEY, JSON.stringify([made, ...old]));
}

// ---------- links ----------

const never = () => () => {};
/** "" while server rendering: the address is known only in the browser. */
function useOrigin(): string {
  return useSyncExternalStore(never, () => window.location.origin, () => "");
}
const classPath = (id: string) => `/teach/${encodeURIComponent(id)}`;
const boardPath = (id: string, key: string) => `/board/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}`;

function CopyButton({ text, label, className = "" }: { text: string; label: string; className?: string }) {
  const [lang] = useLang();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <button type="button" className={`cv-btn ${className}`} onClick={copy}>
        <span aria-live="polite">{state === "copied" ? t(lang, "make.copied") : label}</span>
      </button>
      {state === "failed" && (
        <p className="cv-mk__copyfail" role="alert">
          {tt(lang, "mk.copy.failed")}
        </p>
      )}
    </>
  );
}

/** The link the class gets. The one gold button of the screen it stands on. */
export function ClassLink({ lessonId }: { lessonId: string }) {
  const [lang] = useLang();
  const url = useOrigin() + classPath(lessonId); // codes are plain ASCII, so the link ends in the code itself
  return (
    <div className="cv-mk__share">
      <p className="cv-mk__code">
        {tt(lang, "mk.code")} <strong>{lessonId}</strong>
      </p>
      <p className="cv-mk__url cv-mk__url--big">
        {url.slice(0, -lessonId.length)}
        <wbr />
        <span>{lessonId}</span>
      </p>
      <div className="cv-mk__buttons">
        <CopyButton text={url} label={tt(lang, "mk.copy.class")} className="cv-btn--go" />
        <Link href={classPath(lessonId)} target="_blank" className="cv-btn cv-btn--paper">
          {tt(lang, "mk.class.open")}
        </Link>
      </div>
    </div>
  );
}

function MyLessons() {
  const [lang] = useLang();
  const origin = useOrigin();
  const raw = useStored(MINE_KEY);
  const mine = useMemo(() => (parseJson(raw, isList) ?? []).filter(isMade), [raw]);
  if (mine.length === 0) return null;

  const row = (m: MadeLesson) => (
    <li key={m.id}>
      <p>
        <b>{m.title}</b>
        <span className="cv-mk__when">
          {m.id} · {new Date(m.createdAt).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB")}
        </span>
      </p>
      <div className="cv-mk__buttons">
        <Link href={boardPath(m.id, m.teacherKey)} className="cv-btn">
          {tt(lang, "mk.mine.open")}
        </Link>
        <CopyButton text={origin + classPath(m.id)} label={tt(lang, "mk.mine.copy")} />
      </div>
    </li>
  );
  const rest = mine.slice(2);
  return (
    <section className="cv-mk__mine" aria-labelledby="cv-mine">
      <h2 id="cv-mine">{tt(lang, "mk.mine")}</h2>
      <p className="cv-mk__hint">{tt(lang, "mk.mine.note")}</p>
      <ul>{mine.slice(0, 2).map(row)}</ul>
      {rest.length > 0 && (
        <details>
          <summary>{tt(lang, "mk.mine.more", { n: rest.length })}</summary>
          <ul>{rest.map(row)}</ul>
        </details>
      )}
    </section>
  );
}

// ---------- the photo ----------

interface Photo {
  dataUrl: string;
  width: number;
  height: number;
  kb: number;
}

/** A phone photo is 4 to 12 MB, more than the host lets through; print stays readable at 1600 px. */
async function shrinkPhoto(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode(); // also turns the picture the way the phone was held
    const scale = Math.min(1, PHOTO_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("no canvas");
    pen.fillStyle = "#fff"; // JPEG has no transparency: a clear PNG would turn black
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", PHOTO_QUALITY);
    if (!dataUrl.startsWith("data:image/jpeg")) throw new Error("no jpeg");
    const kb = Math.round((dataUrl.length * 3) / 4 / 1024);
    return { dataUrl, width: canvas.width, height: canvas.height, kb };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- while the model reads ----------

function Working() {
  const [lang] = useLang();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 18_000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <main className="cv-mk cv-mk--working">
      <div className="cv-fishbox">
        <Bubble>{tt(lang, "mk.fish")}</Bubble>
        <Bowl mood="thinking" known={0} total={1} label={t(lang, "make.working")} />
      </div>
      <div role="status">
        <p className="cv-mk__working">{t(lang, "make.working")}</p>
        <p className="cv-mk__hint">{tt(lang, slow ? "mk.wait.long" : "mk.wait")}</p>
      </div>
    </main>
  );
}

// ---------- the made lesson ----------

type Source = "text" | "photo" | "topic";
interface Made {
  lesson: Lesson;
  teacherKey: string;
  source: Source;
}

function MadeView({ made, onAgain }: { made: Made; onAgain(): void }) {
  const [lang] = useLang();
  const { lesson, teacherKey, source } = made;
  const board = boardPath(lesson.id, teacherKey);
  const boardUrl = useOrigin() + board;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="cv-mk cv-mk--made">
      <header className="cv-mk__head">
        <h1 ref={heading} tabIndex={-1}>
          {tt(lang, "mk.done")}
        </h1>
        <p>{tt(lang, "mk.done.lead", { n: lesson.keyPoints.length })}</p>
        <a className="cv-mk__jump" href="#cv-links">
          {tt(lang, "mk.done.jump")}
        </a>
      </header>

      <article className="cv-paper cv-mk__lesson" lang={lesson.lang}>
        <p className="cv-paper__grade-line">{lesson.grade}</p>
        <h2>{lesson.title}</h2>
        <ol className="cv-mk__points">
          {lesson.keyPoints.map((k, i) => (
            <li key={k.id}>
              <p className="cv-mk__label" lang={lang}>
                {t(lang, "make.idea", { i: i + 1 })}
              </p>
              <h3>{k.text}</h3>
              <p>
                <span className="cv-mk__label" lang={lang}>
                  {t(lang, "make.question")}:
                </span>{" "}
                {k.question}
              </p>
              {k.sourceQuote ? (
                <p className="cv-mk__quote">
                  <span className="cv-mk__label" lang={lang}>
                    {t(lang, "make.source")}
                  </span>{" "}
                  <q>{k.sourceQuote}</q>
                </p>
              ) : (
                <p className="cv-mk__quote cv-mk__quote--none" lang={lang}>
                  {tt(lang, source === "topic" ? "mk.unbacked.topic" : "mk.unbacked")}
                </p>
              )}
            </li>
          ))}
        </ol>
        {source === "photo" && lesson.sourceText && (
          <details className="cv-mk__read">
            <summary lang={lang}>{tt(lang, "mk.photo.read")}</summary>
            <p>{lesson.sourceText}</p>
          </details>
        )}
      </article>

      <div className="cv-mk__links" id="cv-links">
        <section className="cv-paper">
          <h2>{t(lang, "make.share")}</h2>
          <ClassLink lessonId={lesson.id} />
        </section>
        <section className="cv-mk__private">
          <h2>{t(lang, "make.board")}</h2>
          <p>{tt(lang, "mk.board.note")}</p>
          <p className="cv-mk__url">{boardUrl}</p>
          <div className="cv-mk__buttons">
            <CopyButton text={boardUrl} label={tt(lang, "mk.copy.board")} />
            <Link href={board} className="cv-btn">
              {tt(lang, "mk.board.open")}
            </Link>
          </div>
        </section>
        <p className="cv-mk__hint">{tt(lang, "mk.noedit")}</p>
        <button type="button" className="cv-btn" onClick={onAgain}>
          {tt(lang, "mk.again")}
        </button>
      </div>
    </main>
  );
}

// ---------- the form ----------

const SOURCES: Source[] = ["text", "photo", "topic"];

export function MakeScreen() {
  const [lang] = useLang();
  const [source, setSource] = useState<Source>("text");
  const [text, setText] = useState("");
  const [topic, setTopic] = useState("");
  const [photo, setPhoto] = useState<Photo | "opening" | "bad" | null>(null);
  const [picked, setPicked] = useState<Lang | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RouteError["code"] | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const lessonLang = picked ?? lang;
  const number = (n: number) => n.toLocaleString(lang === "vi" ? "vi-VN" : "en-US");

  const newest = useRef(0); // a second photo chosen while the first still opens wins
  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return; // closing the picker keeps the photo already chosen
    const mine = ++newest.current;
    setError(null);
    setPhoto("opening");
    const next = await shrinkPhoto(file).catch(() => "bad" as const);
    if (mine === newest.current) setPhoto(next);
  }

  /** Only the chosen source is sent, even when another one is filled in too. */
  function request(): MakeLessonRequest | RouteError["code"] {
    if (source === "text") {
      const sourceText = text.trim();
      if (!sourceText) return "bad_request";
      return sourceText.length > MAX_TEXT ? "too_long" : { lang: lessonLang, sourceText };
    }
    if (source === "topic") return topic.trim() ? { lang: lessonLang, topic: topic.trim() } : "bad_request";
    if (!photo || typeof photo === "string") return "bad_request";
    const imageBase64 = photo.dataUrl.slice(photo.dataUrl.indexOf(",") + 1);
    return { lang: lessonLang, imageBase64, imageMediaType: "image/jpeg" };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = request();
    if (typeof body === "string") return setError(body);
    setError(null);
    setBusy(true);
    const answer = await makeLesson(body);
    setBusy(false);
    if (isRouteError(answer)) return setError(answer.code);
    rememberLesson(answer.lesson, answer.teacherKey);
    setMade({ lesson: answer.lesson, teacherKey: answer.teacherKey, source });
  }

  function again() {
    window.scrollTo(0, 0); // the list with the new lesson is at the top
    setMade(null);
  }

  if (busy || made) {
    return (
      <div className="cv-page">
        <TopBar title={t(lang, "make.title")} />
        {made ? <MadeView made={made} onAgain={again} /> : <Working />}
      </div>
    );
  }

  return (
    <div className="cv-page">
      <TopBar title={t(lang, "make.title")} />
      <main className="cv-mk">
        <MyLessons />
        <header className="cv-mk__head">
          <h1>{t(lang, "make.title")}</h1>
          <p>{tt(lang, "mk.lead")}</p>
        </header>
        <form className="cv-paper cv-mk__form" onSubmit={submit}>
          <fieldset>
            <legend>{tt(lang, "mk.source")}</legend>
            <div className="cv-mk__choices">
              {SOURCES.map((s) => (
                <label key={s}>
                  <input
                    type="radio"
                    name="source"
                    checked={source === s}
                    onChange={() => {
                      setSource(s);
                      setError(null);
                    }}
                  />
                  {tt(lang, `mk.source.${s}`)}
                </label>
              ))}
            </div>
          </fieldset>

          {source === "text" && (
            <div className="cv-mk__field">
              <label htmlFor="cv-text">{t(lang, "make.text")}</label>
              <textarea
                id="cv-text"
                className="cv-input cv-input--paper"
                rows={9}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t(lang, "make.text.ph")}
                aria-describedby="cv-text-count"
              />
              <p id="cv-text-count" className="cv-mk__hint">
                {tt(lang, "mk.count", { n: number(text.trim().length), max: number(MAX_TEXT) })}
              </p>
            </div>
          )}

          {source === "photo" && (
            <div className="cv-mk__field">
              <label htmlFor="cv-photo">{tt(lang, "mk.photo.label")}</label>
              <input
                id="cv-photo"
                type="file"
                accept="image/*"
                className="cv-input cv-input--paper"
                onChange={choosePhoto}
                aria-describedby="cv-photo-hint"
              />
              <p id="cv-photo-hint" className="cv-mk__hint">
                {tt(lang, "mk.photo.hint")}
              </p>
              <div role="status">
                {photo === "opening" && <p>{tt(lang, "mk.photo.opening")}</p>}
                {photo === "bad" && (
                  <p>
                    <b>{tt(lang, "mk.photo.bad")}</b>
                  </p>
                )}
                {photo && typeof photo !== "string" && (
                  <figure className="cv-mk__photo">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a picture held in memory, nothing to optimise */}
                    <img src={photo.dataUrl} alt="" width={photo.width} height={photo.height} />
                    <figcaption>
                      {tt(lang, "mk.photo.ready", { w: photo.width, h: photo.height, kb: number(photo.kb) })}
                    </figcaption>
                  </figure>
                )}
              </div>
            </div>
          )}

          {source === "topic" && (
            <div className="cv-mk__field">
              <label htmlFor="cv-topic">{tt(lang, "mk.topic.label")}</label>
              <input
                id="cv-topic"
                className="cv-input cv-input--paper"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder={tt(lang, "mk.topic.ph")}
                maxLength={200}
                autoComplete="off"
                aria-describedby="cv-topic-hint"
              />
              <p id="cv-topic-hint" className="cv-mk__hint">
                {tt(lang, "mk.topic.hint")}
              </p>
            </div>
          )}

          <fieldset>
            <legend>{t(lang, "make.lang")}</legend>
            <div className="cv-mk__choices">
              {(["vi", "en"] as const).map((l) => (
                <label key={l}>
                  <input type="radio" name="lang" checked={lessonLang === l} onChange={() => setPicked(l)} />
                  {tt(lang, `mk.lang.${l}`)}
                </label>
              ))}
            </div>
          </fieldset>

          {error && (
            <div className="cv-mk__error" role="alert">
              <p>
                <b>{makeProblem(lang, error)}</b>
              </p>
              {error !== "bad_request" && <p>{tt(lang, "mk.err.kept")}</p>}
            </div>
          )}
          <button type="submit" className="cv-btn cv-btn--go" disabled={source === "photo" && photo === "opening"}>
            {t(lang, "make.go")}
          </button>
        </form>
      </main>
    </div>
  );
}

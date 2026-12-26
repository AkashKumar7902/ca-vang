"use client";
// One screen, whole class: who is in the class. Names or roll numbers, kept in this browser.
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { TopBar } from "@/components/TopBar";
import { isClassList, MAX_CLASS, parseNames, type ClassList } from "@/lib/client/room/class-list";
import { parseJson, useStored, writeStored } from "@/lib/client/storage";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import { SAMPLE_REPORTS } from "@/lib/samples/classes";
import type { Lesson } from "@/lib/types";

const LIST_KEY = "cavang.classlist";
const SAMPLE_NAMES = SAMPLE_REPORTS["NUOC-1001"].map((r) => r.studentName);

/** Every screen that shows the made-up class says so. */
export function isSampleClass(list: ClassList | null): boolean {
  return list?.kind === "names" && list.names.length === SAMPLE_NAMES.length && list.names.every((n, i) => n === SAMPLE_NAMES[i]);
}

export function RoomClassSetup({ lesson, choosePath, onStart }: { lesson: Lesson; choosePath: string; onStart(list: ClassList): void }) {
  const [lang] = useLang();
  const kept = parseJson(useStored(LIST_KEY), isClassList);
  const [pickedKind, setKind] = useState<ClassList["kind"] | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [draftSize, setDraftSize] = useState<string | null>(null);

  const kind = pickedKind ?? kept?.kind ?? "names";
  const text = draft ?? (kept?.kind === "names" ? kept.names.join("\n") : "");
  const size = draftSize ?? (kept?.kind === "numbers" ? String(kept.size) : "");
  const found = parseNames(text);
  const names = found.slice(0, MAX_CLASS);
  const list: ClassList = kind === "names" ? { kind, names } : { kind, size: Number(size) };
  const ready = isClassList(list);

  function start(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    writeStored(LIST_KEY, JSON.stringify(list));
    onStart(list);
  }

  return (
    <div className="cv-page cv-room">
      <TopBar title={lesson.title} />
      <main className="cv-room__lobby">
        <form className="cv-list" onSubmit={start}>
          <h1>{rt(lang, "list.title")}</h1>
          <div className="cv-list__kinds">
            {(["names", "numbers"] as const).map((k) => (
              <button key={k} type="button" className="cv-btn" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {rt(lang, `list.${k}`)}
              </button>
            ))}
          </div>
          <p className="cv-list__real">{rt(lang, "list.real")}</p>
          {kind === "names" ? (
            <>
              <label htmlFor="cv-list-names">{rt(lang, "list.paste")}</label>
              <textarea
                id="cv-list-names"
                className="cv-input"
                rows={7}
                value={text}
                onChange={(e) => setDraft(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
              <button type="button" className="cv-link" onClick={() => setDraft(SAMPLE_NAMES.join("\n"))}>
                {rt(lang, "list.sample")}
              </button>
              {names.length > 0 && (
                <div className="cv-list__check" role="status">
                  <p>
                    <b>{rt(lang, "list.count", { n: names.length })}</b>{" "}
                    {found.length > MAX_CLASS && rt(lang, "list.max", { max: MAX_CLASS })}
                  </p>
                  <p>{names.join(", ")}</p>
                  <p>{isSampleClass(list) ? t(lang, "board.sample") : rt(lang, "list.short")}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <label htmlFor="cv-list-size">{rt(lang, "list.size")}</label>
              <input
                id="cv-list-size"
                className="cv-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CLASS}
                value={size}
                onChange={(e) => setDraftSize(e.target.value)}
              />
              {ready && <p className="cv-list__check">{rt(lang, "list.size.line", { n: size })}</p>}
            </>
          )}
          <button type="submit" className="cv-btn cv-btn--go cv-btn--quiz" disabled={!ready}>
            {t(lang, "room.start")}
          </button>
          {kind === "names" && <p className="cv-list__private">{rt(lang, lesson.sample ? "list.private.sample" : "list.private")}</p>}
          <Link href={choosePath}>{rt(lang, "mode.change")}</Link>
        </form>
      </main>
    </div>
  );
}

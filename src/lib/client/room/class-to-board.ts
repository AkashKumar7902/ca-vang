"use client";
// The session at the front, on the class board. For a teacher's lesson it is sent to the server,
// at the teacher's tap; for a built-in lesson it is added to the sample board in this tab alone.
import { useCallback, useState } from "react";
import { buildBoard } from "@/lib/engine/board";
import { classReports, sessionTally } from "@/lib/engine/class-reports";
import { SAMPLE_REPORTS } from "@/lib/samples/classes";
import type { ClassBoard, Lesson, RouteError, Session, SessionReport, SessionTally } from "@/lib/types";
import { isRouteError, postClassSession } from "../api";
import { readJson, writeStored } from "../storage";

export interface TaughtSession {
  lesson: Lesson;
  session: Session;
  /** Seat id to the name on the list, or the roll number in the lesson's language. */
  nameOf(speakerId: string): string;
  madeUpNames: boolean;
}

// ---- a built-in lesson: this tab only ----

const tabKey = (lessonId: string) => `cavang.sampleboard.${lessonId}`;

const isTally = (v: unknown): v is SessionTally =>
  typeof v === "object" && v !== null && (["pupils", "sentences", "wrong"] as const).every((k) => typeof (v as SessionTally)[k] === "number");

type InTab = { reports: SessionReport[]; tally: SessionTally };
const isInTab = (v: unknown): v is InTab =>
  typeof v === "object" &&
  v !== null &&
  isTally((v as InTab).tally) &&
  Array.isArray((v as InTab).reports) &&
  (v as InTab).reports.every((r) => typeof r?.studentName === "string" && Array.isArray(r?.quiz?.rows) && r.inClass === true);

export function keepInTab({ lesson, session, nameOf, madeUpNames }: TaughtSession): void {
  const kept: InTab = { reports: classReports(lesson, session, nameOf, Date.now(), madeUpNames), tally: sessionTally(session) };
  writeStored(tabKey(lesson.id), JSON.stringify(kept), "session");
}

/** The sample board as the server sent it, or with the session kept in this tab added to it. */
export function withClassInTab(board: ClassBoard): ClassBoard {
  const { lesson } = board;
  const taught = lesson.sample ? readJson(tabKey(lesson.id), isInTab, "session") : null;
  if (!taught?.reports.length) return board;
  const { reports, tally } = taught;
  return { ...buildBoard(lesson, [...(SAMPLE_REPORTS[lesson.id] ?? []), ...reports], (r) => reports.includes(r)), justTaught: tally };
}

// ---- a teacher's lesson: sent to the server ----

type Saved = SessionTally & { paper: string };
export type BoardSave = { is: "not_yet"; before: boolean } | { is: "sending" } | { is: "saved"; pupils: number } | { is: "failed"; code: RouteError["code"] };

const isSaved = (v: unknown): v is Saved => isTally(v) && typeof (v as Saved).paper === "string";
const savedKey = (lessonId: string) => `cavang.toboard.${lessonId}`;

/** The session this tab added last to a teacher's board: its id, and what it added. */
export function lastAdded(lessonId: string): { session: string; tally: SessionTally } | null {
  const saved = readJson(savedKey(lessonId), isSaved, "session");
  return saved && { session: saved.paper.split(" ")[0], tally: saved };
}

/** One paper: teaching again after a quiz makes the next one, which replaces it on the board. */
const paperOf = (session: Session) => `${session.id} ${session.attempt}`;

export function useBoardSave(lesson: Lesson, teacherKey: string, session: Session): [BoardSave, (taught: TaughtSession) => Promise<void>] {
  // Kept for this tab, like the session itself, so a reload does not say "not saved".
  const key = savedKey(lesson.id);
  const [saved, setSaved] = useState(() => readJson(key, isSaved, "session"));
  const [tried, setTried] = useState<{ paper: string; is: "sending" | RouteError["code"] } | null>(null);
  const paper = paperOf(session);

  const save = useCallback(
    async (taught: TaughtSession) => {
      const mine = paperOf(taught.session);
      setTried({ paper: mine, is: "sending" });
      const answer = await postClassSession(lesson.id, {
        key: teacherKey,
        session: taught.session.id,
        sentences: taught.session.utterances.map((u) => ({
          seat: Number(u.speakerId.replace("seat-", "")),
          name: taught.nameOf(u.speakerId),
          text: u.text,
        })),
        madeUpNames: taught.madeUpNames,
      });
      if (isRouteError(answer)) return setTried({ paper: mine, is: answer.code });
      const done: Saved = { paper: mine, pupils: answer.pupils, sentences: answer.sentences, wrong: answer.wrong };
      writeStored(key, JSON.stringify(done), "session");
      setSaved(done);
      setTried(null);
    },
    [lesson.id, teacherKey, key],
  );

  const now = tried?.paper === paper ? tried.is : null;
  if (now === "sending") return [{ is: "sending" }, save];
  if (now) return [{ is: "failed", code: now }, save];
  if (saved?.paper === paper) return [{ is: "saved", pupils: saved.pupils }, save];
  return [{ is: "not_yet", before: saved?.paper.split(" ")[0] === session.id }, save];
}

"use client";
// After the quiz on the class screen: the session, on the teacher's class board. Nothing is sent
// and nothing is kept for the board until the teacher taps. What is sent is said above the button.
import Link from "next/link";
import { isSampleClass } from "@/components/RoomClassSetup";
import { pupilName } from "@/components/RoomParts";
import { pupilsOf, type ClassList } from "@/lib/client/room/class-list";
import { keepInTab, type BoardSave, type TaughtSession } from "@/lib/client/room/class-to-board";
import { rt, type RoomStringKey } from "@/lib/i18n/room-strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lesson, RoomState, RouteError } from "@/lib/types";

const PROBLEM: Partial<Record<RouteError["code"], RoomStringKey>> = {
  model_failed: "tb.err.unsure", // also a slow or lost answer: the reports may be stored
  rate_limited: "tb.err.limit",
  daily_cap: "tb.err.cap",
  no_key: "tb.err.no_key",
};

export function RoomToBoard({
  lesson,
  teacherKey,
  list,
  state,
  saving,
  onSave,
}: {
  lesson: Lesson;
  teacherKey: string;
  list: ClassList;
  state: RoomState;
  saving: BoardSave;
  onSave(taught: TaughtSession): Promise<void>;
}) {
  const [lang] = useLang();
  // The goldfish learnt nothing from anyone: there is no pupil to put on a board.
  if (!state.quiz || state.quiz.right + state.quiz.wrong === 0) return null;
  const board = `/board/${encodeURIComponent(lesson.id)}?key=${encodeURIComponent(teacherKey)}`;
  // The lesson's language, not the screen's: one pupil must not be stored as "Số 3" and "Number 3".
  const pupils = new Map(pupilsOf(list).map((p) => [p.id, pupilName(lesson.lang, p)]));
  const taught: TaughtSession = {
    lesson,
    session: state.session,
    nameOf: (id) => pupils.get(id) ?? "",
    madeUpNames: isSampleClass(list),
  };

  if (lesson.sample) {
    return (
      <div className="cv-toboard">
        <p>
          {rt(lang, "tb.sample.what")} <small>{rt(lang, "tb.names")}</small>
        </p>
        <Link href={board} className="cv-btn" onClick={() => keepInTab(taught)}>
          {rt(lang, "tb.sample")}
        </Link>
      </div>
    );
  }
  if (saving.is === "saved") {
    return (
      <div className="cv-toboard">
        <p role="status">
          <b>{saving.pupils > 0 ? rt(lang, "tb.saved", { n: saving.pupils }) : rt(lang, "tb.saved.none")}</b>{" "}
          <small>{rt(lang, "tb.names")}</small>
        </p>
        {/* Only a board opened from here points out this session. */}
        <Link href={`${board}&taught=1`} className="cv-btn">
          {rt(lang, "tb.open")}
        </Link>
      </div>
    );
  }
  return (
    <div className="cv-toboard">
      {saving.is === "failed" && <p role="alert">{rt(lang, PROBLEM[saving.code] ?? "tb.err.failed")}</p>}
      <p>
        {rt(lang, "tb.what")} {saving.is === "not_yet" && saving.before && rt(lang, "tb.replaces")}
      </p>
      <button type="button" className="cv-btn" disabled={saving.is === "sending"} onClick={() => void onSave(taught)}>
        {rt(lang, saving.is === "sending" ? "tb.sending" : "tb.add")}
      </button>
    </div>
  );
}

"use client";
// Decides who this tab is in the live room (teacher or pupil) and how it is
// connected, then hands over to RoomHostScreen or RoomGuestScreen.
//   /room/<lesson id>             a pupil
//   /room/<lesson id>?key=<key>   the teacher, if the server accepts the key: chooses how to run the class
//   …&mode=one                    one computer for the whole class (RoomOneScreen.tsx), no transport
//   …&mode=devices                one device per pupil (RoomHostScreen.tsx)
//   …?as=<short id>               a fixed member id, to try several pupils in one browser
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { RoomGuestScreen } from "@/components/RoomGuestScreen";
import { RoomHostScreen } from "@/components/RoomHostScreen";
import { RoomOneScreen } from "@/components/RoomOneScreen";
import type { RoomLink } from "@/components/RoomParts";
import { NameStep, useLesson } from "@/components/TeachGate";
import { TopBar } from "@/components/TopBar";
import { getBoard, getHealth, isRouteError } from "@/lib/client/api";
import { randomId } from "@/lib/client/ids";
import { createAgoraTransport } from "@/lib/client/room/agora";
import { createBroadcastTransport } from "@/lib/client/room/broadcast";
import { readStored, useStored, writeStored } from "@/lib/client/storage";
import { rt } from "@/lib/i18n/room-strings";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";
import type { Lesson, RoomMember } from "@/lib/types";

const MEMBER_KEY = "cavang.member";
/** Short enough for Agora's 64 characters with the role in front. */
const SHORT_ID = /^[A-Za-z0-9-]{1,24}$/;
const never = () => () => {};

type KeyCheck = "checking" | "teacher" | "wrong" | "unchecked";

/** The class board opens only with the right key, so it doubles as the key check. */
function useKeyCheck(id: string, key: string | null): [KeyCheck, () => void] {
  const [answer, setAnswer] = useState<{ of: string; is: KeyCheck } | null>(null);
  const [tries, setTries] = useState(0);
  const of = `${id}|${key}|${tries}`;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    void getBoard(id, key).then((r) => {
      // "not_found" is the server's no; anything else means it could not say.
      if (live) setAnswer({ of, is: !isRouteError(r) ? "teacher" : r.code === "not_found" ? "wrong" : "unchecked" });
    });
    return () => {
      live = false;
    };
  }, [id, key, of]);
  const again = useCallback(() => setTries((n) => n + 1), []);
  return [answer?.of === of ? answer.is : "checking", again];
}

/** Chosen once per tab. An unanswered question is not "no Agora": pupils would sit in separate rooms. */
function useRoomLink(): [RoomLink | "checking" | "unchecked", () => void] {
  const [link, setLink] = useState<RoomLink | "checking" | "unchecked">("checking");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    void getHealth().then((health) => {
      if (!live) return;
      if (isRouteError(health)) setLink("unchecked");
      else if (health.agora === "set") setLink({ kind: "agora", transport: createAgoraTransport() });
      else setLink({ kind: "tabs", transport: createBroadcastTransport() });
    });
    return () => {
      live = false;
    };
  }, [tries]);
  const again = useCallback(() => {
    setLink("checking");
    setTries((n) => n + 1);
  }, []);
  return [link, again];
}

/** One id per browser. The role is part of it, so a teacher can open the pupil link in the next tab. */
function useMemberId(role: RoomMember["role"], as: string | null): string | null {
  const stored = useStored(MEMBER_KEY);
  useEffect(() => {
    if (readStored(MEMBER_KEY) === null) writeStored(MEMBER_KEY, randomId());
  }, []);
  const own = as && SHORT_ID.test(as) ? as : stored;
  return own && `${role === "teacher" ? "t" : "p"}-${own}`;
}

function Notice({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="cv-page cv-room">
      <TopBar title={title} />
      <main className="cv-room__notice">{children}</main>
    </div>
  );
}

/** Two ways to run the class; the choice goes into the address, so a reload and the back button keep it. */
function ModeChoice({ lesson, pathTo }: { lesson: Lesson; pathTo(mode: string): string }) {
  const [lang] = useLang();
  // Without Agora only tabs of this browser can join, and the card says so before it is chosen.
  // Until the server has answered, the card promises nothing.
  const [manyLine, setManyLine] = useState<"mode.many.line" | "mode.many.tabs" | null>(null);
  useEffect(() => {
    let live = true;
    void getHealth().then((health) => {
      if (live && !isRouteError(health)) setManyLine(health.agora === "set" ? "mode.many.line" : "mode.many.tabs");
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="cv-page cv-room">
      <TopBar title={lesson.title} />
      <main className="cv-room__lobby cv-room__modes">
        <h1>{t(lang, "room.lead")}</h1>
        <p>{rt(lang, "mode.ask")}</p>
        <Link className="cv-room__mode cv-room__mode--first" href={pathTo("one")}>
          <strong>{rt(lang, "mode.one")}</strong>
          <span>{rt(lang, "mode.one.line")}</span>
        </Link>
        <Link className="cv-room__mode" href={pathTo("devices")}>
          <strong>{rt(lang, "mode.many")}</strong>
          <span>{manyLine && rt(lang, manyLine)}</span>
        </Link>
      </main>
    </div>
  );
}

export function RoomGate() {
  const { id: rawId } = useParams<{ id: string }>();
  const id = decodeURIComponent(rawId);
  const query = useSearchParams();
  const key = query.get("key");
  const [lang] = useLang();
  const lesson = useLesson(id);
  const [keyCheck, checkAgain] = useKeyCheck(id, key);

  if (lesson === "loading" || lesson === "missing") {
    return <Notice>{t(lang, lesson === "loading" ? "common.loading" : "common.notfound")}</Notice>;
  }
  if (key !== null && keyCheck !== "teacher") {
    return (
      <Notice title={lesson.title}>
        <p>{rt(lang, keyCheck === "checking" ? "key.checking" : keyCheck === "wrong" ? "key.wrong" : "key.unchecked")}</p>
        {keyCheck === "wrong" && (
          <Link className="cv-btn" href={`/room/${encodeURIComponent(id)}`}>
            {rt(lang, "key.pupil")}
          </Link>
        )}
        {keyCheck === "unchecked" && (
          <button type="button" className="cv-btn" onClick={checkAgain}>
            {t(lang, "teach.retry")}
          </button>
        )}
      </Notice>
    );
  }
  const role = key === null ? "student" : "teacher";
  if (role === "teacher") {
    const pathTo = (mode: string | null) => {
      const next = new URLSearchParams(query);
      if (mode) next.set("mode", mode);
      else next.delete("mode");
      return `/room/${encodeURIComponent(id)}?${next}`;
    };
    const mode = query.get("mode");
    if (mode === "one") return <RoomOneScreen key={id} lesson={lesson} teacherKey={key ?? ""} choosePath={pathTo(null)} />;
    if (mode !== "devices") return <ModeChoice lesson={lesson} pathTo={pathTo} />;
  }
  return <RoomEntry key={`${id}:${role}`} lesson={lesson} role={role} as={query.get("as")} />;
}

function RoomEntry({ lesson, role, as }: { lesson: Lesson; role: RoomMember["role"]; as: string | null }) {
  const [lang] = useLang();
  const [link, linkAgain] = useRoomLink();
  const memberId = useMemberId(role, as);
  const [entered, setEntered] = useState<string | null>(null);
  // Kept for this tab only, so a reload does not ask again but the next pupil on this device is asked.
  const nameKey = `cavang.room.name.${lesson.id}`;
  const kept = useSyncExternalStore(never, () => readStored(nameKey, "session"), () => null);
  // The teacher's name follows the lesson's language: a new name would restart the room.
  const name = role === "teacher" ? t(lesson.lang, "room.teacher") : (entered ?? kept);
  const me = useMemo<RoomMember | null>(() => (memberId && name ? { id: memberId, name, role } : null), [memberId, name, role]);

  if (!name) {
    return (
      <NameStep
        lesson={lesson}
        goLabel={t(lang, "room.join")}
        onDone={(given) => {
          writeStored(nameKey, given, "session");
          setEntered(given);
        }}
      />
    );
  }
  if (!me || link === "checking" || link === "unchecked") {
    return (
      <Notice title={lesson.title}>
        <p>{rt(lang, link === "unchecked" ? "net.unchecked" : "net.checking")}</p>
        {link === "unchecked" && (
          <button type="button" className="cv-btn" onClick={linkAgain}>
            {t(lang, "teach.retry")}
          </button>
        )}
      </Notice>
    );
  }
  return role === "teacher" ? (
    <RoomHostScreen lesson={lesson} link={link} me={me} />
  ) : (
    <RoomGuestScreen lesson={lesson} link={link} me={me} />
  );
}

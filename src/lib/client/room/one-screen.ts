"use client";
// The one-screen class in React. No transport: this tab is the whole room.
// A reload of the tab keeps the session (sessionStorage); a new tab starts afresh.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Lesson } from "@/lib/types";
import { readJson, writeStored } from "../storage";
import { browserTeachDeps, isSavedTeach } from "../teach-browser";
import { isClassList } from "./class-list";
import { OneScreenCore, type OneScreenSnapshot, type SavedOneScreen } from "./one-screen-core";

function isSaved(v: unknown): v is SavedOneScreen {
  if (typeof v !== "object" || v === null) return false;
  const { host, list } = v as Partial<SavedOneScreen>;
  return isClassList(list) && typeof host === "object" && host !== null && isSavedTeach(host.teach) && typeof host.phase === "string";
}

export function useOneScreen(lesson: Lesson): [OneScreenSnapshot, OneScreenCore] {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new but equal lesson object must not restart the class
  const core = useMemo(() => new OneScreenCore(lesson, browserTeachDeps), [lesson.id]);
  const key = `cavang.onescreen.${lesson.id}`;
  useEffect(() => {
    core.begin(readJson(key, isSaved, "session"));
    const off = core.subscribe(() => writeStored(key, JSON.stringify(core.save()), "session"));
    return () => {
      off();
      core.stop();
    };
  }, [core, key]);
  return [useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot), core];
}

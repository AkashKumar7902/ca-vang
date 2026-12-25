"use client";
// The language of the interface (the lesson keeps its own language).
//   const [lang, setLang] = useLang();
// First visit: Vietnamese for Vietnamese browsers, English for everyone else.
// The server always renders Vietnamese; the browser corrects it after loading.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/types";
import { useStored, writeStored } from "@/lib/client/storage";

const KEY = "cavang.lang";
const never = () => () => {};

export function useLang(): [Lang, (lang: Lang) => void] {
  const stored = useStored(KEY);
  const browser = useSyncExternalStore<Lang>(
    never,
    () => (navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en"),
    () => "vi",
  );
  const lang: Lang = stored === "vi" || stored === "en" ? stored : browser;
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((next: Lang) => writeStored(KEY, next), []);
  return [lang, setLang];
}

"use client";
// Browser storage that never throws (private windows and full disks do throw).
//
//   const raw = useStored("cavang.muted");   // null while server rendering
//   writeStored("cavang.muted", "1");        // every useStored of that key re-renders
import { useCallback, useSyncExternalStore } from "react";

type Kind = "local" | "session";
const listeners = new Set<() => void>();
/** Holds values the browser refused to store, so this page view still works. */
const refused = new Map<string, string>();

function area(kind: Kind): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function readStored(key: string, kind: Kind = "local"): string | null {
  const held = refused.get(`${kind}:${key}`);
  if (held !== undefined) return held;
  try {
    return area(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** null removes the key. */
export function writeStored(key: string, value: string | null, kind: Kind = "local"): void {
  const name = `${kind}:${key}`;
  refused.delete(name);
  try {
    const store = area(kind);
    if (!store) throw new Error("no storage");
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    if (value !== null) refused.set(name, value);
  }
  for (const listener of [...listeners]) listener();
}

export function readJson<T>(key: string, isValid: (v: unknown) => v is T, kind: Kind = "local"): T | null {
  return parseJson(readStored(key, kind), isValid);
}

export function parseJson<T>(raw: string | null, isValid: (v: unknown) => v is T): T | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : null;
  } catch {
    return null;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changes made by other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useStored(key: string): string | null {
  const get = useCallback(() => readStored(key), [key]);
  return useSyncExternalStore(subscribe, get, () => null);
}

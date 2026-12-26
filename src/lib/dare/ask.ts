"use client";
// The first screen's two calls. Neither throws: a failure is a RouteError, as in client/api.ts.
import type { RouteError } from "../types";
import type { DareReading } from "./dare";

/** A server that says nothing sensible is not known to be deaf: the field stays. */
export async function canHear(): Promise<boolean> {
  try {
    const res = await fetch("/api/dare", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return ((await res.json()) as { hears?: unknown }).hears !== false;
  } catch {
    return true;
  }
}

export async function readSentence(lessonId: string, text: string): Promise<DareReading | RouteError> {
  try {
    const res = await fetch("/api/dare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId, text }),
      signal: AbortSignal.timeout(60_000),
    });
    const body = (await res.json()) as DareReading | RouteError;
    if (body.ok === false && typeof body.code === "string") return body;
    if (res.ok && body.ok === true && Array.isArray(body.claims)) return body;
  } catch {
    // Offline, too slow or unreadable: said below.
  }
  return { ok: false, code: "model_failed", message: "Could not reach the server." };
}

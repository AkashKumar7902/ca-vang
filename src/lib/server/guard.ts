// Keeps one caller, or one bad day, from spending the whole model budget or the month's storage quota.
import { takeToken, type Bucket } from "../engine/limits";
import { routeError } from "../model/call";
import type { RouteError } from "../types";
import type { Store } from "./store";

/**
 * What is counted, each on its own: a re-read costs about twenty live readings, and a
 * report costs no model money but uses up storage operations.
 */
type CappedKind = "live" | "audit" | "lesson" | "report" | "draw" | "drawfine";
/** "lookup" (opening a lesson by its code) has an allowance per caller only: counting it would cost what it protects. */
export type CallKind = CappedKind | "lookup";

/** Per caller: `capacity` calls, coming back evenly over `refillMs`. */
export const CALLER_LIMITS = {
  // Live readings and re-reads together. High, because a school often sits behind one
  // address, and in the live room the teacher's browser makes every call for the class.
  listen: { capacity: 300, refillMs: 10 * 60_000 },
  lesson: { capacity: 6, refillMs: 60 * 60_000 },
  // A class behind one address, a drawing for each sentence written down.
  draw: { capacity: 200, refillMs: 10 * 60_000 },
  // A class of 50 behind one address, with retakes.
  report: { capacity: 120, refillMs: 10 * 60_000 },
  // Every unknown code costs two reads of the store.
  lookup: { capacity: 90, refillMs: 10 * 60_000 },
};

/** For the whole app, per day in Vietnam. The model calls come to about US$1.50, US$3.75 and US$1.20 when used up. */
export const DAILY_CAPS: Record<CappedKind, number> = {
  live: 3000, // about US$0.0005 each
  audit: 250, // the re-read before the quiz, about US$0.015 each
  lesson: 40, // about US$0.03 each
  report: 150, // one write to the store each; docs/DEPLOY.md has the monthly quota
  draw: 1500, // the small model, about US$0.001 each, at most US$0.003
  drawfine: 200, // the first screen's larger model, about US$0.01 each, at most US$0.025
};
const CAP_VARIABLES: Record<CappedKind, string> = {
  live: "CAVANG_CAP_LIVE",
  audit: "CAVANG_CAP_AUDIT",
  lesson: "CAVANG_CAP_LESSON",
  report: "CAVANG_CAP_REPORT",
  draw: "CAVANG_CAP_DRAW",
  drawfine: "CAVANG_CAP_DRAWFINE",
};

/** Today's cap for one kind of call. 0 switches that kind off; anything that is not a whole number is ignored. */
export function dailyCap(kind: CappedKind): number {
  const set = process.env[CAP_VARIABLES[kind]]?.trim() ?? "";
  return /^\d+$/.test(set) ? Number(set) : DAILY_CAPS[kind];
}

const MAX_CALLERS = 5000;

/** The first header is set by Vercel itself and cannot be faked there; the others are only as good as the proxy in front. */
export function callerId(headers: Headers): string {
  for (const name of ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"]) {
    const first = headers.get(name)?.split(",")[0].trim();
    if (first) return first;
  }
  return "local";
}

/** The date in Vietnam (UTC+7, no summer time), so the caps reset at midnight for the classes using it. */
export function dayKey(now: number): string {
  return new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
}

// Per server instance, on globalThis for the same reason as the store.
const shared = globalThis as typeof globalThis & { __cavangBuckets?: Map<string, Bucket> };
const sharedBuckets = () => (shared.__cavangBuckets ??= new Map());

/** Null when the call may go ahead. Counts the call, so ask once and only when it is about to be made. */
export async function guard(
  kind: CallKind,
  headers: Headers,
  store: Store,
  now: number,
  buckets: Map<string, Bucket> = sharedBuckets(),
): Promise<RouteError | null> {
  const allowance = kind === "live" || kind === "audit" ? "listen" : kind === "drawfine" ? "draw" : kind;
  const key = `${allowance}:${callerId(headers)}`;
  const { ok, bucket } = takeToken(buckets.get(key), now, CALLER_LIMITS[allowance]);
  // Deleting first keeps the map in order of last use, so the oldest caller is dropped when it is full.
  buckets.delete(key);
  buckets.set(key, bucket);
  if (buckets.size > MAX_CALLERS) buckets.delete(buckets.keys().next().value!);
  if (!ok) return routeError("rate_limited", "Too many calls from here. Wait a little and try again.");
  if (kind === "lookup") return null; // no daily cap, and the store is not touched

  const cap = dailyCap(kind);
  if (cap === 0) return routeError("daily_cap", "This part of the app is switched off.");
  const day = dayKey(now);
  // Read first, so refused calls are not counted: with the blob store counting costs operations.
  // The second check catches calls that arrived at the same moment.
  if ((await store.readCounter(kind, day)) >= cap || (await store.bumpCounter(kind, day)) > cap) {
    const spent = kind === "report" ? "The app has stored all the reports it can today." : "The app has used up today's model budget.";
    return routeError("daily_cap", `${spent} It opens again tomorrow.`);
  }
  return null;
}

/** Live readings left today. */
export async function dailyCapLeft(store: Store, now: number): Promise<number> {
  return Math.max(0, dailyCap("live") - (await store.readCounter("live", dayKey(now))));
}

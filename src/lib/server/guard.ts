// Keeps one caller, or one bad day, from spending the whole model budget.
import { takeToken, type Bucket } from "../engine/limits";
import { routeError } from "../model/call";
import type { RouteError } from "../types";
import type { Store } from "./store";

export type GuardedRoute = "listen" | "lesson";

/** Per caller: `capacity` calls, coming back evenly over `refillMs`. */
export const CALLER_LIMITS: Record<GuardedRoute, { capacity: number; refillMs: number }> = {
  listen: { capacity: 40, refillMs: 10 * 60_000 },
  lesson: { capacity: 6, refillMs: 60 * 60_000 },
};
/** For the whole app, per day in Vietnam. */
export const DAILY_CAPS: Record<GuardedRoute, number> = { listen: 4000, lesson: 150 };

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
  route: GuardedRoute,
  headers: Headers,
  store: Store,
  now: number,
  buckets: Map<string, Bucket> = sharedBuckets(),
): Promise<RouteError | null> {
  const key = `${route}:${callerId(headers)}`;
  const { ok, bucket } = takeToken(buckets.get(key), now, CALLER_LIMITS[route]);
  // Deleting first keeps the map in order of last use, so the oldest caller is dropped when it is full.
  buckets.delete(key);
  buckets.set(key, bucket);
  if (buckets.size > MAX_CALLERS) buckets.delete(buckets.keys().next().value!);
  if (!ok) return routeError("rate_limited", "Too many calls from here. Wait a little and try again.");

  if ((await store.bumpCounter(route, dayKey(now))) > DAILY_CAPS[route]) {
    return routeError("daily_cap", "The app has used up today's model budget. It opens again tomorrow.");
  }
  return null;
}

export async function dailyCapLeft(store: Store, now: number): Promise<number> {
  return Math.max(0, DAILY_CAPS.listen - (await store.readCounter("listen", dayKey(now))));
}

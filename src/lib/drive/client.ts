// The two calls the driving screen makes. Neither ever throws.
import type { RouteError } from "../types";
import { ROUTE, type DriveReading, type DriveRequest } from "./types";

const CODES: readonly string[] = ["no_key", "rate_limited", "daily_cap", "model_refused", "model_failed", "bad_request", "not_found", "too_long"] satisfies RouteError["code"][];
const failed = (message: string): RouteError => ({ ok: false, code: "model_failed", message });
const isFields = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A little longer than the reading's own nine seconds (READ_LIMIT_MS in read.ts), so that its answer is the one that arrives. */
const READ_MS = 10_000;

export async function postDrive(request: DriveRequest): Promise<DriveReading | RouteError> {
  let body: unknown;
  let ok: boolean;
  try {
    const response = await fetch("/api/drive", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(READ_MS),
    });
    ok = response.ok;
    body = await response.json();
  } catch {
    return failed("The words could not be read just now.");
  }
  if (isFields(body) && body.ok === false) {
    const code = typeof body.code === "string" && CODES.includes(body.code) ? (body.code as RouteError["code"]) : "model_failed";
    return { ok: false, code, message: typeof body.message === "string" ? body.message : "" };
  }
  // A malformed answer must never drive.
  const rides = isFields(body) && body.ok === true && isFields(body.rides) ? body.rides : null;
  if (!ok || !rides || !ROUTE.every((scene) => isFields(rides[scene]))) return failed("The server sent an unexpected answer.");
  return body as unknown as DriveReading;
}

/** Can this host read words now? Anything but a clear yes is a no: the ready sentences always work. */
export async function getHears(): Promise<boolean> {
  try {
    const response = await fetch("/api/drive", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const body: unknown = await response.json();
    return response.ok && isFields(body) && body.hears === true;
  } catch {
    return false;
  }
}

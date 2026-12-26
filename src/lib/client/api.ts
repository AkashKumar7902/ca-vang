// Typed wrappers for every route. None of them ever throws: each resolves to
// the route's success shape or to a RouteError.
//
//   const r = await getLesson("NUOC-4821");
//   if (isRouteError(r)) show(r.message); else use(r.lesson);
import type {
  ClassBoard,
  ClassSessionRequest,
  ClassSessionResponse,
  Health,
  Lesson,
  ListenRequest,
  ListenResponse,
  MakeLessonRequest,
  RouteError,
  SessionReport,
} from "@/lib/types";

const CODES: readonly string[] = [
  "no_key",
  "rate_limited",
  "daily_cap",
  "model_refused",
  "model_failed",
  "bad_request",
  "not_found",
  "too_long",
] satisfies RouteError["code"][];

type Fields = Record<string, unknown>;

function isFields(v: unknown): v is Fields {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function isRouteError(v: unknown): v is RouteError {
  return isFields(v) && v.ok === false;
}

function failed(message: string): RouteError {
  return { ok: false, code: "model_failed", message };
}

/** `looksRight` keeps a malformed 200 from being shown as a result. */
async function call<T>(
  path: string,
  options: { body?: unknown; timeoutMs: number },
  looksRight: (body: Fields) => boolean,
): Promise<T | RouteError> {
  let response: Response;
  let body: unknown;
  try {
    // The timeout matters: a hung call would otherwise block the listen queue for good.
    const signal = AbortSignal.timeout(options.timeoutMs);
    response = await fetch(
      path,
      options.body === undefined
        ? { signal, cache: "no-store" }
        : { method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify(options.body) },
    );
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      return failed(`The server sent an unreadable answer (HTTP ${response.status}).`);
    }
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    return failed(timedOut ? "The server took too long to answer." : "Could not reach the server. Are you offline?");
  }
  if (isRouteError(body)) {
    const code = CODES.includes(body.code) ? body.code : "model_failed";
    return { ok: false, code, message: typeof body.message === "string" ? body.message : "" };
  }
  if (!response.ok || !isFields(body) || !looksRight(body)) {
    return failed(`The server sent an unexpected answer (HTTP ${response.status}).`);
  }
  return body as T;
}

export function listen(request: ListenRequest): Promise<ListenResponse | RouteError> {
  return call("/api/listen", { body: request, timeoutMs: request.mode === "audit" ? 60_000 : 30_000 }, (b) =>
    b.ok === true && Array.isArray(b.claims),
  );
}

export function makeLesson(
  request: MakeLessonRequest,
): Promise<{ ok: true; lesson: Lesson; teacherKey: string } | RouteError> {
  return call("/api/lesson", { body: request, timeoutMs: 120_000 }, (b) =>
    b.ok === true && isFields(b.lesson) && typeof b.teacherKey === "string",
  );
}

export function getLesson(id: string): Promise<{ ok: true; lesson: Lesson } | RouteError> {
  return call(`/api/lesson/${encodeURIComponent(id)}`, { timeoutMs: 15_000 }, (b) => b.ok === true && isFields(b.lesson));
}

export function postReport(report: SessionReport): Promise<{ ok: true } | RouteError> {
  return call("/api/report", { body: report, timeoutMs: 15_000 }, (b) => b.ok === true);
}

/** `session`: the class session the board should point out. */
export function getBoard(id: string, key: string, session?: string): Promise<{ ok: true; board: ClassBoard } | RouteError> {
  const taught = session ? `&session=${encodeURIComponent(session)}` : "";
  return call(`/api/board/${encodeURIComponent(id)}?key=${encodeURIComponent(key)}${taught}`, { timeoutMs: 15_000 }, (b) =>
    b.ok === true && isFields(b.board),
  );
}

/** A session at the front of the class. Pupils' names leave this browser here and nowhere else in one-screen mode. */
export function postClassSession(lessonId: string, body: ClassSessionRequest): Promise<ClassSessionResponse | RouteError> {
  // Longer than the route's own deadline, so that its answer is the one that arrives.
  return call(`/api/board/${encodeURIComponent(lessonId)}/session`, { body, timeoutMs: 60_000 }, (b) =>
    b.ok === true && typeof b.pupils === "number" && typeof b.sentences === "number" && typeof b.wrong === "number",
  );
}

/** The success value is a bare Health with no `ok` field, so test it with isRouteError. */
export function getHealth(): Promise<Health | RouteError> {
  return call("/api/health", { timeoutMs: 10_000 }, (b) => typeof b.model === "string");
}

/** Null tokens mean the Agora project runs without a certificate (testing mode), not that something failed. */
export function getAgoraToken(
  channel: string,
  memberId: string,
): Promise<{ ok: true; appId: string; rtcToken: string | null; rtmToken: string | null } | RouteError> {
  const token = (v: unknown) => v === null || (typeof v === "string" && v !== "");
  return call("/api/agora/token", { body: { channel, uid: memberId }, timeoutMs: 15_000 }, (b) =>
    b.ok === true && typeof b.appId === "string" && token(b.rtcToken) && token(b.rtmToken),
  );
}

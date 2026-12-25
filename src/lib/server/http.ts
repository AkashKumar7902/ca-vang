// Shared by all routes: read a JSON body, answer JSON, and turn every failure
// into the RouteError shape.
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { routeError } from "../model/call";
import type { RouteError } from "../types";

const STATUS: Record<RouteError["code"], number> = {
  bad_request: 400,
  not_found: 404,
  too_long: 413,
  model_refused: 422,
  rate_limited: 429,
  daily_cap: 429,
  model_failed: 502,
  no_key: 503,
};

export function reply<T extends { ok: true }>(body: T | RouteError): Response {
  // Everything here is per request; a cached board or error would be a wrong one.
  const headers = { "Cache-Control": "no-store" };
  return Response.json(body, { status: body.ok ? 200 : STATUS[body.code], headers });
}

export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
  maxBytes: number,
): Promise<{ ok: true; body: z.infer<S> } | RouteError> {
  if (Number(request.headers.get("content-length")) > maxBytes) return routeError("too_long", "The request is too large.");
  let json: unknown;
  try {
    const text = await request.text();
    if (text.length > maxBytes) return routeError("too_long", "The request is too large.");
    json = JSON.parse(text);
  } catch {
    return routeError("bad_request", "The request body is not valid JSON.");
  }
  const parsed = schema.safeParse(json);
  if (parsed.success) return { ok: true, body: parsed.data };
  const issue = parsed.error.issues[0];
  return routeError("bad_request", `${issue.path.join(".") || "body"}: ${issue.message}`);
}

/** Last net under a route. There is no code for "our own fault" in RouteError, so model_failed is the nearest. */
export async function safely(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (e) {
    unstable_rethrow(e); // Next throws on purpose, e.g. to stop prerendering a route that reads the request
    console.error("[route]", e);
    return Response.json(routeError("model_failed", "The server could not finish this."), { status: 500 });
  }
}

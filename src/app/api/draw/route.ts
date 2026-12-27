// The goldfish's drawing of one sentence. Only the page asks, and only for words the goldfish has
// written down. The reply is a list of plain shapes (lib/draw/drawing.ts), never markup.
import { z } from "zod";
import { DRAW_SYSTEM, drawKey, MAX_DRAW_CHARS, parseDrawing, type Drawing } from "../../../lib/draw/drawing";
import { callText, hasKey, noKey, routeError } from "../../../lib/model/call";
import { MODEL_CONFIG } from "../../../lib/model/config";
import { guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { getStore } from "../../../lib/server/store";
import type { RouteError } from "../../../lib/types";

export const maxDuration = 30;

const Body = z.object({ text: z.string().trim().min(3).max(MAX_DRAW_CHARS), fine: z.boolean().optional() });

// Per server instance: a class that says the same thing gets the same picture and pays once,
// also when the second request arrives while the first is still being drawn.
const shared = globalThis as typeof globalThis & {
  __cavangDrawings?: Map<string, Drawing>;
  __cavangDrawing?: Map<string, Promise<Drawn>>;
};
const drawings = (shared.__cavangDrawings ??= new Map());
const beingDrawn = (shared.__cavangDrawing ??= new Map());
const MAX_KEPT = 500;

type Drawn = { ok: true; drawing: Drawing } | RouteError;

async function draw(text: string, fine: boolean, headers: Headers): Promise<Drawn> {
  const ask = (kind: "draw" | "drawfine") => guard(kind, headers, getStore(), Date.now());
  let route: "draw" | "draw-fine" = fine ? "draw-fine" : "draw";
  let stopped = await ask(fine ? "drawfine" : "draw");
  // The larger model's day is used up: the small one draws.
  if (fine && stopped?.code === "daily_cap") {
    route = "draw";
    stopped = await ask("draw");
  }
  if (stopped) return stopped;
  const answer = await callText(route, MODEL_CONFIG[route], DRAW_SYSTEM, text);
  if (!answer.ok) return answer;
  const drawing = parseDrawing(answer.text);
  return drawing ? { ok: true, drawing } : routeError("model_failed", "There is nothing to draw.");
}

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, Body, 2_000);
    if (!read.ok) return reply(read);
    const fine = read.body.fine === true;
    const key = `${fine ? "fine" : "quick"} ${drawKey(read.body.text)}`;
    const kept = drawings.get(key);
    if (kept) return reply({ ok: true, drawing: kept });
    if (!hasKey()) return reply(noKey());
    let job = beingDrawn.get(key);
    if (!job) {
      job = draw(read.body.text, fine, request.headers).finally(() => beingDrawn.delete(key));
      beingDrawn.set(key, job);
    }
    const drawn = await job;
    if (drawn.ok) {
      drawings.set(key, drawn.drawing);
      if (drawings.size > MAX_KEPT) drawings.delete(drawings.keys().next().value!);
    }
    return reply(drawn);
  });
}

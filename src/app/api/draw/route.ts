// The goldfish's drawing of one sentence. Only the page asks, and only for words the goldfish has
// written down. The reply is a list of plain shapes (lib/draw/drawing.ts), never markup.
import { z } from "zod";
import { DRAW_SYSTEM, drawKey, MAX_DRAW_CHARS, parseDrawing, type Drawing } from "../../../lib/draw/drawing";
import { callText, hasKey, noKey, routeError } from "../../../lib/model/call";
import { MODEL_CONFIG } from "../../../lib/model/config";
import { guard } from "../../../lib/server/guard";
import { readBody, reply, safely } from "../../../lib/server/http";
import { getStore } from "../../../lib/server/store";

export const maxDuration = 30;

const Body = z.object({ text: z.string().trim().min(3).max(MAX_DRAW_CHARS), fine: z.boolean().optional() });

// Per server instance: a class that says the same thing gets the same picture and pays once.
const shared = globalThis as typeof globalThis & { __cavangDrawings?: Map<string, Drawing> };
const drawings = (shared.__cavangDrawings ??= new Map());
const MAX_KEPT = 500;

export async function POST(request: Request) {
  return safely(async () => {
    const read = await readBody(request, Body, 2_000);
    if (!read.ok) return reply(read);
    const route = read.body.fine ? "draw-fine" : "draw";
    const key = `${route} ${drawKey(read.body.text)}`;
    const kept = drawings.get(key);
    if (kept) return reply({ ok: true, drawing: kept });
    if (!hasKey()) return reply(noKey());
    const stopped = await guard("draw", request.headers, getStore(), Date.now());
    if (stopped) return reply(stopped);
    const answer = await callText(route, MODEL_CONFIG[route], DRAW_SYSTEM, read.body.text);
    if (!answer.ok) return reply(answer);
    const drawing = parseDrawing(answer.text);
    if (!drawing) return reply(routeError("model_failed", "There is nothing to draw."));
    drawings.set(key, drawing);
    if (drawings.size > MAX_KEPT) drawings.delete(drawings.keys().next().value!);
    return reply({ ok: true, drawing });
  });
}

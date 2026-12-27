"use client";
// The goldfish's drawing of what it was told, drawn stroke by stroke. A sentence with no drawing
// shows nothing: the page never says a picture is missing.
import { createElement, useEffect, useState, type CSSProperties } from "react";
import recorded from "@/lib/draw/recorded.json";
import { drawKey, type Drawing } from "@/lib/draw/drawing";

const saved = recorded as unknown as Record<string, Drawing>;
const asked = new Map<string, Promise<Drawing | null>>();

function fetchDrawing(text: string, fine: boolean): Promise<Drawing | null> {
  const key = drawKey(text);
  if (saved[key]) return Promise.resolve(saved[key]);
  const known = asked.get(key);
  if (known) return known;
  const asking = fetch("/api/draw", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, fine }), signal: AbortSignal.timeout(22_000) })
    .then((r) => r.json())
    .then((r: { ok: boolean; drawing?: Drawing }) => (r.ok && r.drawing ? r.drawing : null))
    .catch(() => null)
    .then((drawing) => {
      if (!drawing) asked.delete(key); // may be asked again later
      return drawing;
    });
  asked.set(key, asking);
  return asking;
}

export function Sketch({ text, fine = false }: { text: string; fine?: boolean }) {
  const [got, setGot] = useState<{ text: string; drawing: Drawing | null } | null>(null);
  useEffect(() => {
    let live = true;
    void fetchDrawing(text, fine).then((drawing) => live && setGot({ text, drawing }));
    return () => {
      live = false;
    };
  }, [text, fine]);

  const current = got?.text === text ? got : null;
  if (current && !current.drawing) return null;
  return (
    <svg className="cv-sketch" viewBox="0 0 240 160" role="img" aria-label={text} data-waiting={!current || undefined}>
      {/* While it is being drawn: the pencil is seen to move. */}
      {!current && <path className="cv-sketch__wait" pathLength={1} fill="none" d="M62 92c10-34 26-34 30 0s22 30 28-4 26-36 30 0 20 30 28 4" />}
      {current?.drawing?.map((shape, i) => {
        const { fill, ...attrs } = shape.attrs;
        return createElement(shape.tag, { key: i, ...attrs, pathLength: 1, fill: fill ?? "none", style: { "--i": i } as CSSProperties });
      })}
    </svg>
  );
}

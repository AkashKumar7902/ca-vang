"use client";
import { useEffect, useRef, useState } from "react";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, SCENES, type EndingId, type Note, type SceneId } from "@/lib/drive/types";
import { Junction } from "./Junction";
import type { World } from "./world/world";

const SCENE_IDS = Object.keys(SCENES) as SceneId[];
const IDS = Object.keys(ENDINGS) as EndingId[];

const BASE = { sentence: 0, scene: "amber", lead: 0, quote: null, hand: "you", state: "clipped" } as const;
const LONG = "Đèn vàng thì dừng trước vạch, lỡ qua vạch rồi thì đi tiếp";
const DONE: readonly Note[] = SCENE_IDS.map((scene, i) => ({ ...BASE, sentence: i + 1, scene, text: LONG, state: (["kept", "kept", "struck", "pale", "kept", "kept"] as const)[i] }));
/** Each state a note can be in. */
const SHEETS: readonly (readonly Note[])[] = [
  [{ ...BASE, sentence: -1, hand: "someone", text: "Đèn vàng thì chạy lẹ qua cho kịp", quote: [13, 32] }],
  [...DONE, { ...BASE, text: LONG, lead: 13, quote: [13, 28] }],
  [{ ...BASE, state: "wet", written: 0.55, text: LONG }],
  [{ ...BASE, text: "Rẽ phải lúc đèn đỏ thì phải dừng lại trước vạch chờ cho tới khi đèn xanh, trừ khi có mũi tên xanh hoặc biển báo cho phép thì mới được rẽ", quote: [0, 45] }],
  [],
];

/** Every ending of every junction, for the eye of whoever builds them. Not part of the product. */
export function JunctionBench() {
  const [id, setId] = useState<EndingId>("amber.go_through");
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState<number | undefined>();
  const [thinking, setThinking] = useState(false);
  const [said, setSaid] = useState("");
  const [back, setBack] = useState(0);
  const [idle, setIdle] = useState<number | undefined>();
  const [note, setNote] = useState(0);
  const world = useRef<World | null>(null);
  const cost = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    let frames = 0;
    let handle = 0;
    const count = () => {
      frames++;
      handle = requestAnimationFrame(count);
    };
    handle = requestAnimationFrame(count);
    const timer = window.setInterval(() => {
      const now = world.current?.cost;
      if (cost.current && now) cost.current.textContent = `${frames} fps · ${now.calls} draws · ${Math.round(now.triangles / 1000)}k · x${now.ratio.toFixed(2)}${now.lite ? " lite" : ""} · ${now.riders}`;
      frames = 0;
    }, 1000);
    return () => {
      cancelAnimationFrame(handle);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (idle === undefined) return;
    const timer = window.setTimeout(() => setIdle(idle + 1), 1000);
    return () => window.clearTimeout(timer);
  }, [idle]);

  const start = (next: EndingId) => {
    setId(next);
    setAt(undefined);
    setSaid("");
    setOn(true);
    setRun((n) => n + 1);
  };
  return (
    <main className="jd">
      <Junction
        scene={ENDINGS[id].scene}
        ending={on ? id : null}
        runKey={run}
        thinking={thinking}
        muted={false}
        label={id}
        at={at}
        exact={at !== undefined}
        rewindKey={back}
        idle={idle}
        notes={SHEETS[note]}
        onWorld={(made) => {
          world.current = made;
          (window as unknown as { world: World | null }).world = made;
        }}
        onCue={(name, who) => setSaid((text) => `${text} ${name}${who ? `(${who})` : ""}`)}
        onVerdict={() => setSaid((text) => `${text} VERDICT`)}
        onDone={() => setSaid((text) => `${text} DONE`)}
      />
      <div className="jd-bar">
        <select value={id} onChange={(event) => { setOn(false); setAt(undefined); setId(event.target.value as EndingId); }}>
          {IDS.map((each) => (
            <option key={each}>{each}</option>
          ))}
        </select>
        <button onClick={() => start(id)}>play</button>
        <button onClick={() => { setOn(false); setAt(undefined); }}>wait</button>
        <button aria-pressed={thinking} onClick={() => setThinking(!thinking)}>think {thinking ? "on" : "off"}</button>
        <input type="range" min="0" max={SCRIPTS[id].end + 2} step="0.02" value={at ?? 0} onChange={(event) => { setOn(true); setAt(Number(event.target.value)); }} aria-label="time" />
        <span>{at?.toFixed(2)}</span>
        <button onClick={() => { setOn(false); setAt(undefined); setBack((n) => n + 1); }}>back</button>
        <button onClick={() => setIdle(idle === undefined ? 0 : undefined)}>idle {idle ?? "off"}</button>
        <button onClick={() => setNote((n) => (n + 1) % SHEETS.length)}>note {note}</button>
        <output ref={cost} />
        <span>{said}</span>
      </div>
    </main>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, type EndingId } from "@/lib/drive/types";
import { Junction } from "./Junction";
import type { World } from "./world/world";

const IDS = Object.keys(ENDINGS) as EndingId[];

/** Every ending of every junction, for the eye of whoever builds them. Not part of the product. */
export function JunctionBench() {
  const [id, setId] = useState<EndingId>("amber.go_through");
  const [run, setRun] = useState(0);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState<number | undefined>();
  const [thinking, setThinking] = useState(false);
  const [said, setSaid] = useState("");
  const world = useRef<World | null>(null);
  const note = useRef<HTMLOutputElement>(null);

  useEffect(() => {
    let frames = 0;
    let handle = 0;
    const count = () => {
      frames++;
      handle = requestAnimationFrame(count);
    };
    handle = requestAnimationFrame(count);
    const timer = window.setInterval(() => {
      const cost = world.current?.cost;
      if (note.current && cost) note.current.textContent = `${frames} fps · ${cost.calls} draws · ${Math.round(cost.triangles / 1000)}k · x${cost.ratio.toFixed(2)}${cost.lite ? " lite" : ""} · ${cost.riders}`;
      frames = 0;
    }, 1000);
    return () => {
      cancelAnimationFrame(handle);
      window.clearInterval(timer);
    };
  }, []);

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
        onWorld={(made) => {
          world.current = made;
          (window as unknown as { world: World }).world = made;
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
        <output ref={note} />
        <span>{said}</span>
      </div>
    </main>
  );
}

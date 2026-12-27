"use client";
// The junction seen from straight above. It takes the same props as the 3D Junction and plays the same
// timelines, so it can stand in wherever 3D cannot run, and can show a ride again from above.
// Nothing here needs WebGL: two flat drawings, one that never changes and one for whoever moves.
import { memo, useEffect, useEffectEvent, useMemo, useRef } from "react";
import { Crowd } from "@/lib/drive/crowd";
import { due, LASTS, stage, waitingId, type Staged } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { hush, motor, play, setMuted } from "@/lib/drive/sound";
import { SCENES, WORLD, type JunctionProps, type SceneId } from "@/lib/drive/types";
import { Actor, paintActor, paintFish, Shadow } from "./actors";
import { Ground, paintLights, Posts } from "./maps";
import { FRONT, PLANS, vacant, type Plot } from "./world/city/plan";

export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BoardExtras {
  /** Holds the picture at this second instead of running the clock. */
  at?: number;
  /** Pixels along each edge that the screen covers with something of its own; the junction is fitted between them. */
  clear?: Partial<Edges>;
  /** Once, when the first picture is up. */
  onReady?(): void;
}

/** `?look=board` in the address: the picture from above, whatever the machine can do. */
export function boardAsked(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("look") === "board";
}

/** Seconds the clock may move in one frame, as in Junction.tsx. */
const LONGEST = 0.4;
const BIKES = 26;
const n = (value: number) => Math.round(value * 100) / 100;

export function Board({
  scene,
  ending,
  runKey,
  thinking = false,
  speed = 1,
  mode = "play",
  muted,
  label,
  onCue,
  onVerdict,
  onDone,
  className,
  at,
  clear,
  onReady,
}: JunctionProps & BoardExtras) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<SVGSVGElement>(null);
  const land = useRef<SVGSVGElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const still = mode === "still";
  const waiting = ending === null;
  const { map } = SCENES[scene];
  const ride = useMemo(() => stage(SCRIPTS[ending ?? waitingId(scene)]), [scene, ending]);

  useEffect(() => setMuted(muted), [muted]);
  useEffect(() => () => hush(), []);

  /* the junction fitted between whatever the screen lays over it */
  const { top, right, bottom, left } = clear ?? {};
  useEffect(() => {
    const node = box.current!;
    const fit = () => {
      const [w, h] = [node.clientWidth, node.clientHeight];
      if (!w || !h) return;
      const wide = w > h * 1.15;
      const edge = { top: top ?? 56, right: right ?? (wide ? w * 0.42 : 0), bottom: bottom ?? h * (wide ? 0.22 : 0.31), left: left ?? 0 };
      const { safe } = WORLD;
      const scale = Math.max(0.1, Math.min((w - edge.left - edge.right) / safe.w, (h - edge.top - edge.bottom) / safe.h));
      const middle = edge.left + (w - edge.left - edge.right) / 2;
      const view = [-middle / scale, safe.y - edge.top / scale, w / scale, h / scale].map(n).join(" ");
      land.current?.setAttribute("viewBox", view);
      live.current?.setAttribute("viewBox", view);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(node);
    return () => watch.disconnect();
  }, [top, right, bottom, left]);

  const ready = useEffectEvent(() => onReady?.());
  useEffect(() => ready(), []);

  const tell = useEffectEvent((moment: ReturnType<typeof due>[number], run: number) => {
    if (moment.what === "verdict") onVerdict?.(run);
    else if (moment.what === "done") {
      play("siren_off");
      onDone?.(run);
    } else {
      const { name, actor } = moment.cue;
      play(name, ride.script.tracks.find((track) => track.id === actor)?.kind);
      onCue?.(name, actor);
    }
  });
  const now = useEffectEvent(() => ({ thinking, speed, at }));
  const held = at !== undefined;

  useEffect(() => {
    const root = live.current!;
    const crowd = new Crowd(map, BIKES);
    crowd.settle(stage(SCRIPTS[waitingId(scene)]));
    const walk = (dt: number, t: number) => {
      const steps = Math.ceil(dt / 0.05);
      for (let i = 1; i <= steps; i++) crowd.step(dt / steps, ride, waiting ? 0 : Math.max(0, t - (dt * (steps - i)) / steps), waiting);
    };
    const show = (t: number, life: number, busy: boolean) => draw(root, ride, crowd, { t, life, waiting, thinking: busy, still }, white.current);

    if (still) {
      // One picture, but an honest one: the street has lived through the ride up to its last frame.
      const t = waiting ? 0 : (now().at ?? ride.script.end);
      for (let past = 0.05; !waiting && past <= t; past += 0.05) walk(0.05, past);
      show(t, 0, false);
      if (waiting) return;
      // From just before the verdict, so that it is told; a held picture tells nothing.
      const handle = held ? 0 : requestAnimationFrame(() => due(ride.script, ride.script.verdictAt - 0.001, t).forEach((moment) => tell(moment, runKey)));
      return () => cancelAnimationFrame(handle);
    }

    let t = 0;
    let from = -1;
    let before = 0;
    let frame = 0;
    const tick = (clock: number) => {
      const { thinking, speed, at } = now();
      const real = before ? Math.min(LONGEST, (clock - before) / 1000) : 0;
      before = clock;
      if (at !== undefined) t = at;
      else if (!waiting) t += real * speed;
      if (!waiting && (at === undefined || (t > from && t - from < 0.2))) for (const moment of due(ride.script, from, t)) tell(moment, runKey);
      from = waiting ? -1 : t;
      if (real > 0) walk(real * speed, t);
      show(t, clock / 1000, thinking);
      motor(waiting ? (thinking ? 0.3 : 0.05) : Math.min(1, (ride.frame(t).actors.find((actor) => actor.kind === "fish")?.speed ?? 0) / 300));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      play("siren_off");
    };
  }, [ride, map, scene, runKey, waiting, still, held]);

  return (
    <div ref={box} className={`bd ${className ?? ""}`} role="img" aria-label={label}>
      <style href="cavang-board" precedence="default">
        {CSS}
      </style>
      <svg ref={land} viewBox="-450 -460 900 1100" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <Ground map={map} />
        <Town scene={scene} />
      </svg>
      <svg ref={live} viewBox="-450 -460 900 1100" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <Bike />
        </defs>
        <Cast key={ride.script.ending} ride={ride} />
        <Posts map={map} />
        <Overhead scene={scene} />
        <Marks key={`marks ${ride.script.ending}`} ride={ride} />
        <g data-dots display="none" fill="#fffdf6" stroke="#3f2f9a" strokeWidth="2">
          <circle r="5" />
          <circle r="7" />
          <circle r="9" />
        </g>
      </svg>
      <div ref={white} className="bd-white" />
    </div>
  );
}

/* ------------------------------------------------------------------ one frame */

interface Beat {
  t: number;
  /** A clock that never stops. */
  life: number;
  waiting: boolean;
  thinking: boolean;
  still: boolean;
}

function draw(root: SVGSVGElement, ride: Staged, crowd: Crowd, { t, life, waiting, thinking, still }: Beat, white: HTMLElement | null) {
  const frame = ride.frame(t);
  const calm = waiting && !still;
  const mood = {
    turn: calm ? (thinking ? 24 * Math.sin(life * 2.3) : 34 * Math.sin(life * 0.8)) : 0,
    drift: calm ? 1.6 * Math.sin(life * 1.1) : 0,
    bob: still ? 0 : (thinking ? 1.1 : 0.5) * Math.sin(life * (thinking ? 7 : 2.4)),
  };
  for (const actor of frame.actors) {
    const node = root.querySelector<SVGElement>(`[data-actor="${actor.id}"]`);
    const shade = root.querySelector<SVGElement>(`[data-shade="${actor.id}"]`);
    if (!node || !shade) continue;
    for (const each of [node, shade]) each.setAttribute("display", actor.shown ? "inline" : "none");
    if (!actor.shown) continue;
    const jolt = calm && actor.kind === "fish" && thinking ? 0.5 * Math.sin(life * 50) : 0;
    node.setAttribute("transform", `translate(${n(actor.x + jolt)} ${n(actor.y)}) rotate(${n(actor.heading)})`);
    shade.setAttribute("transform", `translate(${n(actor.x + 5)} ${n(actor.y + 8)}) rotate(${n(actor.heading)})`);
    paintActor(node, actor, life);
    if (actor.kind === "fish") {
      paintFish(node, frame.fish, actor, mood, life);
      const dots = root.querySelector<SVGElement>("[data-dots]");
      dots?.setAttribute("display", thinking && waiting ? "inline" : "none");
      dots?.childNodes.forEach((dot, i) => {
        const u = (life * 0.7 + i / 3) % 1;
        const node = dot as SVGElement;
        node.setAttribute("transform", `translate(${n(actor.x + 22 + 18 * u + 5 * Math.sin(u * 7))} ${n(actor.y - 24 - 62 * u)})`);
        node.setAttribute("opacity", String(n(Math.min(1, 5 * u, 4 * (1 - u)))));
      });
    }
  }
  paintLights(root, frame.lights);

  /* the rest of the traffic */
  const bikes = root.querySelectorAll<SVGElement>("[data-bike]");
  bikes.forEach((bike, i) => {
    const rider = crowd.riders.find((each) => each.id % BIKES === i);
    bike.setAttribute("display", rider ? "inline" : "none");
    if (rider) bike.setAttribute("transform", `translate(${n(rider.x)} ${n(rider.y)}) rotate(${n(rider.heading)})`);
  });

  /* what the cues leave in the picture: worked out from the clock alone, so any second can be shown */
  let glare = 0;
  ride.script.cues.forEach((cue, i) => {
    const mark = root.querySelector<SVGElement>(`[data-cue="${i}"]`);
    if (!mark) return;
    const age = waiting ? -1 : t - cue.t;
    const lasts = LASTS[cue.name] ?? 0;
    const spot = cue.actor ? ride.spot(cue.actor, t) : null;
    // Only one loud mark at a time: a newer one takes the older one's place.
    const newer = ride.script.cues.some((other, k) => k > i && other.name === cue.name && other.name !== "screech" && t >= other.t);
    const on = age >= 0 && age < lasts && !newer && (cue.name === "flash" || spot !== null);
    mark.setAttribute("display", on ? "inline" : "none");
    if (!on) return;
    const u = Math.min(1, age / 0.18);
    const pop = u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1;
    if (cue.name === "flash") {
      glare = Math.max(glare, still ? 0 : 1 - age / lasts);
      mark.setAttribute("opacity", String(n(1 - age / lasts)));
    } else if (cue.name === "horn") {
      const kind = ride.script.tracks.find((track) => track.id === cue.actor)!.kind;
      const nose = kind === "bike" ? 34 : kind === "ambulance" ? 64 : 54;
      mark.setAttribute("transform", `translate(${n(spot!.x)} ${n(spot!.y)}) rotate(${n(spot!.heading)}) translate(0 ${-nose}) scale(${n(pop * (1 + 0.12 * Math.sin(age * 40)))})`);
      mark.setAttribute("opacity", String(n(Math.min(1, (lasts - age) / 0.12))));
    } else if (cue.name === "screech") {
      mark.setAttribute("d", skid(ride, cue.actor!, cue.t, t));
      mark.setAttribute("opacity", String(n(0.62 * Math.min(1, (lasts - age) / 0.6))));
    } else {
      const up = cue.actor === "fish" ? [30, -58] : [22, -46];
      mark.setAttribute("transform", `translate(${n(spot!.x + up[0])} ${n(spot!.y + up[1])}) scale(${n(pop)})`);
    }
  });
  if (white) {
    white.style.opacity = String(n(glare * 0.8));
    white.style.display = glare > 0 ? "block" : "none";
  }
}

/** Two dark strips where the wheels locked, from the moment of the squeal to wherever it is now. */
function skid(ride: Staged, id: string, from: number, to: number): string {
  const [a, b] = [ride.travelled(id, from), ride.travelled(id, to)];
  if (a === null || b === null) return "";
  const kind = ride.script.tracks.find((track) => track.id === id)!.kind;
  const [apart, back] = kind === "bike" ? [0, 22] : [19, 34];
  const steps = Math.max(1, Math.ceil((b - a) / 10));
  return (apart ? [-apart, apart] : [0])
    .map((side) =>
      Array.from({ length: steps + 1 }, (_, i) => {
        const spot = ride.spotAt(id, a - back + ((b - a) * i) / steps)!;
        const h = (spot.heading * Math.PI) / 180;
        return `${i ? "L" : "M"}${n(spot.x + Math.cos(h) * side)} ${n(spot.y + Math.sin(h) * side)}`;
      }).join(" "),
    )
    .join(" ");
}

/* ------------------------------------------------------------------ who moves */

const SHIRTS = ["#f4efe2", "#3f86d8", "#e4572e", "#f2b134", "#6fbf73", "#a86bc9", "#ff8fab"];
const HELMETS = ["#ffd23f", "#e63946", "#f6f1e4", "#2a9d8f", "#f77f00", "#4361ee"];
const PAINTS = ["#d62839", "#1d70a2", "#f1f1ee", "#1fa187", "#f4a62a"];

/** One of the many: few enough shapes that a screenful costs little. */
function Bike() {
  return (
    <g id="bd-bike">
      <rect x="-3" y="-24" width="6" height="48" rx="3" fill="#14181b" />
      <rect x="-5" y="-17" width="10" height="34" rx="5" fill="var(--bike)" />
      <path d="M-9 -10 H9" stroke="#14181b" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cy="3" rx="9.5" ry="6.6" fill="var(--shirt)" />
      <circle r="6.4" cy="-1" fill="var(--helmet)" />
    </g>
  );
}

const Cast = memo(function Cast({ ride }: { ride: Staged }) {
  const { tracks, cues } = ride.script;
  return (
    <g>
      {cues.map((cue, i) => cue.name === "screech" && <path key={i} data-cue={i} display="none" fill="none" stroke="#1c1f24" strokeWidth="6" strokeLinecap="round" />)}
      {Array.from({ length: BIKES }, (_, i) => (
        <use
          key={i}
          href="#bd-bike"
          data-bike
          display="none"
          style={{ "--bike": PAINTS[i % PAINTS.length], "--shirt": SHIRTS[(i * 3) % SHIRTS.length], "--helmet": HELMETS[(i * 5) % HELMETS.length] } as React.CSSProperties}
        />
      ))}
      {tracks.map(({ id, kind }) => (
        <g key={id} data-shade={id} display="none">
          <Shadow kind={kind} />
        </g>
      ))}
      {/* the goldfish last: it is the one to watch */}
      {[...tracks].sort((a, b) => Number(a.kind === "fish") - Number(b.kind === "fish")).map(({ id, kind, tint }) => (
        <g key={id} data-actor={id} display="none">
          <Actor kind={kind} tint={tint} />
        </g>
      ))}
    </g>
  );
});

const Marks = memo(function Marks({ ride }: { ride: Staged }) {
  return (
    <g>
      {ride.script.cues.map((cue, i) => {
        if (cue.name === "flash") {
          return (
            <g key={i} data-cue={i} display="none">
              <path d="M-112 -114 L-10 260 L110 220 Z" fill="#fff" opacity=".4" />
              <circle cx="-111" cy="-112" r="46" fill="#fff" opacity=".6" />
              <path d="M-111 -190 L-103 -122 L-36 -112 L-103 -102 L-111 -36 L-119 -102 L-186 -112 L-119 -122 Z" fill="#fff" />
            </g>
          );
        }
        if (cue.name === "horn") {
          return (
            <g key={i} data-cue={i} display="none" strokeLinecap="round">
              {([["#14181b", 13], ["#ffdf40", 7]] as const).map(([ink, width]) => (
                <path key={ink} d="M0 -6 V-30 M-17 -2 L-29 -22 M17 -2 L29 -22" stroke={ink} strokeWidth={width} fill="none" />
              ))}
            </g>
          );
        }
        if (cue.name === "startle" || cue.name === "question") {
          const asks = cue.name === "question";
          return (
            <g key={i} data-cue={i} display="none">
              <circle r={asks ? 27 : 20} fill={asks ? "#fffdf6" : "#ffdf40"} stroke="#14181b" strokeWidth="3" />
              <text y={asks ? 14 : 11} textAnchor="middle" className="bd-mark" fontSize={asks ? 42 : 32} fill={asks ? "#3f2f9a" : "#c21f26"}>
                {asks ? "?" : "!"}
              </text>
            </g>
          );
        }
        return null;
      })}
    </g>
  );
});

/* ------------------------------------------------------------------ the ward's roofs */

/** The same numbers every time, without three.js behind them. */
function roller(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const ROOFS = ["#80483a", "#734035", "#8f5542", "#5f625e", "#6c6e67", "#54706c", "#776048"];
const STRIPES = ["#c9503d", "#2c7a68", "#3a689c", "#d2932f"];
const LEAVES = ["#3c7a55", "#357050", "#4a8a5e"];
const EDGE = 1700;

/** Everything beside the road, from above. It never changes while a junction is up. */
const Town = memo(function Town({ scene }: { scene: SceneId }) {
  const plan = PLANS[scene];
  const roll = roller(plan.seed);
  const round = SCENES[scene].map === "roundabout";
  const open = round ? 262 : FRONT;
  const parts: React.ReactNode[] = [];
  for (const sx of [1, -1] as const) {
    for (const sy of [1, -1] as const) {
      for (const on of ["ns", "ew"] as const) {
        /** A box standing `deep` behind the frontage, from s0 to s1 along the street. */
        const lot = (s0: number, s1: number, d0: number, d1: number) => {
          const [ax, bx, ay, by] = on === "ns" ? [d0, d1, s0, s1] : [s0, s1, d0, d1];
          return { x: n(Math.min(sx * ax, sx * bx)), y: n(Math.min(sy * ay, sy * by)), width: n(Math.abs(bx - ax)), height: n(Math.abs(by - ay)) };
        };
        const key = `${sx}${sy}${on}`;
        for (let s = open + (on === "ew" ? 195 : 5), i = 0; s < EDGE; i++) {
          const w = 78 + 32 * roll();
          const [roof, tank, shop, deep] = [roll(), roll(), roll(), 170 + 60 * roll()];
          if (vacant(scene, sx, sy, on, s, s + w)) {
            const body = lot(s + 1.5, s + w - 1.5, FRONT, FRONT + deep);
            parts.push(
              <g key={`${key}${i}`}>
                <rect {...lot(s + 1.5, s + w - 1.5, FRONT, FRONT + deep)} x={body.x + 5} y={body.y + 8} fill="#0f241f" opacity=".45" />
                <rect {...body} fill={ROOFS[Math.floor(roof * ROOFS.length)]} />
                <rect {...lot(s + 1.5, s + w - 1.5, FRONT + deep * 0.52, FRONT + deep)} fill="#000" opacity=".13" />
                {tank > 0.5 && <rect {...lot(s + w * 0.3, s + w * 0.62, FRONT + 34, FRONT + 58)} rx="11" fill="#aebbb8" />}
                {shop < plan.houses.awnings && <rect {...lot(s + 5, s + w - 5, FRONT - 26, FRONT)} fill={STRIPES[Math.floor((shop * 97) % STRIPES.length)]} />}
              </g>,
            );
          }
          s += w;
        }
        // the trees along the kerb
        for (let s = open + 80 + 60 * roll(), i = 0; s < EDGE; s += (190 + 60 * roll()) / Math.max(0.3, plan.trees), i++) {
          const spot = lot(s, s, 116, 116);
          const r = 21 + 8 * roll();
          const flame = scene === "crossing";
          parts.push(
            <g key={`${key}t${i}`} transform={`translate(${spot.x} ${spot.y})`}>
              <circle cx="5" cy="8" r={n(r)} fill="#0f241f" opacity=".4" />
              <circle r={n(r)} fill={flame ? "#b8452f" : LEAVES[i % 3]} />
              <circle cx="-5" cy="-6" r={n(r * 0.55)} fill={flame ? "#d9603c" : "#5b9d6e"} />
            </g>,
          );
        }
      }
    }
  }
  // yards and back roofs inside each block, kept in the dark: nobody drives there
  const backs = Array.from({ length: 96 }, (_, i) => {
    const [x, y] = [400 + 1300 * roll(), 420 + 1200 * roll()];
    const [w, h] = [50 + 110 * roll(), 50 + 90 * roll()];
    return <rect key={i} x={n(i % 2 ? x : -x - w)} y={n(i % 4 < 2 ? y : -y - h)} width={n(w)} height={n(h)} fill={roll() > 0.35 ? "#29463d" : "#234c3b"} />;
  });
  // A landmark on a corner has two fronts and is still one building.
  const lots = plan.plots.filter((plot, i, all) => all.findIndex((other) => other.what === plot.what && String(other.corner) === String(plot.corner)) === i);
  return (
    <g>
      {backs}
      {parts}
      {lots.map((plot) => (
        <Lot key={`${plot.what}${plot.corner}`} plot={plot} />
      ))}
    </g>
  );
});

/** A landmark from above, drawn once for its block whichever street it faces. */
function Lot({ plot: { what, corner: [sx, sy], on, from, to } }: { plot: Plot }) {
  const long = Math.min(to, EDGE) - from;
  // Drawn as if along a street running up the page on the left: x is into the block, y along the street.
  const spin = on === "ns" ? `translate(${sx * FRONT} ${sy * from}) scale(${sx} ${sy})` : `translate(${sx * from} ${sy * FRONT}) matrix(0 ${sy} ${sx} 0 0 0)`;
  return <g transform={spin}>{shape(what, long)}</g>;
}

function shape(what: Plot["what"], long: number) {
  const rows = (step: number, make: (y: number, i: number) => React.ReactNode) => Array.from({ length: Math.floor(long / step) }, (_, i) => make((i + 0.5) * step, i));
  switch (what) {
    case "cinema":
      return (
        <>
          <rect x="6" y="10" width="250" height={long} fill="#0f241f" opacity=".45" />
          <rect width="250" height={long} fill="#b9604a" />
          <rect x="26" y="24" width="200" height={long - 48} fill="#a34f3c" />
          <rect x="-34" y="30" width="40" height={long - 60} fill="#e9c15a" />
          {rows(26, (y, i) => i > 0 && y < long - 30 && <circle key={i} cx="-27" cy={y} r="4" fill="#fff6d8" />)}
        </>
      );
    case "market":
      return (
        <>
          <rect x="6" y="10" width="220" height={long} fill="#0f241f" opacity=".45" />
          <rect width="220" height={long} fill="#c4643f" />
          <rect x="110" width="110" height={long} fill="#a34f33" />
          <path d={`M110 0 V${long}`} stroke="#e0a07c" strokeWidth="6" />
          {rows(74, (y, i) => <rect key={i} x="30" y={y - 14} width="46" height="28" fill="#f0dfb4" />)}
          {rows(66, (y, i) => (
            <g key={i} transform={`translate(-42 ${y})`}>
              <circle r="24" fill={["#c9503d", "#d2932f", "#2c7a68"][i % 3]} />
              <path d="M0 0 L0 -24 A24 24 0 0 1 17 -17 Z M0 0 L24 0 A24 24 0 0 1 17 17 Z M0 0 L0 24 A24 24 0 0 1 -17 17 Z M0 0 L-24 0 A24 24 0 0 1 -17 -17 Z" fill="#fff1d6" />
            </g>
          ))}
        </>
      );
    case "arcade":
      return (
        <>
          <rect x="6" y="10" width="200" height={long} fill="#0f241f" opacity=".45" />
          <rect width="200" height={long} fill="#9c5a3c" />
          <path d={`M66 0 V${long} M134 0 V${long}`} stroke="#7c422c" strokeWidth="5" />
          {rows(46, (y, i) => <circle key={i} cx="-18" cy={y} r="8" fill={["#e0402f", "#f2a93a", "#e7698c"][i % 3]} />)}
        </>
      );
    case "theatre":
      return (
        <>
          <rect x="66" y="10" width="250" height={long} fill="#0f241f" opacity=".4" />
          <rect x="60" width="250" height={long} fill="#e2d2ac" />
          <rect x="84" y="24" width="202" height={long - 48} fill="#cdb98c" />
          <circle cx="180" cy={long / 2} r="72" fill="#7a9c98" />
          <circle cx="180" cy={long / 2} r="50" fill="#93b3ad" />
          <circle cx="180" cy={long / 2} r="12" fill="#e9c15a" />
        </>
      );
    case "garden":
      return (
        <>
          <rect x="30" width="330" height={long} rx="40" fill="#3f7a55" />
          <path d={`M30 ${long / 2} H360`} stroke="#c9b88f" strokeWidth="26" />
          {rows(62, (y, i) => Math.abs(y - long / 2) > 30 && <circle key={i} cx={78 + (i % 2) * 40} cy={y} r="20" fill={["#e7698c", "#f2c33a", "#ef7d4a"][i % 3]} />)}
          {rows(96, (y, i) => <circle key={`t${i}`} cx={230 + (i % 2) * 60} cy={y} r="36" fill="#4f9468" />)}
        </>
      );
    case "school":
      return (
        <>
          <rect width="452" height={long} fill="#c9a879" />
          <path d={`M4 0 V${long}`} stroke="#ecd79a" strokeWidth="8" />
          <rect x="230" y="20" width="150" height={long - 40} fill="#0f241f" opacity=".4" />
          <rect x="222" y="12" width="150" height={long - 40} fill="#a9553c" />
          <path d={`M297 12 V${long - 28}`} stroke="#d28f6d" strokeWidth="5" />
          <circle cx="112" cy={long / 2} r="9" fill="#efe9d8" />
          <path d={`M112 ${long / 2} h58 v38 h-58 z`} fill="#d5281f" />
          {[0.2, 0.36, 0.7, 0.86].map((u) => <circle key={u} cx="70" cy={long * u} r="34" fill="#c9492f" />)}
        </>
      );
    case "hospital":
      return (
        <>
          <rect width="372" height={long} fill="#46745f" />
          <path d={`M4 0 V${long}`} stroke="#eef2ea" strokeWidth="9" />
          <rect x="78" y="30" width="230" height={long - 60} fill="#0f241f" opacity=".4" />
          <rect x="70" y="20" width="230" height={long - 60} fill="#dfe6df" />
          <rect x="92" y="42" width="186" height={long - 104} fill="#cdd8d2" />
          <path transform={`translate(185 ${long / 2 - 10}) scale(2.1)`} d="M-9 -27 h18 v18 h18 v18 h-18 v18 h-18 v-18 h-18 v-18 h18 z" fill="#d3342b" />
        </>
      );
    case "canal":
      return (
        <>
          <rect x="6" width="720" height={long} fill="#2f7f92" />
          <path d={`M4 0 V${long}`} stroke="#e9dfc6" strokeWidth="7" />
          {rows(120, (y, i) => <path key={i} d={`M${60 + (i % 5) * 120} ${y} q14 -9 28 0 t28 0`} stroke="#7cc0c8" strokeWidth="4" fill="none" strokeLinecap="round" />)}
          {rows(460, (y, i) => (
            <path key={`b${i}`} transform={`translate(${180 + (i % 2) * 210} ${y})`} d="M0 -56 C22 -30 22 30 0 56 C-22 30 -22 -30 0 -56 Z" fill="#8a5a35" stroke="#5e3b22" strokeWidth="4" />
          ))}
        </>
      );
  }
}

/** Hung over the street, so it is drawn over the traffic. */
function Overhead({ scene }: { scene: SceneId }) {
  if (scene !== "crossroads") return null;
  return (
    <g>
      {[-430, 470].map((y) => (
        <g key={y}>
          <path d={`M-188 ${y} Q0 ${y + 26} 188 ${y}`} stroke="#14181b" strokeWidth="2" fill="none" opacity=".7" />
          {[-150, -100, -50, 0, 50, 100, 150].map((x, i) => (
            <circle key={x} cx={x} cy={y + 13 * (1 - (x / 188) ** 2)} r="8" fill={["#e0402f", "#f2a93a", "#e7698c"][i % 3]} />
          ))}
        </g>
      ))}
    </g>
  );
}

const CSS = `
.bd { position: relative; overflow: hidden; background: #1d3b34; }
.bd > svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
.bd > svg:first-of-type { will-change: transform; }
.bd-white { position: absolute; inset: 0; display: none; background: #fff; pointer-events: none; }
.bd :is(.jn-lamp, .jn-brake, .jn-blink, .jn-beacon, .jn-eyes, [data-hide]) { display: none; }
.bd .jn-lamp[data-on], .bd [data-brake] .jn-brake, .bd .jn-beacon[data-on] { display: inline; }
.bd [data-lit="left"] .jn-blink--left, .bd [data-lit="right"] .jn-blink--right { display: inline; }
.bd [data-eyes="open"] .jn-eyes--open, .bd [data-eyes="wide"] .jn-eyes--wide, .bd [data-eyes="shut"] .jn-eyes--shut, .bd [data-eyes="happy"] .jn-eyes--happy { display: inline; }
.bd .jn-count { font: 700 24px/1 var(--ui, system-ui, sans-serif); font-variant-numeric: tabular-nums; }
.bd [data-count-box][data-dark] { opacity: .5; }
.bd .jn-plate { font: 700 7.4px/1 var(--ui, system-ui, sans-serif); }
.bd .bd-mark { font-family: var(--hand, cursive); }
`;

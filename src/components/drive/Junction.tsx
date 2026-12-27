"use client";
// The junction, from the seat beside the goldfish. This component keeps the clock of a ride and reports
// its moments; the 3D world behind it is loaded on its own, after the page.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { due, stage, waitingId } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { hush, motor, play, setMuted } from "@/lib/drive/sound";
import type { JunctionProps } from "@/lib/drive/types";
import type { World } from "./world/world";

/** Seconds the clock may move in one frame: a slow machine keeps time, a page that was away does not jump. */
const LONGEST = 0.4;
/** Once a machine has shown it needs the lighter world, it gets it from the start. */
let light: boolean | null = null;

export interface JunctionExtras {
  /** Holds the picture at this second instead of running the clock (the timeline page's slider). */
  at?: number;
  /** The car comes up the street to each junction. */
  arrive?: boolean;
  onWorld?(world: World): void;
}

export function Junction({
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
  arrive = true,
  onWorld,
}: JunctionProps & JunctionExtras) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [failed, setFailed] = useState(false);
  const [lite, setLite] = useState<boolean | null>(null);
  const still = mode === "still";

  /* the world, once */
  const tell = useEffectEvent((made: World) => onWorld?.(made));
  useEffect(() => {
    let made: World | null = null;
    let gone = false;
    let watch: ResizeObserver | null = null;
    void import("./world/world")
      .then(({ World, software }) => {
        const node = canvas.current;
        if (gone || !node) return;
        light ??= new URLSearchParams(window.location.search).has("lite") || software();
        if (light !== lite) return setLite(light); // a fresh canvas for it, then here again
        made = new World(node, light);
        made.onSlow = () => setLite((light = true));
        const fit = () => made?.resize(node.clientWidth, node.clientHeight);
        fit();
        watch = new ResizeObserver(fit);
        watch.observe(node);
        setWorld(made);
        tell(made);
      })
      .catch(() => {
        // No 3D on this machine: the ride is still timed, so the slip and the questions come as they should.
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      watch?.disconnect();
      hush();
      setWorld(null);
      made?.dispose();
    };
  }, [lite]);

  useEffect(() => setMuted(muted), [muted]);

  const cue = useEffectEvent((moment: ReturnType<typeof due>[number], run: number) => {
    if (moment.what === "verdict") {
      world?.verdict();
      onVerdict?.(run);
    } else if (moment.what === "done") {
      play("siren_off");
      onDone?.(run);
    } else {
      const { name, actor } = moment.cue;
      play(name, SCRIPTS[ending!].tracks.find((track) => track.id === actor)?.kind);
      world?.cue(moment.cue);
      onCue?.(name, actor);
    }
  });
  const live = useEffectEvent(() => ({ thinking, speed, at }));

  /* one run, or one wait */
  const waiting = ending === null;
  const played = useRef<number | null>(null);
  /** Where the ride is, kept outside the loop: a change to the lighter world goes on from the same second. */
  const clock = useRef<{ run: string; t: number; from: number }>({ run: "", t: 0, from: -1 });
  useEffect(() => {
    if (!world && !failed) return;
    const idle = stage(SCRIPTS[waitingId(scene)]);
    const ride = ending ? stage(SCRIPTS[ending]) : idle;
    world?.show(scene, idle, arrive && !still && live().at === undefined);
    const again = ending !== null && played.current !== null;
    world?.begin(ride, again);
    played.current = ending === null ? null : runKey;

    const run = `${scene} ${ending} ${runKey}`;
    let { t, from } = clock.current.run === run && !waiting ? clock.current : { t: 0, from: -1 };
    let before = 0;
    let frame = 0;
    const tick = (now: number) => {
      const { thinking, speed, at } = live();
      const real = before ? Math.min(LONGEST, (now - before) / 1000) : 0;
      if (before && !still) world?.pace(now - before);
      before = now;
      if (at !== undefined) t = at;
      else if (still) t = waiting ? 0 : ride.script.end;
      else if (!waiting) t += real * speed;
      if (!waiting && (at === undefined || (t > from && t - from < 0.2))) {
        for (const moment of due(ride.script, still ? ride.script.verdictAt - 0.001 : from, t)) cue(moment, runKey);
      }
      from = waiting ? -1 : t;
      clock.current = { run, t, from };
      world?.draw({ ride, t, waiting, thinking, life: still ? 0 : now / 1000, still }, still ? 1 : real * speed);
      if (white.current) {
        const flash = world && !still ? world.flash : 0;
        white.current.style.opacity = String(flash);
        white.current.style.display = flash > 0 ? "block" : "none";
      }
      if (!still) motor(waiting ? (thinking ? 0.3 : 0.05) : Math.min(1, ride.frame(t).actors[0].speed / 300));
      // Standing still, one picture is enough; a second look follows once the lettering has loaded.
      if (!still) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const later = still ? window.setTimeout(() => world?.draw({ ride, t, waiting, thinking: false, life: 0, still }, 1), 900) : 0;
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
      play("siren_off");
    };
  }, [world, failed, scene, ending, runKey, waiting, still, arrive]);

  return (
    <div className={`jn ${className ?? ""}`} role="img" aria-label={label}>
      <canvas key={String(lite)} ref={canvas} className="jn-canvas" data-ready={world ? "" : undefined} />
      {lite === false && <div className="jn-grain" />}
      <div ref={white} className="jn-white" />
    </div>
  );
}

"use client";
// The junction, from the seat beside the goldfish. This component keeps the clock of a ride and reports
// its moments; the 3D world behind it is loaded on its own, after the page.
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import { carryOn, due, HELD, onward, stage, waitingId, type Staged } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, type EndingId, type SceneId } from "@/lib/drive/types";
import { duck, goBy, hush, listen, motor, moveSiren, play, rain, setMuted } from "@/lib/drive/sound";
import type { Anchors, Note, WorldProps } from "@/lib/drive/types";
import tallStill from "./world/still-tall.jpg";
import wideStill from "./world/still-wide.jpg";
import type { Now, World } from "./world/world";

/** Seconds the clock may move in one frame: a slow machine keeps time, a page that was away does not jump. */
const LONGEST = 0.4;
/** Tried once, before anything is shown, and then kept: whether this machine gets the lighter world. */
let light: boolean | null = null;
/** Even that is too much for it, or it has no 3D at all: the picture from above. */
let flat = false;
const Board = lazy(() => import("./Board").then(({ Board }) => ({ default: Board })));

/** Seconds the street takes to run back to the question. */
const BACK = 0.9;
/** Where one picture cannot move into the next, it melts into it. */
const MELTS = 450;
/** How quickly the clock takes up a new speed, a second. */
const EAGER = 5;
/** An answer is given: the note lands on its clip and the motor picks up before the car moves. */
const GATHERS = 0.35;
/** Seconds the motor is ahead of the car: it is heard to pick up before anything moves. */
const HEARD_FIRST = 0.2;
/** Seconds before a cue in which no horn from far off may be taken for it. */
const HEEDS = 1.5;
/** The clock all but stands while it does. */
const STANDS = 0.05;
/** The passenger gets out: seconds after the verdict at which the taxi begins to pull up, and how gently. */
const PULLS_UP = { after: 0.3, rate: 2.2 };
/** How much of the camera's flash fills the car. The burst is on its pole; the note must stay readable. */
const GLARE = 0.07;
const NONE: readonly Note[] = [];

export interface JunctionExtras {
  /** The goldfish is asking: the road goes as far as the question and is held there. */
  at?: number;
  /** `at` is the very second to show (the timeline page's slider). */
  exact?: boolean;
  /** The exam is near: its yard may be built. */
  yardSoon?: boolean;
  /** The picture is up; null when it is the one from above. */
  onWorld?(world: World | null): void;
}

export function Junction(props: WorldProps & JunctionExtras) {
  const [above, setAbove] = useState(flat);
  const { onWorld, onWords } = props;
  useEffect(listen, []);
  // Whoever asked for no motion gets the whole junction in one drawing instead of a frozen seat.
  if (!above && props.mode !== "still") return <Seat {...props} onFlat={() => setAbove((flat = true))} />;
  return (
    <Suspense
      fallback={
        <div className={`jn ${props.className ?? ""}`} role="img" aria-label={props.label}>
          <Still />
        </div>
      }
    >
      <Board
        {...props}
        onReady={() => {
          onWords?.([]);
          onWorld?.(null);
        }}
      />
    </Suspense>
  );
}

/** The first picture of the world, taken beforehand: there with the page, and gone once the world itself is. */
function Still() {
  return (
    <picture>
      <source media="(max-aspect-ratio: 9/10)" srcSet={tallStill.src} />
      {/* A plain img: it has to be in the first bytes of the page, at the size it was taken. */}
      <img className="jn-still" src={wideStill.src} alt="" fetchPriority="high" decoding="sync" />
    </picture>
  );
}

function Seat({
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
  notes = NONE,
  approach = "street",
  listening = false,
  idle,
  rewindKey = 0,
  ticket,
  quality = "full",
  light: hour = "afternoon",
  sky = "clear",
  rider = null,
  halt = null,
  alights = null,
  yardSoon = false,
  onHalt,
  onAnchors,
  onWords,
  at,
  exact = false,
  onWorld,
  onFlat,
}: WorldProps & JunctionExtras & { onFlat(): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const white = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<World | null>(null);
  const [lite, setLite] = useState<boolean | null>(null);
  const still = mode === "still";
  const giveUp = useEffectEvent(() => onFlat());
  const first = useEffectEvent(() => scene);

  /* the world, once */
  const halted = useEffectEvent((step: "sat" | "off") => {
    if (step === "sat") play("door", undefined, 0.6);
    onHalt?.(step);
  });
  const tell = useEffectEvent((made: World) => onWorld?.(made));
  useEffect(() => {
    let made: World | null = null;
    let gone = false;
    let watch: ResizeObserver | null = null;
    if (new URLSearchParams(window.location.search).get("look") === "board") return giveUp();
    void import("./world/world")
      .then(async ({ World, software }) => {
        const node = canvas.current;
        if (gone || !node) return;
        light ??= quality === "low" || new URLSearchParams(window.location.search).has("lite") || software();
        if (light !== lite) return setLite(light); // a fresh canvas for it, then here again
        made = new World(node, light);
        const fit = () => made?.resize(node.clientWidth, node.clientHeight);
        fit();
        // The only moment at which anything is chosen: behind the still, before the first ride.
        const copes = await made.open(first());
        if (gone) return;
        if (copes === "slow" && !light) return setLite((light = true));
        // A graphics card keeps the street, however busy it is just now; only a machine that paints
        // every point with its processor is sent to the view from above.
        if (copes === "slow" && software()) return giveUp();
        watch = new ResizeObserver(() => {
          fit();
          again.current?.();
        });
        watch.observe(node);
        made.onPass = goBy;
        made.onHalt = halted;
        made.onOut = () => play("door", undefined, 0.6);
        setWorld(made);
        tell(made);
      })
      .catch((reason) => {
        console.warn("No 3D here:", reason);
        if (!gone) giveUp();
      });
    return () => {
      gone = true;
      watch?.disconnect();
      hush();
      setWorld(null);
      made?.dispose();
    };
    // The first quality asked for decides; a change in mid-ride would show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lite]);

  useEffect(() => setMuted(muted), [muted]);
  useEffect(() => duck(listening), [listening]);
  useEffect(() => world?.notes(notes), [world, notes]);
  useEffect(() => {
    if (ticket !== undefined) world?.ticket(ticket);
  }, [world, ticket]);

  const cue = useEffectEvent((moment: ReturnType<typeof due>[number], run: number) => {
    if (moment.what === "verdict") {
      world?.verdict(still);
      if (ENDINGS[ending!].fine && !still && rider !== "teacher") play("paper");
      onVerdict?.(run);
    } else if (moment.what === "done") {
      play("siren_off");
      onDone?.(run);
    } else {
      const { name, actor } = moment.cue;
      play(name, SCRIPTS[ending!].tracks.find((track) => track.id === actor)?.kind, world?.side(name === "flash" ? "camera" : name === "whistle" ? "officer" : actor));
      world?.cue(moment.cue);
      onCue?.(name, actor);
    }
  });
  const live = useEffectEvent(() => ({ thinking, speed, at, idle, exact, rider, alights }));
  /** What the picture says in letters, and where things stand in it: told only when it changes. */
  const said = useRef("");
  const stood = useRef("");
  const report = useEffectEvent(() => {
    if (!world) return;
    const { words } = world;
    const all = words.join("\n");
    if (all !== said.current) {
      said.current = all;
      if (root.current) root.current.dataset.words = words.join(" ");
      onWords?.(words);
    }
    if (!onAnchors) return;
    const anchors: Anchors = world.anchors();
    const where = JSON.stringify(anchors);
    if (where !== stood.current) {
      stood.current = where;
      onAnchors(anchors);
    }
  });

  /** Draws the last picture once more; a canvas that changed its size is empty until then. */
  const again = useRef<(() => void) | null>(null);

  /** Keeps what is on screen for a moment and lets it fade over whatever comes next. */
  const melt = useEffectEvent(() => {
    const [from, over] = [canvas.current, last.current];
    if (!from || !over || !again.current || still) return;
    again.current();
    over.width = from.width;
    over.height = from.height;
    over.getContext("2d")!.drawImage(from, 0, 0);
    over.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MELTS, easing: "ease-in-out" });
  });

  /* one run, or one wait: whatever is on screen moves on into it */
  const waiting = ending === null;
  /** What is on screen, kept outside the loop: the next picture starts from there. */
  const stands = useRef<{ scene: SceneId | "kerb" | "yard"; ending: EndingId | null; ride: Staged; t: number; run: number; speed: number } | null>(null);
  const wound = useRef(rewindKey);
  useEffect(() => {
    if (!world) return;
    if (halt && !still) {
      // The taxi stands for somebody: the picture has its own clock, and no ride plays.
      const idling = stage(SCRIPTS["amber.stall"]);
      if (stands.current) melt();
      world.halt(halt, idling);
      if (halt === "parked") world.seat(live().rider);
      stands.current = { scene: halt === "fare" ? "kerb" : "yard", ending: null, ride: idling, t: 0, run: runKey, speed: 1 };
      wound.current = rewindKey;
      let [then, frame] = [0, 0];
      const tick = (now: number) => {
        const real = then ? Math.min(LONGEST, (now - then) / 1000) : 0;
        if (then) world.pace(now - then);
        then = now;
        const picture: Now = { ride: idling, t: 0, waiting: true, thinking: false, life: now / 1000, still: false, real };
        world.draw(picture, real);
        again.current = () => world.draw({ ...picture, real: 0 }, 0);
        report();
        canvas.current?.toggleAttribute("data-ready", world.sees);
        motor(halt === "parked" ? 0 : 0.12);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    }
    const held = stage(SCRIPTS[waitingId(scene)]);
    const asks = waiting || ENDINGS[ending].kind === "stall";
    const before = stands.current;
    const here = before?.scene === scene ? before : null;
    const rode = here && here.ride !== held ? here : null;
    const turned = wound.current !== rewindKey;
    wound.current = rewindKey;

    let ride: Staged = held;
    let t = here && !rode ? here.t : 0;
    let back: { ride: Staged; t: number; to: number } | null = null;
    if (live().exact || still) {
      ride = ending ? stage(SCRIPTS[ending]) : held;
      t = 0;
      world.show(scene, held, false);
      world.begin(ride, before !== null);
    } else if (!here) {
      // Another place: the car is already on its way up the street to it.
      if (before && !(before.scene === "kerb" && scene === "amber")) melt();
      if (before && approach === "wipe") world.wipe();
      world.show(scene, held, approach === "street", before === null);
      world.begin(held);
      if (!asks) world.begin((ride = stage(SCRIPTS[ending])));
    } else if (asks) {
      t = rode ? HELD[scene] : t;
      const way = rode && turned ? carryOn(rode.ride.script) : null;
      if (way && rode!.t > way.from) {
        back = { ride: way, t: Math.min(rode!.t, way.script.end + 0.5), to: way.from };
        play("rewind");
        world.letGo();
      } else if (rode) {
        melt();
        world.begin(held, true);
      }
    } else {
      // From the question straight on; or up the street, if the goldfish has not come to it yet.
      const way = !rode && t > HELD[scene] - 0.3 ? carryOn(SCRIPTS[ending]) : null;
      ride = way ?? stage(SCRIPTS[ending]);
      if (!way && t > 0.05) melt();
      else if (rode) melt();
      t = way ? way.from : 0;
      world.begin(ride, !way && here.t > 0.05);
    }

    world.seat(live().rider);

    let from = -1;
    // What happened before the question is over: only its sounds would come again.
    if (!asks && t > 0) from = t - 0.001;
    let speeds = here && !rode ? here.speed : before ? 1 : 0;
    let gathers = !asks && t > 0 ? GATHERS : 0;
    let gone = 0;
    let marked = !asks && t > 0;
    const point = !asks ? (carryOn(ride.script)?.from ?? 0) : 0;
    let then = 0;
    let frame = 0;
    const show = (now: Now, dt: number) => {
      world.draw(now, dt);
      again.current = () => world.draw({ ...now, real: 0 }, 0);
      report();
      canvas.current?.toggleAttribute("data-ready", world.sees);
      if (!white.current) return;
      const flash = still ? 0 : world.flash;
      white.current.style.opacity = String(flash * GLARE);
      white.current.style.display = flash > 0 ? "block" : "none";
    };
    const tick = (now: number) => {
      const { thinking, speed, at, idle, exact, alights } = live();
      const real = then ? Math.min(LONGEST, (now - then) / 1000) : 0;
      if (then && !still) world.pace(now - then);
      then = now;
      const life = still ? 0 : now / 1000;
      if (back) {
        gone += real;
        const u = Math.min(1, gone / BACK);
        const where = back.t + (back.to - back.t) * u * u * (3 - 2 * u);
        show({ ride: back.ride, t: where, waiting: false, thinking: false, life, still, back: true, real }, real);
        if (u === 1) {
          back = null;
          world.rewound(held);
        }
        frame = requestAnimationFrame(tick);
        return;
      }
      if (gathers > 0) speeds = Math.min(speeds, STANDS);
      else if (alights && !asks && t > ride.script.verdictAt + PULLS_UP.after) speeds *= Math.exp(-PULLS_UP.rate * real);
      else speeds += (speed - speeds) * (1 - Math.exp(-EAGER * real));
      gathers -= real;
      let rate = speeds;
      if (exact && at !== undefined) t = at;
      else if (still) t = waiting ? 0 : ride.script.end;
      else if (!asks) {
        const to = onward(ride.script, t, real * speeds);
        if (real > 0) rate = (to - t) / real;
        t = to;
      } else if (at !== undefined || waiting) {
        // As far as the question, and no further; the road never jumps there.
        if (world.arrived && t < HELD[scene]) t = Math.min(HELD[scene], t + real * Math.max(rate, Math.min(1, t * 3 + 0.25)));
      } else t += real * rate;
      const tells = !waiting && (exact ? at === undefined || (t > from && t - from < 0.2) : at === undefined);
      if (tells) for (const moment of due(ride.script, still ? ride.script.verdictAt - 0.001 : from, t)) cue(moment, runKey);
      from = tells ? t : -1;
      if (!asks && !marked && t >= point) {
        marked = true;
        world.mark();
      }
      stands.current = { scene, ending, ride, t, run: runKey, speed: speeds };
      show({ ride, t, waiting, thinking, idle, life, still, rate, real, stands: alights !== null && speeds < 0.06 }, still ? 1 : real * rate);
      if (!still) {
        const slow = asks || real === 0 || speeds < 0.02 ? 1 : rate / speeds;
        const soon = asks ? 0 : ride.frame(t + HEARD_FIRST).actors[0].speed * slow * (gathers > HEARD_FIRST ? 0 : speed);
        const busy = !asks && ride.script.cues.some((cue) => cue.t > t && cue.t < t + HEEDS);
        motor(asks ? (thinking ? 0.3 : 0.05) : Math.min(1, soon / 300), slow, busy);
        if (scene === "ambulance") moveSiren(world.side("amb"));
      }
      // Standing still, one picture is enough; a second look follows once the lettering has loaded.
      if (!still) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const later = still ? window.setTimeout(() => again.current?.(), 900) : 0;
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
      play("siren_off");
    };
  }, [world, scene, ending, runKey, waiting, still, approach, rewindKey, halt]);

  // After the effect above: what melts away keeps the light it had.
  useEffect(() => world?.weather(hour, sky), [world, hour, sky, scene, halt]);
  useEffect(() => rain(sky === "rain"), [sky]);
  useEffect(() => {
    if (alights) world?.alight(alights === "glad");
  }, [world, alights]);
  useEffect(() => {
    if (yardSoon) world?.expect();
  }, [world, yardSoon, scene]);

  /* the streets still to come, once the first one is up */
  useEffect(() => world?.ahead(), [world]);

  return (
    <div ref={root} className={`jn ${className ?? ""}`} data-light={hour} role="img" aria-label={label}>
      <Still />
      <canvas key={String(lite)} ref={canvas} className="jn-canvas" data-ready={world ? "" : undefined} />
      <canvas ref={last} className="jn-last" />
      <div ref={white} className="jn-white" />
    </div>
  );
}

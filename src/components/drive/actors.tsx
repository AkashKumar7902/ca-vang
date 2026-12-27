import type { ActorFrame, FishFrame } from "@/lib/drive/player";
import type { ActorKind } from "@/lib/drive/types";

/**
 * Everyone on the road, drawn from above with the nose up at 0,0. Junction.tsx moves them.
 * Parts that change carry data-p; paintActor and paintFish below are the only code that touches them.
 */

const BLACK = "#14181b";
const GLASS = "#1d2b35";
const BEAM = "#fff3b0";
const TAIL = "#a03a33";
const BRAKE = "#ff3b2f";
const BLINK = "#ffae00";

const TINTS: Record<string, { body: string; edge: string; roof: string }> = {
  blue: { body: "#3d7edb", edge: "#2b5fae", roof: "#5591e6" },
  grey: { body: "#b8c2c9", edge: "#8b979f", roof: "#cdd5da" },
};

function Wheels({ x = 24, front = -28, back = 29 }: { x?: number; front?: number; back?: number }) {
  return (
    <g fill={BLACK}>
      {[-x, x].flatMap((cx) => [front, back].map((cy) => <rect key={`${cx} ${cy}`} x={cx - 4.5} y={cy - 9} width="9" height="18" rx="3" />))}
    </g>
  );
}

/** Tail lamps, always there, and their glow when braking. */
function TailLamps({ x, y }: { x: number; y: number }) {
  return (
    <>
      {[-x, x].map((cx) => (
        <rect key={cx} x={cx - 5.5} y={y - 2.5} width="11" height="5" rx="2" fill={TAIL} />
      ))}
      <g className="jn-brake" fill={BRAKE}>
        {[-x, x].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy={y + 1} r="12" opacity=".34" />
            <rect x={cx - 6} y={y - 3} width="12" height="6" rx="2.4" />
          </g>
        ))}
      </g>
    </>
  );
}

function Blinkers({ x, front, back }: { x: number; front: number; back: number }) {
  return (
    <>
      {(["left", "right"] as const).map((side) => (
        <g key={side} className={`jn-blink jn-blink--${side}`} fill={BLINK}>
          {[front, back].map((y) => (
            <g key={y} transform={`translate(${side === "left" ? -x : x} ${y})`}>
              <circle r="13" opacity=".35" />
              <circle r="6" />
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

function Car({ tint = "blue" }: { tint?: string }) {
  const c = TINTS[tint] ?? { body: tint, edge: tint, roof: tint };
  return (
    <>
      <Wheels />
      <rect x="-25" y="-48" width="50" height="96" rx="15" fill={c.body} stroke={c.edge} strokeWidth="1.5" />
      <path d="M-13 -44 L-10 -24 M13 -44 L10 -24" stroke={c.edge} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M-20 -13 C-18 -23 -13 -25 0 -25 C13 -25 18 -23 20 -13 L16 -4 H-16 Z" fill={GLASS} />
      <path d="M-19 26 C-18 33 -12 35 0 35 C12 35 18 33 19 26 L15 19 H-15 Z" fill={GLASS} />
      <path d="M-21 -9 L-18 -2 V18 L-21 23 Z M21 -9 L18 -2 V18 L21 23 Z" fill={GLASS} />
      <rect x="-16" y="-6" width="32" height="27" rx="6" fill={c.roof} />
      <path d="M-12 -20 L-7 -21.5 L-10 -9 L-14 -8.5 Z" fill="#fff" opacity=".28" />
      <rect x="-22" y="-47" width="11" height="5" rx="2.2" fill={BEAM} />
      <rect x="11" y="-47" width="11" height="5" rx="2.2" fill={BEAM} />
      <TailLamps x={16.5} y={45} />
      <Blinkers x={22} front={-42} back={42} />
    </>
  );
}

function Bike() {
  return (
    <>
      <rect x="-3.6" y="-30" width="7.2" height="17" rx="3.4" fill={BLACK} />
      <rect x="-3.6" y="13" width="7.2" height="17" rx="3.4" fill={BLACK} />
      <path d="M-5 -20 C-7 -12 -6 -8 -4 -5 H4 C6 -8 7 -12 5 -20 C3 -23 -3 -23 -5 -20 Z" fill="#d9483b" />
      <path d="M-6.5 4 H6.5 L7.5 18 C6 23 -6 23 -7.5 18 Z" fill="#c03a2f" />
      <circle cy="-20" r="2.6" fill={BEAM} />
      <path d="M-11 -13 L-4 -16 H4 L11 -13" stroke={BLACK} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="-3.5" y="21" width="7" height="3.6" rx="1.4" fill={TAIL} />
      <g className="jn-brake" fill={BRAKE}>
        <circle cy="23" r="9" opacity=".35" />
        <rect x="-4" y="20.6" width="8" height="4.4" rx="1.6" />
      </g>
      {/* the rider */}
      <path d="M-9 2 L-10.5 -12 M9 2 L10.5 -12" stroke="#e9d9c0" strokeWidth="4" strokeLinecap="round" />
      <path d="M-11.5 4 C-11.5 -3 -6 -4 0 -4 C6 -4 11.5 -3 11.5 4 C11 10 6 12 0 12 C-6 12 -11 10 -11.5 4 Z" fill="#f3f0e6" stroke="#cfcabb" strokeWidth="1" />
      <circle r="7.8" cy="-1" fill="#ffd23f" stroke="#d9a90f" strokeWidth="1.2" />
      <path d="M0 -8.4 V5.8" stroke="#d9a90f" strokeWidth="1.6" />
      <path d="M-5 -4.5 a6.4 6.4 0 0 1 3 -3" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </>
  );
}

function Ambulance() {
  return (
    <>
      <Wheels x={25.5} front={-36} back={36} />
      <rect x="-27" y="-58" width="54" height="116" rx="11" fill="#fdfdfa" stroke="#c3ccc9" strokeWidth="1.5" />
      <path d="M-22 -39 C-20 -48 -12 -50 0 -50 C12 -50 20 -48 22 -39 L19 -29 H-19 Z" fill={GLASS} />
      <path d="M-15 -45 L-9 -47 L-12 -32 L-17 -32 Z" fill="#fff" opacity=".28" />
      <path d="M-24.5 -20 V52 M24.5 -20 V52" stroke="#e5332a" strokeWidth="4" />
      <rect x="-19" y="-24" width="38" height="8" rx="4" fill="#38444b" />
      {(["a", "b"] as const).map((name, i) => (
        <g key={name} data-p={`beacon-${name}`} className="jn-beacon" transform={`translate(${i ? 11 : -11} -20)`} fill={i ? "#2f6bff" : "#ff2f2f"}>
          <circle r="20" opacity=".32" />
          <rect x="-7" y="-4" width="14" height="8" rx="4" />
        </g>
      ))}
      <path d="M-5.5 -5 h11 v11 h11 v11 h-11 v11 h-11 v-11 h-11 v-11 h11 z" fill="#e5332a" />
      <path d="M0 42 V56" stroke="#c3ccc9" strokeWidth="1.5" />
      <rect x="-22" y="-57" width="11" height="5" rx="2.2" fill={BEAM} />
      <rect x="11" y="-57" width="11" height="5" rx="2.2" fill={BEAM} />
      <TailLamps x={18} y={54.5} />
      <Blinkers x={24} front={-52} back={52} />
    </>
  );
}

function Feet() {
  return (
    <g fill="#26313a">
      <ellipse data-p="foot-a" cx="-4.4" rx="2.9" ry="5" />
      <ellipse data-p="foot-b" cx="4.4" rx="2.9" ry="5" />
    </g>
  );
}

function Walker() {
  return (
    <>
      <Feet />
      <ellipse cx="-9" cy="-1" rx="2.6" ry="4.4" fill="#c98f63" />
      <ellipse cx="9" cy="-1" rx="2.6" ry="4.4" fill="#c98f63" />
      <ellipse rx="10.6" ry="6.4" fill="#e8c547" stroke="#b9952a" strokeWidth="1" />
      <circle cy="-.8" r="5.6" fill="#1f1a18" />
      <path d="M-3 -4.4 a4.6 4.6 0 0 1 4 -1" stroke="#6b5a52" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  );
}

/** Someone in a nón lá: from above, a straw cone. */
function Hat() {
  return (
    <>
      <Feet />
      <ellipse rx="11.4" ry="6.6" fill="#8a4f9e" />
      <circle r="11.6" fill="#ead9a4" stroke="#b79b58" strokeWidth="1.4" />
      <g fill="none" stroke="#c9ae6b" strokeWidth=".9">
        <circle r="8" />
        <circle r="4.4" />
        <path d="M0 0 L0 -11 M0 0 L9.5 -5.5 M0 0 L9.5 5.5 M0 0 L0 11 M0 0 L-9.5 5.5 M0 0 L-9.5 -5.5" opacity=".7" />
      </g>
      <path d="M0 0 L-9.6 -5.6 A11 11 0 0 1 0 -11 Z" fill="#fff" opacity=".35" />
      <circle r="1.5" fill="#a5894a" />
    </>
  );
}

/* ------------------------------------------------------------------ the goldfish */

function Eye({ side, r, pupil }: { side: 1 | -1; r: number; pupil: number }) {
  return (
    <g transform={`translate(${side * 7.4} -8.4)`}>
      <circle r={r} fill="#fff" stroke="#c95f08" strokeWidth=".9" />
      <circle cx={side * 0.5} cy="-1" r={pupil} fill="#1b1b2f" />
      <circle cx={side * 0.5 - 0.9} cy="-2" r={pupil * 0.36} fill="#fff" />
    </g>
  );
}

function Lid({ side, happy }: { side: 1 | -1; happy?: boolean }) {
  return (
    <g transform={`translate(${side * 7.4} -8.4)`}>
      <circle r="4.6" fill="#ff9c3a" stroke="#c95f08" strokeWidth=".9" />
      <path d={happy ? "M-2.9 1.2 Q0 -3.4 2.9 1.2" : "M-2.9 .2 H2.9"} fill="none" stroke="#1b1b2f" strokeWidth="1.7" strokeLinecap="round" />
    </g>
  );
}

/** A goldfish with telescope eyes, from above, nose up. */
function Goldfish() {
  return (
    <>
      <g data-p="tail">
        <path d="M0 8 C-4 11.5 -12 13 -13.5 21.5 C-8.5 19.5 -4 20.5 0 16 C4 20.5 8.5 19.5 13.5 21.5 C12 13 4 11.5 0 8 Z" fill="#ffb652" />
        <path d="M-1 11 C-4.5 13.5 -8.5 15.5 -10.5 19 M1 11 C4.5 13.5 8.5 15.5 10.5 19 M0 10 V15" stroke="#f0801c" strokeWidth=".9" fill="none" strokeLinecap="round" />
      </g>
      <path data-p="fin-left" d="M-6.5 -1.5 C-12 -3 -16.5 .5 -16 6.5 C-11.5 7 -8 5 -6 3 Z" fill="#ffc062" stroke="#f0801c" strokeWidth=".7" />
      <path data-p="fin-right" d="M6.5 -1.5 C12 -3 16.5 .5 16 6.5 C11.5 7 8 5 6 3 Z" fill="#ffc062" stroke="#f0801c" strokeWidth=".7" />
      <path d="M0 -14.6 C5.6 -14.6 8.8 -9 8.6 -2 C8.4 4.6 4.6 9.6 2 12 H-2 C-4.6 9.6 -8.4 4.6 -8.6 -2 C-8.8 -9 -5.6 -14.6 0 -14.6 Z" fill="#ff8a1f" />
      <path d="M0 -14.6 C3.6 -14.6 6.2 -12.2 7.4 -8.6 C3 -6.8 -3 -6.8 -7.4 -8.6 C-6.2 -12.2 -3.6 -14.6 0 -14.6 Z" fill="#ffa748" />
      <path d="M0 -6.6 C2.6 -3 2.4 4.4 0 9.4 C-2.4 4.4 -2.6 -3 0 -6.6 Z" fill="#e8650a" />
      <path d="M-5.9 -1.4 q1.4 1.7 2.8 0 M3.1 -1.4 q1.4 1.7 2.8 0 M-5.2 2.8 q1.2 1.5 2.4 0 M2.8 2.8 q1.2 1.5 2.4 0" stroke="#e8650a" strokeWidth=".9" fill="none" strokeLinecap="round" />
      <ellipse cy="-14" rx="1.9" ry="1.2" fill="#c2410c" />
      <g data-p="eyes" data-eyes="open">
        <g className="jn-eyes jn-eyes--open">
          <Eye side={-1} r={4.6} pupil={2.7} />
          <Eye side={1} r={4.6} pupil={2.7} />
        </g>
        <g className="jn-eyes jn-eyes--wide">
          <Eye side={-1} r={5.9} pupil={2} />
          <Eye side={1} r={5.9} pupil={2} />
        </g>
        <g className="jn-eyes jn-eyes--shut">
          <Lid side={-1} />
          <Lid side={1} />
        </g>
        <g className="jn-eyes jn-eyes--happy">
          <Lid side={-1} happy />
          <Lid side={1} happy />
        </g>
      </g>
    </>
  );
}

const DROPS = [-150, -95, -40, 15, 65, 120];
const BUBBLES = [
  [-14, -16, 3.6],
  [13, -20, 4.8],
  [-20, 6, 3],
  [21, 2, 3.6],
  [0, -26, 2.8],
];
/** The middle of the bowl, a little behind the middle of the car. */
const BOWL_Y = 4;

/** The goldfish's car: a cream roadster whose whole cabin is its bowl. */
function FishCar() {
  return (
    <>
      <Wheels />
      {/* mirrors like little fins */}
      <path d="M-23 -23 C-29 -24 -31 -19 -29 -15 C-27 -15 -25 -16 -23 -18 Z M23 -23 C29 -24 31 -19 29 -15 C27 -15 25 -16 23 -18 Z" fill="#ff8a1f" />
      <path
        d="M-13 -48 H13 C21 -48 25 -42 25 -33 V35 C25 43 21 48 14 48 H-14 C-21 48 -25 43 -25 35 V-33 C-25 -42 -21 -48 -13 -48 Z"
        fill="#f8f0de"
        stroke="#cbbd9b"
        strokeWidth="1.5"
      />
      <path d="M-4.6 -47.2 H-1 V-20 H-4.6 Z M1 -47.2 H4.6 V-20 H1 Z" fill="#ff8a1f" />
      <path d="M-16 -41 C-15 -33 -15 -28 -17 -22 M16 -41 C15 -33 15 -28 17 -22" stroke="#d9ccab" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <ellipse cx="-16.5" cy="-43" rx="5.4" ry="4.2" fill={BEAM} stroke="#cbbd9b" strokeWidth="1.4" />
      <ellipse cx="16.5" cy="-43" rx="5.4" ry="4.2" fill={BEAM} stroke="#cbbd9b" strokeWidth="1.4" />
      <rect x="-17.5" y="31.6" width="35" height="10" rx="2.2" fill="#1f5fbf" />
      <text y="39.4" textAnchor="middle" className="jn-plate" fill="#fff">
        TẬP LÁI
      </text>
      <TailLamps x={16.5} y={45.5} />

      <g transform={`translate(0 ${BOWL_Y})`}>
        <circle r="25.4" fill="#d6c7a4" />
        <circle r="23" fill="#55bccd" />
        <g data-p="water">
          <circle r="19.5" fill="#79d3df" />
          <ellipse cx="-7" cy="-9" rx="10" ry="6" transform="rotate(-38 -7 -9)" fill="#b9eef2" opacity=".75" />
          <path d="M14 13 C17 9 15 6 17.5 2 M11 16 C11 12 14 10 13 7" stroke="#2f9a6b" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="-12" cy="13" r="2" fill="#d9c7a0" />
          <circle cx="-8" cy="16.4" r="1.6" fill="#c5b184" />
          <g data-p="swim">
            <Goldfish />
          </g>
        </g>
        <circle r="23" fill="none" stroke="#f4fffd" strokeWidth="3.4" />
        <circle r="24.9" fill="none" stroke="#94aeaa" strokeWidth=".9" />
        <path d="M-17.5 -7 A19 19 0 0 1 -8 -17" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="round" opacity=".95" />
        <path d="M17.6 7.4 A19 19 0 0 1 13.4 13.4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".6" />
        <g data-p="splash" data-hide="">
          {DROPS.map((turn, i) => (
            <path key={turn} data-turn={turn} d="M0 -4.6 C2.4 -1.4 2.6 .2 2.6 1 A2.6 2.6 0 0 1 -2.6 1 C-2.6 .2 -2.4 -1.4 0 -4.6 Z" fill={i % 2 ? "#b9eef2" : "#79d3df"} stroke="#fff" strokeWidth=".8" />
          ))}
        </g>
        <g data-p="joy" data-hide="" fill="#d8f6f8" fillOpacity=".55" stroke="#fff" strokeWidth="1.6">
          {BUBBLES.map(([x, y, r]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      </g>
      <Blinkers x={22} front={-41} back={42} />
    </>
  );
}

/* ------------------------------------------------------------------ one actor */

const SHADOW: Record<ActorKind, [w: number, h: number, r: number]> = {
  fish: [54, 98, 18],
  car: [54, 98, 18],
  bike: [20, 58, 10],
  ambulance: [58, 118, 14],
  walker: [22, 16, 8],
  hat: [24, 24, 12],
};

/** Always falls the same way on the picture, whichever way its owner points. */
export function Shadow({ kind }: { kind: ActorKind }) {
  const [w, h, r] = SHADOW[kind];
  return <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={r} fill="#000" opacity=".22" />;
}

export function Actor({ kind, tint }: { kind: ActorKind; tint?: string }) {
  switch (kind) {
    case "fish":
      return <FishCar />;
    case "car":
      return <Car tint={tint} />;
    case "bike":
      return <Bike />;
    case "ambulance":
      return <Ambulance />;
    case "walker":
      return <Walker />;
    case "hat":
      return <Hat />;
  }
}

/* ------------------------------------------------------------------ the parts that change */

const n = (value: number) => Math.round(value * 100) / 100;
const parts = new WeakMap<Element, Map<string, SVGElement | null>>();

function part(actor: Element, name: string): SVGElement | null {
  let known = parts.get(actor);
  if (!known) parts.set(actor, (known = new Map()));
  if (!known.has(name)) known.set(name, actor.querySelector<SVGElement>(`[data-p="${name}"]`));
  return known.get(name)!;
}

/** `life` is a clock that never stops: beacons and legs run on it. */
export function paintActor(node: SVGElement, actor: ActorFrame, life: number) {
  node.toggleAttribute("data-brake", actor.braking);
  if (actor.lit) node.dataset.lit = actor.lit;
  else delete node.dataset.lit;
  if (actor.kind === "ambulance") {
    const first = Math.floor(life * 8) % 2 === 0;
    part(node, "beacon-a")?.toggleAttribute("data-on", first);
    part(node, "beacon-b")?.toggleAttribute("data-on", !first);
  }
  if (actor.kind === "walker" || actor.kind === "hat") {
    const step = actor.speed > 3 ? 7 * Math.sin(actor.s * 0.19) : 0;
    part(node, "foot-a")?.setAttribute("cy", String(n(step - 2)));
    part(node, "foot-b")?.setAttribute("cy", String(n(-step - 2)));
  }
}

export interface Mood {
  /** Extra turn in degrees and drift in units: what it does when nothing is happening. */
  turn: number;
  drift: number;
  bob: number;
}

export function paintFish(node: SVGElement, fish: FishFrame, actor: ActorFrame, mood: Mood, life: number) {
  const set = (name: string, transform: string) => part(node, name)?.setAttribute("transform", transform);
  // It swims on the spot, faster when the car does.
  const beat = life * 5.2 + actor.s * 0.045;
  const sway = Math.sin(beat);
  set("water", `translate(${n(fish.waterX * 0.7)} ${n(fish.waterY * 0.55 + mood.bob)})`);
  set(
    "swim",
    `translate(${n(fish.waterX * 0.5 + mood.drift)} ${n(fish.waterY * 0.45 - 1.6)}) rotate(${n(fish.turn + mood.turn + sway * 2.4)}) scale(${n(fish.size)})`,
  );
  set("tail", `rotate(${n(-sway * 15)} 0 9)`);
  const paddle = 9 + 13 * Math.sin(life * 3.4);
  const flap = fish.size > 1.02 ? 34 : paddle;
  set("fin-left", `rotate(${n(flap)} -6.5 0)`);
  set("fin-right", `rotate(${n(-flap)} 6.5 0)`);
  const blinking = life % 3.7 > 3.58 && (fish.eyes === "open" || fish.eyes === "wide");
  const eyes = part(node, "eyes");
  if (eyes) eyes.dataset.eyes = blinking ? "shut" : fish.eyes;

  const splash = part(node, "splash");
  splash?.toggleAttribute("data-hide", fish.splash === null);
  if (splash && fish.splash !== null) {
    const out = 1 - (1 - fish.splash) ** 2;
    splash.setAttribute("opacity", String(n(1 - fish.splash ** 3)));
    for (const drop of splash.children) {
      drop.setAttribute("transform", `rotate(${drop.getAttribute("data-turn")}) translate(0 ${n(-19 - 21 * out)}) scale(${n(1.25 - 0.5 * fish.splash)})`);
    }
  }
  const joy = part(node, "joy");
  joy?.toggleAttribute("data-hide", fish.joy === null);
  if (joy && fish.joy !== null) {
    const u = fish.joy;
    joy.setAttribute("opacity", String(n(u < 0.15 ? u / 0.15 : 1 - ((u - 0.15) / 0.85) ** 2)));
    joy.setAttribute("transform", `scale(${n(0.8 + 0.75 * u)})`);
  }
}

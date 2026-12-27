import type { Frame } from "@/lib/drive/player";
import type { Lamp, MapId } from "@/lib/drive/types";

/**
 * The three junctions, seen from straight above. A map is one road shape drawn three
 * times: wide for the pavement, a little wide for the kerb, and itself for the road.
 * The land runs out to 3000 so a box of any shape shows more road and never an edge.
 */

export const PAINT = {
  land: "#1d3b34",
  walk: "#2c5249",
  kerb: "#4d6f65",
  road: "#5a6068",
  chalk: "#f3f0e6",
  dash: "#f2c230",
  black: "#14181b",
} as const;
const LAMP: Record<Lamp, string> = { red: "#ef3a2f", amber: "#ffbf1f", green: "#2fc36f" };

const FAR = 3000;
const CROSS = `M70 ${FAR} V104 A34 34 0 0 1 104 70 H${FAR} V-70 H104 A34 34 0 0 1 70 -104 V-${FAR} H-70 V-104 A34 34 0 0 1 -104 -70 H-${FAR} V70 H-104 A34 34 0 0 1 -70 104 V${FAR} Z`;
/** A ring of road to radius 172 with each arm opening out into it. */
const RING = [
  "M-172 0 A172 172 0 0 1 172 0 A172 172 0 0 1 -172 0 Z",
  ...[0, 90, 180, 270].map((turn) => {
    const at = (x: number, y: number) => {
      const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][turn / 90];
      return `${x * c - y * s} ${x * s + y * c}`;
    };
    return `M${at(-70, FAR)} L${at(-70, 236)} Q${at(-72, 176)} ${at(-126, 118)} L${at(126, 118)} Q${at(72, 176)} ${at(70, 236)} L${at(70, FAR)} Z`;
  }),
].join(" ");

const DASHES: Record<MapId, number> = { signal: 172, plain: 106, roundabout: 206 };

function Zebra({ turn }: { turn: number }) {
  return (
    <g transform={`rotate(${turn})`} fill={PAINT.chalk}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={-66.5 + i * 24} y="104" width="13" height="40" opacity=".92" />
      ))}
      <rect x="3" y="158" width="65" height="8" />
    </g>
  );
}

export function Ground({ map }: { map: MapId }) {
  const shape = map === "roundabout" ? RING : CROSS;
  const from = DASHES[map];
  return (
    <g>
      <rect x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR} fill={PAINT.land} />
      <path d={shape} fill="none" stroke={PAINT.walk} strokeWidth="48" strokeLinejoin="round" />
      <path d={shape} fill="none" stroke={PAINT.kerb} strokeWidth="6" strokeLinejoin="round" />
      <path d={shape} fill={PAINT.road} />
      <path
        d={`M0 ${from} V${FAR} M0 -${from} V-${FAR} M${from} 0 H${FAR} M-${from} 0 H-${FAR}`}
        stroke={PAINT.dash}
        strokeWidth="4"
        strokeDasharray="30 22"
        fill="none"
      />
      {map === "signal" && [0, 90, 180, 270].map((turn) => <Zebra key={turn} turn={turn} />)}
      {map === "roundabout" && <Island />}
    </g>
  );
}

function Island() {
  return (
    <g>
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} transform={`rotate(${turn})`} d="M6 178 H68" stroke={PAINT.chalk} strokeWidth="7" strokeDasharray="12 8" />
      ))}
      <circle r="81" fill={PAINT.kerb} />
      <circle r="78" fill="#e8e2d0" />
      <circle r="78" fill="none" stroke="#b9473d" strokeWidth="6" strokeDasharray="20.42 20.42" transform="rotate(4)" />
      <circle r="74" fill="#2f6350" />
      <circle r="58" fill="none" stroke="#3a7560" strokeWidth="5" strokeDasharray="1 13.2" strokeLinecap="round" />
      {/* the one tree */}
      <circle cx="7" cy="10" r="37" fill="#000" opacity=".2" />
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <circle key={turn} cx="19" r="19" transform={`rotate(${turn})`} fill="#3f8562" />
      ))}
      {[30, 102, 174, 246, 318].map((turn) => (
        <circle key={turn} cx="13" r="13" transform={`rotate(${turn})`} fill="#4f9a72" />
      ))}
      <circle cx="-5" cy="-6" r="11" fill="#66b088" />
    </g>
  );
}

/* ------------------------------------------------------------------ things on posts: above the traffic */

function Light({ x, y, lamp, face }: { x: number; y: number; lamp: Lamp; face: "ns" | "ew" }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r="10.5" fill="#262b2f" />
      <g data-lamp={`${face}-${lamp}`} className="jn-lamp" fill={LAMP[lamp]}>
        <circle r="25" opacity=".26" />
        <circle r="10.5" />
        <circle cx="-3.4" cy="-3.8" r="2.8" fill="#fff" opacity=".6" />
      </g>
    </g>
  );
}

const ORDER: Lamp[] = ["red", "amber", "green"];

export function Posts({ map }: { map: MapId }) {
  if (map === "roundabout") {
    return (
      <g transform="translate(104 214)">
        <circle cx="3" cy="5" r="21" fill="#000" opacity=".2" />
        <circle r="21" fill="#1f5fbf" stroke="#eef3f8" strokeWidth="2.4" />
        {[0, 120, 240].map((turn) => (
          <g key={turn} transform={`rotate(${turn}) scale(1.6)`}>
            <path d="M5.4 -4.2 A6.9 6.9 0 0 0 -3.8 -5.8" fill="none" stroke="#fff" strokeWidth="2.4" />
            <path d="M-7.6 -3.2 L-4.9 -8.6 L-1.9 -3.9 Z" fill="#fff" />
          </g>
        ))}
      </g>
    );
  }
  if (map !== "signal") return null;
  return (
    <g>
      <g transform="translate(132 -158)">
        <rect x="-15" y="-40" width="36" height="90" rx="10" fill="#000" opacity=".2" />
        <g data-count-box>
          <rect x="-18" y="-82" width="36" height="31" rx="6" fill={PAINT.black} />
          <text data-count x="0" y="-58" textAnchor="middle" className="jn-count" />
        </g>
        <rect x="-18" y="-45" width="36" height="90" rx="10" fill={PAINT.black} />
        {ORDER.map((lamp, i) => (
          <Light key={lamp} x={0} y={(i - 1) * 28} lamp={lamp} face="ns" />
        ))}
      </g>
      <g transform="translate(-164 132)">
        <rect x="-41" y="-13" width="90" height="36" rx="10" fill="#000" opacity=".2" />
        <rect x="-45" y="-18" width="90" height="36" rx="10" fill={PAINT.black} />
        {ORDER.map((lamp, i) => (
          <Light key={lamp} x={(i - 1) * 28} y={0} lamp={lamp} face="ew" />
        ))}
      </g>
      {/* the enforcement camera, watching the goldfish's stop line */}
      <g transform="translate(-118 -118) rotate(62)">
        <rect x="-10" y="-5" width="28" height="18" rx="4" fill="#000" opacity=".2" />
        <rect x="-24" y="-3" width="12" height="6" fill="#8fa19b" />
        <rect x="-14" y="-9.5" width="27" height="19" rx="4.5" fill="#dfe6e3" />
        <rect x="-10" y="-6" width="9" height="3" rx="1.5" fill="#ef3a2f" />
        <rect x="11" y="-6.5" width="7" height="13" rx="2.5" fill={PAINT.black} />
        <circle cx="15.5" r="3.4" fill="#5fa9c9" />
      </g>
    </g>
  );
}

/** Lights the lamps of a frame. */
export function paintLights(root: SVGElement, lights: Frame["lights"]) {
  const key = lights ? `${lights.ns} ${lights.ew} ${lights.count}` : "";
  if (root.dataset.lights === key) return;
  root.dataset.lights = key;
  root.querySelectorAll<SVGElement>("[data-lamp]").forEach((lamp) => {
    const [face, colour] = lamp.dataset.lamp!.split("-");
    lamp.toggleAttribute("data-on", lights?.[face as "ns" | "ew"] === colour);
  });
  const count = root.querySelector<SVGElement>("[data-count]");
  if (!count) return;
  count.textContent = lights?.count == null ? "" : String(lights.count);
  if (lights) count.setAttribute("fill", LAMP[lights.ns]);
  root.querySelector("[data-count-box]")?.toggleAttribute("data-dark", lights?.count == null);
}

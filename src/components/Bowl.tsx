import type { Mood } from "@/lib/types";

/**
 * The goldfish and its bowl: the one drawing in the product that carries state.
 *
 *   water level  = how many things the goldfish has been taught (right or wrong)
 *   pebbles      = one per belief; they look alike until the quiz marks them
 *   the fish     = what is happening now (listening, thinking, asking, cannot hear)
 *
 * Still by default for people who ask for reduced motion: every mood is also a
 * different eye and mouth, so nothing depends on movement.
 */

export type PebbleTone = "plain" | "right" | "wrong" | "fading";

export interface BowlProps {
  mood: Mood;
  /** Beliefs held, 0..total. Drives the water level. */
  known: number;
  total: number;
  pebbles?: { id: string; tone: PebbleTone }[];
  /** Short text for screen readers, e.g. "Cá Vàng knows 3 of 6 things and is listening". */
  label: string;
  /** Face the other way (default: looks to the left, toward the board). */
  faceRight?: boolean;
  className?: string;
}

const BOWL = "M92 64 C40 90 24 150 36 200 C50 262 104 300 160 300 C216 300 270 262 284 200 C296 150 280 90 228 64 Z";
const FLOOR = 300;
const BRIM = 84;

function waterTop(known: number, total: number) {
  // An untaught goldfish sits in a puddle; a fully taught one has a full bowl.
  const share = total > 0 ? Math.min(1, Math.max(0, known / total)) : 0;
  const fill = 0.17 + share * 0.72;
  return FLOOR - fill * (FLOOR - BRIM);
}

function wavePath(y: number) {
  let d = `M-160 ${y}`;
  for (let i = 0; i < 16; i++) d += ` q20 ${i % 2 ? 5 : -5} 40 0`;
  return `${d} V330 H-160 Z`;
}

function Eye({ mood }: { mood: Mood }) {
  if (mood === "delighted") {
    return <path d="M-31 -6 q7 -9 14 0" className="cv-ink" strokeWidth="2.6" fill="none" strokeLinecap="round" />;
  }
  if (mood === "deaf") {
    return <path d="M-31 -8 h13" className="cv-ink" strokeWidth="2.6" fill="none" strokeLinecap="round" />;
  }
  const big = mood === "listening" || mood === "curious";
  const up = mood === "thinking";
  const px = -25 + (mood === "confused" ? 1.5 : 0);
  const py = up ? -12 : -8;
  return (
    <g className="cv-eye">
      <circle cx="-24" cy="-8" r={big ? 10 : 9} fill="#fff" />
      <circle cx={px} cy={py} r={big ? 5.6 : 4.6} className="cv-pupil" />
      <circle cx={px - 1.6} cy={py - 2} r="1.6" fill="#fff" />
      {mood === "sleepy" && <path d="M-34 -9 a10 10 0 0 1 20 0 Z" className="cv-lid" />}
    </g>
  );
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case "curious":
    case "listening":
      return <ellipse cx="-41" cy="6" rx="2.4" ry="3" className="cv-mouth-open" />;
    case "delighted":
      return <path d="M-43 3 q3 8 10 3" className="cv-ink" strokeWidth="2.2" fill="none" strokeLinecap="round" />;
    case "confused":
      return <path d="M-43 7 q2 -3 4 0 t4 0" className="cv-ink" strokeWidth="2" fill="none" strokeLinecap="round" />;
    case "deaf":
    case "sleepy":
      return <path d="M-42 7 h6" className="cv-ink" strokeWidth="2" fill="none" strokeLinecap="round" />;
    default:
      return <path d="M-42 5 q3 4 6 1" className="cv-ink" strokeWidth="2" fill="none" strokeLinecap="round" />;
  }
}

/** Drawn facing left, centred on its own origin. */
function Fish({ mood }: { mood: Mood }) {
  return (
    <g className={`cv-fish cv-fish--${mood}`}>
      <g className="cv-tail">
        <path d="M30 0 C44 -8 58 -27 67 -31 C62 -14 62 -6 64 0 C62 6 62 14 67 31 C58 27 44 8 30 0 Z" fill="#FFA63D" />
        <path d="M36 0 C46 -5 55 -17 60 -22 M36 0 C46 5 55 17 60 22 M38 0 H60" stroke="#F0771A" strokeWidth="1.4" fill="none" opacity=".55" strokeLinecap="round" />
      </g>
      <path d="M12 -25 C6 -45 -16 -44 -21 -23 Z" fill="#F0771A" />
      <path d="M-44 0 C-44 -16 -24 -28 -2 -28 C17 -28 30 -14 34 0 C30 14 17 28 -2 28 C-24 28 -44 16 -44 0 Z" fill="url(#cv-body)" />
      <ellipse cx="-8" cy="12" rx="22" ry="9" fill="#FFE0A3" opacity=".75" />
      <path d="M8 -12 q-7 7 0 14 M17 -8 q-6 6 0 12 M-1 -15 q-7 8 0 17" stroke="#E8690F" strokeWidth="1.5" fill="none" opacity=".4" strokeLinecap="round" />
      <g className="cv-fin">
        <path d="M-4 7 C7 10 12 20 5 25 C-4 23 -8 15 -4 7 Z" fill="#FFC062" />
      </g>
      <circle cx="-31" cy="5" r="4.2" fill="#FF6B5E" opacity=".38" />
      <Eye mood={mood} />
      <Mouth mood={mood} />
      {mood === "thinking" && (
        <g className="cv-think" fill="none" stroke="#fff" strokeWidth="1.6">
          <circle cx="-50" cy="-4" r="3" />
          <circle cx="-55" cy="-16" r="4.2" />
          <circle cx="-49" cy="-31" r="5.6" />
        </g>
      )}
      {(mood === "curious" || mood === "confused") && (
        <text x="-62" y="-22" className="cv-qmark" textAnchor="middle">
          {mood === "confused" ? "?!" : "?"}
        </text>
      )}
      {mood === "listening" && (
        <g className="cv-hear" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
          <path d="M-54 -4 q-5 8 0 16" />
          <path d="M-61 -9 q-8 13 0 26" />
        </g>
      )}
      {mood === "delighted" && (
        <g className="cv-spark" fill="#FFF3B0">
          <path d="M-58 -30 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 Z" />
          <path d="M44 -38 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5 Z" />
          <path d="M-8 -48 l1.2 3.6 3.6 1.2 -3.6 1.2 -1.2 3.6 -1.2 -3.6 -3.6 -1.2 3.6 -1.2 Z" />
        </g>
      )}
      {mood === "sleepy" && (
        <text x="-54" y="-24" className="cv-qmark cv-zzz" textAnchor="middle">
          z
        </text>
      )}
      {mood === "deaf" && (
        <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".9">
          <path d="M-62 -6 q-6 8 0 16" />
          <path d="M-70 -14 l16 30" />
        </g>
      )}
    </g>
  );
}

export function Bowl({ mood, known, total, pebbles = [], label, faceRight, className }: BowlProps) {
  const top = waterTop(known, total);
  // In a puddle the goldfish lies on the gravel with its back out of the water.
  const fishY = Math.min(Math.max(top + 52, 142), 266);
  const n = pebbles.length;
  return (
    <svg viewBox="0 0 320 320" role="img" aria-label={label} className={`cv-bowl ${className ?? ""}`}>
      <defs>
        <clipPath id="cv-inside">
          <path d={BOWL} />
        </clipPath>
        <linearGradient id="cv-water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FE3EA" />
          <stop offset="1" stopColor="#3FB6C8" />
        </linearGradient>
        <linearGradient id="cv-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FF8A1F" />
          <stop offset="1" stopColor="#FFAE45" />
        </linearGradient>
      </defs>

      <ellipse cx="160" cy="305" rx="92" ry="9" fill="#000" opacity=".22" />
      <path d={BOWL} fill="#fff" opacity=".1" />

      <g clipPath="url(#cv-inside)">
        <g className="cv-water" style={{ transform: `translateY(${top}px)` }}>
          <path className="cv-wave cv-wave--back" d={wavePath(0)} fill="#BFF1F4" opacity=".55" />
          <path className="cv-wave" d={wavePath(3)} fill="url(#cv-water)" opacity=".92" />
        </g>
        {/* gravel line, then one pebble per belief */}
        <path d="M60 292 C100 304 220 304 260 292 V310 H60 Z" fill="#D9C7A0" opacity=".9" />
        {pebbles.map((p, i) => {
          const x = n === 1 ? 160 : 160 + (i - (n - 1) / 2) * 21;
          const dx = (x - 160) / 60;
          const y = 287 - 9 * dx * dx;
          return (
            <g key={p.id} className={`cv-pebble cv-pebble--${p.tone}`} style={{ transformOrigin: `${x}px ${y}px` }}>
              <ellipse cx={x} cy={y} rx={10 + (i % 3)} ry={7 + (i % 2)} />
              {p.tone === "wrong" && <path d={`M${x - 5} ${y - 4} l4 4 -3 3 5 3`} className="cv-crack" />}
            </g>
          );
        })}
        <g className="cv-fish-pos" style={{ transform: `translate(160px, ${fishY}px)` }}>
          <g transform={faceRight ? "scale(-1 1)" : undefined}>
            <g className="cv-swim">
              <Fish mood={mood} />
            </g>
          </g>
        </g>
      </g>

      <path d={BOWL} fill="none" stroke="#E9F7F5" strokeWidth="5" opacity=".9" />
      <ellipse cx="160" cy="64" rx="69" ry="9" fill="none" stroke="#E9F7F5" strokeWidth="5" opacity=".9" />
      <path d="M64 118 C52 142 48 168 52 192" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".5" />
      <path d="M252 236 C246 250 238 262 228 270" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".35" />
    </svg>
  );
}

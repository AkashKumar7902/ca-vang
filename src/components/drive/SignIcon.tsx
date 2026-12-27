import type { ReactNode } from "react";
import type { SceneId } from "@/lib/drive/types";

const BLUE = "#1f5fbf";
const BLACK = "#14181b";
const RED = "#e5332a";

/** One small drawn sign per junction. Simplified and original; the name is the caller's job. */
const SIGNS: Record<SceneId, ReactNode> = {
  amber: (
    <>
      <rect x="-6.5" y="-12.5" width="13" height="25" rx="4.5" fill={BLACK} stroke="#4d6f65" strokeWidth=".8" />
      <circle cy="-7.4" r="2.5" fill="#4a2a28" />
      <circle r="6.6" fill="#ffbf1f" opacity=".25" />
      <circle r="3.9" fill="#ffbf1f" />
      <circle cy="7.4" r="2.5" fill="#1f3d2c" />
    </>
  ),
  red_right: (
    <>
      <rect x="-12.5" y="-12.5" width="12" height="25" rx="4.5" fill={BLACK} stroke="#4d6f65" strokeWidth=".8" />
      <circle cx="-6.5" cy="-7" r="3.7" fill="#ef3a2f" />
      <circle cx="-6.5" r="2.3" fill="#4a3c1c" />
      <circle cx="-6.5" cy="7" r="2.3" fill="#1f3d2c" />
      <path d="M3 9 V1.5 a3.5 3.5 0 0 1 3.5 -3.5 H11 M7.6 -6 L11.6 -2 L7.6 2" fill="none" stroke="#f3f0e6" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  crossroads: (
    <>
      <path d="M0 -10.5 L12 10 H-12 Z" fill="#ffd23f" stroke="#d1202f" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M0 -3.5 V7.5 M-5 2.6 H5" stroke={BLACK} strokeWidth="2.8" />
    </>
  ),
  roundabout: (
    <>
      <circle r="12.5" fill={BLUE} stroke="#dfe9f7" strokeWidth=".8" />
      {[0, 120, 240].map((turn) => (
        <g key={turn} transform={`rotate(${turn})`}>
          <path d="M5.4 -4.2 A6.9 6.9 0 0 0 -3.8 -5.8" fill="none" stroke="#fff" strokeWidth="2.4" />
          <path d="M-7.6 -3.2 L-4.9 -8.6 L-1.9 -3.9 Z" fill="#fff" />
        </g>
      ))}
    </>
  ),
  crossing: (
    <>
      <rect x="-12" y="-12" width="24" height="24" rx="3.5" fill={BLUE} stroke="#dfe9f7" strokeWidth=".8" />
      <path d="M0 -9.6 L9.8 8.6 H-9.8 Z" fill="#fff" />
      <circle cx=".4" cy="-3.9" r="1.8" fill={BLACK} />
      <path d="M.2 -1.6 L-.4 2.6 L-3 6.8 M-.4 2.6 L2.4 6.8 M-3.2 1.4 L0 -1 L3 1.4" stroke={BLACK} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  ambulance: (
    <>
      <path d="M-12 7 V-4 a3 3 0 0 1 3 -3 H4 a3 3 0 0 1 2.4 1.2 L11.4 .6 a3 3 0 0 1 .6 1.8 V7 Z" fill="#fbfbf8" stroke="#9aa6a3" strokeWidth=".8" />
      <path d="M4.6 -4.4 H5.6 L9.6 .8 H4.6 Z" fill="#5fa9c9" />
      <path d="M-5.4 -4.8 h3 v2.6 h2.6 v3 h-2.6 v2.6 h-3 v-2.6 H-8 v-3 h2.6 z" fill={RED} />
      <rect x="-2" y="-10.6" width="5.4" height="3.6" rx="1.4" fill="#ef3a2f" />
      <circle cx="-6.6" cy="7.4" r="2.7" fill={BLACK} stroke="#dfe6e3" strokeWidth=".9" />
      <circle cx="6.8" cy="7.4" r="2.7" fill={BLACK} stroke="#dfe6e3" strokeWidth=".9" />
    </>
  ),
};

export function SignIcon({ scene, size = 26, className }: { scene: SceneId; size?: number; className?: string }) {
  return (
    <svg viewBox="-13 -13 26 26" width={size} height={size} className={className} aria-hidden="true" focusable="false">
      {SIGNS[scene]}
    </svg>
  );
}

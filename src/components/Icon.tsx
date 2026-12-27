// The few icons that stand in for a word: only pictures people already know.
const PATHS = {
  copy: "M9 9h10v11H9z M5 15V4h10",
  go: "M5 12h14 M13 6l6 6-6 6",
  more: "M6 9.5l6 6 6-6",
  keyboard: "M3 7h18v10H3z M7 10.5h.01 M10.5 10.5h.01 M14 10.5h.01 M17 10.5h.01 M8 14h8",
  close: "M6 6l12 12 M18 6L6 18",
  done: "M5 13l4 4L19 7",
  download: "M12 4v11 M7 11l5 5 5-5 M5 20h14",
  soundOn: "M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11",
  home: "M4 11l8-7 8 7 M6 10v10h12V10 M10 20v-6h4v6",
  mic: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3",
  replay: "M4 12a8 8 0 1 0 2.6-5.9 M4 4v4.5h4.5",
  soundOff: "M4 9h4l5-4v14l-5-4H4z M17 9.5l5 5 M22 9.5l-5 5",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, weight = 2 }: { name: IconName; size?: number; weight?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
      {name === "mic" && <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" />}
    </svg>
  );
}

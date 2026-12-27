// The few icons that stand in for a word: only pictures people already know.
const PATHS = {
  copy: "M9 9h10v11H9z M5 15V4h10",
  done: "M5 13l4 4L19 7",
  download: "M12 4v11 M7 11l5 5 5-5 M5 20h14",
  soundOn: "M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6 M18.5 6.5a8 8 0 0 1 0 11",
  home: "M4 11l8-7 8 7 M6 10v10h12V10 M10 20v-6h4v6",
  soundOff: "M4 9h4l5-4v14l-5-4H4z M17 9.5l5 5 M22 9.5l-5 5",
} as const;

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

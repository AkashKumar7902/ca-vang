// Share codes a child can read out and type on any keyboard.

export function stripDiacritics(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d") // đ is its own letter, so NFD does not split it
    .replace(/Đ/g, "D")
    .normalize("NFC");
}

/** `rand` returns a number in [0, 1), like Math.random. */
export function lessonCode(title: string, rand: () => number): string {
  // A title with no Latin letters still needs a code; "BAI" is "bài", a lesson.
  const word = stripDiacritics(title).toUpperCase().match(/[A-Z]+/)?.[0].slice(0, 5) ?? "BAI";
  const digits = String(Math.floor(rand() * 10_000)).padStart(4, "0");
  return `${word}-${digits}`;
}

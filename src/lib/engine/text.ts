// Every comparison of what a child said with anything else goes through here,
// so speech recognition's punctuation and capitals never decide a mark.

/**
 * NFC, lower-case, everything but letters, digits and spaces turned into spaces.
 * Combining marks (\p{M}) are kept too: in Thai or Hindi they are part of the
 * word, and removing them would make different words look alike.
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFC") // after lower-casing, which can itself decompose a letter
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function words(s: string): string[] {
  return normalize(s).split(" ").filter(Boolean);
}

/** Where the quote stands in the text, by the same comparison as findQuote: the letters from `start` up to `end`. */
export function quoteSpan(quote: string, text: string): { start: number; end: number } | null {
  const needle = words(quote);
  if (needle.length === 0) return null;
  const all = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const at = all.findIndex((_, i) => needle.every((w, j) => all[i + j] && normalize(all[i + j][0]) === w));
  if (at < 0) return null;
  const last = all[at + needle.length - 1];
  return { start: all[at].index, end: last.index + last[0].length };
}

/** Id of the first utterance holding the quote as whole words, or null. */
export function findQuote(quote: string, utterances: readonly { id: string; text: string }[]): string | null {
  const needle = normalize(quote);
  if (!needle) return null;
  // Padding both sides makes "ma" miss "mà" and "mai".
  const found = utterances.find((u) => ` ${normalize(u.text)} `.includes(` ${needle} `));
  return found ? found.id : null;
}

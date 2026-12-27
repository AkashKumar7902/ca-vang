import type { Lang } from "@/lib/types";

/** Marks around words somebody said. */
export const quoted = (lang: Lang, words: string) => (lang === "vi" ? `«${words}»` : `“${words}”`);

interface Props {
  lang: Lang;
  text: string;
  /** The words the ride came from, underlined. */
  quote?: string | null;
  /** Characters the app put in front, dimmed. */
  lead?: number;
  /** It is being written as it is spoken. */
  live?: boolean;
}

/** What was said, in chalk. */
export function Said({ lang, text, quote, lead = 0, live = false }: Props) {
  const at = quote ? text.indexOf(quote, lead) : -1;
  const [open, close] = lang === "vi" ? ["«", "»"] : ["“", "”"];
  const from = at < 0 ? text.length : at;
  return (
    <p className="dr-said cv-hand" data-live={live || undefined} data-long={text.length > 150 ? "2" : text.length > 80 ? "1" : undefined}>
      {open}
      {lead > 0 && <span className="dr-said__lead">{text.slice(0, lead)}</span>}
      {text.slice(lead, from)}
      {at >= 0 && quote && <mark>{quote}</mark>}
      {at >= 0 && quote && text.slice(at + quote.length)}
      {close}
    </p>
  );
}

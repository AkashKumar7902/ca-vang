import { useEffect, useRef, type UIEvent } from "react";
import { Sketch } from "@/components/Sketch";

export interface NotebookLine {
  id: string;
  text: string;
  /** Who taught it (live rooms only). */
  by?: string;
}

/** One written line in px. .cv-nb__scroll in globals.css is a whole number of these tall. */
const LINE = 32;

/** After a scroll by hand, settle so that no line is left cut in half. */
function rest(event: UIEvent<HTMLDivElement>) {
  const el = event.currentTarget;
  const whole = Math.round(el.scrollTop / LINE) * LINE;
  if (Math.abs(whole - el.scrollTop) >= 1) el.scrollTop = whole;
}

/** Scrolls the box, and only the box (scrollIntoView would move the page), until the item is in view. */
function reveal(box: HTMLElement, index: number) {
  const item = box.querySelectorAll("li")[index];
  if (!item) return;
  const line = item.getBoundingClientRect();
  const highest = Math.round(line.top - box.getBoundingClientRect().top + box.scrollTop);
  // An item taller than the box shows its beginning.
  const lowest = highest + Math.round(line.height) - box.clientHeight;
  if (box.scrollTop < lowest) box.scrollTop = Math.min(lowest, highest);
  else if (box.scrollTop > highest) box.scrollTop = highest;
}

/** The name stays on the same row as the last word, so it never sits on a row of its own. */
function Written({ text, by }: NotebookLine) {
  if (!by) return text;
  const cut = text.lastIndexOf(" ") + 1;
  return (
    <>
      {text.slice(0, cut)}
      <span className="cv-nb__keep">
        {text.slice(cut)}
        <span className="cv-nb__by"> ({by})</span>
      </span>
    </>
  );
}

/**
 * The goldfish's notebook: squared school paper, purple ink.
 * Everything written here is something a child said; nothing else gets in.
 * No marks appear here, right or wrong: marking is the quiz's job.
 */
export function Notebook({
  title,
  lines,
  emptyText,
  newestFirst = false,
  picture,
}: {
  title: string;
  lines: NotebookLine[];
  emptyText: string;
  /** The live room lists the latest words on top. */
  newestFirst?: boolean;
  /** The words last written down: the goldfish draws them under its lines. */
  picture?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef(new Map<string, string>());
  const newest = useRef(-1);

  // Bring the newest added or rewritten line into view. A rewrite of older lines must not push it out.
  useEffect(() => {
    let changed = -1;
    lines.forEach((line, i) => {
      if (seen.current.get(line.id) !== line.text && !(newestFirst && changed >= 0)) changed = i;
    });
    seen.current = new Map(lines.map((line) => [line.id, line.text]));
    if (changed < 0 || !box.current) return;
    newest.current = changed;
    reveal(box.current, changed);
  }, [lines, newestFirst]);

  // The box changes height when what is around it does: keep the newest line in view.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => reveal(el, newest.current));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="cv-nb" aria-label={title}>
      <h2 className="cv-nb__label">{title}</h2>
      <div className="cv-nb__page">
        <div ref={box} className="cv-nb__scroll" onScrollEnd={rest}>
          {lines.length === 0 ? (
            <p className="cv-nb__empty">{emptyText}</p>
          ) : (
            <ul className="cv-nb__lines cv-hand">
              {lines.map((line) => (
                <li key={line.id + line.text}>
                  <Written {...line} />
                </li>
              ))}
            </ul>
          )}
        </div>
        {picture && <Sketch text={picture} />}
      </div>
    </section>
  );
}

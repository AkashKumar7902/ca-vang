import { useEffect, useRef, type ReactNode } from "react";

export interface NotebookLine {
  id: string;
  text: string;
  /** Who taught it (live rooms only). */
  by?: string;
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
  footer,
}: {
  title: string;
  lines: NotebookLine[];
  emptyText: string;
  footer?: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  const seen = useRef(new Map<string, string>());

  // Bring the newest added or rewritten line into view; on first display that is the last one.
  useEffect(() => {
    let changed = -1;
    lines.forEach((line, i) => {
      if (seen.current.get(line.id) !== line.text) changed = i;
    });
    seen.current = new Map(lines.map((line) => [line.id, line.text]));
    const nb = box.current;
    const item = nb?.querySelectorAll("li")[changed];
    if (!nb || !item) return;
    // Only the box's own scrollTop: scrollIntoView would move the page as well.
    const style = getComputedStyle(nb);
    const line = item.getBoundingClientRect();
    const top = line.top - nb.getBoundingClientRect().top - nb.clientTop + nb.scrollTop;
    const highest = top - parseFloat(style.paddingTop);
    const lowest = top + line.height + parseFloat(style.paddingBottom) - nb.clientHeight;
    if (nb.scrollTop < lowest) nb.scrollTop = Math.min(lowest, highest);
    else if (nb.scrollTop > highest) nb.scrollTop = highest;
  }, [lines]);

  return (
    <section ref={box} className="cv-nb" aria-label={title}>
      <h2 className="cv-nb__label">{title}</h2>
      {lines.length === 0 ? (
        <p className="cv-nb__empty">{emptyText}</p>
      ) : (
        <ul className="cv-nb__lines cv-hand">
          {lines.map((line) => (
            <li key={line.id + line.text}>
              {line.text}
              {line.by && <span className="cv-nb__by"> ({line.by})</span>}
            </li>
          ))}
        </ul>
      )}
      {footer}
    </section>
  );
}

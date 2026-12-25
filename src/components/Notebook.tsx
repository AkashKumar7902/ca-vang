import type { ReactNode } from "react";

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
  return (
    <section className="cv-nb" aria-label={title}>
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

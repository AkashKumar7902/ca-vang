"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { SignIcon } from "@/components/drive/SignIcon";
import { ROUTE, type Outcome, type SceneId } from "@/lib/drive/types";
import { t, type StringKey } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

const WORD: Record<Outcome, StringKey> = {
  pass: "drive.sheet.pass",
  fine: "drive.sheet.fail",
  wrong: "drive.sheet.fail",
  ask: "drive.sheet.half",
  untaught: "drive.sheet.none",
};

function Mark({ outcome }: { outcome: Outcome }) {
  if (outcome === "pass") return <i className="dr-mark" data-mark="pass"><Icon name="done" size={12} weight={3.5} /></i>;
  if (outcome === "fine" || outcome === "wrong") return <i className="dr-mark" data-mark="no"><Icon name="close" size={12} weight={3.5} /></i>;
  return <i className="dr-mark" data-mark="ask" aria-hidden="true">?</i>;
}

interface Props {
  lang: Lang;
  current: SceneId;
  marks: Record<SceneId, Outcome | null>;
  /** Null while the test drives: then this only says where the goldfish is. */
  onGo: ((scene: SceneId) => void) | null;
  /** The test, once there is something to test. */
  action: { label: string; press(): void } | null;
}

/** Where the goldfish is, by name. The other junctions unfold from it, by name too. */
export function RouteStrip({ lang, current, marks, onGo, action }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, [open]);
  const here = (
    <>
      <SignIcon scene={current} />
      {t(lang, `drive.name.${current}`)}
    </>
  );

  return (
    <nav className="dr-route" ref={box}>
      {onGo ? (
        <button type="button" className="dr-here" aria-expanded={open} onClick={() => setOpen(!open)}>
          {here}
          <Icon name="more" size={18} weight={2.4} />
        </button>
      ) : (
        <span className="dr-here">{here}</span>
      )}
      {action && (
        <button type="button" className="cv-btn dr-test" onClick={action.press}>
          {action.label}
        </button>
      )}
      {open && onGo && (
        <div className="dr-places">
          {ROUTE.map((scene) => {
            const mark = marks[scene];
            return (
              <button
                key={scene}
                type="button"
                className="dr-place"
                aria-current={scene === current ? "step" : undefined}
                onClick={() => {
                  setOpen(false);
                  onGo(scene);
                }}
              >
                <SignIcon scene={scene} />
                {t(lang, `drive.name.${scene}`)}
                {mark && <span className="cv-sr">: {t(lang, WORD[mark])}</span>}
                {mark && <Mark outcome={mark} />}
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}

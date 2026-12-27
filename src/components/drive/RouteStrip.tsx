"use client";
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
  onGo(scene: SceneId): void;
  action: string;
  onAction(): void;
}

/** The six junctions as small signs, how each one went, and the test. */
export function RouteStrip({ lang, current, marks, onGo, action, onAction }: Props) {
  return (
    <nav className="dr-route">
      <div className="dr-strip">
        {ROUTE.map((scene) => {
          const name = t(lang, `drive.name.${scene}`);
          const mark = marks[scene];
          return (
            <button
              key={scene}
              type="button"
              className="dr-sign"
              title={name}
              aria-label={mark ? `${name}: ${t(lang, WORD[mark])}` : name}
              aria-current={scene === current ? "step" : undefined}
              onClick={() => onGo(scene)}
            >
              <SignIcon scene={scene} />
              {mark && <Mark key={mark} outcome={mark} />}
            </button>
          );
        })}
      </div>
      <button type="button" className="cv-btn dr-test" onClick={onAction}>
        {action}
      </button>
    </nav>
  );
}

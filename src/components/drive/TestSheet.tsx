"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/Icon";
import { quoted } from "@/components/drive/Said";
import { SignIcon } from "@/components/drive/SignIcon";
import { amount } from "@/components/drive/Slip";
import { Stamp } from "@/components/drive/Stamp";
import { slipFor, totals } from "@/lib/drive/law";
import { LICENCE_POINTS, ROUTE, type Ride, type SceneId } from "@/lib/drive/types";
import { t } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

interface Props {
  lang: Lang;
  rides: Ride[];
  /** Someone else's words. */
  sample: boolean;
  school: string;
  onRow(scene: SceneId): void;
  /** To the first junction not passed; for the sample, to the visitor's own turn. */
  onTeach(): void;
  onAgain(): void;
  onClose(): void;
}

function Result({ ride, lang }: { ride: Ride; lang: Lang }) {
  if (ride.outcome === "fine") {
    return (
      <span className="dr-res" data-res="no">
        {amount(lang, slipFor(ride).fine!)}
      </span>
    );
  }
  const [mark, key] = (
    {
      pass: ["pass", "drive.sheet.pass"],
      wrong: ["no", "drive.sheet.fail"],
      ask: ["half", "drive.sheet.half"],
      untaught: ["half", "drive.sheet.none"],
    } as const
  )[ride.outcome];
  return (
    <span className="dr-res" data-res={mark}>
      {t(lang, key)}
    </span>
  );
}

/** Six junctions on one sheet of paper. */
export function TestSheet({ lang, rides, sample, school, onRow, onTeach, onAgain, onClose }: Props) {
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => main.current?.focus({ preventScroll: true }), []);
  const sum = totals(rides);
  const all = sum.passed === ROUTE.length;

  return (
    <section className="dr-sheet" role="dialog" aria-modal="true" aria-labelledby="dr-sheet-title">
      <header className="dr-sheet__head">
        <h2 id="dr-sheet-title">{t(lang, sample ? "drive.sheet.titleSample" : "drive.sheet.title")}</h2>
        <Stamp kind={all ? "pass" : "fail"} lang={lang} />
        <button type="button" className="dr-x" aria-label={t(lang, "drive.sheet.close")} onClick={onClose}>
          <Icon name="close" size={22} />
        </button>
      </header>
      <div className="dr-rows">
        {rides.map((ride) => (
          <button key={ride.scene} type="button" className="dr-line" onClick={() => onRow(ride.scene)}>
            <span className="dr-line__sign"><SignIcon scene={ride.scene} /></span>
            {/* The sign names the junction; its name is written only where nobody said anything. */}
            <span className={ride.quote ? "cv-sr" : "dr-line__name"}>{t(lang, `drive.name.${ride.scene}`)}</span>
            {ride.quote && <span className="dr-line__quote cv-hand">{quoted(lang, ride.quote)}</span>}
            {ride.outcome !== "untaught" && <Result ride={ride} lang={lang} />}
          </button>
        ))}
      </div>
      <footer className="dr-sheet__foot">
        <div className="dr-sum">
          <strong>{t(lang, "drive.sheet.count", { n: sum.passed, of: ROUTE.length })}</strong>
          {rides.filter((r) => r.outcome === "fine").length > 1 && <strong className="dr-cost">{amount(lang, { minVnd: sum.fineMinVnd, maxVnd: sum.fineMaxVnd })}</strong>}
          <span className="dr-dots" role="img" aria-label={`${t(lang, "drive.sheet.licence")}: ${t(lang, "drive.sheet.licencePoints", { n: sum.pointsLeft, of: LICENCE_POINTS })}`}>
            {Array.from({ length: LICENCE_POINTS }, (_, i) => (
              <i key={i} data-lost={i >= sum.pointsLeft || undefined} />
            ))}
          </span>
        </div>
        <div className="dr-slip__row">
          {sample ? (
            <button ref={main} type="button" className="cv-btn cv-btn--go" onClick={onTeach}>
              {t(lang, "drive.yourTurn")}
            </button>
          ) : (
            !all && (
              <button ref={main} type="button" className="cv-btn cv-btn--go" onClick={onTeach}>
                {t(lang, "drive.sheet.reteach")}
              </button>
            )
          )}
          {all ? (
            <button ref={main} type="button" className="cv-btn cv-btn--go" onClick={onAgain}>
              {t(lang, "drive.sheet.rerun")}
            </button>
          ) : (
            <button type="button" className="cv-btn cv-btn--paper dr-round" aria-label={t(lang, "drive.sheet.rerun")} title={t(lang, "drive.sheet.rerun")} onClick={onAgain}>
              <Icon name="replay" size={22} weight={2.2} />
            </button>
          )}
          <Link href={school} className="cv-btn cv-btn--paper dr-phone">
            {t(lang, "drive.school")}
          </Link>
        </div>
      </footer>
    </section>
  );
}

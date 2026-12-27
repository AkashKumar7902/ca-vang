"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { quoted } from "@/components/drive/Said";
import { Stamp } from "@/components/drive/Stamp";
import { slipFor } from "@/lib/drive/law";
import { FINES, type Fine, type Ride } from "@/lib/drive/types";
import { t, type StringKey } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

export const amount = (lang: Lang, fine: Pick<Fine, "minVnd" | "maxVnd">) =>
  t(lang, "drive.slip.amount", { a: fine.minVnd / 1e6, b: fine.maxVnd / 1e6 });

/** The same range for a reader who does not count in dong: rough, at 26,000 dong to the dollar. */
const dollars = (lang: Lang, fine: Fine) => {
  const rough = (vnd: number) => Math.round(vnd / 26_000 / 10) * 10;
  return t(lang, "drive.slip.dollars", { a: rough(fine.minVnd), b: rough(fine.maxVnd) });
};

/** Which line of Article 6 the fine stands in. */
const decree = (lang: Lang, { id }: Fine) =>
  `${lang === "vi" ? `Điều 6, khoản ${FINES[id].clause}` : `Art. 6(${FINES[id].clause})`} · ${t(lang, "drive.slip.decree")}`;

interface Props {
  lang: Lang;
  ride: Ride;
  /** Someone else's ride, shown to the visitor before their own: no amount and nothing to look up. */
  example: boolean;
  /** The one button. */
  label: string;
  onPress(): void;
  onReplay(): void;
  /** What the camera on the pole saw, once the picture can take it. */
  photo?: string | null;
}

/** The ticket. On its face: what the goldfish did, on whose words, and what that costs. On its back: why. */
export function Slip({ lang, ride, example, label, onPress, onReplay, photo }: Props) {
  const { fine, law, stamp, quote } = slipFor(ride);
  const [back, setBack] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!example) button.current?.focus({ preventScroll: true }); // nobody asked for the example
  }, [example]);

  return (
    <section
      className="dr-slip"
      data-stamp={stamp}
      data-example={example || undefined}
      data-back={back || undefined}
      aria-live="polite"
      onClick={(e) => !example && !(e.target as Element).closest("button") && setBack(!back)}
    >
      {example && <p className="dr-example">{t(lang, "drive.example")}</p>}
      {back ? (
        <div className="dr-law" key="back">
          <h2>{t(lang, "drive.slip.law")}</h2>
          <p>{lang === "vi" ? `“${law.text.vi}”` : law.text.en}</p>
          <p className="dr-cite">
            {law.cite[lang]} · {t(lang, "drive.slip.lawName")}
          </p>
          {fine && (
            <p className="dr-cite">
              {decree(lang, fine)}
              {fine.points > 0 && ` · ${t(lang, "drive.slip.points", { n: fine.points })}`}
            </p>
          )}
        </div>
      ) : (
        <div className="dr-face" key="face">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the page */}
          {photo && !example && <img className="dr-photo" src={photo} alt="" />}
          <h2 className="dr-did">{t(lang, `drive.did.${ride.ending}` as StringKey)}</h2>
          {!example && <p className="dr-who">{t(lang, "drive.youSaid")}</p>}
          <p className="dr-quote cv-hand">{quoted(lang, quote)}</p>
          {fine && !example && <strong className="dr-cost">{amount(lang, fine)}</strong>}
          {fine && !example && lang === "en" && <span className="dr-cost-usd">{dollars(lang, fine)}</span>}
        </div>
      )}
      <div className="dr-slip__row">
        <button ref={button} type="button" className="cv-btn cv-btn--go" onClick={onPress}>
          {label}
        </button>
        {back && (
          <button type="button" className="cv-btn cv-btn--paper dr-round" aria-label={t(lang, "drive.replay")} title={t(lang, "drive.replay")} onClick={onReplay}>
            <Icon name="replay" size={22} weight={2.2} />
          </button>
        )}
        {!example && (
          <button type="button" className="dr-why" aria-expanded={back} onClick={() => setBack(!back)}>
            {back ? <span className="cv-sr">{t(lang, "drive.slip.face")}</span> : t(lang, "drive.why")}
            <Icon name="more" size={20} weight={2.4} />
          </button>
        )}
      </div>
      {!back && <Stamp kind={stamp} lang={lang} />}
    </section>
  );
}

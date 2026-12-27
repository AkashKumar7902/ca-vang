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

/** Which line of Article 6 the fine stands in. */
const decree = (lang: Lang, { id }: Fine) =>
  `${lang === "vi" ? `Điều 6, khoản ${FINES[id].clause}` : `Art. 6(${FINES[id].clause})`} · ${t(lang, "drive.slip.decree")}`;

interface Props {
  lang: Lang;
  ride: Ride;
  /** Someone else's words, not the visitor's. */
  someone: boolean;
  /** The one button. */
  label: string;
  onPress(): void;
  onReplay(): void;
  /** Take the keyboard to the button. Not during the pre-roll, which nobody asked for. */
  focus: boolean;
}

/** The paper: what the goldfish did, on whose words, the stamp and what it cost. What the law says is one tap further. */
export function Slip({ lang, ride, someone, label, onPress, onReplay, focus }: Props) {
  const slip = slipFor(ride);
  const { fine, law, stamp } = slip;
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) button.current?.focus({ preventScroll: true });
  }, [focus]);

  return (
    <section className="dr-slip" data-stamp={stamp} aria-live="polite">
      <h2 className="dr-did">{t(lang, `drive.did.${ride.ending}` as StringKey)}</h2>
      <p className="dr-who">{t(lang, someone ? "drive.someoneSaid" : "drive.youSaid")}</p>
      <p className="dr-quote cv-hand">{quoted(lang, slip.quote)}</p>
      {fine && <strong className="dr-cost">{amount(lang, fine)}</strong>}
      {open && (
        <div className="dr-law">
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
          <button type="button" className="cv-btn cv-btn--paper dr-round" aria-label={t(lang, "drive.replay")} title={t(lang, "drive.replay")} onClick={onReplay}>
            <Icon name="replay" size={22} weight={2.2} />
          </button>
        </div>
      )}
      <div className="dr-slip__row">
        <button ref={button} type="button" className="cv-btn cv-btn--go" onClick={onPress}>
          {label}
        </button>
        <button type="button" className="dr-more" aria-expanded={open} aria-label={t(lang, "drive.slip.law")} title={t(lang, "drive.slip.law")} onClick={() => setOpen(!open)}>
          <Icon name="more" size={24} weight={2.2} />
        </button>
      </div>
      <Stamp kind={stamp} lang={lang} />
    </section>
  );
}

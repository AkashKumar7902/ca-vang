"use client";
import { useEffect } from "react";
import { play } from "@/lib/drive/sound";
import type { StampId } from "@/lib/drive/types";
import { t } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

/** Matches the delay of `dr-slam` in drive.css: the paper lands first, then the stamp. */
const FALLS_AFTER = 300;

/** The mark on a paper: a round red seal for a fine, a box for a pass or a fail. */
export function Stamp({ kind, lang }: { kind: StampId; lang: Lang }) {
  useEffect(() => {
    const timer = setTimeout(() => play("stamp"), FALLS_AFTER);
    return () => clearTimeout(timer);
  }, []);
  return (
    <strong className="dr-stamp" data-kind={kind}>
      {t(lang, `drive.stamp.${kind}`)}
    </strong>
  );
}

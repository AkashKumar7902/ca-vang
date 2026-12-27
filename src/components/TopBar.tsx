"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";

export function FishMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 40 28" aria-hidden="true">
      <path d="M26 14 C31 9 35 4 39 3 C37 9 37 19 39 25 C35 24 31 19 26 14 Z" fill="#FFA63D" />
      <ellipse cx="15" cy="14" rx="14" ry="10" fill="#FF8A1F" />
      <circle cx="8" cy="11" r="3.2" fill="#fff" />
      <circle cx="7.4" cy="11" r="1.6" fill="#1b1b2f" />
    </svg>
  );
}

/** The one bar every screen shares: home, where you are, language. */
export function TopBar({ title, children, short = false }: { title?: string; children?: ReactNode; /** Pictures and two letters: the screen under it does the talking. */ short?: boolean }) {
  const [lang, setLang] = useLang();
  return (
    <header className="cv-top">
      <Link href="/" className="cv-top__home cv-hand">
        <FishMark />
        <span className={short ? "cv-sr" : undefined}>{t(lang, "drive.brand")}</span>
      </Link>
      <span className="cv-top__title">{title}</span>
      {children}
      <button type="button" className="cv-btn cv-btn--small" aria-label={t(lang, "common.lang")} onClick={() => setLang(lang === "vi" ? "en" : "vi")}>
        {short ? (lang === "vi" ? "EN" : "VI") : t(lang, "common.lang")}
      </button>
    </header>
  );
}

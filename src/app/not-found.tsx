"use client";
import Link from "next/link";
import { Bowl } from "@/components/Bowl";
import { TopBar } from "@/components/TopBar";
import { t } from "@/lib/i18n/strings";
import { useLang } from "@/lib/i18n/useLang";

export default function NotFound() {
  const [lang] = useLang();
  return (
    <div className="cv-page">
      <TopBar />
      <main className="cv-loading cv-bd__problem">
        <div className="cv-fishbox">
          <Bowl mood="confused" known={0} total={6} label={t(lang, "common.nopage")} />
        </div>
        <h1>{t(lang, "common.nopage")}</h1>
        <Link href="/" className="cv-btn cv-btn--go">
          {t(lang, "quiz.home")}
        </Link>
      </main>
    </div>
  );
}

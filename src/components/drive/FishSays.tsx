import { t, type StringKey } from "@/lib/i18n/strings";
import type { FishLine } from "@/lib/drive/types";
import type { Lang } from "@/lib/types";

/** The goldfish's one line at a time. Lines are written in the strings; only the key travels. */
export function FishSays({ line, lang }: { line: FishLine; lang: Lang }) {
  return (
    <p className="dr-bubble cv-hand" key={line.key}>
      {t(lang, `drive.${line.key}` as StringKey)}
    </p>
  );
}

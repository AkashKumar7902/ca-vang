"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import type { Chip } from "@/lib/drive/types";
import { t } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

interface Props {
  lang: Lang;
  hears: boolean;
  /** How an answer here begins. */
  hint: string;
  /** Words handed back after a failure. */
  draft: string | null;
  chips: Chip[];
  /** Null when this browser cannot listen. */
  mic: { listening: boolean; heard: string; press(): void } | null;
  onSay(text: string): void;
  onTap(chip: Chip): void;
}

/** Tell the goldfish a rule: say it, type it, or tap a ready sentence. Mounted anew for each question. */
export function SayDock({ lang, hears, hint, draft, chips, mic, onSay, onTap }: Props) {
  const [text, setText] = useState(draft ?? "");
  const field = useRef<HTMLInputElement>(null);
  const listening = mic?.listening ?? false;

  // With a mouse the caret is waiting. On a phone that would throw the keyboard up.
  useEffect(() => {
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) field.current?.focus({ preventScroll: true });
  }, []);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (listening) mic?.press();
    else if (text.trim()) onSay(text);
    else field.current?.focus({ preventScroll: true });
  };

  return (
    <div className="dr-dock">
      {hears && (
        <form className="dr-row" onSubmit={send}>
          {mic && (
            <button
              type="button"
              className="dr-mic"
              data-on={listening || undefined}
              aria-label={t(lang, listening ? "drive.mic.stop" : "drive.mic.start")}
              onClick={mic.press}
            >
              <Icon name="mic" size={28} />
            </button>
          )}
          <input
            ref={field}
            className="dr-field"
            aria-label={t(lang, "drive.field")}
            placeholder={listening ? undefined : hint}
            value={listening ? (mic?.heard ?? "") : text}
            readOnly={listening}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          {text.trim() && !listening && (
            <button type="submit" className="dr-mic dr-send" aria-label={t(lang, "drive.go")}>
              <Icon name="go" size={24} weight={2.6} />
            </button>
          )}
        </form>
      )}
      <div className="dr-chips">
        {chips.map((chip) => (
          <button key={chip.id} type="button" className="dr-chip" onClick={() => onTap(chip)}>
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { Icon } from "@/components/Icon";
import type { Chip } from "@/lib/drive/types";
import type { DriveVoice } from "@/lib/drive/useDrive";
import { t } from "@/lib/i18n/strings";
import type { Lang } from "@/lib/types";

/** The question stands alone this long. */
const ANSWERS_AFTER = 300;

interface Props {
  lang: Lang;
  /** Words can be read just now. Without it only the ready answers are left. */
  hears: boolean;
  /** How an answer here begins. */
  hint: string;
  /** Words handed back after a failure. */
  draft: string | null;
  chips: Chip[];
  /** The visitor has spoken for themselves: the ready answers wait behind a folded corner. */
  folded: boolean;
  /** Null when this browser cannot listen. */
  mic: DriveVoice | null;
  /** The field stands open: nothing else would take their words. */
  typing: boolean;
  /** A way to the field for somebody whose microphone works. */
  keyboard: boolean;
  onSay(text: string): void;
  onTap(chip: Chip): void;
}

/** Tell the goldfish a rule: hold and say it, type it, or tap a ready answer. Mounted anew for each question. */
export function SayDock({ lang, hears, hint, draft, chips, folded, mic, typing, keyboard, onSay, onTap }: Props) {
  const [text, setText] = useState(draft ?? "");
  const [typed, setTyped] = useState(draft !== null);
  const [open, setOpen] = useState(false);
  const [out, setOut] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listening = mic?.listening ?? false;
  const field = hears && !listening && (typing || typed || !mic);
  const answers = !folded || open || !hears;

  useEffect(() => {
    const timer = setTimeout(() => setOut(true), ANSWERS_AFTER);
    return () => clearTimeout(timer);
  }, []);
  // With a mouse the caret is waiting. On a phone that would throw the keyboard up unasked.
  useEffect(() => {
    if (field && (typed || matchMedia("(hover: hover) and (pointer: fine)").matches)) input.current?.focus({ preventScroll: true });
  }, [field, typed]);

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onSay(text);
    else input.current?.focus({ preventScroll: true });
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId); // a finger that slides off is still holding
    mic?.down();
  };

  return (
    <div className="dr-dock" data-listening={listening || undefined}>
      {hears && (
        <form className="dr-row" onSubmit={send}>
          {mic && (
            <button
              type="button"
              className="dr-mic"
              data-on={listening || undefined}
              data-voice=""
              aria-label={t(lang, listening ? "drive.mic.stop" : "drive.mic.start")}
              onPointerDown={down}
              onPointerUp={() => mic.up()}
              onPointerCancel={() => mic.up()}
              onContextMenu={(e) => e.preventDefault()}
              // A finger or a mouse has already spoken through the pointer; this is Enter and screen readers.
              onClick={(e) => e.detail === 0 && mic.press()}
            >
              <Icon name="mic" size={34} />
            </button>
          )}
          {field && (
            <input
              ref={input}
              className="dr-field"
              aria-label={t(lang, "drive.field")}
              placeholder={hint}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
            />
          )}
          {field && text.trim() && (
            <button type="submit" className="dr-mic dr-small" aria-label={t(lang, "drive.go")}>
              <Icon name="go" size={24} weight={2.6} />
            </button>
          )}
          {!field && !listening && keyboard && (
            <button type="button" className="dr-small" aria-label={t(lang, "drive.type")} title={t(lang, "drive.type")} onClick={() => setTyped(true)}>
              <Icon name="keyboard" size={24} />
            </button>
          )}
          {!listening && folded && !open && (
            <button type="button" className="dr-small dr-fold" aria-label={t(lang, "drive.ready")} title={t(lang, "drive.ready")} onClick={() => setOpen(true)}>
              <Icon name="more" size={22} weight={2.4} />
            </button>
          )}
        </form>
      )}
      {answers && (
        // Their room is kept while they are away, so that the microphone never moves under a finger.
        <div className="dr-chips" data-out={(out && !listening) || undefined}>
          {chips.map((chip) => (
            <button key={chip.id} type="button" className="dr-chip" onClick={() => onTap(chip)}>
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

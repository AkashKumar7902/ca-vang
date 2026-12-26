"use client";
// The microphone, through the browser's own speech recognition.
//
//   const speech = useSpeech({ lang: "vi", onInterim: setLiveText, onFinal: (t) => teach.say(t, "voice") });
//   if (!speech.supported) return <TypeInstead />;
//   <button onClick={speech.listening ? speech.stop : speech.start}>…</button>
//
// supported  false on the server and in browsers without the API: offer typing.
// error      "denied" (permission), "no_mic", "network" (retries by itself; after
//            six failures in a row it gives up and `listening` turns false),
//            "unsupported" (no API, or not this language), or null.
// start      call it from a click, so the browser may ask for the microphone.
// stop       returns a promise that resolves after the last words reached onFinal.
// missed     true when a turn at the microphone ended and no words came of it (speech-loop.ts).
// forget     call it when the person types, or the talk is over: `missed` turns false.
// onInterim  gets the whole unfinished phrase each time, "" when it is finished.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/types";
import { SpeechLoop, type Recognition, type SpeechError, type SpeechSnapshot } from "./speech-loop";
import { realClock } from "./timers";

export type { SpeechError } from "./speech-loop";

const LOCALE: Record<Lang, string> = { vi: "vi-VN", en: "en-US" };
const OFF: SpeechSnapshot = { listening: false, error: null, missed: false };

type RecognitionConstructor = new () => Recognition;

function findRecognition(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const never = () => () => {};

export interface Speech {
  supported: boolean;
  listening: boolean;
  start(): void;
  stop(): Promise<void>;
  error: SpeechError | null;
  missed: boolean;
  forget(): void;
}

export function useSpeech(options: {
  lang: Lang;
  onInterim(text: string): void;
  onFinal(text: string): void;
}): Speech {
  const { lang, onInterim, onFinal } = options;
  const supported = useSyncExternalStore(never, () => findRecognition() !== null, () => false);
  const [snapshot, setSnapshot] = useState<SpeechSnapshot>(OFF);
  const loop = useRef<SpeechLoop | null>(null);

  // Callers pass new functions on every render; the running session must see the newest.
  const callbacks = useRef({ onInterim, onFinal });
  useEffect(() => {
    callbacks.current = { onInterim, onFinal };
  }, [onInterim, onFinal]);

  useEffect(() => {
    const Recogniser = findRecognition();
    if (!Recogniser) return;
    const made = new SpeechLoop(
      () => {
        const session = new Recogniser();
        session.lang = LOCALE[lang];
        session.continuous = true;
        session.interimResults = true;
        session.maxAlternatives = 1;
        return session;
      },
      {
        interim: (text) => callbacks.current.onInterim(text),
        final: (text) => callbacks.current.onFinal(text),
      },
      realClock,
    );
    const unsubscribe = made.subscribe(() => setSnapshot(made.getSnapshot()));
    loop.current = made;
    return () => {
      unsubscribe();
      made.dispose();
      loop.current = null;
      setSnapshot(OFF);
    };
  }, [lang]);

  const start = useCallback(() => {
    if (loop.current) loop.current.start();
    else setSnapshot({ ...OFF, error: "unsupported" });
  }, []);
  const stop = useCallback(() => loop.current?.stop() ?? Promise.resolve(), []);
  const forget = useCallback(() => loop.current?.forget(), []);

  return { supported, ...snapshot, start, stop, forget };
}

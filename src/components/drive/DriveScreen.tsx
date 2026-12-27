"use client";
// The one screen. The world fills it; over it float the words the goldfish was told, the place to
// tell it more, and the paper that says what the words cost. What is out depends only on the
// phase (machine.ts); drive.css puts it where the road stays in sight, on a wide screen and a phone.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { TopBar } from "@/components/TopBar";
import { FishSays } from "@/components/drive/FishSays";
import { AskedWorld } from "@/components/drive/AskedWorld";
import { RouteStrip } from "@/components/drive/RouteStrip";
import { Said } from "@/components/drive/Said";
import { SayDock } from "@/components/drive/SayDock";
import { Slip } from "@/components/drive/Slip";
import { TestSheet } from "@/components/drive/TestSheet";
import { allPassed, marks, offered, SHOWS, taught, type Machine } from "@/lib/drive/machine";
import { DRIVE_LESSON_ID } from "@/lib/drive/types";
import { dockOpen, useDrive } from "@/lib/drive/useDrive";
import { t } from "@/lib/i18n/strings";

const SCHOOL = `/board/${DRIVE_LESSON_ID}?key=sample`;

/** The words in the sky, while the goldfish drives on them. Anywhere else they stand on the paper, or are done with. */
function wordsOf(s: Machine): { text: string; quote: string | null; lead: number } | null {
  if (s.phase === "intro") return s.now && !s.landed ? { text: t(s.lang, "drive.introQuote"), quote: s.now.quote, lead: 0 } : null;
  if (s.phase === "test") return s.now?.quote ? { text: s.now.quote, quote: s.now.quote, lead: 0 } : null;
  if (s.phase !== "reading" && s.phase !== "driving") return null;
  const said = s.phase === "reading" ? s.said[s.said.length - 1] : s.now?.sentence != null ? s.said[s.now.sentence] : undefined;
  return said ? { text: said.text, quote: s.now?.quote ?? null, lead: said.lead } : null;
}

export function DriveScreen() {
  const [there, setThere] = useState(false); // the world has loaded
  const { state, actions, endIntro, mic, still, muted, quiet, toggleSound } = useDrive(there);
  const { phase, lang, scene, now, landed, test } = state;

  useEffect(() => {
    document.title = t(lang, "drive.title");
  }, [lang]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (e.key === "Escape" && phase === "sheet") actions.closeSheet();
      else if (e.key === "Escape" && phase === "test") actions.skipTest();
      // Once its ticket is out, keys belong to the buttons on it.
      else if (phase === "intro" && (!landed || e.key === "Escape")) endIntro();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, landed, actions, endIntro]);

  const slip = landed && (phase === "intro" || phase === "verdict") && now && now.outcome !== "ask" && now.outcome !== "untaught" ? now : null;
  const words = wordsOf(state);
  const headline = phase === "intro" && !now;
  // The goldfish speaks when it asks or when something went wrong; otherwise its face does.
  const asking = dockOpen(state) && phase !== "intro";
  const held = phase === "ready" || phase === "reading" || (phase === "verdict" && !slip);
  const waited = phase === "reading" && state.line.key === "fish.wait";
  /** The junction's name is on screen, so the question need not say it again. */
  const named = asking && state.shown >= SHOWS.places;
  const line = named && state.line.key === `q.${scene}` ? { ...state.line, key: "q.here" } : state.line;
  const wentWrong = now?.outcome === "fine" || now?.outcome === "wrong";
  const toTest = state.queue.length === 0 && allPassed(state);
  const main =
    phase === "intro"
      ? { label: t(lang, "drive.yourTurn"), press: endIntro }
      : wentWrong && state.queue.length === 0
        ? { label: t(lang, "drive.again"), press: actions.sayAgain }
        : { label: t(lang, toTest ? "drive.test.go" : "drive.next"), press: actions.next };

  return (
    <div
      className="dr"
      data-phase={phase}
      data-slip={slip ? "" : undefined}
      onClick={endIntro}
    >
      <div className="dr-scene">
        <AskedWorld
          asking={held}
          there={there}
          scene={scene}
          ending={now?.ending ?? null}
          runKey={state.runKey}
          thinking={phase === "reading"}
          speed={phase === "test" || phase === "sheet" ? 1.25 : 1}
          mode={still ? "still" : "play"}
          muted={quiet}
          label={t(lang, "drive.scene.label", { name: t(lang, `drive.name.${scene}`) })}
          onWorld={() => setThere(true)}
          onVerdict={actions.rideVerdict}
          onDone={actions.rideDone}
        />
      </div>

      {/* The bar does not end the pre-roll: turning the sound off or reading it in English is no answer. */}
      <div className="dr-top" onClick={(e) => e.stopPropagation()}>
        <TopBar short>
          {state.shown >= SHOWS.school && asking && (
            <Link href={SCHOOL} className="dr-school">
              {t(lang, "drive.school")}
            </Link>
          )}
          <button
            type="button"
            className="cv-btn dr-round"
            aria-label={t(lang, muted ? "drive.sound.on" : "drive.sound.off")}
            title={t(lang, muted ? "drive.sound.on" : "drive.sound.off")}
            onClick={toggleSound}
          >
            <Icon name={muted ? "soundOff" : "soundOn"} size={20} />
          </button>
        </TopBar>
      </div>

      <h1 className={headline ? "dr-h1 cv-hand" : "cv-sr"}>{t(lang, "drive.h1")}</h1>

      {(phase === "test" || named) && (
        <RouteStrip
          lang={lang}
          current={scene}
          marks={marks(state)}
          onGo={phase === "test" ? null : actions.goTo}
          action={
            phase === "test"
              ? { label: t(lang, "drive.test.skip"), press: actions.skipTest }
              : state.shown >= SHOWS.test && taught(state)
                ? { label: t(lang, "drive.test.go"), press: actions.startTest }
                : null
          }
        />
      )}

      {words && (
        <div className="dr-words">
          {phase === "intro" && <p className="dr-who">{t(lang, "drive.someoneSaid")}</p>}
          <Said key={words.text} lang={lang} {...words} />
        </div>
      )}

      {(asking || waited) && (
        <div className="dr-say">
          <FishSays line={line} lang={lang} />
          {asking && (
            <SayDock
              key={`${state.opener}${state.said.length}${state.draft ?? ""}`}
              lang={lang}
              hears={state.hears}
              hint={`${state.opener.replace(/[\s,]+$/, "")}…`}
              draft={state.draft}
              chips={offered(state)}
              mic={mic}
              onSay={(text) => actions.say(text, "typed")}
              onTap={actions.tap}
            />
          )}
        </div>
      )}

      {phase === "intro" && !slip && (
        <button type="button" className="cv-btn cv-btn--go dr-takeover" onClick={endIntro}>
          {t(lang, "drive.yourTurn")}
        </button>
      )}

        {slip && (
          <div className="dr-slipbox" onClick={(e) => e.stopPropagation()}>
            <Slip
              key={state.runKey}
              lang={lang}
              ride={slip}
              someone={phase === "intro"}
              label={main.label}
              onPress={main.press}
              onReplay={actions.replay}
              focus={phase === "verdict"}
            />
          </div>
        )}

      {phase === "sheet" && test && (
        <div className="dr-over">
          <TestSheet
            lang={lang}
            rides={test.rides}
            school={SCHOOL}
            onRow={actions.goTo}
            onTeach={actions.closeSheet}
            onAgain={actions.startTest}
            onClose={actions.closeSheet}
          />
        </div>
      )}
    </div>
  );
}

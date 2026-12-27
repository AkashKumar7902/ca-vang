"use client";
// The one screen. The world fills it; over it float the words the goldfish was told, the place to
// tell it more, and the paper that says what the words cost. What is out depends on the phase and
// on how far the visitor has come (machine.ts); drive.css puts it where the road stays in sight.
//
// `data-state` on the root names what the visitor is looking at. scripts/words.mts counts by it.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { TopBar } from "@/components/TopBar";
import { AskedWorld } from "@/components/drive/AskedWorld";
import { FishSays } from "@/components/drive/FishSays";
import { RouteStrip } from "@/components/drive/RouteStrip";
import { Said } from "@/components/drive/Said";
import { SayDock } from "@/components/drive/SayDock";
import { Slip } from "@/components/drive/Slip";
import { Stamp } from "@/components/drive/Stamp";
import { TestSheet } from "@/components/drive/TestSheet";
import { allPassed, marks, shows, smooth, tempted, working } from "@/lib/drive/machine";
import { notesOf } from "@/lib/drive/notes";
import { play } from "@/lib/drive/sound";
import { tip } from "@/lib/drive/shift";
import { DRIVE_LESSON_ID, type HaltId } from "@/lib/drive/types";
import { dockOpen, useDrive } from "@/lib/drive/useDrive";
import { air } from "@/lib/drive/world/lap";
import { t } from "@/lib/i18n/strings";

const SCHOOL = `/board/${DRIVE_LESSON_ID}?key=sample`;
/** A thumb on the glass is a hold after this long; a shorter touch means nothing. */
const HOLD_MS = 220;
const LEAVES_MS = 220;

/**
 * For `ref`: what React takes off the screen fades out instead of vanishing. A copy that can be neither
 * pressed nor read aloud stays behind for the length of the fade.
 */
function leaves(node: HTMLElement | null) {
  const parent = node?.parentElement;
  if (!node || !parent) return;
  return () =>
    queueMicrotask(() => {
      if (node.isConnected || !parent.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const copy = node.cloneNode(true) as HTMLElement;
      copy.inert = true;
      copy.dataset.leaving = "";
      parent.append(copy);
      const drop = node.classList.contains("dr-slipbox") ? "60px" : "0";
      copy.animate([{}, { opacity: 0, translate: `0 ${drop}` }], { duration: LEAVES_MS, easing: "ease-in", fill: "forwards" }).onfinish = () => copy.remove();
    });
}

const never = () => () => {};

export function DriveScreen() {
  /** False in the page as served, which cannot know the reader's language: its words wait, the picture does not. */
  const booted = useSyncExternalStore(never, () => true, () => false);
  /** The picture that is up: from the seat, or the plain one from above where 3D cannot run. */
  const [picture, setPicture] = useState<"seat" | "above" | null>(null);
  const [photo, setPhoto] = useState<{ runKey: number; url: string } | null>(null);
  const { state, actions, endIntro: endPreroll, boarded, mic, still, muted, quiet, rewinding, arriving, idle, toggleSound } = useDrive(picture);
  const { phase, lang, scene, now, landed, test, trip } = state;
  /** The door has shut behind whoever got in, and nothing else has happened since. */
  const [sat, setSat] = useState(false);
  const view = shows(state);
  /** The visitor has touched the page: until then the headline stands, even once the example has ended by itself. */
  const [touched, setTouched] = useState(false);
  const endIntro = useCallback(() => {
    setTouched(true);
    endPreroll();
  }, [endPreroll]);

  useEffect(() => {
    document.title = t(lang, "drive.title");
  }, [lang]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
      if (e.key === "Escape" && phase === "sheet") actions.closeSheet();
      else if (e.key === "Escape" && (phase === "test" || (phase === "boarding" && test))) actions.skipTest();
      // Once its ticket is out, keys belong to the button on it.
      else if (phase === "intro" && (!landed || e.key === "Escape")) endIntro();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, landed, test, actions, endIntro]);

  const listening = mic?.listening ?? false;
  const held = phase === "ready" || phase === "reading" || (phase === "verdict" && (now?.outcome === "ask" || now?.outcome === "untaught"));
  const asking = dockOpen(state) && phase !== "intro" && !rewinding && !arriving;
  const passed = phase === "verdict" && now?.outcome === "pass";
  const slip = landed && now && (phase === "intro" || (phase === "verdict" && (now.outcome === "fine" || now.outcome === "wrong"))) ? now : null;
  const examNext = passed && state.queue.length === 0 && allPassed(state) && !working(state);

  /* the exam: the teacher gets in, the microphone is taped over, and nobody says a word until the sheet */
  const exam = test !== null && (phase === "boarding" || phase === "test" || phase === "sheet");
  const halt: HaltId | null = phase === "boarding" ? (test ? "exam" : "fare") : phase === "sheet" ? "parked" : null;
  const onHalt = (step: "sat" | "off") => {
    setSat(step === "sat");
    if (step === "off") return boarded();
    if (test) play("tape");
  };
  const taped = phase === "test" || (phase === "boarding" && test !== null && sat);
  /* the hour and the weather come with the way behind you */
  const { light, sky } = air({ day: 1, lap: state.lap, drive: exam ? "exam" : working(state) ? "shift" : "lesson", place: halt === "exam" || halt === "parked" ? "yard" : scene });
  /* what the passenger says */
  const calls =
    trip?.over && passed ? (smooth(trip) ? "drive.thanks" : "drive.phew") : slip && trip ? "drive.gasp" : tempted(state) && phase === "ready" && trip!.rides.length === 0 && !listening ? "drive.hurry" : null;
  const tipped = trip?.over && passed && smooth(trip) ? tip(trip.rides).vnd : 0;

  /** The headline stands until the visitor takes over. The first note waits a moment behind it. */
  const headline = phase === "intro" || (!touched && phase === "ready" && state.rung === "your_turn" && state.said.length === 0);
  const alone = phase === "intro" && !now;

  /* the papers, and the one of them that is written in the sky where there is no car to hold it */
  const heard = listening && mic ? mic.text : null;
  const lead = mic?.lead ?? 0;
  const notes = useMemo(() => notesOf(state, t(state.lang, "drive.introQuote"), heard === null ? null : { text: heard, lead }), [state, heard, lead]);
  const said =
    slip || rewinding || alone || !(phase === "intro" || phase === "driving" || phase === "reading" || listening || passed)
      ? null
      : listening || phase === "reading"
        ? notes.findLast((note) => note.state === "wet")
        : (notes.find((note) => note.sentence === now?.sentence) ?? notes[0]);
  // One sentence, one place: the first note waits until the headline is read, and a ticket takes its words off the clip.
  const onTicket = slip ? (phase === "intro" ? -1 : slip.sentence) : null;
  const papers = useMemo(() => (alone ? [] : notes.filter((note) => note.sentence !== onTicket)), [alone, notes, onTicket]);
  const examQuote = phase === "test" ? now?.quote : null;
  /** The car holds the papers; without it (no 3D here, or a still picture) the words stand in the sky. */
  const inSky = picture !== "seat" || still;

  /* a thumb on the glass, while it asks */
  const thumb = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lift = () => {
    if (thumb.current) clearTimeout(thumb.current);
    thumb.current = null;
    mic?.up();
  };

  // With its name on screen the question need not say it again.
  const line = view.places && state.line.key === `q.${scene}` ? { ...state.line, key: "q.here" } : state.line;
  const showing = phase === "intro" ? "first" : phase === "sheet" ? "sheet" : phase === "test" ? "exam" : phase === "boarding" ? "boarding" : slip ? "ticket" : passed ? "pass" : arriving ? "onward" : phase === "driving" || rewinding ? "ride" : listening || phase === "reading" ? "speaking" : "waiting";

  return (
    <div className="dr" data-phase={phase} data-state={showing} data-picture={picture ?? undefined} data-slip={slip ? "" : undefined} data-rung={state.rung} onClick={endIntro}>
      <div
        className="dr-scene"
        onPointerDown={(e) => {
          if (asking && state.hears && mic && !listening && e.button === 0) thumb.current = setTimeout(() => mic.down(true), HOLD_MS);
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={lift}
        onContextMenu={(e) => e.preventDefault()}
      >
        <AskedWorld
          asking={held}
          rewinding={rewinding}
          arriving={arriving}
          scene={scene}
          ending={now?.ending ?? null}
          runKey={state.runKey}
          thinking={phase === "reading"}
          speed={phase === "test" || phase === "sheet" ? 1.25 : 1}
          mode={still ? "still" : "play"}
          muted={quiet}
          label={t(lang, "drive.scene.label", { name: t(lang, `drive.name.${scene}`) })}
          notes={papers}
          listening={listening}
          idle={idle}
          rewindKey={state.rewindKey}
          light={light}
          sky={sky}
          rider={state.rider}
          halt={halt}
          alights={trip?.over && passed ? (smooth(trip) ? "glad" : "shaken") : null}
          yardSoon={allPassed(state)}
          onHalt={onHalt}
          ticket={slip ? (slip.outcome === "fine" ? "fine" : "fail") : null}
          onPhoto={(url) => setPhoto({ runKey: state.runKey, url })}
          onWorld={(world) => setPicture(world ? "seat" : "above")}
          onVerdict={actions.rideVerdict}
          onDone={actions.rideDone}
        />
      </div>

      {/* The bar does not end the pre-roll: turning the sound off or reading it in English is no answer. */}
      <div className="dr-top" data-boot={booted ? undefined : ""} onClick={(e) => e.stopPropagation()}>
        <TopBar short>
          {view.school && asking && (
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

      <h1 className={headline ? "dr-h1 cv-hand" : "cv-sr"} data-boot={booted ? undefined : ""}>{t(lang, "drive.h1")}</h1>

      {view.places && (asking || arriving) && !listening && (
        <RouteStrip
          lang={lang}
          current={scene}
          marks={marks(state)}
          onGo={actions.goTo}
          action={view.exam ? { label: t(lang, "drive.test.go"), press: actions.startTest } : null}
        />
      )}
      {(phase === "test" || (phase === "boarding" && test)) && (
        <button type="button" className="cv-btn dr-skip" onClick={actions.skipTest}>
          {t(lang, "drive.test.skip")}
        </button>
      )}
      {taped && (
        <div ref={leaves} className="dr-taped">
          <span className="dr-mic" aria-hidden="true">
            <Icon name="mic" size={34} />
          </span>
          <p className="dr-tape cv-hand">{t(lang, "drive.exam.tape")}</p>
        </div>
      )}
      {calls && (
        <div ref={leaves} key={calls} className="dr-back" data-late={trip?.over || undefined} aria-live="polite">
          <p className="cv-hand">{t(lang, calls)}</p>
          {tipped > 0 && <p className="dr-tip">{t(lang, "drive.tip", { n: tipped.toLocaleString(lang === "vi" ? "vi-VN" : "en-US") })}</p>}
        </div>
      )}

      {inSky && (said || examQuote) && (
        <div ref={leaves} className="dr-words" data-note="">
          {phase === "intro" && <p className="dr-who">{t(lang, "drive.someoneSaid")}</p>}
          {said ? (
            <Said key={said.sentence} lang={lang} text={said.text} lead={said.lead} quote={said.quote && said.text.slice(...said.quote)} live={listening} />
          ) : (
            <Said key={examQuote} lang={lang} text={examQuote!} quote={examQuote} />
          )}
        </div>
      )}
      {passed && !(trip?.over && inSky) && (
        // In the car the stamp lands on the note itself; here it is only said aloud.
        <div ref={leaves} className={inSky ? "dr-passed" : "cv-sr"} aria-live="polite">
          <Stamp kind="pass" lang={lang} unseen={!inSky} />
        </div>
      )}

      {(asking || (phase === "reading" && state.line.key === "fish.wait")) && (
        <div ref={leaves} className="dr-say" data-listening={listening || undefined}>
          <FishSays line={line} lang={lang} />
          {asking && (
            <SayDock
              key={`${state.opener}${state.said.length}${state.draft ?? ""}`}
              lang={lang}
              hears={state.hears}
              hint={`${state.opener.replace(/[\s,]+$/, "")}…`}
              draft={state.draft}
              chips={state.chips}
              folded={state.said.some((x) => x.via !== "chip")}
              mic={mic}
              typing={state.typing}
              keyboard={view.keyboard}
              onSay={(text) => actions.say(text, "typed")}
              onTap={actions.tap}
            />
          )}
        </div>
      )}

      {phase === "intro" && !slip && (
        <button ref={leaves} type="button" className="cv-btn cv-btn--go dr-takeover" onClick={endIntro}>
          {t(lang, "drive.yourTurn")}
        </button>
      )}
      {examNext && (
        <button ref={leaves} type="button" className="cv-btn cv-btn--go dr-takeover" onClick={actions.next}>
          {t(lang, "drive.test.go")}
        </button>
      )}

      {slip && (
        <div ref={leaves} className="dr-slipbox" onClick={(e) => e.stopPropagation()}>
          <Slip
            key={state.runKey}
            lang={lang}
            ride={slip}
            example={phase === "intro"}
            label={t(lang, phase === "intro" ? "drive.yourTurn" : state.queue.length > 0 ? "drive.next" : "drive.again")}
            onPress={phase === "intro" ? endIntro : state.queue.length > 0 ? actions.next : actions.sayAgain}
            onReplay={actions.replay}
            photo={photo?.runKey === state.runKey ? photo.url : null}
          />
        </div>
      )}

      {phase === "sheet" && test && (
        <div className="dr-over">
          <TestSheet lang={lang} rides={test.rides} school={SCHOOL} onRow={actions.goTo} onTeach={actions.closeSheet} onAgain={actions.startTest} onShift={actions.closeSheet} onClose={actions.closeSheet} />
        </div>
      )}
    </div>
  );
}

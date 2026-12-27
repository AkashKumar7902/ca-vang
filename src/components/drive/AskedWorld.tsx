"use client";
// The world behind a question. While the goldfish asks, the road is held at the very moment it asks
// about: the light yellow, the people half across, the ambulance in the mirror.
import { useEffect, useState, type ComponentProps } from "react";
import { Junction } from "@/components/drive/Junction";
import { waitingId } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, type SceneId } from "@/lib/drive/types";

/** Seconds into each junction's stall. */
const MOMENT: Record<SceneId, number> = { amber: 1.68, red_right: 1.72, crossroads: 1.72, roundabout: 1.72, crossing: 2.3, ambulance: 3.1 };
/** The last stretch before the moment is seen moving: the light turns, then all holds its breath. */
const LEAD = 0.3;
/** After the moment the goldfish still needs this long to turn to you; then the street all but stops. */
const SETTLES = 1.2;
const HELD_SPEED = 0.05;

/** Steps over the script's question mark: the goldfish's words ask here, and the mark would hide the road. */
function past(scene: SceneId, t: number) {
  const mark = SCRIPTS[waitingId(scene)].cues.find((cue) => cue.name === "question")?.t ?? 0;
  return t > mark - 0.02 && t < mark + 0.21 ? mark + 0.21 : t;
}

type Props = Omit<ComponentProps<typeof Junction>, "at"> & {
  /** The goldfish is asking, or thinking about the answer. */
  asking: boolean;
  /** The world is on screen. */
  there: boolean;
};

export function AskedWorld({ asking, there, ...props }: Props) {
  const { scene, runKey } = props;
  const ending = asking ? waitingId(scene) : props.ending;
  const moment = MOMENT[scene];
  // A ride that ended in a question is already here: go on from its last second.
  const from = props.ending === ending ? Math.min(moment, SCRIPTS[waitingId(scene)].verdictAt) : moment - LEAD;
  const run = `${ending} ${runKey}`;
  const [clock, setClock] = useState({ run: "", t: 0, held: false });
  const mine = clock.run === run;
  const still = props.mode === "still";
  const { held } = clock;

  useEffect(() => {
    if (!asking || !there || still || (mine && held)) return;
    let frame = 0;
    let first = 0;
    const tick = (now: number) => {
      first ||= now;
      const passed = (now - first) / 1000;
      const done = from + passed > moment + SETTLES;
      setClock({ run, t: Math.min(moment, past(scene, from + passed)), held: done });
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // One clock a question: its own ticks must not start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking, there, still, run]);

  const stalls = ending !== null && ENDINGS[ending].kind === "stall";
  const at = still ? (stalls ? moment : undefined) : asking ? (mine ? clock.t : from) : undefined;
  return <Junction {...props} ending={ending} at={at} speed={asking && mine && held ? HELD_SPEED : props.speed} />;
}

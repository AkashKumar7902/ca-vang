"use client";
// The world behind a question. While the goldfish asks, the road is held at the very moment it asks
// about: the light yellow, the people half across, the ambulance in the mirror. A new place is driven
// up to first; after a ride that went wrong the picture runs the street back by itself (rewindKey).
import { useEffect, useMemo, useState, type ComponentProps, type ComponentType } from "react";
import { Junction, type JunctionExtras } from "@/components/drive/Junction";
import { joins, MOMENT } from "@/lib/drive/asked";
import { waitingId } from "@/lib/drive/player";
import { SCRIPTS } from "@/lib/drive/scenes";
import { ENDINGS, type SceneId, type WorldProps } from "@/lib/drive/types";

/** Everything the contract lets the picture take; what it does not draw yet it ignores. */
const Picture: ComponentType<WorldProps & JunctionExtras> = Junction;

/** The last stretch before the moment is seen moving: the light turns, then all holds its breath. */
const LEAD = 0.3;
/** After the moment the goldfish still needs this long to turn to you; then the street all but stops. */
const SETTLES = 1.2;
const HELD_SPEED = 0.05;
/** The note lands on the clip and is read, then the taxi pulls away. */
const READS_MS = 600;

/** Steps over the script's question mark: the goldfish's words ask here, and the mark would hide the road. */
function past(scene: SceneId, t: number) {
  const mark = SCRIPTS[waitingId(scene)].cues.find((cue) => cue.name === "question")?.t ?? 0;
  return t > mark - 0.02 && t < mark + 0.21 ? mark + 0.21 : t;
}

type Props = Omit<ComponentProps<typeof Picture>, "at"> & {
  /** The goldfish is asking, or thinking about the answer. */
  asking: boolean;
  /** The street is running back to the mark. */
  rewinding: boolean;
  /** The taxi is driving up to this place; the picture does that while no ending is given. */
  arriving: boolean;
  /** The world is on screen. */
  there: boolean;
};

export function AskedWorld({ asking, rewinding, arriving, there, ...props }: Props) {
  const { scene, runKey } = props;
  const still = props.mode === "still";

  const holds = asking && !arriving;
  const ending = holds ? waitingId(scene) : asking ? null : props.ending;
  const moment = MOMENT[scene];
  // A ride that ended in a question is already here: go on from its last second.
  // Whoever opens the page at a question finds the moment already there.
  const from = props.ending === ending && ending ? Math.min(moment, SCRIPTS[ending].verdictAt) : runKey === 0 && !props.rewindKey ? moment : moment - LEAD;
  const run = `${ending} ${runKey}`;
  const [clock, setClock] = useState({ run: "", t: 0, held: false, asked: "" });
  const mine = clock.run === run;
  const { held } = clock;

  useEffect(() => {
    if (!holds || rewinding || !there || still || (mine && held)) return;
    let frame = 0;
    let first = 0;
    const tick = (now: number) => {
      first ||= now;
      const passed = (now - first) / 1000;
      const done = from + passed > moment + SETTLES;
      setClock({ run, t: Math.min(moment, past(scene, from + passed)), held: done, asked: `${scene} ${runKey}` });
      if (!done) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // One clock a question: its own ticks must not start it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holds, rewinding, there, still, run]);

  // The answer's ride goes on from the asked moment; an example, a second look and the exam start at their beginning.
  const [begun, setBegun] = useState("");
  const join = useMemo(() => (props.ending ? joins(scene, props.ending) : 0), [scene, props.ending]);
  const joining = !asking && !still && begun !== run && clock.asked === `${scene} ${runKey - 1}`;
  useEffect(() => {
    if (!joining) return;
    const timer = setTimeout(() => setBegun(run), READS_MS);
    return () => clearTimeout(timer);
  }, [joining, run]);

  const stalls = ending !== null && ENDINGS[ending].kind === "stall";
  const at = still ? (stalls ? moment : undefined) : holds ? (mine ? clock.t : from) : joining ? join : undefined;
  return <Picture {...props} ending={ending} at={at} speed={holds && mine && held ? HELD_SPEED : props.speed} />;
}

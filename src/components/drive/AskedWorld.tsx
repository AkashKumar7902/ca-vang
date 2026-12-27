"use client";
// The world behind a question. While the goldfish asks, the road is held at the very moment it asks
// about: the light yellow, the people half across, the ambulance in the mirror. How the picture gets
// there, by driving up or by running back, is its own affair; here it only learns what is asked.
import { useEffect, useState, type ComponentProps } from "react";
import { Junction } from "@/components/drive/Junction";
import { HELD, waitingId } from "@/lib/drive/player";
import { ENDINGS } from "@/lib/drive/types";

/** Once the goldfish has turned to you the street all but stops. */
const SETTLES_MS = 1200;
/** Nothing has been driven yet: the taxi may still be coming up the street behind the first question. */
const COMES_MS = 6000;
const HELD_SPEED = 0.05;

type Props = Omit<ComponentProps<typeof Junction>, "at"> & {
  /** The goldfish is asking, or thinking about the answer. */
  asking: boolean;
  /** The street is running back to the mark. */
  rewinding: boolean;
  /** The taxi is driving up to this place; the picture does that while no ending is given. */
  arriving: boolean;
};

export function AskedWorld({ asking, rewinding, arriving, ...props }: Props) {
  const { scene, runKey } = props;
  const still = props.mode === "still";
  const holds = asking && !arriving;
  const ending = holds ? waitingId(scene) : asking ? null : props.ending;

  const quiet = holds && !rewinding && !still;
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!quiet) return;
    const timer = setTimeout(() => setSettled(true), runKey === 0 ? COMES_MS : SETTLES_MS);
    return () => {
      clearTimeout(timer);
      setSettled(false);
    };
  }, [quiet, scene, runKey]);

  const stalls = ending !== null && ENDINGS[ending].kind === "stall";
  const at = holds || (still && stalls) ? HELD[scene] : undefined;
  return <Junction {...props} ending={ending} at={at} speed={quiet && settled ? HELD_SPEED : props.speed} />;
}

// The moment each junction asks about, and where the ride of an answer goes on from it.
import { stage, waitingId } from "./player";
import { SCRIPTS } from "./scenes";
import type { EndingId, SceneId } from "./types";

/** Seconds into each junction's stall. */
export const MOMENT: Record<SceneId, number> = { amber: 1.68, red_right: 1.72, crossroads: 1.72, roundabout: 1.72, crossing: 2.3, ambulance: 3.1 };

/** A light that turns late in its ride may be waited for this much longer. */
const LATER = 0.4;

/**
 * Where a ride goes on from the street that is on screen: the second at which it looks most like the
 * asked moment. The light must be the same, the taxi counts most, and none of its sounds is skipped,
 * but for the question mark: the words in the bubble ask already.
 */
export function joins(scene: SceneId, ending: EndingId) {
  const asked = stage(SCRIPTS[waitingId(scene)]).frame(MOMENT[scene]);
  const ride = stage(SCRIPTS[ending]);
  const last = Math.min(MOMENT[scene] + LATER, ride.script.verdictAt - 0.15, ...ride.script.cues.filter((cue) => cue.name !== "question").map((cue) => cue.t - 0.02));
  let best = 0;
  let least = Infinity;
  for (let t = 0; t <= last; t += 0.02) {
    const frame = ride.frame(t);
    let off = JSON.stringify(frame.lights) === JSON.stringify(asked.lights) ? 0 : 5000;
    for (const one of asked.actors) {
      const same = frame.actors.find((actor) => actor.id === one.id);
      if (same) off += Math.hypot(same.x - one.x, same.y - one.y) * (one.kind === "fish" ? 4 : 1);
    }
    if (off < least) [least, best] = [off, t];
  }
  return best;
}

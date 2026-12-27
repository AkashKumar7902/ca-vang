// Made-up rides and a made-up kit, for tests and for laying out the screen.
// Never shown to a visitor: what ships is recorded from the real route (recorded/chips.json).
import type { Lang } from "@/lib/types";
import type { Kit } from "./machine";
import { ENDINGS, ROUTE, type AskId, type Chip, type DriveReading, type EndingId, type Ride, type SceneId } from "./types";

/** A ride that keeps every invariant written on Ride in types.ts. */
export function ride(ending: EndingId, quote: string | null = "lời dặn", sentence: number | null = 0, ask: AskId = "unclear"): Ride {
  const { scene, kind, fine } = ENDINGS[ending];
  if (kind === "stall") {
    return ask === "untaught"
      ? { scene, ending, outcome: "untaught", quote: null, sentence: null, ask }
      : { scene, ending, outcome: "ask", quote, sentence, ask };
  }
  return { scene, ending, outcome: kind === "lawful" ? "pass" : fine ? "fine" : "wrong", quote, sentence, ask: null };
}

export const LAWFUL: Record<SceneId, EndingId> = {
  amber: "amber.stop_before_line",
  red_right: "red_right.wait",
  crossroads: "crossroads.yield_right",
  roundabout: "roundabout.yield_left",
  crossing: "crossing.wait_for_people",
  ambulance: "ambulance.give_way",
};
export const UNLAWFUL: Record<SceneId, EndingId> = {
  amber: "amber.go_through",
  red_right: "red_right.turn_right_on_red",
  crossroads: "crossroads.go_first",
  roundabout: "roundabout.yield_right",
  crossing: "crossing.honk_and_go",
  ambulance: "ambulance.keep_going",
};

/** What the route would answer: nothing said anywhere, except the rides given. */
export function reading(rides: Ride[], note: DriveReading["note"] = null): DriveReading {
  const all = Object.fromEntries(
    ROUTE.map((scene) => [scene, rides.find((r) => r.scene === scene) ?? ride(`${scene}.stall`, null, null, "untaught")]),
  ) as DriveReading["rides"];
  return { ok: true, rides: all, note, ms: 1 };
}

const chip = (scene: SceneId, lang: Lang, n: string, label: string, answers?: AskId): Chip => ({
  id: `${scene}.${lang}.${n}`,
  scene,
  lang,
  label,
  say: `${scene} ${label}`,
  ...(answers ? { answers } : {}),
});

/** Three chips a junction: 1 is fined, 2 is asked about, 3 passes. a1 answers with a pass. */
export const kit: Kit = {
  chipsFor: (scene, lang, open) =>
    open && open !== "unclear" && open !== "untaught"
      ? [chip(scene, lang, "a1", "cả câu", open)]
      : [chip(scene, lang, "1", "sai"), chip(scene, lang, "2", "một nửa"), chip(scene, lang, "3", "cả câu")],
  opener: (scene, _lang, open) => (open ? `${open} thì ` : `${scene} thì `),
  recorded: (id, sentence) => {
    const [scene, , n] = id.split(".") as [SceneId, Lang, string];
    if (n === "1") return ride(UNLAWFUL[scene], "sai", sentence);
    if (n === "2") return ride(`${scene}.stall`, "một nửa", sentence, scene === "red_right" ? "red_turn" : "amber_where");
    return ride(LAWFUL[scene], "cả câu", sentence);
  },
  intro: (lang) => ride("amber.go_through", lang === "vi" ? "chạy lẹ" : "speed up"),
  sampleTest: (lang) => ROUTE.map((scene, i) => ride(i % 2 ? LAWFUL[scene] : UNLAWFUL[scene], lang === "vi" ? "mẫu" : "sample")),
};

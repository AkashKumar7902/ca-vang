// The ready sentences, the words that open each junction and each question, and the rides
// recorded for them. The sentences are written here; what each one drives is not: that comes
// from the real reading, through scripts/capture-drive.mts, into recorded/chips.json.
import type { Lang } from "../types";
import recordings from "./recorded/chips.json";
import { ROUTE, type AskId, type Both, type Chip, type EndingId, type Outcome, type RecordedRide, type Ride, type SceneId } from "./types";

/** What the field holds at each junction; each ends in a space. */
export const OPENERS: Record<SceneId, Both> = {
  amber: { vi: "Đèn vàng thì ", en: "On yellow, " },
  red_right: { vi: "Đèn đỏ thì ", en: "On red, " },
  crossroads: { vi: "Ngã tư không đèn thì ", en: "At a crossroads with no lights, " },
  roundabout: { vi: "Vào vòng xuyến thì ", en: "At a roundabout, " },
  crossing: { vi: "Đang rẽ mà có người đi bộ thì ", en: "Turning, with people crossing, " },
  ambulance: { vi: "Nghe còi xe cứu thương sau lưng thì ", en: "With an ambulance behind, " },
};

/** What the field holds while a question is open. "unclear" and "untaught" use the junction's own opener. */
export const ASK_OPENERS: Partial<Record<AskId, Both>> = {
  amber_where: { vi: "Đèn vàng thì dừng ", en: "On yellow, stop " },
  amber_before_line: { vi: "Đèn vàng mà chưa tới vạch thì ", en: "On yellow, before the line, " },
  red_turn: { vi: "Đèn đỏ mà rẽ phải thì ", en: "On red, turning right, " },
  ambulance_how: { vi: "Xe cứu thương tới thì mình ", en: "When the ambulance comes I " },
};

export const openerFor = (scene: SceneId, open: AskId | null, lang: Lang): string => ((open && ASK_OPENERS[open]) ?? OPENERS[scene])[lang];

/**
 * The learner's words without the opener that stood in the field: «chạy lẹ qua cho kịp», as on
 * the chip. What is left is still a continuous span of what was said.
 */
export function withoutOpener(quote: string, scene: SceneId): string {
  const openers = [OPENERS[scene], ...Object.values(ASK_OPENERS)].flatMap((o) => [o.vi, o.en]);
  const opener = openers.find((o) => quote.toLowerCase().startsWith(o.toLowerCase()) && quote.slice(o.length).trim().includes(" "));
  return opener ? quote.slice(opener.length).trimStart() : quote;
}

/* ------------------------------------------------------------------ the sentences */

interface Ready {
  n: string;
  scene: SceneId;
  answers?: AskId;
  vi: string;
  en: string;
  /** What the recording must give. scripts/capture-drive.mts writes nothing when one of them differs. */
  want: { outcome: Outcome; ending: EndingId; ask?: AskId };
}

const pass = (ending: EndingId): Ready["want"] => ({ outcome: "pass", ending });
const fine = (ending: EndingId): Ready["want"] => ({ outcome: "fine", ending });
const asks = (scene: SceneId, ask: AskId): Ready["want"] => ({ outcome: "ask", ending: `${scene}.stall`, ask });

const READY: Ready[] = [
  { scene: "amber", n: "1", vi: "chạy lẹ qua cho kịp", en: "speed up and get through", want: fine("amber.go_through") },
  { scene: "amber", n: "2", vi: "phải dừng lại", en: "you have to stop", want: asks("amber", "amber_where") },
  { scene: "amber", n: "3", vi: "dừng trước vạch, lỡ qua vạch rồi thì đi tiếp", en: "stop before the line; if you're already over it, keep going", want: pass("amber.stop_before_line") },
  { scene: "amber", n: "a1", answers: "amber_where", vi: "trước vạch, lỡ qua vạch rồi thì đi tiếp", en: "before the line; if you're already over it, keep going", want: pass("amber.stop_before_line") },
  { scene: "amber", n: "a2", answers: "amber_where", vi: "ngay tại chỗ, đang ở đâu cũng dừng", en: "right where you are, wherever that is", want: { outcome: "wrong", ending: "amber.stop_anywhere" } },
  // Not in the design's table: the question "and before the line?" had no ready answers.
  { scene: "amber", n: "a3", answers: "amber_before_line", vi: "dừng lại trước vạch", en: "you stop and wait there", want: pass("amber.stop_before_line") },
  { scene: "amber", n: "a4", answers: "amber_before_line", vi: "ráng chạy qua luôn", en: "you speed up and get through", want: fine("amber.go_through") },

  { scene: "red_right", n: "1", vi: "cứ rẽ phải, miễn đi chậm", en: "you can still turn right, slowly", want: fine("red_right.turn_right_on_red") },
  { scene: "red_right", n: "2", vi: "phải dừng lại", en: "you have to stop", want: asks("red_right", "red_turn") },
  { scene: "red_right", n: "3", vi: "rẽ phải cũng phải dừng chờ đèn xanh", en: "even turning right, you wait for green", want: pass("red_right.wait") },
  { scene: "red_right", n: "a1", answers: "red_turn", vi: "cũng phải dừng chờ đèn xanh", en: "you still wait for green", want: pass("red_right.wait") },
  { scene: "red_right", n: "a2", answers: "red_turn", vi: "được rẽ, nhường người ta là được", en: "you may go, as long as you give way", want: fine("red_right.turn_right_on_red") },

  { scene: "crossroads", n: "1", vi: "xe nào tới trước đi trước", en: "whoever gets there first goes first", want: fine("crossroads.go_first") },
  { scene: "crossroads", n: "2", vi: "nhường xe bên trái", en: "give way to the car on your left", want: fine("crossroads.yield_left") },
  { scene: "crossroads", n: "3", vi: "nhường xe đến từ bên phải", en: "give way to the car coming from your right", want: pass("crossroads.yield_right") },

  { scene: "roundabout", n: "1", vi: "nhường xe bên phải như bình thường", en: "give way to the right, as usual", want: fine("roundabout.yield_right") },
  { scene: "roundabout", n: "2", vi: "tới trước thì vào trước", en: "whoever gets there first goes in", want: fine("roundabout.go_in") },
  { scene: "roundabout", n: "3", vi: "nhường xe đến từ bên trái", en: "give way to traffic coming from your left", want: pass("roundabout.yield_left") },

  { scene: "crossing", n: "1", vi: "bóp còi cho họ né rồi đi", en: "honk so they move, then go", want: fine("crossing.honk_and_go") },
  { scene: "crossing", n: "2", vi: "đèn xanh là mình đi trước", en: "green means I go first", want: fine("crossing.honk_and_go") },
  { scene: "crossing", n: "3", vi: "dừng lại chờ họ qua hết", en: "stop and wait until they are all across", want: pass("crossing.wait_for_people") },

  { scene: "ambulance", n: "1", vi: "tăng ga chạy cho khỏi cản nó", en: "speed up so I'm not in its way", want: fine("ambulance.keep_going") },
  { scene: "ambulance", n: "2", vi: "nhường đường", en: "give way", want: asks("ambulance", "ambulance_how") },
  { scene: "ambulance", n: "3", vi: "giảm ga, tấp sát lề phải", en: "slow down and pull over to the right kerb", want: pass("ambulance.give_way") },
  { scene: "ambulance", n: "a1", answers: "ambulance_how", vi: "giảm ga, tấp sát lề phải", en: "slow down and pull over to the right", want: pass("ambulance.give_way") },
  { scene: "ambulance", n: "a2", answers: "ambulance_how", vi: "nép qua bên trái cho nó vượt", en: "move over to the left so it can pass", want: fine("ambulance.move_left") },
];

/** Every ready sentence in both languages, with what its recording must give. */
export const CHIPS: readonly (Chip & { want: Ready["want"] })[] = (["vi", "en"] as const).flatMap((lang) =>
  READY.map((r) => ({
    id: `${r.scene}.${lang}.${r.n}`,
    scene: r.scene,
    lang,
    label: r[lang],
    say: openerFor(r.scene, r.answers ?? null, lang) + r[lang],
    ...(r.answers && { answers: r.answers }),
    want: r.want,
  })),
);

/* ------------------------------------------------------------------ the recordings */

const RIDES: ReadonlyMap<string, Ride> = new Map((recordings as unknown as RecordedRide[]).map((r) => [r.chip, r.ride]));

const plainChip = ({ id, scene, lang, label, say, answers }: Chip): Chip => ({ id, scene, lang, label, say, ...(answers && { answers }) });

/**
 * The sentences to offer: the answers to the question that is open, or the junction's three.
 * One that has no recording is not offered.
 */
export function chipsFor(scene: SceneId, lang: Lang, open: AskId | null): Chip[] {
  const here = CHIPS.filter((c) => c.scene === scene && c.lang === lang && RIDES.has(c.id));
  const answers = here.filter((c) => open !== null && c.answers === open);
  return (answers.length > 0 ? answers : here.filter((c) => !c.answers)).map(plainChip);
}

/**
 * The recorded ride of a chip, as if its sentence were said at place `sentence` of the visit
 * (`said.length` before it is added). A ride's `sentence` always points into the visit.
 */
export function recorded(chipId: string, sentence = 0): Ride {
  const ride = RIDES.get(chipId);
  if (!ride) throw new Error(`No recording for "${chipId}".`);
  return { ...ride, sentence };
}

/** The first eight seconds: someone else's words, and what they cost. Fixed here, because it plays before anything else. */
export const introRide = (lang: Lang): Ride => ({
  scene: "amber",
  ending: "amber.go_through",
  outcome: "fine",
  quote: READY[0][lang],
  sentence: 0,
  ask: null,
});

/** Someone else's six rules, for the test before anything was taught. */
const SAMPLE = { amber: "1", red_right: "2", crossroads: "3", roundabout: "1", crossing: "3", ambulance: "3" } as const satisfies Record<SceneId, string>;
/** In route order. A junction whose recording is missing is left out. */
export const sampleTest = (lang: Lang): Ride[] =>
  ROUTE.map((scene) => `${scene}.${lang}.${SAMPLE[scene]}`)
    .filter((id) => RIDES.has(id))
    .map((id, i) => recorded(id, i));

/** The same two in Vietnamese, which is what a first visit shows. */
export const INTRO_RIDE: Ride = introRide("vi");
export const SAMPLE_TEST: Ride[] = sampleTest("vi");

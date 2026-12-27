// "Não cá vàng": the goldfish forgets overnight. A rule driven clean more often lasts longer.
// Pure: the caller keeps the history on the device and says which day it is.
//
//   on opening the page   history = overnight(history, today);  pale = paleToday(history, today)
//   after a clean ride    history = droveClean(history, scene, today)
//   a rule said again     history = saidAgain(history, scene, today)
//   a rule fined          history = struck(history, scene)
import { ROUTE, type SceneId } from "./types";

/** A day on the visitor's own calendar, "2026-12-28". */
export type Day = string;

export interface RuleHistory {
  /** How often it was driven clean. */
  clean: number;
  /** The last day it was said or driven clean. */
  last: Day;
  /** The day it last went pale. It stays after the rule is said again, so one night never takes a third. */
  forgot?: Day;
}
export type History = Partial<Record<SceneId, RuleHistory>>;

/** Clean rides, and the days a rule then lasts. The first row that fits counts. */
const LASTS: readonly (readonly [clean: number, days: number])[] = [[6, 7], [3, 3], [1, 1]];
export const MOST_A_NIGHT = 2;

export const dayOf = (date: Date): Day =>
  [date.getFullYear(), `${date.getMonth() + 1}`.padStart(2, "0"), `${date.getDate()}`.padStart(2, "0")].join("-");

const daysBetween = (from: Day, to: Day) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const isPale = (r: RuleHistory) => r.forgot !== undefined && r.last < r.forgot;

/** Due to be forgotten. A rule never driven clean was never learned; a clock set back forgets nothing. */
function isDue(r: RuleHistory, today: Day): boolean {
  const days = LASTS.find(([clean]) => r.clean >= clean)?.[1];
  return days !== undefined && daysBetween(r.last, today) >= days;
}

/** The junctions whose note is pale today, in route order: those still pale from before, and at most two new ones, the weakest first. */
export function paleToday(history: History, today: Day): SceneId[] {
  const known = ROUTE.flatMap((scene) => (history[scene] ? [{ scene, rule: history[scene] }] : []));
  const still = known.filter((k) => isPale(k.rule));
  const room = Math.max(0, MOST_A_NIGHT - known.filter((k) => k.rule.forgot === today).length);
  const fresh = known
    .filter((k) => !isPale(k.rule) && isDue(k.rule, today))
    .sort((a, b) => a.rule.clean - b.rule.clean || a.rule.last.localeCompare(b.rule.last)) // sort keeps route order between equals
    .slice(0, room);
  return ROUTE.filter((scene) => [...still, ...fresh].some((k) => k.scene === scene));
}

/** Writes tonight's forgetting down. Asking twice on one day changes nothing, whatever was said again in between. */
export function overnight(history: History, today: Day): History {
  const out = { ...history };
  for (const scene of paleToday(history, today)) {
    const rule = history[scene]!;
    if (!isPale(rule)) out[scene] = { ...rule, forgot: today };
  }
  return out;
}

export const droveClean = (history: History, scene: SceneId, today: Day): History => ({
  ...history,
  [scene]: { ...history[scene], clean: (history[scene]?.clean ?? 0) + 1, last: today },
});

/** The ink comes back. Nothing to do for a rule that was never driven clean. */
export const saidAgain = (history: History, scene: SceneId, today: Day): History =>
  history[scene] ? { ...history, [scene]: { ...history[scene], last: today } } : history;

/** Said wrong now: the old note is struck out and there is nothing left to forget. */
export function struck(history: History, scene: SceneId): History {
  const out = { ...history };
  delete out[scene];
  return out;
}

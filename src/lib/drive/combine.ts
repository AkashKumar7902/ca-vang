// From two readings of the words to what the goldfish does at each junction. Pure code: the
// one place where a pass, a fine or a question is decided.
//
// Reading 1 says which rule a sentence is about and whether it is right; reading 2, which was
// never told the rule, says which way the words would drive. Only when the two agree does the
// goldfish drive. In every other case it stops and asks: a learner is never fined, and never
// passed, on one reading alone.
import { quoteSpan, words } from "../engine/text";
import { withoutOpener } from "./chips";
import { gateFor, givesOrders, ownPart, speaksOf, wrongWayOut } from "./gates";
import { ENDINGS, HALF_PICKS, ROUTE, SCENES, type AskId, type DriveReading, type EndingId, type PickId, type Ride, type Said, type SceneId } from "./types";

/** One claim of reading 1, placed in the sentence it comes from. */
export interface Heard {
  scene: SceneId;
  verdict: "right" | "wrong";
  /** A continuous span of said[sentence].text, wholly after its lead. */
  quote: string;
  sentence: number;
}

/** The quote as it stands in one sentence, without what the app put in front; null when nothing of it is the learner's. */
export function spanIn(said: Said, quote: string): string | null {
  const own = said.text.slice(said.lead);
  const inside = quoteSpan(quote, own);
  if (inside) return own.slice(inside.start, inside.end);
  const across = said.lead > 0 ? quoteSpan(quote, said.text) : null;
  if (!across || across.end <= said.lead) return null;
  const rest = said.text.slice(Math.max(across.start, said.lead), across.end).replace(/^[\s\p{P}]+/u, "");
  return words(rest).length > 0 ? rest : null;
}

/**
 * Which sentence a claim comes from. "Phải dừng lại" can stand in two sentences, one about
 * yellow and one about red: the one that names the junction is meant, and of several the newest.
 */
export function placeClaim(claim: { pointId: string; verdict: "right" | "wrong"; quote: string }, said: readonly Said[]): Heard | null {
  const scene = ROUTE.find((s) => SCENES[s].point === claim.pointId);
  if (!scene) return null; // k6, overtaking, has no junction
  const places = said.flatMap((s, sentence) => {
    const quote = spanIn(s, claim.quote);
    return quote === null ? [] : [{ sentence, quote, named: speaksOf(s.text, scene) }];
  });
  const place = places.findLast((p) => p.named) ?? places.at(-1);
  return place ? { scene, verdict: claim.verdict, quote: place.quote, sentence: place.sentence } : null;
}

/** For each junction the newest claim about its rule: the latest sentence, and in one sentence the last. */
export function newestClaims(heard: readonly Heard[]): Heard[] {
  return ROUTE.flatMap((scene) => {
    const about = heard.filter((h) => h.scene === scene);
    const last = Math.max(...about.map((h) => h.sentence));
    const newest = about.findLast((h) => h.sentence === last);
    return newest ? [newest] : [];
  });
}

/** One junction. `pick` is what reading 2 answered for `claim`. */
export function rideFor(scene: SceneId, claim: Heard | null, pick: PickId, said: readonly Said[], waived: readonly AskId[]): Ride {
  const stall: EndingId = `${scene}.stall`;
  if (!claim) return { scene, ending: stall, outcome: "untaught", quote: null, sentence: null, ask: "untaught" };
  const { sentence } = claim;
  const quote = withoutOpener(claim.quote, scene);
  const ask = (id: AskId): Ride => ({ scene, ending: stall, outcome: "ask", quote, sentence, ask: id });

  const half = (HALF_PICKS as Partial<Record<SceneId, Record<string, AskId>>>)[scene]?.[pick];
  if (half) return ask(half);
  const ending = `${scene}.${pick}`;
  if (!isEnding(ending)) return ask("unclear"); // none_of_these, not_said
  const facts = ENDINGS[ending];
  if ((facts.kind === "lawful") !== (claim.verdict === "right")) return ask("unclear"); // the readings disagree
  if (facts.kind === "unlawful") return { scene, ending, outcome: facts.fine ? "fine" : "wrong", quote, sentence, ask: null };
  // Both readings go by the main clause: "nhường xe bên phải, trừ khi đường mình to hơn" is right to them.
  if (wrongWayOut(scene, ownPart(said[sentence]))) return ask("unclear");
  const gate = gateFor(ending, said, sentence, waived);
  return gate ? ask(gate) : { scene, ending, outcome: "pass", quote, sentence, ask: null };
}

const isEnding = (id: string): id is EndingId => Object.hasOwn(ENDINGS, id);

/** `claims` are the newest ones, at most one a junction; `picks` stand in the same order. */
export function combine(claims: readonly Heard[], picks: readonly PickId[], said: readonly Said[], waived: readonly AskId[]): Record<SceneId, Ride> {
  return Object.fromEntries(
    ROUTE.map((scene) => {
      const at = claims.findIndex((c) => c.scene === scene);
      return [scene, rideFor(scene, claims[at] ?? null, picks[at] ?? "none_of_these", said, waived)];
    }),
  ) as Record<SceneId, Ride>;
}

/**
 * What kind of nothing the newest sentence was, when it drove nowhere. `elsewhere`: it taught a
 * rule that has no junction here. A sentence that names a junction and could not be driven is
 * neither: null, and the goldfish says that it cannot picture it.
 */
export function noteFor(said: readonly Said[], heard: readonly Heard[], elsewhere = false): DriveReading["note"] {
  const last = said.length - 1;
  if (heard.some((h) => h.sentence === last)) return null;
  const { text } = said[last];
  if (givesOrders(text)) return "orders";
  return !elsewhere && ROUTE.some((scene) => speaksOf(text, scene)) ? null : "off_topic";
}

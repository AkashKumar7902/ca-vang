// Words for now: "Dừng!", "Tấp vô lề!". Matched here against closed lists, so that the car can
// obey within a frame; no model is asked and no note is written. The whole utterance has to be
// an order. "Đèn vàng thì dừng lại" is a rule and never stops the car.
import { normalize } from "../engine/text";
import type { Lang } from "../types";
import { ENDINGS, type EndingId, type OrderId, type Ride, type SceneId } from "./types";

const SAY: Record<Lang, Record<OrderId, string[]>> = {
  vi: {
    stop: ["dừng", "dừng lại", "dừng ngay", "dừng lại ngay", "dừng xe", "dừng xe lại", "ngừng", "ngừng lại", "đứng lại", "thắng", "thắng lại", "phanh", "phanh lại", "stop"],
    go: ["đi", "đi tiếp", "đi luôn", "chạy", "chạy tiếp", "chạy lẹ", "chạy lẹ lên", "chạy nhanh lên", "lẹ lên", "nhanh lên", "lẹ đi", "nhanh đi", "chạy nhanh", "qua luôn"],
    slow: ["chậm", "chậm lại", "chậm thôi", "đi chậm", "đi chậm lại", "đi chậm thôi", "chạy chậm", "chạy chậm lại", "chạy chậm thôi", "từ từ", "từ từ thôi", "giảm ga", "giảm tốc", "giảm tốc độ"],
    horn: ["bóp còi", "bấm còi", "nhấn còi", "còi"],
    pull_over: ["tấp vô", "tấp vào", "tấp lề", "tấp vô lề", "tấp vào lề", "tấp vô lề phải", "tấp vào lề phải", "tấp lề phải", "ghé vô", "ghé vào", "ghé vô lề", "ghé vào lề"],
    wait: ["chờ", "chờ chút", "chờ xíu", "chờ đã", "chờ một chút", "đợi", "đợi chút", "đợi xíu", "đợi đã", "đợi một chút", "khoan", "khoan đã"],
  },
  en: {
    stop: ["stop", "stop now", "stop here", "stop the car", "brake", "halt"],
    go: ["go", "go now", "go on", "go ahead", "go faster", "drive", "drive on", "keep going", "faster", "hurry", "hurry up", "step on it"],
    slow: ["slow", "slow down", "slower", "go slow", "go slower", "easy"],
    horn: ["honk", "honk the horn", "horn", "sound the horn", "beep"],
    pull_over: ["pull over", "pull over here", "pull in", "pull in here"],
    wait: ["wait", "wait here", "wait a moment", "wait a second", "hold on"],
  },
};

/** Said around an order and no part of it. "Đi" is one only after another order: alone it is "go". */
const AFTER = new Set(["đi", "em", "cá", "nha", "nhé", "nghe", "nè", "giùm", "dùm", "please"]);
const BEFORE = /^(?:(?:cá vàng|cá|em) ơi|please) /;

const MOST_WORDS = 4;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

const listOf = (words: Record<OrderId, string[]>, form: (s: string) => string) =>
  new Map((Object.entries(words) as [OrderId, string[]][]).flatMap(([id, all]) => all.map((s) => [form(normalize(s)), id] as const)));
const WITH_ACCENTS = { vi: listOf(SAY.vi, (s) => s), en: listOf(SAY.en, (s) => s) };
const WITHOUT = { vi: listOf(SAY.vi, plain), en: WITH_ACCENTS.en };
const AFTER_PLAIN = new Set([...AFTER].map(plain));

/**
 * The order in these words, or null. The list of the page's language is asked first, then the
 * other. Words typed without accents are compared without them; a word that has its accents
 * must have the right ones, or "Đừng!" would be heard as "Dừng!".
 */
export function orderOf(text: string, lang: Lang): OrderId | null {
  if (text.includes("?")) return null;
  const bare = plain(normalize(text)) === normalize(text);
  const said = normalize(text).replace(bare ? /^(?:(?:ca vang|ca|em) oi|please) / : BEFORE, "");
  const lists = bare ? WITHOUT : WITH_ACCENTS;
  const particles = bare ? AFTER_PLAIN : AFTER;
  for (const list of [lists[lang], lists[lang === "vi" ? "en" : "vi"]]) {
    let words = said.split(" ").filter(Boolean);
    for (;;) {
      const id = words.length <= MOST_WORDS ? sameOrder(words, list) : null;
      if (id) return id;
      if (words.length < 2 || !particles.has(words[words.length - 1])) break;
      words = words.slice(0, -1);
    }
  }
  return null;
}

/** "Dừng! Dừng lại!": one order said twice is that order. Two different ones are none. */
function sameOrder(words: readonly string[], list: ReadonlyMap<string, OrderId>): OrderId | null {
  const whole = list.get(words.join(" "));
  if (whole) return whole;
  for (let i = words.length - 1; i > 0; i--) {
    const first = list.get(words.slice(0, i).join(" "));
    if (first && sameOrder(words.slice(i), list) === first) return first;
  }
  return null;
}

/** Which timeline an order plays at a junction, from its start. A junction that is not here still wants a rule. */
const PLAYS: Partial<Record<SceneId, Partial<Record<OrderId, EndingId>>>> = {
  amber: { stop: "amber.stop_before_line", wait: "amber.stop_before_line", go: "amber.go_through" },
};

/**
 * The ride an order gives at the mark, or null when it plays nothing there. `words` is what was
 * said: a ticket quotes it («Đi!»).
 *
 * `sentence` is null, because an order is not one of the sentences of the visit. That is also how
 * to tell such a ride: when it is lawful its outcome is "pass" like any other, but the learner
 * taught nothing, so it gets no stamp and must not be held as the junction's ride.
 */
export function orderRide(scene: SceneId, order: OrderId, words: string): Ride | null {
  const ending = PLAYS[scene]?.[order];
  if (!ending) return null;
  const { kind, fine } = ENDINGS[ending];
  return { scene, ending, outcome: kind === "lawful" ? "pass" : fine ? "fine" : "wrong", quote: words.trim(), sentence: null, ask: null };
}

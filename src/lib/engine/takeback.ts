// A child who says "mây hổng phải bông gòn đâu" takes back "mây là bông gòn", and so does one
// who says "forget what I said about the clouds". The model notices only when it files a new
// sentence under the same idea, so this is read here, from the words.
// Strict on purpose: what it misses is put right by the re-read before the quiz, but an
// idea dropped by mistake would leave the notebook without something the child taught.
import type { Lang } from "../types";
import { contentForms } from "./mouth";
import { normalize, words } from "./text";

/** All are matched against normalize()d text with a space at each end, so "isn't" reads "isn t". */
interface Signs {
  /** "X is not Y": enough by itself. */
  isNot: RegExp;
  /** Any other "not". It can be true beside the earlier sentence ("nước không bay hơi" at night), so it needs a slip. "Không khí" (air) holds none. */
  not: RegExp;
  /** The child says they got it wrong. */
  slip: RegExp;
  /** What is denied ends here. */
  end: RegExp;
  /** A question, or something that holds only at times: nothing is taken back. */
  open: RegExp;
}

const SIGNS: Record<Lang, Signs> = {
  vi: {
    isNot: / (?:(?:không|hông|hong|hổng|hỏng|chẳng|chả) (?:có )?phải|đâu (?:có )?phải)(?: là)? /,
    not: / (?:không|hông|hong|hổng|hỏng|chẳng|chả)(?! khí )(?: có)? /,
    slip: / (?:nói|dạy|ghi) (?:lộn|nhầm|sai) | (?:lộn|nhầm) rồi | quên | (?:à|ủa) (?:không|hông|hổng) (?!phải )/,
    end: / (?:đâu|mà|nó|nha|nè|á|đó|nữa) /,
    open: / (?:khi|nếu|lúc|ban đêm|buổi tối|hả|chưa|phải (?:không|hông|hong|hôn)) /,
  },
  en: {
    isNot: / (?:is|are|was|were) ?(?:not|n t|nt) /,
    not: / (?:do|does|did|can) ?(?:not|n t|nt|t) /,
    slip: / (?:wait no|no wait|oops|sorry|actually|i meant?|i was wrong|my mistake|(?:said|got) (?:it|that) wrong|take (?:it|that) back) /,
    end: / (?:it|they|but|because|at all|anymore) /,
    open: / (?:when|if|unless|at night|right) /,
  },
};

const flat = (text: string) => ` ${normalize(text)} `;

/** Is there a "not" in it? */
export const denies = (text: string, lang: Lang): boolean => SIGNS[lang].isNot.test(flat(text)) || SIGNS[lang].not.test(flat(text));

/** What stands after the last "wait no", as it was said; the whole text when there is none. */
export function afterSlip(text: string, lang: Lang): string {
  const said = [...text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)];
  const last = [...flat(text).matchAll(new RegExp(SIGNS[lang].slip, "g"))].at(-1);
  if (!last) return text;
  const words = flat(text).slice(0, last.index + last[0].length).trim().split(" ").length;
  return words < said.length ? text.slice(said[words].index) : "";
}

/** "Forget what I said about X". X is what follows the match, in normalize()d text. */
interface Drops {
  /** Tells the goldfish to drop it: enough by itself. */
  told: RegExp;
  /** Speaks of what was said about X: the child must also say it was wrong. */
  spoke: RegExp;
  wrong: RegExp;
  /** The opposite order, a line the child stands by, the child's own memory, or a question. */
  keep: RegExp;
  /** X ends before any of these. */
  end: RegExp;
  /** Words in X that name nothing. */
  filler: ReadonlySet<string>;
}

const VI_SAID = "(?:mình|tớ|tui|em|con) (?:mới |vừa |đã |có )?(?:nói|dạy|kể|giảng) (?:(?:hồi |lúc )?nãy )?(?:về )?";
const VI_IT = "(?:(?:cái|câu|chỗ|vụ|dòng|khúc|điều|gì) )+(?:(?:hồi |lúc )?nãy )?";
const DROPS: Record<Lang, Drops> = {
  vi: {
    told: new RegExp(
      ` (?:bỏ|xóa|xoá|gạch|quên|đừng ghi) (?:(?:đi|giùm|dùm|mình|hết|mấy|những) )*(?:${VI_IT}${VI_SAID}|(?:(?:câu|dòng|chỗ) )(?:(?:nói|ghi) )?(?:về )?)`,
    ),
    spoke: new RegExp(` ${VI_IT}${VI_SAID}| (?:nói|dạy) (?:sai|lộn|nhầm) (?:(?:cái|câu|chỗ|vụ) )?về `),
    wrong: / (?:sai|lộn|nhầm|trật|bỏ đi|xóa đi|xoá đi|gạch đi) /,
    keep: / (?:đừng|không|hông|hổng|chưa) (?:có |được )?(?:bỏ|xóa|xoá|gạch|quên|sai|lộn|nhầm) | (?:mình|tớ|tui|em|con) (?:lỡ |bị )?quên | đúng | hả | nếu | phải (?:không|hông|hong|hôn) /,
    end: / (?:á|đó|nha|nhe|nè|là|thì|bị|sai|lộn|nhầm|trật|đi|hồi|lúc|nãy|giờ|bỏ|xóa|xoá|gạch|đừng|vì|tại|mà|nữa|rồi|hết|mình|tớ|tui|em|con) /,
    filler: new Set(["chuyện", "phần", "chỗ", "khúc", "vụ", "câu"]),
  },
  en: {
    told: / (?:forget|ignore|scratch|delete|erase|cross out|take out|remove|undo|take back|taking back) (?:\S+ ){0,3}?(?:i (?:just )?(?:said|told you|taught you)|line|part|bit) (?:earlier |before )?about /,
    spoke: / i (?:just )?(?:said|told you|taught you) (?:earlier |before )?about | wrong about /,
    wrong: / (?:wrong|mistake|not true|not right|n t true|n t right) /,
    keep: / (?:don t|do not|dont|never|can t|cannot|didn t) (?:\S+ )?(?:forget|ignore|scratch|delete|erase|cross|take|remove|undo) | (?:not|n t) (?:wrong|a mistake) | (?<!not )(?<!n t )(?:right|true|correct) | if /,
    end: / (?:i|it|they|that|this|is|was|were|are|because|cause|but|so|earlier|before|please|ok|okay|sorry|just|now) /,
    filler: new Set(["part", "bit", "thing", "all", "line"]),
  },
};

/** The words of X, or none when the text drops nothing. */
function droppedTopic(text: string, lang: Lang): string[] {
  const { told, spoke, wrong, keep, end, filler } = DROPS[lang];
  const said = flat(text);
  if (text.includes("?") || keep.test(said)) return [];
  // A comma ends X too, but what was wrong is often said after it.
  for (const part of text.split(/[,;:.!…\n]+/).map(flat)) {
    const found = told.exec(part) ?? (wrong.test(said) ? spoke.exec(part) : null);
    const topic = found && ` ${part.slice(found.index + found[0].length)}`.split(end)[0];
    if (topic) return contentForms(topic, lang).filter((w) => !filler.has(w));
  }
  return [];
}

/** What else a child says around taking something back. */
const OWNING_UP: Record<Lang, ReadonlySet<string>> = {
  vi: new Set(words("sai lộn nhầm trật nói dạy ghi kể bỏ xóa xoá gạch đi hồi lúc nãy xin lỗi")),
  en: new Set(words("wrong mistake true right sorry said told taught line part bit ok okay earlier before now")),
};

/** "Forget what I said about X, I was wrong", or "I was wrong" alone: takes something back and teaches nothing in its place. */
export function onlyTakesBack(text: string, lang: Lang): boolean {
  const { told, spoke, end } = DROPS[lang];
  const said = flat(text);
  const found = told.exec(said) ?? spoke.exec(said);
  if (!found && !SIGNS[lang].slip.test(said)) return false;
  const topic = found ? ` ${said.slice(found.index + found[0].length)}`.split(end)[0] : "";
  const rest = found ? `${said.slice(0, found.index)} ${said.slice(found.index + found[0].length + topic.length - 1)}` : said;
  const left = words(rest.replace(new RegExp(SIGNS[lang].slip, "g"), " ")).filter((w) => !OWNING_UP[lang].has(w));
  return contentForms(left.join(" "), lang).length === 0;
}

/** Does this text take back what these earlier words said, by denying them? */
export function takesBack(text: string, earlier: string, lang: Lang): boolean {
  const { isNot, not, slip, end, open } = SIGNS[lang];
  const before = flat(earlier);
  if (isNot.test(before) || not.test(before)) return false; // it denied something itself
  const held = ` ${contentForms(earlier, lang).join(" ")} `;
  const slipped = slip.test(flat(text));
  return (text.match(/[^,;:.!?…\n]+[?]?/g) ?? []).some((part) => {
    const said = flat(part);
    if (part.endsWith("?") || open.test(said)) return false;
    const sign = isNot.exec(said) ?? (slipped ? not.exec(said) : null);
    if (!sign) return false;
    const subject = contentForms(said.slice(0, sign.index), lang).at(-1);
    const denied = contentForms(` ${said.slice(sign.index + sign[0].length)}`.split(end)[0], lang);
    // The same words in the same order, only without the "not".
    return subject !== undefined && denied.length > 0 && held.includes(` ${[subject, ...denied].join(" ")} `);
  });
}

/**
 * Which of the held lines "forget what I said about X" means: those that name all of X. When
 * several do, those that begin with it ("clouds are ...", for the clouds); when none of them
 * does, it is not clear what is meant and nothing is dropped.
 */
export function droppedLines<T extends { quote?: string; said?: string }>(text: string, held: readonly T[], lang: Lang): T[] {
  const topic = droppedTopic(text, lang);
  if (topic.length === 0) return [];
  const named = held.filter(({ quote, said }) => {
    const own = contentForms(quote ?? "", lang);
    const all = contentForms(`${said ?? ""} ${quote ?? ""}`, lang);
    return topic.some((w) => own.includes(w)) && topic.every((w) => all.includes(w));
  });
  return named.length < 2 ? named : named.filter(({ quote }) => topic.includes(contentForms(quote ?? "", lang)[0]));
}

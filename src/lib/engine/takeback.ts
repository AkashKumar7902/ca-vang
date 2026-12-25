// A child who says "mây hổng phải bông gòn đâu" takes back "mây là bông gòn". The model
// notices only when it files both under the same idea, so this is read here, from the words.
// Strict on purpose: what it misses is put right by the re-read before the quiz, but an
// idea dropped by mistake would leave the notebook without something the child taught.
import type { Lang } from "../types";
import { contentForms } from "./mouth";
import { normalize } from "./text";

/** All are matched against normalize()d text with a space at each end, so "isn't" reads "isn t". */
interface Signs {
  /** "X is not Y": enough by itself. */
  isNot: RegExp;
  /** Any other "not". It can be true beside the earlier sentence ("nước không bay hơi" at night), so it needs a slip. */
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
    not: / (?:không|hông|hong|hổng|hỏng|chẳng|chả)(?: có)? /,
    slip: / (?:nói|dạy|ghi) (?:lộn|nhầm|sai) | (?:lộn|nhầm) rồi | quên | (?:à|ủa) (?:không|hông|hổng) /,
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

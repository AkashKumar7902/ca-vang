// Does a sentence say again what an earlier one said? Read from the words alone, for the
// goldfish's "I already have that one". A denial and its opposite are never a repeat. Where
// the words leave a doubt the answer is no: the goldfish then says it wrote nothing down.
import type { Lang } from "../types";
import { ADDED, contentForms, sameForm } from "./mouth";
import { normalize, words } from "./text";

const list = (s: string): ReadonlySet<string> => new Set(words(s));

interface Grammar {
  /** What a "not" is about always ends here. */
  end: RegExp;
  /** A "not" at the head of normalize()d words. "không khí" (air) holds none. */
  not: RegExp;
  /** The same words standing first, as an answer: "no they are water", "wait no ...". */
  answer: ReadonlySet<string>;
  filler: ReadonlySet<string>;
  /** Words that open a new sentence, though children type no comma before them. */
  subject: ReadonlySet<string>;
  is: ReadonlySet<string>;
  /** Right after a "not" these put a whole sentence under it: "I don't think plants ...". */
  thinks: ReadonlySet<string>;
  /** Right before a subject these keep it inside the sentence: "when they", "something they". */
  joins: ReadonlySet<string>;
}

const GRAMMAR: Record<Lang, Grammar> = {
  vi: {
    end: /[,;:.!?…\n]+|\s(?:mà|nhưng|chứ)(?=\s)/iu,
    not: /^(?:không(?! khí )|hông|hong|hổng|hỏng|chẳng|chả|chưa|đâu) /,
    answer: list("không hông hong hổng hỏng"),
    filler: list("à ừ ờ ủa ơ thôi"),
    subject: list("nó họ chúng tụi"),
    is: list("là"),
    thinks: list("nghĩ tin biết thấy nói bảo kêu chắc đúng"),
    joins: list(`
      phải là rằng làm cho để khiến giúp của khi lúc nếu vì tại bởi do nhờ như giống bằng hơn với và hay hoặc
      ở vô vào trong trên dưới từ ra quanh cái thứ đồ món chỗ nơi điều gì cách
    `),
  },
  en: {
    // "Not because they eat soil" goes on after the "because".
    end: /[,;:.!?…\n]+|\sbut(?=\s)|(?<!\snot)\sbecause(?=\s)/iu,
    not: /^(?:not|\p{L}*n t|dont|doesnt|isnt|arent|cant|wont|didnt|cannot|no|never|nobody|nothing|without) /u,
    answer: list("no"),
    filler: list("oh wait ok okay well um"),
    subject: list("they theyre he hes she shes we it its"),
    is: list("is are was were s re theyre hes shes its"),
    thinks: list("think believe know say saying said mean see guess show true right sure certain"),
    joins: list(`
      that if when while until unless before after where how why what who which whether than as like or because
      something anything everything thing things stuff food way place part reason time kind all other another
      of to in into on from by with for at about
    `),
  },
};

/** "It" is an object too ("does not lift it"), so a verb must follow; "its" may own something ("losing its leaves"). */
const IT_OPENS = /^(?:its (?:a|an|the|just|only|really|actually|made)|it (?:(?:just|only|really|actually|also) )?(?:is|was|s|has|does|can|will|made|came|went|got|became|\p{L}+[^s\P{L}]s|\p{L}{2,}ed)) /u;
const BE = /^(?:is|are|was|were|isn|aren|isnt|arent)$/;
const ARTICLES = list("a an the these those");

interface Part {
  denied: ReadonlySet<string>;
  /** Every word that carries something, denied or not. */
  all: ReadonlySet<string>;
}

/** The parts of one clause, cut where a new subject ends what a "not" is about. */
function partsOf(clause: string, lang: Lang): Part[] {
  const g = GRAMMAR[lang];
  const said = words(clause);
  const from = (i: number) => `${said.slice(i).join(" ")} `;
  const forms = (start: number, end?: number) => contentForms(said.slice(start, end).join(" "), lang);
  /** How many words the "not" at i takes ("don t" is two), 0 when there is none. */
  const notAt = (i: number) => words(g.not.exec(from(i))?.[0] ?? "").length;
  const lastWord = (i: number) => said[i] === "đâu" && said[i + 1] !== "có" && said[i + 1] !== "phải";

  let start = 0;
  while (g.filler.has(said[start])) start++;
  // "No they are water", "no clouds are not smoke": the first word only answers.
  while (g.answer.has(said[start]) && (g.subject.has(said[start + 1]) || said.some((_, i) => i > start && notAt(i) && !lastWord(i)))) start++;

  const parts: Part[] = [];
  let subject: string[] = []; // what "they" in the second part stands for
  while (start < said.length) {
    let at = start;
    while (at < said.length && !notAt(at)) at++;
    const open = at + notAt(at);
    const before = forms(start, at);
    const again = (i: number) => before.includes(forms(i, i + 1)[0]); // the subject itself, said a second time

    const opens = (i: number): boolean => {
      const word = said[i];
      if (!g.subject.has(word) && !again(i)) return false;
      let p = i - 1;
      while (ARTICLES.has(said[p])) p--;
      if (g.joins.has(said[p]) || g.thinks.has(said[p])) return false;
      if ((word === "it" || word === "its") && !IT_OPENS.test(from(i))) {
        const owns = !said.slice(at - 1, open).some((w) => BE.test(w)) || said.slice(open, i).some((w) => w.endsWith("ing"));
        if (word === "it" || owns) return false;
      }
      const is = said.findIndex((w, j) => j >= i && j < i + 3 && g.is.has(w));
      // "Không phải cây nó ăn đất" denies all of it: with nothing before the "not", only "nó là" opens.
      if (lang === "vi" && at === start && is < 0) return false;
      // "Soil is not a meal they eat": one word after "they" may still belong to the meal.
      const rest = forms(i + 1).length;
      return rest > 1 || (rest === 1 && is >= 0 && !said[is + 1].endsWith("ing"));
    };

    let end = said.length;
    let denied: string[] = [];
    if (at < said.length) {
      const closing = lang === "vi" && said[at] !== "đâu" ? said.findIndex((_, i) => i > open && lastWord(i)) : -1;
      if (before.length > 1 && ((g.subject.has(said[open]) && said[open + 1] !== "có") || again(open))) {
        // "Cây có ăn đất đâu nó ...": said last, a "not" is about what stands before it.
        end = open;
      } else if (closing >= 0) {
        end = closing + 1; // "hổng ... đâu" says itself where it ends
      } else if (!g.thinks.has(said[open]) && !g.thinks.has(said[open + 1])) {
        const next = said.findIndex((_, i) => i > open && forms(open, i).some((w) => w !== "phải") && opens(i));
        if (next >= 0) end = next;
      }
      denied = forms(open, end);
      if (denied.length === 0 || (said[at] === "đâu" && said.slice(start, at).includes("có"))) denied.push(...before);
    }
    if (parts.length === 0) subject = end === open ? before.slice(0, 1) : before;
    parts.push({ denied: new Set(denied), all: new Set([...forms(start, end), ...(parts.length === 1 ? subject : [])]) });
    start = end;
  }
  return parts;
}

const partsIn = (text: string, lang: Lang): Part[] => text.split(GRAMMAR[lang].end).flatMap((clause) => partsOf(clause, lang));
const deniedIn = (parts: readonly Part[]) => new Set(parts.flatMap((p) => [...p.denied]));

/**
 * True when the text says nothing the earlier words did not: every word that carries
 * something is among them, and what one of the two denies the other does not state.
 * One word alone is no repeat.
 */
export function repeats(text: string, earlier: string, lang: Lang): boolean {
  const flat = (t: string) => ` ${normalize(t)} `;
  if (ADDED[lang].test(flat(text)) && !ADDED[lang].test(flat(earlier))) return false;
  const said = [...new Set(contentForms(text, lang))];
  if (said.length < 2) return false;
  const deniedNow = deniedIn(partsIn(text, lang));
  const parts = partsIn(earlier, lang);
  const whole: Part = { denied: deniedIn(parts), all: new Set(words(earlier).map((w) => sameForm(w, lang))) };
  // Part by part too: "plants don't eat soil they eat light" both denies "eat" and states it.
  return [whole, ...parts].some((p) => said.every((w) => p.all.has(w) && deniedNow.has(w) === p.denied.has(w)));
}

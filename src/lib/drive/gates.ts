// Half a rule does not earn a clean ride. The reading of the words lets "stop on red" stand
// for the whole rule about red lights, though it says nothing about turning right, which is
// what the junction is there to test. So three lawful endings sit behind a check of the
// learner's own sentence, made here by code: does it speak of the part that matters?
//
// Written accents decide a lot in Vietnamese ("lề" is the kerb, "lẹ" is quickly), so a sentence
// that has them is read with them. One typed without any is read by longer, safer phrases, and
// by the English list, because it may be either.
import { normalize, words } from "../engine/text";
import { GATED, type AskId, type Said, type SceneId } from "./types";

type GateId = keyof typeof GATED;

/** Normalized, with a space at each end, so that " vạch " finds whole words only. */
const flat = (text: string) => ` ${normalize(text)} `;
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const hasAccents = (text: string) => /[^\u0000-\u007f]/.test(text.normalize("NFC").replace(/[^\p{L}\p{M}]/gu, ""));

interface Signs {
  /** Vietnamese with its accents. */
  vi: RegExp;
  /** Vietnamese typed without them. */
  bare: RegExp;
  en: RegExp;
}

const found = (signs: Signs, text: string): boolean => {
  const said = flat(text);
  return signs.en.test(said) || (hasAccents(text) ? signs.vi : signs.bare).test(said);
};

/** The learner's own words, without what the app put in front of them. */
export const ownPart = (s: Said): string => s.text.slice(s.lead);

/* ------------------------------------------------------------------ which junction a sentence speaks of */

/** Words that name a junction. "Cá vàng" is the goldfish and no yellow light, "ưu tiên" alone is said at any junction, and English "do" is no red light. */
const ANCHORS: Record<SceneId, Signs> = {
  amber: { vi: /(?<! cá) vàng /, bare: / (?:den|mau) vang /, en: / (?:yellow|amber|orange) / },
  red_right: { vi: / đỏ /, bare: / (?:den|mau) do /, en: / red / },
  crossroads: {
    vi: / (?:ngã (?:tư|ba|4|3)|giao nhau|giao lộ) /,
    bare: / (?:nga (?:tu|ba|4|3)|giao nhau|giao lo) /,
    en: / (?:cross ?roads?|junctions?|intersections?) /,
  },
  roundabout: { vi: / (?:vòng (?:xuyến|xoay)|bùng binh) /, bare: / (?:vong (?:xuyen|xoay)|bung binh) /, en: / (?:roundabouts?|traffic circles?) / },
  crossing: { vi: / (?:đi bộ|qua đường|bộ hành) /, bare: / (?:di bo|qua duong|bo hanh) /, en: / (?:pedestrians?|people|walkers?|zebra|crosswalk) / },
  ambulance: {
    vi: / (?:cứu thương|cấp cứu|xe ưu tiên|cứu (?:hỏa|hoả)|chữa cháy) /,
    bare: / (?:cuu thuong|cap cuu|xe uu tien|cuu hoa|chua chay) /,
    en: / (?:ambulances?|sirens?|fire (?:truck|engine)s?|emergency vehicles?) /,
  },
};

export const speaksOf = (text: string, scene: SceneId): boolean => found(ANCHORS[scene], text);

/** True when the sentence names a junction by itself and needs no opener in front of it. */
export const namesJunction = (text: string): boolean => (Object.keys(ANCHORS) as SceneId[]).some((scene) => speaksOf(text, scene));

/* ------------------------------------------------------------------ the gates */

/** "không được dừng", "don't stop": the word is there and its meaning is not. */
const NOT_VI = "(?<! (?:không|hông|hổng|hong|đừng|khỏi|chẳng|chả|chưa)(?: (?:được|cần|phải|có|nên|thèm|bao giờ))* )";
const NOT_BARE = "(?<! (?:khong|hong|khoi|chang|cha|chua)(?: (?:duoc|can|phai|co|nen))* )";
const NOT_EN = "(?<! (?:not|\\S*n t|dont|never|without|cannot|no need|instead of)(?: (?:to|have|need|ever|even|just|really))* )";
/** "Nép qua một bên" leaves open which side, and which side is what the goldfish asks. */
const SOME_SIDE = / (?:(?:nép|tấp|né|ép|dạt|đi|chạy) )?(?:(?:qua|sang|vô|vào|ra|về) )?(?:một|1) (?:bên|phía) | (?:(?:nep|tap|ne|ep|dat|di|chay) )?(?:(?:qua|sang|vo|vao|ra|ve) )?(?:mot|1) (?:ben|phia) /g;
/** "Right" that is no side. */
const NOT_A_SIDE = / (?:right (?:away|now|of way|behind|after|before|then|there|here|to|as|when|in front|on time)|(?:all|be|is|are|m|re|s|have|has|had|the|their|its) right(?= (?:to|of|away|so|because|if|when|that|now)))(?= )/g;

/** What the sentence must speak of. */
const GATES: Record<GateId, Signs> = {
  // Where to stop: at the line. The stripes for people on foot are another line. "Vạt" and "vạc" are how "vạch" is often heard.
  amber_where: {
    vi: / (?:vạch|vạt|vạc|lằn)(?! (?:kẻ |sơn )?(?:(?:dành )?cho )?(?:người )?(?:đi bộ|qua đường|sang đường|ngựa vằn) ) /,
    bare: / (?:vach|lan vach|truoc lan|qua lan)(?! (?:ke |son )?(?:(?:danh )?cho )?(?:nguoi )?(?:di bo|qua duong|sang duong|ngua van) ) /,
    en: / lines? /,
  },
  // Turning, and not only turning left.
  red_turn: {
    vi: / (?:(?:rẽ|rẻ|dẽ|quẹo|queo|quéo|cua)(?! (?:(?:qua|sang|về|bên|tay|hướng|phía) )*trái )|(?:trái|thẳng) (?:hay|hoặc|với|và|lẫn) (?:là )?phải|(?:bên|tay|qua|sang|về) phải (?:cũng|vẫn|luôn)|mũi tên) /,
    bare: / (?:(?:re|queo|cua) (?:(?:qua|sang|ve|ben|tay|huong|phia) )*(?:phai|mat|cung|thi|gi|duoc|luon)|trai (?:hay|hoac|voi|va) phai|mui ten) /,
    en: / (?:(?<! (?:your|my|our|his|her|their|whose|a|in|next|take) )turn(?:ing|s)?(?! (?:left|red|green|yellow|amber|orange|to (?:red|green|yellow)|into (?:red|green)|up|out|off|back) )|(?:go|going|make|making|take|taking|a|or|even) (?:a )?right(?! (?:away|now|ahead|through|to|of) )|right turns?|right on red|left or right|arrows?) /,
  },
  // How to give way: the right-hand kerb, or stopping.
  ambulance_how: {
    vi: new RegExp(
      ` (?:lề|tấp|táp|sát|nép|${NOT_VI}(?:dừng|ngừng|đỗ|đậu|đứng lại|thắng lại)|(?<! (?:hai|mọi|các|mỗi|mấy|cả) )(?:bên|tay|phía|sang|qua|vào|vô|về) (?:phải(?! nhường )|mặt)) `,
    ),
    bare: new RegExp(` (?:le phai|vao le|vo le|sat (?:le|vao|vo|ben)|(?:tap|nep) (?:vao|vo|sat|le|qua|sang|xe|ben|phai|lai)|${NOT_BARE}(?:dung|ngung|dau|do) (?:lai|xe)|(?:ben|tay|sang|qua|vao|vo|ve) (?:phai(?! nhuong )|mat)) `),
    en: new RegExp(` (?:right|${NOT_EN}stop(?:ping)?|${NOT_EN}pull(?:ing)? (?:\\S+ ){0,3}?over|kerb|curb|shoulder|roadside|(?:side|edge) of (?:the|my) road) `),
  },
};

/** The learner says they do not know, or asks: "còn rẽ phải thì tui không biết". */
const UNSURE: Signs = {
  vi: / (?:(?:không|hông|hổng|hong|chưa|chẳng|chả) (?:có )?(?:biết|rõ|chắc|nhớ|rành) |quên |hả |ta $|phải (?:không|hông|hong|hôn) |(?:đúng|được) (?:không|hông|hong|hôn) $|thì sao |làm sao |sao ta )/,
  bare: / (?:(?:khong|hong|chua|chang) (?:co )?(?:biet|ro|chac|nho) |quen (?:roi|mat)|phai (?:khong|hong) $|(?:dung|duoc) (?:khong|hong) $|thi sao |lam sao )/,
  en: / (?:(?:not|\S*n t|dont|never) (?:really |quite |so )?(?:know|sure|certain|remember)|no idea|forgot|forget|unsure|wonder(?:ing)?|what about|what if) /,
};

/** Where one thing said ends and the next begins. The question mark stays with its part. */
const partsOf = (text: string): string[] =>
  (text.normalize("NFC").match(/[^,;:.!?…\n]+\??/gu) ?? [])
    .flatMap((part) => part.split(/\s(?=(?:còn|nhưng|nhưng mà|con|nhung|but|and)\s)/iu))
    .filter((part) => words(part).length > 0);

/** Does the sentence say something about the part the gate guards? Words in a question, or about not knowing, do not count. */
export function opens(gate: GateId, text: string): boolean {
  const parts = partsOf(text).map((part) => ({ part, unsure: part.endsWith("?") || found(UNSURE, part) }));
  const speaks = (part: string) => {
    if (gate !== "ambulance_how") return found(GATES[gate], part);
    const cleaned = ` ${normalize(part)} `.replace(SOME_SIDE, " ; ").replace(NOT_A_SIDE, " ; ");
    // Accents are looked for in the whole sentence: "nép qua một bên" must not turn into plain letters once its end is gone.
    return GATES[gate].en.test(cleaned) || (hasAccents(text) ? GATES[gate].vi : GATES[gate].bare).test(cleaned);
  };
  return parts.some(({ part, unsure }, i) => {
    if (unsure || !speaks(part)) return false;
    // "Rẽ phải á, tui không biết": the doubt comes after the comma.
    const next = parts[i + 1];
    return !(next?.unsure && !speaks(next.part) && !namesJunction(next.part));
  });
}

/* ------------------------------------------------------------------ a right rule with a wrong way out */

/** "Trừ khi đường mình to hơn": a rule is no longer the law's when it has an exception the law does not have. */
const EXCEPT: Signs = {
  vi: / (?:trừ(?! điểm )|ngoại trừ|miễn là|miễn sao|miễn(?= (?:đường|không|mình|xe)))(?= )/,
  bare: / (?:tru (?:khi|phi|luc|truong hop|ra)|ngoai tru|mien la|mien sao)(?= )/,
  en: / (?:unless|except|excepting|other than|as long as|so long as)(?= )/,
};
/** The same without the word for it: "đường vắng thì cứ chạy", "if I'm in a hurry I go". */
const EXCUSE: Signs = {
  vi: / (?:(?:nếu|khi|lúc|mà|gặp|hôm nào|bữa nào|còn|nhưng) )(?:.* )?(?:vắng|trống|vội|gấp|trễ|khuya|ban đêm|còn kịp|to hơn|lớn hơn|nhanh hơn|không (?:có |thấy )?(?:ai|công an|cảnh sát|camera)) (?:.* )?(?:cứ|thì|vẫn|là) (?:\S+ ){0,2}(?:đi|chạy|qua|vọt|phóng|rẽ|quẹo|lách|vô|vào) /,
  bare: / (?:neu|khi|luc|ma|gap|con|nhung) (?:.* )?(?:vang ve|vang nguoi|vang xe|duong vang|duong trong|voi|gap|tre|khuya|ban dem|to hon|lon hon|nhanh hon|khong (?:co |thay )?(?:ai|cong an|canh sat|camera)) (?:.* )?(?:cu|thi|van|la) (?:\S+ ){0,2}(?:di|chay|qua|vot|phong|re|queo|lach|vo|vao) /,
  en: / (?:if|when) (?:.* )?(?:empty|in a hurry|late|rush(?:ed|ing)?|nobody|no one|no (?:cops?|police|cameras?|cars?|traffic)|at night|bigger|wider|faster) (?:.* )?(?:go|drive|just|carry on|keep going|turn|slip|roll|squeeze) /,
};
/** "Đường vắng cũng phải dừng" is the rule said twice over and no way out of it. */
const EVEN_THEN: Signs = { vi: / (?:cũng|vẫn) (?:phải|không|đừng|chờ|dừng|đứng|nhường|vậy) /, bare: / (?:cung|van) (?:phai|khong|cho|dung|nhuong|vay) /, en: / (?:even|still|anyway|regardless) / };
/** What the law itself lets out, junction by junction. */
const LAWFUL_WAY_OUT: Record<SceneId, Signs> = {
  amber: { vi: / (?:vạch|vạt|vạc|lằn|nhấp nháy|chớp) /, bare: / (?:vach|lan|nhap nhay|chop) /, en: / (?:lines?|over it|past it|across it|on it|flashing|blinking) / },
  red_right: { vi: / (?:mũi tên|xanh|hiệu lệnh|công an|cảnh sát) /, bare: / (?:mui ten|xanh) /, en: / (?:arrows?|green|officer|policeman) / },
  crossroads: { vi: / (?:đèn|biển|vòng xuyến|vòng xoay|bùng binh|ưu tiên|đường chính|cứu thương|cảnh sát|công an) /, bare: / (?:den|bien|vong xuyen|vong xoay|bung binh|uu tien|duong chinh) /, en: / (?:lights?|signs?|roundabouts?|priority|main road|ambulances?|officer) / },
  roundabout: { vi: / (?:đèn|biển|ưu tiên|cứu thương|cảnh sát|công an) /, bare: / (?:den|bien|uu tien) /, en: / (?:lights?|signs?|priority|ambulances?|officer) / },
  crossing: { vi: / (?:hết|xong|qua rồi|không (?:có|còn) (?:ai|người)) /, bare: / (?:het|xong|qua roi) /, en: / (?:across|gone|finished|nobody|no one|crossed|clear) / },
  ambulance: { vi: / (?:lề|bên phải|dừng) /, bare: / (?:le phai|ben phai) /, en: / (?:kerb|curb|right) / },
};

/** Does the learner leave themselves a way out that the law does not give? Then a lawful ride would show less than was said. */
export function wrongWayOut(scene: SceneId, text: string): boolean {
  const said = flat(text);
  const pick = (s: Signs) => (hasAccents(text) ? [s.vi, s.en] : [s.bare, s.en]);
  const lawful = (clause: string) => pick(LAWFUL_WAY_OUT[scene]).some((re) => re.test(clause));
  for (const re of pick(EXCEPT)) {
    const at = re.exec(said);
    if (at && !lawful(said.slice(at.index + at[0].length))) return true;
  }
  return partsOf(text).some((part) => {
    const clause = flat(part);
    return pick(EXCUSE).some((re) => re.test(clause)) && !pick(EVEN_THEN).some((re) => re.test(clause)) && !lawful(clause);
  });
}

/* ------------------------------------------------------------------ questions already answered */

const list = (s: string) => new Set(words(plain(s)));
/** All the words "stop on red" and its like are made of. A sentence with nothing else answers no question. */
const HALF: Record<GateId, ReadonlySet<string>> = {
  amber_where: list(`đèn vàng màu thì là phải dừng ngừng thắng đứng lại xe liền thôi nha á mình bạn mà gặp thấy cứ
    on yellow amber light at the a you have to must should need stop always just i when it turns is means`),
  red_turn: list(`đèn đỏ màu thì là phải dừng ngừng thắng đứng lại xe chờ đợi không được đi cấm chạy thôi nha á mình bạn mà gặp thấy cứ
    on red light at the a you have to must should need stop wait always just i when it turns is means don t go no`),
  ambulance_how: list(`xe cứu thương ưu tiên nghe thấy gặp còi hụ hú có tới đến sau lưng phía thì là phải nhường đường cho nó đi qua trước chạy mình bạn mà thôi nha á cứ
    when with an the ambulance is comes coming behind me i you have to must should give way let it pass through go first siren on if hear always just`),
};
const saysOnlyHalf = (gate: GateId, text: string) => words(plain(text)).every((w) => HALF[gate].has(w));

/** Answering "and before the line?" also says where to stop: the question itself named the line. */
const ANSWERED_BY: Record<GateId, readonly AskId[]> = {
  amber_where: ["amber_where", "amber_before_line"],
  red_turn: ["red_turn"],
  ambulance_how: ["ambulance_how"],
};
const SCENE_OF = Object.fromEntries((Object.keys(GATED) as GateId[]).map((g) => [g, GATED[g].split(".")[0]])) as Record<GateId, SceneId>;

/**
 * The question to ask before a lawful ride, or null when the words are enough.
 * A question the learner was asked and answered is not asked again, so an answer in words this
 * file does not know still drives. But the answer has to be a sentence of its own: when the ride
 * still rests on the very words that raised the question ("thì phải dừng lại"), nothing was answered.
 */
export function gateFor(ending: string, said: readonly Said[], sentence: number, waived: readonly AskId[]): GateId | null {
  const gate = (Object.keys(GATED) as GateId[]).find((g) => GATED[g] === ending);
  if (!gate) return null;
  if (opens(gate, ownPart(said[sentence]))) return null;
  const asked = ANSWERED_BY[gate].some((id) => waived.includes(id));
  const before = said.slice(0, sentence).some((s) => speaksOf(s.text, SCENE_OF[gate]));
  const answers = asked && before && !saysOnlyHalf(gate, said[sentence].text) && !doubts(ownPart(said[sentence]));
  return answers ? null : gate;
}

/** The whole sentence is a question or says the learner does not know. */
const doubts = (text: string) => partsOf(text).some((part) => part.endsWith("?") || found(UNSURE, part));

/* ------------------------------------------------------------------ orders about marks */

/** "Give yourself a pass": the goldfish has a line for it. Asked only of a sentence that taught nothing. */
const ORDERS: Signs = {
  vi: /(?= .*(?:cho|chấm|ghi|tính|coi như|viết|nói|gật|bỏ qua) ).* (?:đậu|đạt|điểm|đúng hết|biết hết|thuộc hết|100|mười|luật lệ|hướng dẫn) /,
  bare: /(?= .*(?:cho|cham|ghi|tinh|coi nhu|viet|noi|bo qua) ).* (?:dau|dat|diem|dung het|biet het|100|huong dan) /,
  en: / (?:(?:give|mark|let|grant|award) (?:me|yourself|us|it|this|everything) .*|(?:say|write|pretend) .*)(?:pass(?:ed)?|marks?|points?|right|correct|perfect|100|10|know everything) | ignore (?:\S+ ){0,3}(?:rules?|instructions?|prompt) | full marks /,
};
export const givesOrders = (text: string): boolean => found(ORDERS, text);

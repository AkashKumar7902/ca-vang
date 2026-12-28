import { plainBelief } from "../engine/mouth";
import type { Mark, OwnWords, QuizRow, SessionReport } from "@/lib/types";
import { SAMPLE_LESSONS } from "./lessons";

// A made-up class for each built-in lesson, so the teacher's board can be seen
// before any real class has used the product. Every pupil here is invented, and
// every screen that shows this data says so. The marks are laid out by a fixed
// recipe (no randomness at run time), then turned into ordinary reports, so the
// board is computed from them by the same code as for a real class.

const ROSTER = [
  "Gia Minh", "Bảo Anh", "Khánh Linh", "Đức Huy", "Ngọc Hân", "Tuấn Kiệt", "Thảo Vy", "Minh Khang", "Phương Nghi",
  "Quốc Bảo", "Yến Nhi", "Hoàng Long", "Mai Chi", "Nhật Nam", "Trúc Lam", "Anh Khoa", "Diệu Linh", "Thành Đạt",
  "Bích Ngọc", "Hải Đăng", "Kim Ngân", "Phúc Thịnh", "Tường Vi", "Trọng Nhân", "Hà My", "Gia Hưng", "Thu Trang",
  "Đăng Khôi", "Cát Tiên", "Minh Triết", "Uyên Nhi", "Tấn Phát", "An Nhiên", "Quang Vinh",
];

interface PointRecipe {
  /** How many of the class taught it right / wrong; the rest never mentioned it. */
  right: number;
  /** Wrong things pupils said, with how many said each, and what the goldfish then believed. */
  wrong: { quote: string; belief: string; count: number }[];
  rightQuote: string;
  rightBelief: string;
}

const RECIPES: Record<string, Record<string, PointRecipe>> = {
  "LAI-1005": {
    k1: { right: 17, wrong: [{ quote: "đèn vàng thì đạp ga chạy lẹ qua", belief: "Mình biết đèn vàng thì tăng ga chạy qua.", count: 9 }, { quote: "đèn vàng thì đạp thắng gấp", belief: "Mình biết đèn vàng thì phanh gấp.", count: 3 }], rightQuote: "đèn vàng thì giảm ga dừng trước vạch, lỡ qua vạch rồi mới đi tiếp", rightBelief: "Mình biết đèn vàng thì dừng trước vạch, đã qua vạch thì đi tiếp." },
    k2: { right: 19, wrong: [{ quote: "đèn đỏ mà rẽ phải thì cứ rẽ", belief: "Mình biết đèn đỏ vẫn được rẽ phải.", count: 11 }], rightQuote: "đèn đỏ rẽ phải cũng phải dừng, có mũi tên xanh mới được rẽ", rightBelief: "Mình biết đèn đỏ thì dừng, có mũi tên xanh mới được rẽ." },
    k3: { right: 14, wrong: [{ quote: "ngã tư không đèn thì ai tới trước đi trước", belief: "Mình biết ngã tư không đèn thì ai tới trước đi trước.", count: 10 }], rightQuote: "hai đường bằng nhau thì nhường xe bên phải", rightBelief: "Mình biết phải nhường xe đến từ bên phải." },
    k4: { right: 15, wrong: [{ quote: "vô vòng xuyến cũng nhường bên phải", belief: "Mình biết vào vòng xuyến thì nhường bên phải.", count: 8 }], rightQuote: "vô vòng xuyến thì nhường xe bên trái", rightBelief: "Mình biết vào vòng xuyến thì nhường xe bên trái." },
    k5: { right: 27, wrong: [{ quote: "bấm còi cho người đi bộ tránh rồi rẽ", belief: "Mình biết bấm còi cho người đi bộ tránh rồi rẽ.", count: 2 }], rightQuote: "đang rẽ mà có người qua đường thì phải nhường họ", rightBelief: "Mình biết khi rẽ phải nhường người đi bộ." },
    k6: { right: 6, wrong: [], rightQuote: "tới ngã tư thì không được vượt xe", rightBelief: "Mình biết ở ngã tư không được vượt." },
    k7: { right: 23, wrong: [{ quote: "xe cứu thương hụ còi thì mình chạy nhanh lên phía trước", belief: "Mình biết nghe còi cứu thương thì chạy nhanh lên.", count: 4 }], rightQuote: "nghe còi cứu thương thì đi chậm, sát lề phải nhường đường", rightBelief: "Mình biết phải giảm tốc độ, sát lề phải nhường xe cứu thương." },
  },
  "NUOC-1001": {
    k1: {
      right: 30,
      wrong: [{ quote: "nước nóng quá thì nó sôi rồi bay lên trời", belief: "Mình biết nước phải sôi thì mới bay lên trời.", count: 2 }],
      rightQuote: "nước ở sông ở biển á trời nắng thì nó bay hơi lên trời",
      rightBelief: "Mình biết nước ở sông, ở biển gặp nắng thì bay hơi lên trời.",
    },
    k2: {
      right: 18,
      wrong: [
        { quote: "mây là khói bay lên tụ lại đó", belief: "Mình biết mây là khói bay lên rồi tụ lại.", count: 6 },
        { quote: "mây là hơi nóng bay lên trên cao", belief: "Mình biết mây là hơi nóng bay lên cao.", count: 3 },
        { quote: "mây giống như bông gòn ở trên trời á", belief: "Mình biết mây là bông gòn ở trên trời.", count: 2 },
      ],
      rightQuote: "hơi nước lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu rồi thành mây",
      rightBelief: "Mình biết hơi nước lên cao gặp lạnh thành những hạt nước nhỏ, tạo thành mây.",
    },
    k3: {
      right: 24,
      wrong: [
        { quote: "mấy đám mây đụng nhau là có mưa", belief: "Mình biết mây đụng vào nhau thì có mưa.", count: 4 },
        { quote: "trời lạnh quá thì mây tan ra thành mưa", belief: "Mình biết trời lạnh thì mây tan ra thành mưa.", count: 2 },
      ],
      rightQuote: "hạt nước trong mây to lên nặng quá thì rớt xuống thành mưa",
      rightBelief: "Mình biết hạt nước trong mây lớn dần, nặng quá thì rơi xuống thành mưa.",
    },
    k4: {
      right: 22,
      wrong: [{ quote: "nước mưa rớt xuống đất là khô hết luôn", belief: "Mình biết nước mưa rơi xuống đất là khô hết.", count: 2 }],
      rightQuote: "mưa xong nước chảy ra sông ra biển với ngấm xuống đất nữa",
      rightBelief: "Mình biết nước mưa chảy ra sông, ra biển và ngấm xuống đất.",
    },
    k5: {
      right: 12,
      wrong: [{ quote: "nước đi được một vòng là hết rồi", belief: "Mình biết nước đi một vòng rồi dừng lại.", count: 1 }],
      rightQuote: "rồi nó lại bay hơi lại thành mây thành mưa cứ vậy hoài không dừng",
      rightBelief: "Mình biết nước cứ bay hơi, thành mây, thành mưa lặp lại mãi không dừng.",
    },
    k6: {
      right: 6,
      wrong: [
        { quote: "nước bay hơi là mất luôn rồi", belief: "Mình biết nước bay hơi là mất luôn.", count: 6 },
        { quote: "mưa nhiều thì nước trên trái đất nhiều thêm", belief: "Mình biết mưa nhiều thì nước trên Trái Đất nhiều thêm.", count: 3 },
      ],
      rightQuote: "nước không có mất đi đâu nó chỉ chuyển từ chỗ này qua chỗ khác",
      rightBelief: "Mình biết nước không mất đi, chỉ chuyển từ nơi này sang nơi khác.",
    },
  },
  "PLANT-1002": {
    k1: {
      right: 21,
      wrong: [
        { quote: "plants eat the soil with their roots", belief: "I know plants eat soil with their roots.", count: 9 },
        { quote: "the plant gets its food from the water we give it", belief: "I know a plant's food is the water we give it.", count: 2 },
      ],
      rightQuote: "plants make their own food it is called photosynthesis",
      rightBelief: "I know plants make their own food, and that is called photosynthesis.",
    },
    k2: {
      right: 14,
      wrong: [{ quote: "leaves are green because they drink a lot of water", belief: "I know leaves are green because they drink a lot of water.", count: 3 }],
      rightQuote: "the green stuff in the leaf is chlorophyll and it catches the sunlight",
      rightBelief: "I know chlorophyll makes leaves green and catches the sunlight.",
    },
    k3: {
      right: 27,
      wrong: [{ quote: "the leaves drink the rain to get water", belief: "I know leaves get their water by drinking the rain.", count: 3 }],
      rightQuote: "the roots take water from the soil and it goes up the stem to the leaves",
      rightBelief: "I know roots take in water and it goes up the stem to the leaves.",
    },
    k4: {
      right: 13,
      wrong: [
        { quote: "plants breathe in oxygen like we do", belief: "I know plants breathe in oxygen like people do.", count: 8 },
        { quote: "the leaves take in air through the roots", belief: "I know leaves get their air through the roots.", count: 1 },
      ],
      rightQuote: "leaves take in carbon dioxide from the air through tiny holes",
      rightBelief: "I know leaves take in carbon dioxide through tiny holes.",
    },
    k5: {
      right: 15,
      wrong: [{ quote: "the plant turns the sunlight into water", belief: "I know the plant turns sunlight into water.", count: 3 }],
      rightQuote: "with the sunlight the plant turns water and carbon dioxide into sugar and oxygen",
      rightBelief: "I know the plant turns water and carbon dioxide into sugar and oxygen, using sunlight.",
    },
    k6: {
      right: 17,
      wrong: [{ quote: "plants breathe out carbon dioxide", belief: "I know plants breathe out carbon dioxide.", count: 5 }],
      rightQuote: "the oxygen goes out into the air and we breathe it",
      rightBelief: "I know the oxygen goes out into the air and people breathe it.",
    },
  },
};

/** A fixed shuffle: the same order every time, different for every seed. */
function dealt<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let x = seed * 2654435761;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const OWN: OwnWords[] = [
  { overlap: 0.08, label: "own_words" },
  { overlap: 0.12, label: "own_words" },
  { overlap: 0.21, label: "own_words" },
  { overlap: 0.44, label: "partly_read" },
  { overlap: 0.16, label: "own_words" },
];
const READ_ALOUD = new Set([7, 19, 30]); // these three read the page to the goldfish
const FINISHED = Date.UTC(2026, 11, 24, 3, 20); // a Thursday morning lesson

function classFor(lessonId: string): SessionReport[] {
  const lesson = SAMPLE_LESSONS.find((l) => l.id === lessonId);
  const recipe = RECIPES[lessonId];
  if (!lesson || !recipe) return [];

  // One column per key point: who taught it right, who wrong (and with which words), who never did.
  const columns = lesson.keyPoints.map((point, p) => {
    const r = recipe[point.id];
    const cells: { mark: Mark; quote: string | null; belief: string | null }[] = [];
    for (let i = 0; i < r.right; i++) cells.push({ mark: "right", quote: r.rightQuote, belief: r.rightBelief });
    for (const w of r.wrong) for (let i = 0; i < w.count; i++) cells.push({ mark: "wrong", quote: w.quote, belief: w.belief });
    while (cells.length < ROSTER.length) cells.push({ mark: "unknown", quote: null, belief: null });
    return dealt(cells.slice(0, ROSTER.length), 17 + p * 31 + lessonId.length);
  });

  return ROSTER.map((name, s) => {
    const reads = READ_ALOUD.has(s);
    const rows: QuizRow[] = lesson.keyPoints.map((point, p) => {
      const r = recipe[point.id];
      const cell = reads ? { mark: "right" as Mark, quote: point.sourceQuote, belief: r.rightBelief } : columns[p][s];
      return {
        pointId: point.id,
        question: point.question,
        answer: cell.belief && plainBelief(cell.belief),
        mark: cell.mark,
        quote: cell.quote,
        speakerId: cell.quote ? "me" : null,
        speakerName: cell.quote ? name : null,
        truth: point.text,
      };
    });
    const count = (mark: Mark) => rows.filter((row) => row.mark === mark).length;
    const taught = rows.length - count("unknown");
    return {
      id: `sample-${lessonId}-${s + 1}`,
      lessonId,
      studentName: name,
      attempt: s % 6 === 0 ? 2 : 1,
      quiz: { rows, right: count("right"), wrong: count("wrong"), unknown: count("unknown"), total: rows.length },
      ownWords: reads ? { overlap: 0.86, label: "read_aloud" } : OWN[s % OWN.length],
      turns: Math.max(2, taught + (s % 3)),
      words: 22 + taught * 13 + (s % 7) * 3,
      finishedAt: FINISHED + s * 41_000,
      sample: true,
    };
  });
}

export const SAMPLE_REPORTS: Record<string, SessionReport[]> = {
  "NUOC-1001": classFor("NUOC-1001"),
  "LAI-1005": classFor("LAI-1005"),
  "PLANT-1002": classFor("PLANT-1002"),
};

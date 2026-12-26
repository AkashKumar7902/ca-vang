import { notFound } from "next/navigation";
import { BoardView } from "@/components/BoardScreen";
import { buildBoard } from "@/lib/engine/board";
import { SAMPLE_LESSONS } from "@/lib/samples/lessons";
import type { Mark, SessionReport } from "@/lib/types";

// Development sheet, "not found" in a production build: the class board filled with a made-up class, so the screen
// can be judged by eye. Not linked from the product.
const lesson = SAMPLE_LESSONS[0];
const NAMES =
  "An,Bảo Ngọc,Châu,Chi,Cường,Dũng,Duy,Gia Hân,Giang,Hà,Hải Đăng,Hiếu,Hoa,Huy,Khánh Linh,Khoa,Lan,Long,Mai,Minh Anh,Nam,Ngân,Nhi,Phong,Phúc,Quân,Quỳnh,Sơn,Thảo,Thịnh,Trang,Tú,Uyên,Nguyễn Hoàng Việt Phương".split(",");
/** Out of 34 pupils: how many wrong and how many silent, for each key point. */
const COUNTS = [
  [1, 4],
  [9, 14],
  [3, 8],
  [0, 15],
  [2, 21],
  [6, 17],
];
const WRONG = [
  ["nước bị mặt trời hút lên"],
  ["mây là khói bay lên tụ lại đó", "mây là bông gòn ở trên trời", "mây làm bằng khói nhà máy với khói xe bay lên cao rồi nó dính vô nhau"],
  ["ông trời khóc thì mưa"],
  [],
  ["nước đi một lần là hết"],
  ["mưa nhiều thì nước nhiều thêm", "nước mình uống vô là mất luôn"],
];

function markOf(pupil: number, point: number): Mark {
  const [wrong, silent] = COUNTS[point];
  const seat = (pupil * 13 + point * 5) % NAMES.length; // 13 shares no factor with 34, so every seat is used once
  return seat < wrong ? "wrong" : seat < wrong + silent ? "unknown" : "right";
}

const reports: SessionReport[] = NAMES.map((name, i) => {
  const rows = lesson.keyPoints.map((k, p) => {
    const mark = markOf(i, p);
    const quote = mark === "wrong" ? WRONG[p][i % WRONG[p].length] : null;
    return { pointId: k.id, question: k.question, answer: quote, mark, quote, speakerId: null, speakerName: null, truth: k.text };
  });
  const count = (mark: Mark) => rows.filter((r) => r.mark === mark).length;
  return {
    id: `dev${i}`,
    lessonId: lesson.id,
    studentName: name,
    attempt: 1,
    quiz: { rows, right: count("right"), wrong: count("wrong"), unknown: count("unknown"), total: rows.length },
    ownWords: { overlap: 0, label: i % 11 === 3 ? "read_aloud" : i % 7 === 5 ? "partly_read" : "own_words" },
    turns: 5,
    words: 60,
    finishedAt: 0,
    sample: true,
  };
});

export default function BoardSheet() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <p className="cv-loading">Development page: made-up data, no real pupils.</p>
      <BoardView board={buildBoard(lesson, reports)} boardKey="sample" />
    </>
  );
}

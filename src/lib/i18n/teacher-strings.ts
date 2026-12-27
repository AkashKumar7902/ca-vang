import type { Lang, RouteError, SessionTally } from "@/lib/types";

// Words only the two teacher screens use (/make and /board), and the pupil comments
// the board copies (engine/comment.ts). Same rules as
// strings.ts; Vietnamese addresses the teacher as "thầy cô".

const vi = {
  "mk.mine": "Bài của thầy cô",
  "mk.mine.note": "Chỉ trình duyệt này nhớ danh sách.",
  "mk.mine.more": "Xem thêm {n} bài",
  "mk.mine.open": "Mở bảng lớp",
  "mk.mine.copy": "Chép đường dẫn cho lớp",

  "mk.source": "Tạo bài từ",
  "mk.source.text": "Nội dung bài",
  "mk.source.photo": "Ảnh trang sách",
  "mk.source.topic": "Chỉ tên bài",
  "mk.count": "{n}/{max} ký tự",
  "mk.photo.label": "Chụp hoặc chọn một ảnh",
  "mk.photo.hint": "Mỗi lần một trang, chụp thẳng và đủ sáng. Ảnh được thu nhỏ trên máy này trước khi gửi.",
  "mk.photo.opening": "Đang mở ảnh…",
  "mk.photo.ready": "Ảnh sẽ gửi: {w} × {h} điểm ảnh, {kb} KB",
  "mk.photo.bad": "Không mở được ảnh này. Thầy cô thử ảnh JPEG hoặc PNG.",
  "mk.topic.label": "Tên bài và lớp",
  "mk.topic.ph": "Ví dụ: Vòng tuần hoàn của nước, lớp 4",
  "mk.topic.hint": "Không có bài để đối chiếu, nên thầy cô cần đọc kĩ từng ý trước khi gửi.",
  "mk.lang.vi": "Tiếng Việt",
  "mk.lang.en": "Tiếng Anh",

  "mk.fish": "Mình không được xem bài đâu. Các bạn dạy mình nha!",
  "mk.wait": "Thường mất 5 đến 15 giây. Thầy cô đừng đóng trang.",
  "mk.wait.long": "Lần này lâu hơn thường lệ. Máy vẫn đang đọc.",

  "mk.err.no_key": "Dịch vụ đọc bài chưa được kết nối, nên chưa tạo được bài học.",
  "mk.err.rate_limited": "Có quá nhiều bài vừa được tạo từ mạng này. Thầy cô chờ khoảng 10 phút rồi bấm lại.",
  "mk.err.daily_cap": "Hôm nay trang này đã tạo hết số bài cho phép. Thầy cô quay lại vào ngày mai.",
  "mk.err.too_long": "Nội dung quá dài. Mỗi bài tối đa 12.000 ký tự, hoặc một ảnh dưới 4 MB.",
  "mk.err.model_refused": "Máy từ chối đọc nội dung này. Thầy cô thử một đoạn khác.",
  "mk.err.model_failed": "Chưa rút được ý chính. Thầy cô kiểm tra mạng rồi bấm lại, hoặc dùng đoạn dài hơn, ảnh rõ hơn.",
  "mk.err.bad_request": "Chưa có nội dung đọc được. Thầy cô dán bài, chọn ảnh hoặc ghi tên bài.",
  "mk.err.kept": "Chưa có bài học nào để gửi. Nội dung thầy cô nhập vẫn còn bên trên.",

  "mk.done": "Bài học đã tạo xong",
  "mk.done.lead": "Lớp sẽ nhận đúng {n} ý dưới đây. Thầy cô đối chiếu từng ý với bài của mình.",
  "mk.done.jump": "Tới đường dẫn cho lớp",
  "mk.noedit": "Bài đã tạo thì không sửa được. Nếu có ý sai, thầy cô chỉnh nội dung rồi tạo lại.",
  "mk.unbacked": "Ý này không dựa trên câu nào trong bài của thầy cô.",
  "mk.unbacked.topic": "Ý này do máy viết từ tên bài, không dựa trên bài của thầy cô.",
  "mk.photo.read": "Chữ máy đọc được từ ảnh",
  "mk.code": "Mã bài học",
  "mk.class.open": "Mở thử như học sinh",
  "mk.board.note": "Ai có đường dẫn này đều xem được tên và lời của học sinh. Thầy cô giữ lại, đừng gửi cho lớp.",
  "mk.board.open": "Mở bảng lớp",
  "mk.again": "Tạo bài khác",
  "mk.copy.class": "Chép đường dẫn cho lớp",
  "mk.copy.board": "Chép đường dẫn bảng lớp",
  "mk.copy.failed": "Không chép được. Thầy cô bôi đen đường dẫn để chép.",

  "bd.count.one": "1 học sinh đã dạy",
  "bd.room": "Cho cả lớp cùng dạy",
  "bd.badlink": "Đường dẫn bảng lớp phải còn nguyên phần “?key=…” ở cuối.",
  "bd.mine": "Xem các bài đã tạo trên máy này",
  "bd.failed": "Chưa mở được bảng lớp. Thầy cô kiểm tra mạng rồi thử lại.",
  "bd.retry": "Thử lại",
  "bd.allright": "Cả lớp đã dạy đúng mọi ý.",
  "bd.more": "Xem thêm {n} em dạy sai",
  "bd.grid": "Từng học sinh",
  "bd.swipe": "Vuốt ngang bảng để xem đủ {n} ý →",
  "bd.key.right": "dạy đúng",
  "bd.key.wrong": "dạy sai",
  "bd.key.unknown": "chưa nhắc tới",
  "bd.empty.share": "Gửi đường dẫn này cho lớp. Em nào dạy xong sẽ hiện ở đây.",
  "bd.class": "dạy trước lớp",
  "bd.class.key": "Em “dạy trước lớp” chỉ được tính ở những ý em ấy đã dạy. Ô trống là ý em ấy không được hỏi tới.",
  "bd.class.blank": "không được hỏi tới",
  "bd.class.nobody": "Chưa em nào dạy ý này",
  "bd.class.allright": "Ý nào cũng đã có em dạy đúng, chưa có câu nào sai.",
  "bd.madeup": "tên mẫu, không có thật",
  "bd.just": "vừa dạy",
  "bd.paper": "Bài của Cá Vàng",
  "bd.csv.right": "Bài của Cá Vàng: số câu đúng",
  "bd.csv.total": "Bài của Cá Vàng: tổng số câu",
  "bd.tab": "Lớp mẫu (bịa) + buổi vừa dạy (chỉ lưu trong tab này)",
  "bd.tab.only": "Buổi vừa dạy (chỉ lưu trong tab này)",

  "bd.home": "Gửi phụ huynh",
  "bd.home.copy": "Câu hỏi ở nhà",
  "bd.home.copy.for": "Câu hỏi ở nhà: {name}",
  "bd.home.class": "Hôm nay lớp mình dạy Cá Vàng bài “{title}”. Ba mẹ hỏi con mấy câu này nha:",
  "bd.home.pupil": "{name} vừa dạy Cá Vàng bài “{title}”. Ba mẹ hỏi lại con mấy câu này nha:",
  "bd.home.link": "Cho con dạy lại ở nhà: {url}",
  "bd.more.ideas": "Còn {n} ý nữa",
  "bd.cm.copy": "Chép nhận xét",
  "bd.cm.copy.for": "Chép nhận xét: {name}",
  "bd.cm.all": "Chép tất cả",
  "bd.cm.copied": "Đã chép",
  "bd.cm.failed": "Không chép được. Thầy cô bôi đen đoạn dưới đây để chép.",

  "cm.own": "Giảng đúng {a}/{total} ý, bằng lời của mình.",
  "cm.right": "Giảng đúng {a}/{total} ý.",
  "cm.read": "Phần lớn đọc lại theo sách.",
  "cm.wrong": "Cần xem lại: {ideas}.",
  "cm.unknown": "Chưa nhắc tới: {ideas}.",
  "cm.class": "Giảng đúng trước lớp: {ideas}.",
};

export type TeacherKey = keyof typeof vi;

const en: Record<TeacherKey, string> = {
  "mk.mine": "Your lessons",
  "mk.mine.note": "Only this browser remembers the list.",
  "mk.mine.more": "Show {n} more",
  "mk.mine.open": "Open class board",
  "mk.mine.copy": "Copy class link",

  "mk.source": "Make it from",
  "mk.source.text": "The lesson text",
  "mk.source.photo": "A photo of the page",
  "mk.source.topic": "Just a topic",
  "mk.count": "{n}/{max} characters",
  "mk.photo.label": "Take or choose one photo",
  "mk.photo.hint": "One page at a time, straight and well lit. The photo is made smaller on this device before it is sent.",
  "mk.photo.opening": "Opening the photo…",
  "mk.photo.ready": "Photo to send: {w} × {h} pixels, {kb} KB",
  "mk.photo.bad": "This photo could not be opened. Try a JPEG or PNG.",
  "mk.topic.label": "Topic and grade",
  "mk.topic.ph": "For example: The water cycle, grade 4",
  "mk.topic.hint": "There is no text to check against, so read every idea carefully before you send it.",
  "mk.lang.vi": "Vietnamese",
  "mk.lang.en": "English",

  "mk.fish": "I'm not allowed to see the lesson. The class has to teach me!",
  "mk.wait": "This usually takes 5 to 15 seconds. Keep this page open.",
  "mk.wait.long": "This one is slower than usual. Still reading.",

  "mk.err.no_key": "The reading service is not connected, so no lesson could be made.",
  "mk.err.rate_limited": "Too many lessons were just made from this network. Wait about 10 minutes, then press again.",
  "mk.err.daily_cap": "This site has made all the lessons it may make today. Come back tomorrow.",
  "mk.err.too_long": "That is too long. A lesson can have up to 12,000 characters, or one photo under 4 MB.",
  "mk.err.model_refused": "The reading service refused this content. Try a different passage.",
  "mk.err.model_failed": "The key ideas could not be read. Check your connection and press again, or use a longer text or a clearer photo.",
  "mk.err.bad_request": "There is nothing to read yet. Paste a text, choose a photo or name a topic.",
  "mk.err.kept": "There is no lesson to send yet. What you entered is still here.",

  "mk.done": "Your lesson is made",
  "mk.done.lead": "The class gets exactly these {n} ideas. Check each one against your text.",
  "mk.done.jump": "Go to the class link",
  "mk.noedit": "A made lesson cannot be edited. If an idea is wrong, change your text and make it again.",
  "mk.unbacked": "This idea is not backed by any sentence in your text.",
  "mk.unbacked.topic": "This idea was written from the topic alone. It is not backed by a text of yours.",
  "mk.photo.read": "The words read from your photo",
  "mk.code": "Lesson code",
  "mk.class.open": "Try it as a pupil",
  "mk.board.note": "Anyone with this link can see pupils' names and words. Keep it; do not send it to the class.",
  "mk.board.open": "Open class board",
  "mk.again": "Make another lesson",
  "mk.copy.class": "Copy class link",
  "mk.copy.board": "Copy board link",
  "mk.copy.failed": "Could not copy. Select the link and copy it by hand.",

  "bd.count.one": "1 pupil has taught",
  "bd.room": "Teach it with the whole class",
  "bd.badlink": "A class board link must keep its ending, the part that starts with “?key=”.",
  "bd.mine": "See the lessons made on this device",
  "bd.failed": "The class board could not be opened. Check your connection and try again.",
  "bd.retry": "Try again",
  "bd.allright": "The whole class taught every idea right.",
  "bd.more": "Show {n} more who taught it wrong",
  "bd.grid": "Pupil by pupil",
  "bd.swipe": "Swipe the table sideways to see all {n} ideas →",
  "bd.key.right": "taught it right",
  "bd.key.wrong": "taught it wrong",
  "bd.key.unknown": "never mentioned it",
  "bd.empty.share": "Send this link to the class. Each pupil appears here after teaching.",
  "bd.class": "taught in class",
  "bd.class.key": "A pupil marked “taught in class” counts only for the ideas they taught. An empty cell is an idea they were not asked about.",
  "bd.class.blank": "was not asked",
  "bd.class.nobody": "Nobody has taught this idea yet",
  "bd.class.allright": "Every idea has been taught right, and none taught wrong.",
  "bd.madeup": "made-up name",
  "bd.just": "just taught",
  "bd.paper": "Cá Vàng's paper",
  "bd.csv.right": "Cá Vàng's paper: right",
  "bd.csv.total": "Cá Vàng's paper: total",
  "bd.tab": "Sample class (made-up) + the session just taught (kept in this tab only)",
  "bd.tab.only": "The session just taught (kept in this tab only)",

  "bd.home": "For parents",
  "bd.home.copy": "Questions for home",
  "bd.home.copy.for": "Questions for home: {name}",
  "bd.home.class": "Our class taught Cá Vàng “{title}” today. Ask your child:",
  "bd.home.pupil": "{name} just taught Cá Vàng the lesson “{title}”. Ask these at home:",
  "bd.home.link": "Let your child teach it at home: {url}",
  "bd.more.ideas": "{n} more ideas",
  "bd.cm.copy": "Copy comment",
  "bd.cm.copy.for": "Copy comment: {name}",
  "bd.cm.all": "Copy all",
  "bd.cm.copied": "Copied",
  "bd.cm.failed": "Could not copy. Select the text below and copy it by hand.",

  "cm.own": "Taught {a}/{total} ideas right, in own words.",
  "cm.right": "Taught {a}/{total} ideas right.",
  "cm.read": "Mostly read aloud from the page.",
  "cm.wrong": "To look at again: {ideas}.",
  "cm.unknown": "Not mentioned yet: {ideas}.",
  "cm.class": "Taught right in class: {ideas}.",
};

const TABLE: Record<Lang, Record<TeacherKey, string>> = { vi, en };

export function tt(lang: Lang, key: TeacherKey, vars?: Record<string, string | number>): string {
  let s: string = TABLE[lang][key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** The line under the board's heading, for the session just added to it. */
export function justTaughtLine(lang: Lang, { pupils, sentences, wrong }: SessionTally): string {
  if (lang === "vi") return `Buổi vừa dạy: ${pupils} bạn, ${sentences} câu, ${wrong ? `${wrong} câu sai` : "không câu nào sai"}`;
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const marked = !wrong ? "none wrong" : sentences === 1 ? "and it was wrong" : `${wrong} of them wrong`;
  return `Just taught: ${count(pupils, "pupil")}, ${count(sentences, "sentence")}, ${marked}`;
}

/** Making a lesson never answers "not_found"; if it ever does, it is a plain failure. */
export function makeProblem(lang: Lang, code: RouteError["code"]): string {
  return tt(lang, code === "not_found" ? "mk.err.model_failed" : `mk.err.${code}`);
}

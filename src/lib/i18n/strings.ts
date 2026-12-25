import type { Lang, Mark, OwnWords, QuizResult } from "@/lib/types";
import { BRAND } from "@/lib/brand";

// Every word a person reads, in both languages, in one file.
// {name} is the goldfish. Vietnamese copy speaks to the child as "bạn" (a classmate),
// and the goldfish calls itself "mình".

const N = BRAND.name;

const vi = {
  "home.kicker": "Dạy lại là nhớ",
  "home.title": `Hôm nay bạn là thầy cô của ${N}`,
  "home.lead": `Bạn giảng bài hôm nay cho ${N} nghe. Rồi ${N} làm bài kiểm tra, chỉ dựa vào đúng những gì bạn đã dạy.`,
  "home.try": "Dạy thử ngay",
  "home.pick": "Chọn một bài để dạy",
  "home.teacher": "Thầy cô: tạo bài học",
  "home.code": "Có mã bài học?",
  "home.code.go": "Vào",
  "home.how1": "Bạn giảng bài bằng lời của mình.",
  "home.how2": `${N} ghi lại đúng những gì bạn dạy, kể cả chỗ dạy sai.`,
  "home.how3": `${N} làm bài kiểm tra. Thầy cô biết cả lớp hiểu tới đâu.`,
  "home.sample": "bài mẫu",

  "teach.you": "Lời giảng của bạn",
  "teach.empty": `Bạn là thầy cô hôm nay. Hãy giảng bài “{title}” cho ${N} nghe.`,
  "teach.mic.start": "Bấm để giảng",
  "teach.mic.stop": "Đang nghe. Bấm để dừng",
  "teach.type": "Hoặc gõ lời giảng ở đây",
  "teach.send": "Gửi",
  "teach.knows.0": `${N} chưa biết gì cả`,
  "teach.knows": `${N} đã được dạy {n}/{total} điều`,
  "teach.quiz": `Cho ${N} làm bài kiểm tra`,
  "teach.quiz.wait": "Dạy ít nhất một điều trước đã",
  "teach.notebook": `Vở của ${N}`,
  "teach.notebook.empty": `Vở còn trắng. ${N} chỉ viết những gì bạn dạy.`,
  "teach.name": "Tên của bạn",
  "teach.name.go": "Bắt đầu dạy",
  "teach.status.listening": "Đang nghe",
  "teach.status.thinking": "Đang nghĩ",
  "teach.deaf": `${N} không nghe được vì máy chủ chưa kết nối. Chưa có gì được ghi lại.`,
  "teach.limit": "Bạn giảng nhanh quá. Chờ một chút rồi nói tiếp nhé.",
  "teach.cap": `Hôm nay ${N} nghe nhiều quá, mệt rồi. Mai bạn dạy tiếp nhé.`,
  "teach.mic.unsupported": "Trình duyệt này không nghe được giọng nói. Bạn gõ lời giảng nhé (Chrome thì nghe được).",
  "teach.mic.denied": "Micro đang bị chặn. Hãy cho phép micro trong trình duyệt, hoặc gõ lời giảng.",
  "teach.mic.network": "Không nhận được giọng nói lúc này. Bạn gõ lời giảng nhé.",
  "teach.restart": "Dạy lại từ đầu",
  "teach.sound.on": "Bật tiếng",
  "teach.sound.off": "Tắt tiếng",

  "quiz.title": "BÀI KIỂM TRA",
  "quiz.pupil": "Học sinh",
  "quiz.lesson": "Bài",
  "quiz.taughtBy": "Người dạy",
  "quiz.score": "Điểm",
  "quiz.remark": "Lời phê",
  "quiz.q": "Câu {i}.",
  "quiz.right": "Đúng",
  "quiz.wrong": "Sai",
  "quiz.unknown": "Chưa được dạy",
  "quiz.because": "Vì bạn nói:",
  "quiz.because.who": "Vì {who} nói:",
  "quiz.truth": "Bài học nói:",
  "quiz.idk": "Mình không biết. Chưa ai dạy mình câu này.",
  "quiz.again": "Dạy lại {n} ý còn thiếu",
  "quiz.done": "Xong",
  "quiz.sent": "Đã gửi kết quả cho giáo viên. Chỉ gửi chữ, không gửi âm thanh.",
  "quiz.notsent": "Chưa gửi được kết quả cho giáo viên.",
  "quiz.audit.failed": `${N} chưa xem lại được trước khi làm bài, nên bài này dùng những gì ${N} nghe lúc bạn giảng.`,
  "quiz.parent": "Hỏi con tối nay",
  "quiz.marking": `${N} đang làm bài…`,

  "own.own_words": "Giảng bằng lời của mình",
  "own.partly_read": "Có đọc theo bài một phần",
  "own.read_aloud": "Chủ yếu đọc theo bài",
  "own.no_source": "",

  "make.title": "Tạo bài học",
  "make.text": "Nội dung bài học",
  "make.text.ph": "Dán đoạn bài học vào đây…",
  "make.photo": "Chụp hoặc chọn ảnh trang sách",
  "make.topic": "Hoặc chỉ ghi tên bài",
  "make.lang": "Học sinh sẽ giảng bằng",
  "make.go": "Rút ý chính",
  "make.working": "Đang đọc bài…",
  "make.idea": "Ý {i}",
  "make.question": "Câu hỏi kiểm tra",
  "make.source": "Trích từ bài:",
  "make.nosource": "Không tìm thấy câu này trong bài thầy cô dán.",
  "make.save": "Lưu và lấy đường dẫn",
  "make.share": "Gửi đường dẫn này cho lớp",
  "make.board": "Bảng lớp (chỉ thầy cô giữ)",
  "make.copy": "Chép",
  "make.copied": "Đã chép",

  "board.title": "Bảng lớp",
  "board.first": "Nên dạy lại trước",
  "board.wrong": "{n} em dạy sai",
  "board.unknown": "{n} em chưa nhắc tới",
  "board.right": "{n} em dạy đúng",
  "board.said": "Các em đã nói:",
  "board.csv": "Tải CSV",
  "board.sample": "Lớp mẫu: học sinh không có thật",
  "board.none": "Chưa có học sinh nào nộp bài.",
  "board.pupil": "Học sinh",
  "board.count": "{n} học sinh đã dạy",
  "board.open": "Mở lớp cùng dạy",

  "room.title": "Cả lớp cùng dạy",
  "room.lead": `Cả lớp cùng dạy ${N}`,
  "room.invite": "Mời học sinh vào bằng đường dẫn này",
  "room.join": "Vào lớp",
  "room.start": "Bắt đầu dạy",
  "room.quiz": `Cho ${N} làm bài kiểm tra`,
  "room.who": "Ai đã dạy gì",
  "room.silent": "chưa nói",
  "room.tabs": "Thử trên một máy: các thẻ trình duyệt nối với nhau, không truyền âm thanh.",
  "room.agora": "Âm thanh đi qua Agora",
  "room.waiting": "Chờ thầy cô bắt đầu…",
  "room.teacher": "Thầy cô",

  "fish.greet": "Mình chưa biết gì về bài này cả. Bạn dạy mình đi!",
  "fish.missing": "Mình vẫn chưa trả lời được câu này: “{q}” Bạn dạy lại mình nhé!",
  "fish.allright": "Mình làm đúng hết rồi! Cảm ơn bạn đã dạy mình!",
  "fish.someWrong": "Hu hu, mình làm sai mấy câu. Bạn dạy lại mình được không?",
  "teach.retry": "Thử lại",
  "teach.failed": "Cá Vàng chưa nghe được câu vừa rồi. Chưa có gì được ghi lại.",
  "teach.waiting": "{n} câu đang chờ Cá Vàng nghe",
  "teach.defaultName": "Bạn",
  "quiz.parent.child": "Con",
  "teach.heard": "Cá Vàng ghi lại phần gạch chân",
  "quiz.count": "{right}/{total} câu đúng",
  "quiz.share": "Gửi cho ba mẹ",
  "quiz.shared": "Đã chép",
  "quiz.parent.lead": "{name} vừa dạy Cá Vàng bài “{title}”. Ba mẹ hỏi lại con mấy câu này nhé:",
  "quiz.home": "Về trang đầu",
  "home.bowl": "Cá Vàng còn nhớ gì",
  "home.bowl.empty": "Cá Vàng chưa học bài nào. Dạy xong một bài, những điều bạn ấy nhớ sẽ nằm ở đây và mờ dần theo ngày.",
  "home.bowl.due": "Sắp quên, cần dạy lại",
  "home.bowl.shift": "Thử nghiệm: giả vờ đã qua {n} ngày",
  "home.bowl.shift.today": "Thử nghiệm: giả vờ đã qua {n} ngày",
  "home.bowl.shift.one": "Thử nghiệm: giả vờ đã qua {n} ngày",
  "home.bowl.bright": "còn nhớ",
  "home.bowl.fading": "sắp quên",
  "home.bowl.forgotten": "đã quên",
  "home.foot": "Lời nói được bộ nhận dạng giọng nói của trình duyệt chuyển thành chữ; trên Chrome, âm thanh được gửi đến Google. Máy chủ của chúng tôi chỉ nhận chữ.",

  "teach.book": "Mở sách xem lại bài",
  "teach.book.note": "Xem lại thì được, nhưng đọc nguyên văn thì thầy cô sẽ biết.",
  "teach.name.ask": "Chào bạn! Bạn tên gì?",
  "home.teachers": "Dành cho thầy cô",
  "home.teachers.lead": "Dán bài học, gửi mã cho lớp. Sáng hôm sau thầy cô biết nên dạy lại ý nào, cho em nào.",
  "home.board.sample": "Xem bảng lớp mẫu",
  "home.room.sample": "Mở lớp cùng dạy mẫu",
  "home.credits": "Claude đọc lời giảng · Agora nối cả lớp · Trình duyệt nhận dạng giọng nói",
  "home.bowl.again": "Dạy lại bài này",
  "home.bowl.reset": "Về hôm nay",

  "common.back": "Quay lại",
  "common.lang": "English",
  "common.notfound": "Không tìm thấy bài học này.",
  "common.loading": "Đang mở…",
} as const;

export type StringKey = keyof typeof vi;

const en: Record<StringKey, string> = {
  "home.kicker": "Teach it and you remember it",
  "home.title": `Today you are ${N}'s teacher`,
  "home.lead": `${N} the goldfish knows nothing. Explain today's lesson to it out loud. Then it sits the quiz with exactly what you said.`,
  "home.try": "Try teaching it",
  "home.pick": "Pick a lesson to teach",
  "home.teacher": "Teachers: make a lesson",
  "home.code": "Have a lesson code?",
  "home.code.go": "Go",
  "home.how1": "You explain the lesson in your own words.",
  "home.how2": `${N} writes down exactly what you teach, mistakes included.`,
  "home.how3": `${N} sits the quiz. The teacher sees what the whole class understood.`,
  "home.sample": "sample",

  "teach.you": "Your teaching",
  "teach.empty": `You are the teacher today. Explain “{title}” to ${N}.`,
  "teach.mic.start": "Tap and teach",
  "teach.mic.stop": "Listening. Tap to pause",
  "teach.type": "Or type your teaching here",
  "teach.send": "Send",
  "teach.knows.0": `${N} knows nothing yet`,
  "teach.knows": `${N} has been taught {n} of {total} things`,
  "teach.quiz": `Send ${N} to the quiz`,
  "teach.quiz.wait": "Teach at least one thing first",
  "teach.notebook": `${N}'s notebook`,
  "teach.notebook.empty": `Nothing written yet. ${N} writes down only what you teach.`,
  "teach.name": "Your name",
  "teach.name.go": "Start teaching",
  "teach.status.listening": "Listening",
  "teach.status.thinking": "Thinking",
  "teach.deaf": `${N} can't hear: the listening service is not connected. Nothing was recorded.`,
  "teach.limit": "That was a lot at once. Wait a moment, then go on.",
  "teach.cap": `${N} has heard all it can today. Teach it again tomorrow.`,
  "teach.mic.unsupported": "This browser can't listen to speech. Type your teaching instead (Chrome can listen).",
  "teach.mic.denied": "The microphone is blocked. Allow it in the browser, or type your teaching.",
  "teach.mic.network": "Speech isn't getting through right now. Type your teaching instead.",
  "teach.restart": "Start over",
  "teach.sound.on": "Sound on",
  "teach.sound.off": "Sound off",

  "quiz.title": "QUIZ",
  "quiz.pupil": "Pupil",
  "quiz.lesson": "Lesson",
  "quiz.taughtBy": "Taught by",
  "quiz.score": "Score",
  "quiz.remark": "Remarks",
  "quiz.q": "Q{i}.",
  "quiz.right": "Right",
  "quiz.wrong": "Wrong",
  "quiz.unknown": "Never taught",
  "quiz.because": "Because you said:",
  "quiz.because.who": "Because {who} said:",
  "quiz.truth": "The lesson says:",
  "quiz.idk": "I don't know. Nobody taught me this.",
  "quiz.again": "Teach the {n} missing ideas again",
  "quiz.done": "Done",
  "quiz.sent": "Result sent to the teacher. Text only, no audio.",
  "quiz.notsent": "The result could not be sent to the teacher.",
  "quiz.audit.failed": `The re-read before the quiz did not run, so this quiz uses what ${N} heard while you taught.`,
  "quiz.parent": "Ask your child tonight",
  "quiz.marking": `${N} is writing the quiz…`,

  "own.own_words": "Explained in own words",
  "own.partly_read": "Partly read from the page",
  "own.read_aloud": "Mostly read aloud from the page",
  "own.no_source": "",

  "make.title": "Make a lesson",
  "make.text": "Lesson text",
  "make.text.ph": "Paste the lesson here…",
  "make.photo": "Take or choose a photo of the page",
  "make.topic": "Or just name the lesson",
  "make.lang": "Pupils will teach in",
  "make.go": "Find the key ideas",
  "make.working": "Reading the lesson…",
  "make.idea": "Idea {i}",
  "make.question": "Quiz question",
  "make.source": "From your text:",
  "make.nosource": "This sentence was not found in the text you pasted.",
  "make.save": "Save and get the link",
  "make.share": "Send this link to the class",
  "make.board": "Class board (keep this one to yourself)",
  "make.copy": "Copy",
  "make.copied": "Copied",

  "board.title": "Class board",
  "board.first": "Re-teach first",
  "board.wrong": "{n} taught it wrong",
  "board.unknown": "{n} never mentioned it",
  "board.right": "{n} taught it right",
  "board.said": "What they said:",
  "board.csv": "Download CSV",
  "board.sample": "Sample class: made-up pupils",
  "board.none": "No pupil has finished yet.",
  "board.pupil": "Pupil",
  "board.count": "{n} pupils have taught",
  "board.open": "Open a live room",

  "room.title": "Live room",
  "room.lead": `The whole class teaches ${N}`,
  "room.invite": "Invite pupils with this link",
  "room.join": "Join",
  "room.start": "Start teaching",
  "room.quiz": `Send ${N} to the quiz`,
  "room.who": "Who taught what",
  "room.silent": "not yet",
  "room.tabs": "One-computer trial: browser tabs linked together, no sound is carried.",
  "room.agora": "Voices carried by Agora",
  "room.waiting": "Waiting for the teacher to start…",
  "room.teacher": "Teacher",

  "fish.greet": "I know nothing about this yet. Teach me!",
  "fish.missing": "I still can't answer this one: “{q}” Can you teach me again?",
  "fish.allright": "I got them all right! Thank you for teaching me!",
  "fish.someWrong": "Oh no, I got some wrong. Can you teach me again?",
  "teach.retry": "Try again",
  "teach.failed": "Cá Vàng didn't catch the last words. Nothing was recorded.",
  "teach.waiting": "{n} sentences waiting to be heard",
  "teach.defaultName": "You",
  "quiz.parent.child": "Your child",
  "teach.heard": "Cá Vàng wrote down the underlined words",
  "quiz.count": "{right} of {total} right",
  "quiz.share": "Send to a parent",
  "quiz.shared": "Copied",
  "quiz.parent.lead": "{name} just taught Cá Vàng the lesson “{title}”. Ask these at home:",
  "quiz.home": "Back to start",
  "home.bowl": "What Cá Vàng still remembers",
  "home.bowl.empty": "Cá Vàng has not learned a lesson yet. After you teach one, what it remembers will sit here and fade day by day.",
  "home.bowl.due": "Fading: teach again",
  "home.bowl.shift": "Demo: pretend {n} days have passed",
  "home.bowl.shift.today": "Demo: today",
  "home.bowl.shift.one": "Demo: pretend 1 day has passed",
  "home.bowl.bright": "remembered",
  "home.bowl.fading": "fading",
  "home.bowl.forgotten": "forgotten",
  "home.foot": "Speech is turned into text by the browser's own speech recognition, which in Chrome sends the audio to Google. Our server receives only text.",

  "teach.book": "Peek at the lesson",
  "teach.book.note": "Peeking is fine. Reading it out word for word shows up on the teacher's board.",
  "teach.name.ask": "Hi! What is your name?",
  "home.teachers": "For teachers",
  "home.teachers.lead": "Paste a lesson and send the code to your class. Next morning you know which idea to re-teach, and to whom.",
  "home.board.sample": "See a sample class board",
  "home.room.sample": "Open a sample live room",
  "home.credits": "Claude reads the teaching · Agora connects the live room · The browser recognises speech",
  "home.bowl.again": "Teach this lesson again",
  "home.bowl.reset": "Back to today",

  "common.back": "Back",
  "common.lang": "Tiếng Việt",
  "common.notfound": "This lesson was not found.",
  "common.loading": "Opening…",
};

const TABLE: Record<Lang, Record<StringKey, string>> = { vi, en };

export function t(lang: Lang, key: StringKey, vars?: Record<string, string | number>): string {
  let s: string = TABLE[lang][key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function markWord(lang: Lang, mark: Mark): string {
  return t(lang, mark === "right" ? "quiz.right" : mark === "wrong" ? "quiz.wrong" : "quiz.unknown");
}

export function ownWordsLabel(lang: Lang, label: OwnWords["label"]): string {
  return t(lang, `own.${label}` as StringKey);
}

/** The teacher's remark on the paper. Written by code from the counts, never by the model. */
export function remark(lang: Lang, quiz: QuizResult): string {
  const { right, wrong, unknown, total } = quiz;
  if (lang === "vi") {
    let s = `${N} làm đúng ${right}/${total} câu.`;
    if (wrong) s += ` ${wrong} câu sai vì được dạy sai.`;
    if (unknown) s += ` ${unknown} câu chưa được dạy.`;
    if (right === total) s += " Bạn dạy rất kĩ!";
    return s;
  }
  let s = `${N} got ${right} of ${total} right.`;
  if (wrong) s += ` ${wrong} wrong because ${wrong === 1 ? "it was" : "they were"} taught wrong.`;
  if (unknown) s += ` ${unknown} never taught.`;
  if (right === total) s += " You taught it all.";
  return s;
}

/** Vietnamese schools mark out of 10. A derived view of right/total, shown beside the count. */
export function outOfTen(quiz: QuizResult): number {
  return quiz.total ? Math.round((quiz.right / quiz.total) * 10) : 0;
}

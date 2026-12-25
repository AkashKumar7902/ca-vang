import { BRAND } from "@/lib/brand";
import type { Lang } from "@/lib/types";

// Words only the live room needs, in the same style as strings.ts.
// Pupils are "bạn", the teacher is "thầy cô".

const N = BRAND.name;

const vi = {
  "key.checking": "Đang kiểm tra đường dẫn của thầy cô…",
  "key.wrong": "Đường dẫn này không mở được lớp với vai thầy cô: mã trong đường dẫn không đúng.",
  "key.unchecked": "Chưa kiểm tra được đường dẫn của thầy cô. Máy chủ không trả lời.",
  "key.pupil": "Vào lớp như học sinh",
  "net.checking": "Đang hỏi máy chủ cách nối lớp…",
  "net.unchecked": "Máy chủ không trả lời, nên chưa vào được lớp.",
  "net.connecting": "Đang kết nối với lớp…",
  "net.joinFailed": "Chưa vào được lớp ({why})",
  "net.sameMember": "Bạn đang mở lớp này ở một cửa sổ khác. Hãy dùng cửa sổ đó.",
  "net.lost": "Mất kết nối với lớp ({why}) Hãy tải lại trang.",
  "net.reconnecting": "Mất mạng. Đang nối lại với lớp…",
  "net.sendFailed": "Có tin chưa gửi được.",
  "voice.connecting": "Đang kết nối âm thanh…",
  "voice.reconnecting": "Mất âm thanh. Đang kết nối lại…",
  "voice.off": "Chưa kết nối âm thanh.",
  "voice.failed": "Chưa kết nối được âm thanh, các bạn không nghe thấy nhau ({why})",
  "voice.textOk": "Chữ vẫn gửi được.",
  "voice.oneLost": "Có một bạn không nghe được tiếng.",
  "voice.mic.on": "Cho cả lớp nghe tiếng mình",
  "voice.mic.starting": "Đang bật tiếng…",
  "voice.mic.off": "Cả lớp đang nghe. Bấm để tắt",
  "voice.mic.blocked": "Trình duyệt đang chặn micro, nên cả lớp không nghe được bạn.",
  "voice.mic.missing": "Không tìm thấy micro, nên cả lớp không nghe được bạn.",
  "voice.mic.failed": "Không dùng được micro, nên cả lớp không nghe được bạn.",
  "voice.resume": "Bấm để nghe tiếng cả lớp",

  "copy.failed": "Không chép được. Hãy bôi đen đường dẫn rồi chép.",
  "lobby.count": "{n} bạn đã vào lớp",
  "lobby.none": "Chưa có bạn nào vào lớp.",
  "lobby.you": "bạn",
  "trial.line": "Thử ngay trên máy này: mở màn hình học sinh trong thẻ mới.",
  "trial.pupil": "Mở học sinh {n}",
  "lobby.noTeacher": "Thầy cô chưa mở lớp. Bạn cứ để trang này mở, lớp mở là vào được ngay.",
  "teacher.gone": "Thầy cô đã rời lớp. Chờ thầy cô quay lại nhé.",

  "board.label": "Lời giảng của cả lớp",
  "board.empty": "Chưa có lời giảng nào. Các bạn nói hoặc gõ, chữ sẽ hiện ở đây.",
  "board.talking": "Đang nói: {names}",
  "board.quiet": "Chưa có ai đang nói.",
  "say.sending": "đang gửi",
  "say.lost": "chưa tới máy thầy cô, bạn nói lại nhé",
  "say.closed": "Lớp không nhận lời giảng lúc này. Câu vừa rồi chưa được gửi.",
  "fish.deaf": `${N} chưa nghe được câu vừa rồi. Thầy cô bấm “Thử lại” ở máy của thầy cô nhé.`,

  "who.spoke": "{n}/{total} bạn đã nói",
  "who.ideas": "{n} ý",
  "who.noIdea": "đã nói, 0 ý",
  "who.left": "đã rời lớp",
  "who.nobody": "Chưa có bạn nào trong lớp.",

  "quiz.more": "{names} và {n} bạn nữa",
  "quiz.waitTeacher": "Chờ thầy cô chọn: dạy tiếp hay kết thúc nhé.",
  "done.line": "Buổi học đã xong.",
} as const;

export type RoomStringKey = keyof typeof vi;

const en: Record<RoomStringKey, string> = {
  "key.checking": "Checking the teacher's link…",
  "key.wrong": "This link does not open the room as the teacher: its key is not right.",
  "key.unchecked": "The teacher's link could not be checked. The server did not answer.",
  "key.pupil": "Join as a pupil",
  "net.checking": "Asking the server how to connect the room…",
  "net.unchecked": "The server did not answer, so you are not in the room yet.",
  "net.connecting": "Connecting to the room…",
  "net.joinFailed": "Could not join the room ({why})",
  "net.sameMember": "You have this room open in another window. Use that one.",
  "net.lost": "Disconnected from the room ({why}) Reload the page.",
  "net.reconnecting": "Connection lost. Connecting to the room again…",
  "net.sendFailed": "A message did not go out.",
  "voice.connecting": "Connecting voices…",
  "voice.reconnecting": "Voices dropped. Connecting again…",
  "voice.off": "Voices are not connected.",
  "voice.failed": "Voices are not connected, so you cannot hear each other ({why})",
  "voice.textOk": "Text still gets through.",
  "voice.oneLost": "One person cannot be heard.",
  "voice.mic.on": "Let the class hear me",
  "voice.mic.starting": "Turning your voice on…",
  "voice.mic.off": "The class can hear you. Tap to stop",
  "voice.mic.blocked": "The browser is blocking the microphone, so the class cannot hear you.",
  "voice.mic.missing": "No microphone was found, so the class cannot hear you.",
  "voice.mic.failed": "The microphone could not be used, so the class cannot hear you.",
  "voice.resume": "Tap to hear the class",

  "copy.failed": "Could not copy. Select the link and copy it.",
  "lobby.count": "{n} joined",
  "lobby.none": "No pupil has joined yet.",
  "lobby.you": "you",
  "trial.line": "Try it on this computer: open a pupil's screen in a new tab.",
  "trial.pupil": "Open pupil {n}",
  "lobby.noTeacher": "The teacher has not opened the room. Keep this page open and you will join as soon as it opens.",
  "teacher.gone": "The teacher has left the room. Wait for them to come back.",

  "board.label": "What the class teaches",
  "board.empty": "Nothing taught yet. What pupils say or type appears here.",
  "board.talking": "Talking: {names}",
  "board.quiet": "Nobody is talking.",
  "say.sending": "sending",
  "say.lost": "did not reach the teacher, please say it again",
  "say.closed": "The room is not taking words now. Your last sentence was not sent.",
  "fish.deaf": `${N} did not catch the last words. The teacher can press “Try again” on their screen.`,

  "who.spoke": "{n} of {total} pupils have spoken",
  "who.ideas": "ideas: {n}",
  "who.noIdea": "spoke, ideas: 0",
  "who.left": "left the room",
  "who.nobody": "No pupil is in the room yet.",

  "quiz.more": "{names} and {n} more",
  "quiz.waitTeacher": "Wait for the teacher: teach on, or finish.",
  "done.line": "The session is finished.",
};

const TABLE: Record<Lang, Record<RoomStringKey, string>> = { vi, en };

export function rt(lang: Lang, key: RoomStringKey, vars?: Record<string, string | number>): string {
  let s: string = TABLE[lang][key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

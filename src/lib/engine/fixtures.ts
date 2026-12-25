// Small Vietnamese lesson shared by the engine tests. Not sample data for the app.
import type { Lesson, ProposedClaim, Session, Utterance } from "../types";

const point = (id: string, label: string, text: string) => ({
  id, label, text, question: `Hỏi về ${label}?`, askTonight: `Kể về ${label}?`, sourceQuote: text,
});

export const lesson: Lesson = {
  id: "NUOC-4821",
  title: "Vòng tuần hoàn của nước",
  lang: "vi",
  grade: "Lớp 4",
  sourceText: "Nước ở sông hồ bốc hơi khi trời nắng. Hơi nước gặp lạnh ngưng tụ thành mây. Mây nặng rơi xuống thành mưa.",
  keyPoints: [
    point("k1", "bay hơi", "Nước bốc hơi khi trời nắng."),
    point("k2", "ngưng tụ", "Hơi nước gặp lạnh ngưng tụ thành mây."),
    point("k3", "mưa", "Mây nặng rơi xuống thành mưa."),
  ],
  createdAt: 0,
  sample: false,
};

export const say = (id: string, text: string, name = "Lan"): Utterance => ({
  id, text, speakerId: name, speakerName: name, at: 0, via: "voice",
});

export const propose = (pointId: string, quote: string, verdict: "right" | "wrong" = "right"): ProposedClaim => ({
  pointId, quote, verdict, fishBelieves: `Mình tin: ${quote}`,
});

export const session = (utterances: Utterance[] = [], studentName = "Lan"): Session => ({
  id: "s1", lessonId: lesson.id, studentName, utterances, claims: [], replies: [], attempt: 1, startedAt: 0,
});

// The film as data. Words come from docs/FILM.md, word for word; timing lives here too.
//   scripts/film/record.mts drives the app through these steps,
//   scripts/film/build.mts lays the captions over what was recorded.

export type SectionId = "A" | "B" | "C" | "D" | "E" | "F";

/** Children's sentences, as a ten-year-old would say them. */
export const SAY = {
  s1: "nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời",
  s2: "rồi mây là khói bay lên tụ lại đó",
  s3: "mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa",
  s4: "mưa xong nước chảy ra sông ra biển với ngấm xuống đất nữa",
  r1: "à không phải khói đâu hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu tụ lại thành mây",
  r2: "rồi nước lại bay hơi lại thành mây lại mưa cứ vậy hoài không dừng nên gọi là vòng tuần hoàn",
  r3: "nước trên trái đất không mất đi đâu nó chỉ đi từ chỗ này sang chỗ khác thôi",
} as const;

/** The page a teacher pastes in section D (the same text as scripts/look/deck-shots.mts). */
export const BOOK =
  "Cây xanh tự tạo ra thức ăn cho mình. Quá trình đó gọi là quang hợp và diễn ra chủ yếu ở lá. Lá có màu xanh vì chứa chất diệp lục, chất này hấp thụ năng lượng của ánh sáng mặt trời. Rễ hút nước từ đất, nước theo thân đi lên lá. Lá lấy khí các-bô-níc từ không khí qua những lỗ rất nhỏ gọi là khí khổng. Nhờ năng lượng ánh sáng, cây biến nước và khí các-bô-níc thành đường và khí ô-xi. Cây dùng đường để lớn lên, còn khí ô-xi thoát ra ngoài không khí.";

/** Which one is used must be true of the recording. */
export const AGORA_CAPTION = {
  agora: "Their voices travel over Agora RTC, their words over Agora Signaling.",
  tabs: "This recording links tabs of one browser; the Agora path, voice over RTC and words over Signaling, is written and has not yet run.",
} as const;
export type AgoraCaption = keyof typeof AGORA_CAPTION;

export interface Step {
  id: string;
  /** AGORA-CAPTION inside it is replaced when the film is built. */
  caption: string;
  /** The smaller, dimmer line under the caption. */
  small?: string;
  /** Seconds the finished picture is held at the end of the step. */
  hold: number;
  /**
   * A step can have one "moment", noted by the recorder while it runs: the
   * goldfish has answered, the quiz has been marked, a scroll has ended.
   * `fromMoment`: the caption starts then, not when the step starts.
   */
  fromMoment?: boolean;
  /** A second caption, which replaces the first at the step's moment. */
  atMoment?: string;
  /**
   * The caption stays up into the next step, until that step's caption starts.
   * Without it, a caption ends with its step.
   */
  stays?: boolean;
}

export const SECTIONS: Record<Exclude<SectionId, "F">, Step[]> = {
  A: [
    { id: "A0", hold: 4, stays: true, caption: "This goldfish knows nothing about the water cycle. Minh, in Grade 4, is about to teach it." },
    {
      id: "A1",
      hold: 1.5,
      fromMoment: true,
      stays: true,
      caption: "“Water in rivers and the sea evaporates when the sun is hot.” It writes down only what it is told.",
      small: "typed for this recording; in class, children say it aloud",
    },
    { id: "A2", hold: 1.5, fromMoment: true, stays: true, caption: "“Clouds are smoke that rises and gathers.” Wrong. It believes that too, and never corrects him." },
    { id: "A3", hold: 1.5, fromMoment: true, stays: true, caption: "“The droplets in a cloud grow heavy and fall as rain.” It asks what a classmate would ask. No hints." },
    { id: "A4", hold: 5, fromMoment: true, stays: true, caption: "“Rain runs to the rivers and the sea, and soaks into the ground.” Four of six ideas taught." },
    { id: "A5", hold: 0, caption: "Now the goldfish sits the quiz, with only what Minh taught it." },
    { id: "A6", hold: 4, caption: "3 out of 6. The goldfish failed, not Minh." },
    { id: "A7", hold: 7, caption: "Wrong, “because you said” clouds are smoke. And two questions nobody taught it: “I don't know.”" },
    { id: "A8", hold: 4, caption: "For tonight: three questions for a parent to ask, starting with what went wrong." },
    {
      id: "A9",
      hold: 1.5,
      fromMoment: true,
      stays: true,
      caption:
        "So Minh teaches it again, and fixes his own mistake: “Not smoke: water vapour meets the cold and turns into tiny droplets.”",
    },
    { id: "A10", hold: 5, fromMoment: true, stays: true, caption: "“It goes round and round and never stops.” “Water on Earth is never lost; it only moves.”" },
    { id: "A11", hold: 4, caption: "It sits the quiz again.", atMoment: "6 out of 6. Every answer still traces to Minh's own words." },
  ],
  B: [
    { id: "B0", hold: 6, caption: "The teacher's board the next morning. This is a made-up sample class of 34." },
    {
      id: "B1",
      hold: 6,
      stays: true,
      caption:
        "Which idea to teach again first, and what pupils said in their own words: “clouds are smoke”, “clouds are like cotton wool”.",
    },
    {
      id: "B2",
      hold: 6,
      fromMoment: true,
      caption: "Every pupil against every idea: taught right, taught wrong, never mentioned. And who mostly read the page aloud.",
    },
  ],
  C: [
    { id: "C0", hold: 3, caption: "A live class. The teacher's screen is on the left; Minh's and Lan's screens, phone size, are on the right." },
    { id: "C1", hold: 1.5, caption: "Everyone teaches one goldfish. AGORA-CAPTION" },
    { id: "C2", hold: 4, caption: "The teacher sees who has taught what, and how many pupils have spoken." },
    {
      id: "C3",
      hold: 6,
      caption: "The teacher sends the goldfish to the quiz.",
      atMoment: "The paper names whose words taught each answer. Wrong, “because Lan said” clouds are smoke.",
    },
  ],
  D: [
    { id: "D0", hold: 0, caption: "Any lesson: the teacher pastes the text, or photographs the textbook page. The wait is real, about ten seconds." },
    {
      id: "D1",
      hold: 1,
      caption: "Six key ideas, each beside the sentence it came from, for the teacher to check. The class gets a short code.",
    },
  ],
  E: [
    { id: "E0", hold: 0, caption: "On the home page, the bowl remembers what Minh taught today." },
    { id: "E1", hold: 4, caption: "Three days later the goldfish has forgotten it, and asks to be taught again." },
  ],
};

export const END_CARD = {
  seconds: 7,
  title: "Cá Vàng",
  line: "In this classroom, the AI is the pupil.",
  small: [
    "Tested on 30 written transcripts: the check before the quiz agreed with the labels on 180 of 180 key ideas; live listening on 92 of 96.",
    "About 2 US cents of model calls for each teach-back. No classroom has used it yet.",
  ],
  /** In front of `credit`, only when section C was recorded with --agora. */
  agoraCredit: "Agora RTC and Signaling · ",
  credit: "Claude · recorded on BUILD-TO-FILL",
};

export const TIMING = {
  /** Between typed characters. */
  keyMs: 28,
  /** Longest wait for any expected result; past it the take has failed. */
  waitMs: 40_000,
  /** If the paper never says it has been marked (data-revealed), this long after it appears is taken. */
  revealMs: 6000,
  /** One movement of the page. */
  scrollMs: 900,
  /** D1: the top of the result is held this long before the scroll. */
  ideasHoldMs: 4000,
  /** D1: the slow scroll through the ideas. */
  ideasScrollMs: 5000,
  /** E0: the home page is held at today this long. */
  todayMs: 2500,
  /** E0: the day slider from today to day `sliderDays`. */
  sliderMs: 3000,
  /** The first day on which a lesson taught once is all "forgotten" (src/lib/engine/memory.ts). */
  sliderDays: 3,
};

/** One recorded page: its frames are <name>/000001.jpg …, shown from `t` seconds on. */
export interface Track {
  name: string;
  width: number;
  height: number;
  frames: { file: string; t: number }[];
}

/** film/takes/<section>/marks.json, written only when every step worked. */
export interface Marks {
  section: Exclude<SectionId, "F">;
  base: string;
  recordedAt: string;
  agoraCaption: AgoraCaption;
  duration: number;
  /** `moment`: see Step.fromMoment and Step.atMoment. */
  steps: { id: string; start: number; end: number; moment?: number }[];
  tracks: Track[];
  /** What was altered in the picture while recording; film/README.md lists it. */
  changed?: string;
  modelCalls: Record<string, number>;
}

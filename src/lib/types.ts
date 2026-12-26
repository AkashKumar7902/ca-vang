// Shared data shapes. This file is the contract between the engine (pure code),
// the model routes, the browser logic and the screens: a change here
// reaches all four.

export type Lang = "vi" | "en";

/** One idea of the lesson. The quiz has exactly one question per key point. */
export interface KeyPoint {
  id: string; // "k1", "k2", ...
  /** The idea in one sentence, in the lesson's language. Shown only after the quiz. */
  text: string;
  /** Quiz question whose full answer is this key point. */
  question: string;
  /** A question a parent can ask at dinner to hear the idea again. */
  askTonight: string;
  /** Verbatim span of the teacher's source text that backs the idea ("" if the lesson was made from a topic only). Code checks it. */
  sourceQuote: string;
  /** Two or three words naming the idea, for the pebble label, e.g. "bay hơi". */
  label: string;
}

export interface Lesson {
  id: string; // short share code, e.g. "NUOC-4821"
  title: string;
  lang: Lang;
  grade: string; // free text, e.g. "Lớp 4" ("" if unknown)
  /** Teacher's own text the key points were read from ("" for topic-only lessons). */
  sourceText: string;
  keyPoints: KeyPoint[];
  createdAt: number; // ms since epoch
  /** True for the built-in lessons shipped with the app. */
  sample: boolean;
}

export interface Utterance {
  id: string; // "u1", "u2", ... unique inside a session
  speakerId: string; // "me" in solo sessions, the room member id in live rooms
  speakerName: string;
  text: string; // exactly as recognised or typed
  at: number; // ms since epoch
  via: "voice" | "typed";
}

/** What the model proposes after reading the transcript. Never trusted as is. */
export interface ProposedClaim {
  pointId: string;
  verdict: "right" | "wrong";
  /** Must be a continuous span copied from ONE utterance. */
  quote: string;
  /** What the goldfish now believes, first person, lesson language. */
  fishBelieves: string;
}

/** A proposed claim that passed the code checks. */
export interface Claim extends ProposedClaim {
  utteranceId: string;
  speakerId: string;
  speakerName: string;
  at: number;
  /** "live" = fast model during the talk; "audit" = stronger model before the quiz; "teacher" = a person changed the mark. */
  source: "live" | "audit" | "teacher";
}

export type RejectReason =
  | "unknown_point" // pointId is not in the lesson
  | "quote_not_found" // quote is not a span of any utterance
  | "quote_too_short" // fewer than 2 words
  | "heard_before" // live only: the quote is from a sentence an earlier call already read, not from a new one
  | "takes_back" // the child only took something back ("I was wrong"): that teaches nothing new
  | "empty_belief"
  | "unsure_belief"; // the belief says the goldfish does not know, or asks: nothing was taught

export interface RejectedClaim {
  claim: ProposedClaim;
  reason: RejectReason;
}

export type Mood = "idle" | "listening" | "thinking" | "curious" | "confused" | "delighted" | "sleepy" | "deaf";

export interface FishReply {
  mood: "curious" | "confused" | "delighted" | "thinking";
  /** Written by code (engine/reply.ts), in the lesson's language. The only lesson words in it are the child's, quoted. */
  text: string;
  /** Always null: the goldfish's questions lead toward no idea. */
  asksAbout: string | null;
  /** True: the line the model proposed is never used. */
  replaced?: boolean;
}

/** Everything about one teaching session. Lives in the browser. */
export interface Session {
  id: string;
  lessonId: string;
  studentName: string;
  utterances: Utterance[];
  /** Accepted claims in the order they were accepted. The LAST claim per point is what the goldfish believes. */
  claims: Claim[];
  replies: { afterUtteranceId: string; reply: FishReply }[];
  attempt: number; // 1 for the first try, +1 each time the child teaches again after a quiz
  startedAt: number;
  /** Lines the child saw in the notebook that are gone from it: taken back, or not kept by the reading before the quiz (engine/claims.ts). */
  crossedOut?: CrossedOut[];
  /** Ideas (point ids) whose line first came in at the reading before the quiz: the goldfish had not written it down while it was taught. */
  addedLate?: string[];
}

/** No speaker here: in a room the paper names nobody for such a line. */
export interface CrossedOut {
  pointId: string;
  quote: string;
  utteranceId: string;
  /** The child told the goldfish to drop it. Absent: the reading before the quiz did not keep it. */
  takenBack?: true;
}

export type Mark = "right" | "wrong" | "unknown";

export interface QuizRow {
  pointId: string;
  question: string;
  /** The goldfish's answer: its belief, or null when nobody taught it. */
  answer: string | null;
  mark: Mark;
  /** The words that taught it (null when unknown). */
  quote: string | null;
  speakerId: string | null;
  speakerName: string | null;
  /** The key point itself, revealed with the marks. */
  truth: string;
}

export interface QuizResult {
  rows: QuizRow[];
  right: number;
  wrong: number;
  unknown: number;
  total: number;
}

export interface OwnWords {
  /** Share (0..1) of the child's 4-word runs that also appear in the source text. NaN-free: 0 when there is no source or too little speech. */
  overlap: number;
  /** "own_words" below 0.35, "partly_read" up to 0.7, "read_aloud" above; "no_source" when the lesson has no source text. */
  label: "own_words" | "partly_read" | "read_aloud" | "no_source";
}

/** What is stored for the teacher after a quiz. No audio, ever. */
export interface SessionReport {
  id: string;
  lessonId: string;
  studentName: string;
  attempt: number;
  quiz: QuizResult;
  ownWords: OwnWords;
  turns: number; // utterances by the child
  words: number; // words spoken or typed
  /** In a stored report, when the server got it: api/report does not keep the browser's time. */
  finishedAt: number;
  /** True for the made-up class shipped for demos, and for a session taught under its made-up names. */
  sample: boolean;
  /**
   * Taught at the front of the class (one screen, whole class): the paper holds only the ideas this
   * pupil was heard on. "unknown" then means "was not asked", never "did not mention".
   */
  inClass?: true;
}

/** Teacher's view of one lesson across many reports (the latest per student). */
export interface ClassBoard {
  lesson: Lesson;
  students: {
    name: string;
    reportId: string;
    marks: Record<string, Mark>;
    right: number;
    total: number;
    ownWords: OwnWords["label"];
    attempt: number;
    /** See SessionReport. The same name can have a second row, for a paper made alone. */
    inClass?: true;
    /** A name from the made-up class, on a real lesson's board. */
    madeUp?: true;
    /** Holds a mark from the session just taught. */
    justTaught?: true;
  }[];
  /** Pupils, not rows: a name with two rows counts once for each mark. */
  perPoint: {
    pointId: string;
    right: number;
    wrong: number;
    /** Pupils who taught alone and never mentioned it, neither then nor in class. */
    unknown: number;
    /** Wrong beliefs heard for this point: the session just taught, then most common first. The students' own words. */
    wrongQuotes: { quote: string; studentName: string; justTaught?: true }[];
  }[];
  /** Key point ids, the one most worth re-teaching first. */
  reteachOrder: string[];
  /** Set by the browser that has just added a session. */
  justTaught?: SessionTally;
}

/** What one session adds to a board: only the sentences the goldfish holds an idea from. */
export interface SessionTally {
  pupils: number;
  sentences: number;
  wrong: number;
}

/** One remembered key point in the goldfish's long-term bowl. */
export interface Memory {
  lessonId: string;
  pointId: string;
  label: string;
  /** 0 = taught once; each successful re-teach moves one stage up. */
  stage: number;
  lastTaughtAt: number;
}

export type MemoryState = "bright" | "fading" | "forgotten";

// ---- Live room (several children teach one goldfish) ----

export interface RoomMember {
  id: string;
  name: string;
  role: "teacher" | "student";
}

/** Messages on the room transport. The teacher's tab is the authority and the only one that calls the model. */
export type RoomMessage =
  | { t: "hello"; member: RoomMember }
  | { t: "bye"; memberId: string }
  | { t: "say"; utterance: Utterance } // a member's own speech, recognised on their own device
  | { t: "state"; state: RoomState } // full state from the teacher's tab
  | { t: "speaking"; memberId: string; on: boolean };

export interface RoomState {
  lesson: Lesson;
  members: RoomMember[];
  session: Session;
  phase: "lobby" | "teaching" | "quiz" | "done";
  mood: Mood;
  lastReply: FishReply | null;
  quiz: QuizResult | null;
  /** Bumped by the teacher's tab on every change, so late or repeated messages can be ignored. */
  rev: number;
  /** How many sentences, from the first, a quiz has already marked: screens show those without names. */
  examined?: number;
  /** Ids of sentences the teacher took off the board, so the pupil's device stops sending them. */
  removed?: string[];
}

// ---- Route payloads ----

export interface ListenRequest {
  lesson: Lesson;
  utterances: Utterance[]; // whole session so far, oldest first (the route caps length)
  /** Ids of utterances the model has not seen yet. */
  newUtteranceIds: string[];
  /**
   * What the goldfish believes now. `said` is the sentence that taught it, `quote` the words in it that did.
   * Only code reads them, to tell a repeat from a change and to see when the child takes the words back.
   */
  believed: { pointId: string; verdict: "right" | "wrong"; said?: string; quote?: string }[];
  mode: "live" | "audit";
  /** Sentences said in the whole session; a live call may carry fewer. Only picks the goldfish's line. */
  sentenceCount?: number;
}

export interface ListenResponse {
  ok: true;
  claims: Claim[]; // already checked by code on the server
  rejected: RejectedClaim[];
  /** Live only: ideas whose words the child took back ("mây hổng phải bông gòn đâu"). The goldfish stops holding them. */
  withdrawn?: string[];
  reply: FishReply | null; // null in audit mode
  model: string;
  ms: number;
  counts?: ListenCounts;
}

/** Every route answers failures in this one shape. Nothing that looks like a result is ever returned with ok:false. */
export interface RouteError {
  ok: false;
  code: "no_key" | "rate_limited" | "daily_cap" | "model_refused" | "model_failed" | "bad_request" | "not_found" | "too_long";
  message: string;
}

/** The teacher adds a session at the front to the lesson's class board (POST /api/board/[id]/session). */
export interface ClassSessionRequest {
  /** The lesson's teacher key. */
  key: string;
  /** The session's id: sending the same session again replaces what was stored for it. */
  session: string;
  /** Everything said, in order, each with the pupil's seat and the name or roll number on the screen. */
  sentences: { seat: number; name: string; text: string }[];
  /** The class list was the made-up one. */
  madeUpNames: boolean;
}

/** Counts what is now on the board from this session. */
export interface ClassSessionResponse extends SessionTally {
  ok: true;
}

export interface MakeLessonRequest {
  lang: Lang;
  title?: string;
  grade?: string;
  sourceText?: string; // teacher's pasted text
  imageBase64?: string; // photo of a page (jpeg/png), without the data: prefix
  imageMediaType?: "image/jpeg" | "image/png" | "image/webp";
  topic?: string; // used only when there is neither text nor photo
}

export interface Health {
  model: "connected" | "no_key";
  store: "file" | "memory" | "blob";
  agora: "set" | "not_set";
  dailyCapLeft: number;
}

// ---- How a reading was checked by code (for a "how this paper was marked" panel) ----

export interface ListenCounts {
  model: string;
  ms: number;
  /** Claims the model sent; equals kept plus everything in thrownOut. */
  proposed: number;
  kept: number;
  /** Only reasons that occurred. "repeated": a later good claim for the same idea took its place. */
  thrownOut: Partial<Record<RejectReason | "repeated", number>>;
  /** Only when a sentence that left no line was read once more: how long that took, and whether it was given up at the ceiling. */
  again?: { ms: number; tooLate: boolean };
  /** True in every live answer: code writes the goldfish's line. False in audit mode, where it says nothing. */
  lineReplaced: boolean;
}

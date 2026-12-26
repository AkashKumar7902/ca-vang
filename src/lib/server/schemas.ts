// What the routes accept. The sizes are here because a client can send anything,
// and everything in a listen request is paid for by the token.
import { z } from "zod";
import { MAX_UTTERANCE_CHARS } from "../client/listen-window";
import { CLASS_ID } from "../engine/class-reports";
import { words } from "../engine/text";

const short = z.string().max(200);
const sentence = z.string().max(1000);
const id = z.string().min(1).max(64);

// Sizes follow what the screens can really send: lib/client/teach-core.ts cuts text at
// MAX_UTTERANCE_CHARS, and a name is at most 60 letters. How much of a session one call
// may hold is checked in the route, because that has its own error code (too_long).
export const ListenSchema = z
  .object({
    // Only the id counts. Browsers send the whole lesson; the rest is dropped here and the
    // route uses the stored lesson, or anyone could have their own text read at our cost.
    lesson: z.object({ id }),
    utterances: z
      .array(
        z.object({
          id,
          speakerId: id,
          speakerName: z.string().max(60),
          text: z.string().max(MAX_UTTERANCE_CHARS),
          at: z.number(),
          via: z.enum(["voice", "typed"]),
        }),
      )
      .min(1),
    newUtteranceIds: z.array(id),
    // One per idea, and a lesson has at most 12. `said` and `quote` are for code
    // (engine/reply.ts); the model never sees them.
    believed: z
      .array(
        z.object({
          pointId: id,
          verdict: z.enum(["right", "wrong"]),
          said: z.string().max(MAX_UTTERANCE_CHARS).optional(),
          quote: z.string().max(MAX_UTTERANCE_CHARS).optional(),
        }),
      )
      .max(12),
    mode: z.enum(["live", "audit"]),
    sentenceCount: z.number().int().min(1).max(100_000).optional(),
  })
  .refine((b) => b.newUtteranceIds.length <= b.utterances.length, "newUtteranceIds: more ids than utterances");

export const MakeLessonSchema = z.object({
  lang: z.enum(["vi", "en"]),
  title: short.optional(),
  grade: short.optional(),
  sourceText: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMediaType: z.enum(["image/jpeg", "image/png", "image/webp"]).optional(),
  topic: sentence.optional(),
});

const count = z.number().int().min(0).max(100_000);

/** A mark stands on the child's words, two at least (as in engine/claims.ts); an idea nobody taught has none. */
const holdsUp = (r: { mark: string; answer: string | null; quote: string | null }) =>
  r.mark === "unknown" ? r.answer === null && r.quote === null : !!r.answer?.trim() && words(r.quote ?? "").length >= 2;

// The browser also sends finishedAt. It is dropped here, and the route sets its own: the board shows
// each pupil's latest report, so a time from outside could hide every later one.
export const ReportSchema = z.object({
  id: id.refine((v) => !v.startsWith(CLASS_ID), "reports from class are made by the server"),
  lessonId: id,
  studentName: z.string().trim().min(1).max(60),
  attempt: z.number().int().min(1).max(1000),
  quiz: z.object({
    rows: z
      .array(
        z.object({
          pointId: id,
          question: sentence,
          answer: sentence.nullable(),
          mark: z.enum(["right", "wrong", "unknown"]),
          quote: sentence.nullable(),
          speakerId: id.nullable(),
          speakerName: short.nullable(),
          truth: sentence,
        }).refine(holdsUp, "a right or wrong mark needs an answer and the pupil's words, an unknown one has neither"),
      )
      .max(12),
    right: count,
    wrong: count,
    unknown: count,
    total: count,
  }),
  ownWords: z.object({
    overlap: z.number().min(0).max(1),
    label: z.enum(["own_words", "partly_read", "read_aloud", "no_source"]),
  }),
  turns: count,
  words: count,
  // Only the shipped demo class is sample data, and it never arrives here.
  sample: z.literal(false),
});

/** The key is only compared, and the route counts the letters of the whole session. */
export const ClassSessionSchema = z.object({
  key: z.string().max(200),
  // Becomes part of every report's id, which must stay a SAFE_ID.
  session: z.string().regex(/^[A-Za-z0-9_-]{8,40}$/),
  sentences: z
    .array(
      z.object({
        seat: z.number().int().min(1).max(99),
        name: z.string().trim().min(1).max(60),
        text: z.string().trim().min(1).max(MAX_UTTERANCE_CHARS),
      }),
    )
    .min(1),
  madeUpNames: z.boolean(),
});

export const AgoraTokenSchema = z.object({
  channel: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  uid: z.union([z.string().min(1).max(255), z.number().int().min(0)]),
});

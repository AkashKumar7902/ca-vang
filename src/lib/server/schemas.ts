// What the routes accept. The sizes are here because a client can send anything,
// and everything in a listen request is paid for by the token.
import { z } from "zod";

const short = z.string().max(200);
const sentence = z.string().max(1000);
const id = z.string().min(1).max(64);

const KeyPointSchema = z.object({
  id,
  text: sentence.min(1),
  question: sentence,
  askTonight: sentence,
  sourceQuote: z.string().max(5000),
  label: short,
});

const LessonSchema = z.object({
  id,
  title: short,
  lang: z.enum(["vi", "en"]),
  grade: short,
  sourceText: z.string().max(30_000),
  keyPoints: z.array(KeyPointSchema).min(1).max(12),
  createdAt: z.number(),
  sample: z.boolean(),
});

// Session length is checked in the route, because it has its own error code (too_long).
export const ListenSchema = z.object({
  lesson: LessonSchema,
  utterances: z
    .array(
      z.object({
        id,
        speakerId: id,
        speakerName: short,
        text: z.string(),
        at: z.number(),
        via: z.enum(["voice", "typed"]),
      }),
    )
    .min(1),
  newUtteranceIds: z.array(id),
  believed: z.array(z.object({ pointId: id, verdict: z.enum(["right", "wrong"]) })).max(50),
  mode: z.enum(["live", "audit"]),
});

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

export const ReportSchema = z.object({
  id,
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
        }),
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
  finishedAt: z.number(),
  // Only the shipped demo class is sample data, and it never arrives here.
  sample: z.literal(false),
});

export const AgoraTokenSchema = z.object({
  channel: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  uid: z.union([z.string().min(1).max(255), z.number().int().min(0)]),
});

import { randomBytes } from "node:crypto";
import { lessonCode } from "@/lib/engine/ids";
import { hasKey, noKey, routeError } from "@/lib/model/call";
import { makeLesson } from "@/lib/model/lesson";
import { guard } from "@/lib/server/guard";
import { readBody, reply, safely } from "@/lib/server/http";
import { findLesson, rememberLesson } from "@/lib/server/lessons";
import { MakeLessonSchema } from "@/lib/server/schemas";
import { getStore } from "@/lib/server/store";
import type { Lesson } from "@/lib/types";

export const maxDuration = 120;

const MAX_TEXT = 12_000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  return safely(async () => {
    // Base64 is a third larger than the picture itself.
    const read = await readBody(request, MakeLessonSchema, Math.ceil(MAX_IMAGE_BYTES * 1.4) + 100_000);
    if (!read.ok) return reply(read);
    const body = read.body;

    const image = body.imageBase64;
    if (!body.sourceText?.trim() && !image && !body.topic?.trim()) {
      return reply(routeError("bad_request", "Give a text, a photo or a topic."));
    }
    // Rather than quietly ignoring one of them.
    if (body.sourceText?.trim() && image) return reply(routeError("bad_request", "Give a text or a photo, not both."));
    if ((body.sourceText?.length ?? 0) > MAX_TEXT) {
      return reply(routeError("too_long", `The text is longer than ${MAX_TEXT} characters.`));
    }
    if (image) {
      if (!body.imageMediaType) return reply(routeError("bad_request", "imageMediaType is missing."));
      if (Buffer.byteLength(image, "base64") > MAX_IMAGE_BYTES) return reply(routeError("too_long", "The photo is larger than 4 MB."));
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return reply(routeError("bad_request", "imageBase64 is not plain base64."));
    }

    if (!hasKey()) return reply(noKey());
    const store = getStore();
    const stopped = await guard("lesson", request.headers, store, Date.now());
    if (stopped) return reply(stopped);

    const made = await makeLesson(body, Date.now());
    if (!made.ok) return reply(made);

    const teacherKey = randomBytes(8).toString("hex"); // 16 hex characters
    // Codes have 4 digits, so two lessons can draw the same one: draw again.
    for (let i = 0; i < 20; i++) {
      const lesson: Lesson = { id: lessonCode(made.lesson.title, Math.random), ...made.lesson };
      if ((await findLesson(lesson.id)) === null && (await store.addLesson({ lesson, teacherKey }))) {
        rememberLesson({ lesson, teacherKey }); // the look just above remembered this code as unknown
        return reply({ ok: true, lesson, teacherKey });
      }
    }
    throw new Error("No free lesson code");
  });
}

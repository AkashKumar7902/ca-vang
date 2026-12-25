// Records one real session per lesson, for people who arrive when the model cannot be reached.
//   npx tsx scripts/capture-session.mts [NUOC-1001 PLANT-1002] [--base http://localhost:3457]
// Teaches the lesson's try-out sentences through the running server, one after each answer, then
// asks for the re-read before the quiz. Paid: 5 small calls and 1 re-read per lesson.
// Writes src/lib/samples/recorded/<lesson>.json, and only when every call succeeded.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Recording } from "../src/lib/client/replay";
import { TeachCore, type TeachDeps } from "../src/lib/client/teach-core";
import { realClock } from "../src/lib/client/timers";
import { addClaims, beliefs, replaceClaims } from "../src/lib/engine/claims";
import { runQuiz } from "../src/lib/engine/quiz";
import { sampleLesson } from "../src/lib/samples/lessons";
import { TRY_OUTS } from "../src/lib/samples/tryout";
import type { ListenResponse, RouteError } from "../src/lib/types";

const args = process.argv.slice(2);
const at = args.indexOf("--base");
const base = at >= 0 ? args.splice(at, 2)[1] : "http://localhost:3457";
const folder = fileURLToPath(new URL("../src/lib/samples/recorded", import.meta.url));

async function capture(lessonId: string): Promise<void> {
  const lesson = sampleLesson(lessonId);
  const sentences = TRY_OUTS[lessonId];
  if (!lesson || !sentences) throw new Error(`No built-in lesson ${lessonId}.`);
  const speakerName = lesson.lang === "vi" ? "Bạn mẫu" : "Sample pupil";

  const answers: ListenResponse[] = [];
  const deps: TeachDeps = {
    clock: realClock,
    newId: () => "capture",
    engine: { addClaims, beliefs, replaceClaims, runQuiz },
    // The answer is kept exactly as it came.
    listen: async (request) => {
      const response = await fetch(`${base}/api/listen`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      const answer = (await response.json()) as ListenResponse | RouteError;
      if (answer.ok) answers.push(answer);
      return answer;
    },
  };
  // The app's own session logic makes the requests, so they are the ones the app would send.
  const core = new TeachCore(lesson, speakerName, deps);
  core.hydrate(null);
  const recordedAt = new Date().toISOString();

  for (const { kind, text } of sentences) {
    core.say(text, "typed");
    await new Promise<void>((resolve) => {
      const settled = () => core.getSnapshot().waiting === 0 || core.getSnapshot().error !== null;
      if (settled()) return resolve();
      const stop = core.subscribe(() => {
        if (!settled()) return;
        stop();
        resolve();
      });
    });
    const { error, session, lastReply } = core.getSnapshot();
    if (error) throw new Error(`${lessonId}: ${error.code}: ${error.message}`);
    const taught = session.claims.filter((c) => c.utteranceId === session.utterances.at(-1)?.id);
    console.log(`${kind.padEnd(8)} ${text}\n         claims: ${taught.map((c) => `${c.pointId} ${c.verdict}`).join(", ") || "none"}; goldfish: ${lastReply?.text}`);
  }

  const quiz = await core.startQuiz();
  core.dispose();
  const audit = answers.at(-1);
  if (core.getSnapshot().auditFailed || !audit || answers.length !== sentences.length + 1) {
    throw new Error(`${lessonId}: the re-read failed; nothing written.`);
  }
  for (const row of quiz.rows) console.log(`      ${row.pointId} ${row.mark}${row.quote ? ` "${row.quote}"` : ""}`);

  const recording: Recording = {
    lessonId,
    recordedAt,
    speakerName,
    turns: sentences.map(({ text }, i) => ({ text, answer: answers[i] })),
    audit,
  };
  mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/${lessonId}.json`, `${JSON.stringify(recording, null, 2)}\n`);
  console.log(`saved ${lessonId}.json: ${quiz.right} right, ${quiz.wrong} wrong, ${quiz.unknown} never taught`);
}

for (const id of args.length ? args : ["NUOC-1001", "PLANT-1002"]) await capture(id);

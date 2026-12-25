// Runs the blob store's rules once against the REAL Vercel Blob store; the unit tests only
// use a fake. Usage: docs/DEPLOY.md. Leaves nothing behind; costs about ten of the
// 2,000 monthly operations.
import { randomUUID } from "node:crypto";
import { del } from "@vercel/blob";
import { blobStore } from "../src/lib/server/store-blob";
import type { Lesson, SessionReport } from "../src/lib/types";

const id = `CHECK-${randomUUID().slice(0, 8)}`; // eight hex digits: no real lesson code looks like this
const lesson: Lesson = {
  id, title: "check", lang: "en", grade: "", sourceText: "", keyPoints: [], createdAt: 1, sample: false,
};
const report = (reportId: string, studentName: string): SessionReport => ({
  id: reportId, lessonId: id, studentName, attempt: 1, turns: 0, words: 0, finishedAt: 1, sample: false,
  quiz: { rows: [], right: 0, wrong: 0, unknown: 0, total: 0 },
  ownWords: { overlap: 0, label: "no_source" },
});

let failed = 0;
function check(what: string, ok: boolean) {
  console.log(`${ok ? "ok    " : "FAILED"} ${what}`);
  if (!ok) failed++;
}

try {
  const [a, b] = [blobStore(), blobStore()]; // two server instances
  check("an unknown lesson is not found", (await a.getLesson(id)) === null);
  const added = await Promise.all([
    a.addLesson({ lesson, teacherKey: "a" }),
    b.addLesson({ lesson, teacherKey: "b" }),
  ]);
  check("of two lessons with the same id at once, one is kept", added.filter(Boolean).length === 1);
  check("a later one is refused", !(await b.addLesson({ lesson, teacherKey: "c" })));
  check("the kept lesson is the first one", (await b.getLesson(id))?.teacherKey === (added[0] ? "a" : "b"));
  await Promise.all([a.addReport(report("r1", "An"), 9), b.addReport(report("r2", "Binh"), 9)]);
  await b.addReport(report("r1", "Chi"), 9);
  const names = (await a.listReports(id)).map((r) => r.studentName).sort().join();
  check("both reports are there and the repeated one is replaced", names === "Binh,Chi");
} finally {
  await del([`lessons/${id}.json`, `reports/${id}/r1.json`, `reports/${id}/r2.json`]);
}
process.exitCode = failed ? 1 : 0;

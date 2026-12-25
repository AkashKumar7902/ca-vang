// Runs the blob store's rules once against the REAL Vercel Blob store; the unit tests only
// use a fake. Usage: docs/DEPLOY.md. Leaves nothing behind; costs about fifteen of the
// 2,000 monthly operations.
import { randomUUID } from "node:crypto";
import { del } from "@vercel/blob";
import { blobStore, BOARD_LIST_MS, FLUSH_EVERY, hasBlobCredential, vercelBlob, type BlobCalls } from "../src/lib/server/store-blob";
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

if (!hasBlobCredential(process.env)) {
  console.error("No Blob credential: set BLOB_STORE_ID (with VERCEL_OIDC_TOKEN) or BLOB_READ_WRITE_TOKEN. See docs/DEPLOY.md.");
  process.exit(1);
}

// The store does not wait for its counter writes, so they are noted here to be awaited.
const written: string[] = [];
const writes: Promise<void>[] = [];
const calls: BlobCalls = {
  ...vercelBlob,
  put(key, text, overwrite) {
    const done = vercelBlob.put(key, text, overwrite);
    written.push(key);
    writes.push(done);
    return done;
  },
};
// Not a date, so the app's own counts are not touched.
const day = `check-${randomUUID().slice(0, 8)}`;

try {
  let time = Date.now();
  const [a, b] = [blobStore(calls, () => time), blobStore(calls, () => time)]; // two server instances
  check("an unknown lesson is not found", (await a.getLesson(id)) === null);
  const added = await Promise.all([
    a.addLesson({ lesson, teacherKey: "a" }),
    b.addLesson({ lesson, teacherKey: "b" }),
  ]);
  check("of two lessons with the same id at once, one is kept", added.filter(Boolean).length === 1);
  check("a later one is refused", !(await b.addLesson({ lesson, teacherKey: "c" })));
  check("the kept lesson is the first one", (await b.getLesson(id))?.teacherKey === (added[0] ? "a" : "b"));

  const names = async () => (await a.listReports(id)).map((r) => r.studentName).sort().join();
  await Promise.all([a.addReport(report("r1", "An"), 9), b.addReport(report("r2", "Binh"), 9)]);
  check("both reports are listed", (await names()) === "An,Binh");
  await b.addReport(report("r1", "Chi"), 9);
  time += BOARD_LIST_MS; // so that `a` lists again, having already read the old r1
  check("a changed report is read again, not the old copy", (await names()) === "Binh,Chi");

  for (let i = 0; i < FLUSH_EVERY; i++) await a.bumpCounter("check", day);
  await Promise.all(writes);
  const listed = (await calls.list(`counters/${day}/`)).blobs;
  check("the counter is written and listed", listed.length === 1 && Boolean(listed[0].version));
  const c = blobStore(calls);
  let seen = await c.readCounter("check", day);
  // The first look gives up waiting after a few seconds and finishes behind the scenes.
  for (let i = 0; i < 10 && seen !== FLUSH_EVERY; i++) {
    await new Promise((done) => setTimeout(done, 1000));
    seen = await c.readCounter("check", day);
  }
  check("another instance reads the counter", seen === FLUSH_EVERY);
} catch (e) {
  console.error("FAILED the check stopped:", e instanceof Error ? e.message : e);
  failed++;
} finally {
  const keys = [`lessons/${id}.json`, `reports/${id}/r1.json`, `reports/${id}/r2.json`, ...written.filter((k) => k.startsWith("counters/"))];
  try {
    await del(keys);
  } catch (e) {
    console.error(`FAILED to delete the test blobs (${keys.join(", ")}):`, e instanceof Error ? e.message : e);
    failed++;
  }
}
process.exitCode = failed ? 1 : 0;

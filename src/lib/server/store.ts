// Where lessons, reports and daily counts are kept. Three drivers:
//   file    JSON under .data/, for development on one machine
//   memory  gone when the process ends, and separate in every server instance
//   blob    Vercel Blob, shared by all server instances (store-blob.ts)
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Health, Lesson, SessionReport } from "../types";
import { SAFE_ID } from "./safe-id";
import { blobStore, hasBlobCredential } from "./store-blob";

/** For one lesson, from all its pupils. */
export const MAX_REPORTS = 400;

export interface StoredLesson {
  lesson: Lesson;
  teacherKey: string;
}

export interface Store {
  kind: Health["store"];
  getLesson(id: string): Promise<StoredLesson | null>;
  /** False if the id is already taken; the stored lesson is then left alone. */
  addLesson(stored: StoredLesson): Promise<boolean>;
  listReports(lessonId: string): Promise<SessionReport[]>;
  /** A report with a known id replaces the old one, so a repeated send counts once. False when `cap` is reached. */
  addReport(report: SessionReport, cap: number): Promise<boolean>;
  /** `day` is any string naming the day, e.g. "2026-12-25". */
  readCounter(name: string, day: string): Promise<number>;
  /** Adds one and returns the new count. In the blob driver both counts are approximate; store-blob.ts says by how much. */
  bumpCounter(name: string, day: string): Promise<number>;
}

/** What the file and memory drivers provide; the rules above are written once, on top of it. */
interface Documents {
  read<T>(key: string): Promise<T | null>;
  write(key: string, value: unknown): Promise<void>;
}

function storeOver(kind: Store["kind"], docs: Documents): Store {
  // Read-then-write steps run one after another, or two children finishing
  // together would erase each other's report. This holds inside one process only.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const mine = last.then(work);
    last = mine.catch(() => undefined);
    return mine;
  };
  const get = async <T>(folder: string, id: string) => (SAFE_ID.test(id) ? docs.read<T>(`${folder}/${id}`) : null);
  const put = async (folder: string, id: string, value: unknown) => {
    if (!SAFE_ID.test(id)) throw new Error(`Unsafe id for ${folder}`);
    await docs.write(`${folder}/${id}`, value);
  };
  type Counters = Record<string, number>;

  return {
    kind,
    getLesson: (id) => get<StoredLesson>("lessons", id),
    addLesson: (stored) =>
      inTurn(async () => {
        if (await get("lessons", stored.lesson.id)) return false;
        await put("lessons", stored.lesson.id, stored);
        return true;
      }),
    listReports: async (lessonId) => (await get<SessionReport[]>("reports", lessonId)) ?? [],
    addReport: (report, cap) =>
      inTurn(async () => {
        const all = (await get<SessionReport[]>("reports", report.lessonId)) ?? [];
        const others = all.filter((r) => r.id !== report.id);
        if (others.length >= cap) return false;
        await put("reports", report.lessonId, [...others, report]);
        return true;
      }),
    readCounter: async (name, day) => (await get<Counters>("counters", day))?.[name] ?? 0,
    bumpCounter: (name, day) =>
      inTurn(async () => {
        const counters = (await get<Counters>("counters", day)) ?? {};
        const count = (counters[name] ?? 0) + 1;
        await put("counters", day, { ...counters, [name]: count });
        return count;
      }),
  };
}

export function memoryStore(): Store {
  // Kept as text, so nobody can change a stored object by holding on to it.
  const docs = new Map<string, string>();
  return storeOver("memory", {
    read: async <T>(key: string) => (docs.has(key) ? (JSON.parse(docs.get(key)!) as T) : null),
    write: async (key, value) => void docs.set(key, JSON.stringify(value)),
  });
}

export function fileStore(dir: string): Store {
  const file = (key: string) => path.join(dir, `${key}.json`);
  return storeOver("file", {
    read: async <T>(key: string) => {
      try {
        return JSON.parse(await readFile(file(key), "utf8")) as T;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e; // a damaged file must not look like an empty class
      }
    },
    write: async (key, value) => {
      await mkdir(path.dirname(file(key)), { recursive: true });
      // Written beside the target, then renamed, so a crash cannot leave half a file.
      const temp = `${file(key)}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(value, null, 1), "utf8");
      await rename(temp, file(key));
    },
  });
}

/** Which driver these settings mean. On Vercel without a Blob store the app must still start; /api/health then shows "memory". */
export function storeKind(env: Record<string, string | undefined>): string {
  if (env.CAVANG_STORE) return env.CAVANG_STORE;
  if (!env.VERCEL) return "file";
  return hasBlobCredential(env) ? "blob" : "memory";
}

function pick(): Store {
  const wanted = storeKind(process.env);
  switch (wanted) {
    case "file":
      return fileStore(path.join(process.cwd(), ".data"));
    case "memory":
      return memoryStore();
    case "blob":
      return blobStore();
    default:
      throw new Error(`CAVANG_STORE="${wanted}" is not a known store (file, memory, blob)`);
  }
}

// On globalThis because each route is bundled separately and dev reloads modules:
// a plain module variable could give every route its own empty memory store.
const shared = globalThis as typeof globalThis & { __cavangStore?: Store };
export function getStore(): Store {
  return (shared.__cavangStore ??= pick());
}

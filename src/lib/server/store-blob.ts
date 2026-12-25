// The store on Vercel, where the app runs as several server instances with no
// shared memory and no disk to write to. Everything lives in one private Vercel Blob store:
//   lessons/<id>.json                  one per lesson, never overwritten
//   reports/<lesson id>/<id>.json      one per report, so two pupils never write the same blob
//   counters/<day>/<instance>.json     one per server instance and day
//
// Blob is counted by the operation. Free (Hobby) plan, read on 26 Dec 2026 at
// https://vercel.com/docs/vercel-blob/usage-and-pricing : 2,000 "advanced" operations
// (every put and every list) and 10,000 "simple" ones (reads that miss the cache) a
// month. Going over is not billed: Blob stops working for 30 days. That is why this
// file remembers so much instead of asking again.
import { randomUUID } from "node:crypto";
import { get, list, put } from "@vercel/blob";
import type { SessionReport } from "../types";
import { keepAlive, within } from "./background";
import { SAFE_ID } from "./safe-id";
import type { Store, StoredLesson } from "./store";

/** The only things the driver asks of Blob. Tests put an in-memory fake here. */
export interface BlobCalls {
  /** With `overwrite` false it must reject when the key is taken, decided by the service and not by a read beforehand. */
  put(key: string, text: string, overwrite: boolean): Promise<void>;
  /** Null when there is no such blob. `fresh` skips the CDN, which can be up to 60 seconds behind. */
  get(key: string, fresh: boolean): Promise<string | null>;
  /** One page. `version` changes whenever the blob's content does. */
  list(prefix: string, cursor?: string): Promise<{ blobs: { key: string; version: string }[]; cursor?: string }>;
}

/** The SDK retries ten times with growing pauses, longer than a child will wait. */
const CALL_TIMEOUT_MS = 8_000;

/** The real service. The SDK finds the credential itself (see hasBlobCredential). */
export const vercelBlob: BlobCalls = {
  async put(key, text, overwrite) {
    await put(key, text, {
      access: "private",
      allowOverwrite: overwrite,
      contentType: "application/json",
      abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  },
  async get(key, fresh) {
    const found = await get(key, {
      access: "private",
      useCache: !fresh,
      abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    return found?.statusCode === 200 ? new Response(found.stream).text() : null;
  },
  async list(prefix, cursor) {
    const page = await list({ prefix, cursor, abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
    return {
      blobs: page.blobs.map((b) => ({ key: b.pathname, version: b.etag })),
      cursor: page.hasMore ? page.cursor : undefined,
    };
  },
};

/**
 * Connecting a store to the project sets BLOB_STORE_ID; the short-lived OIDC token that
 * goes with it comes with each request, so it cannot be looked for at start-up.
 * BLOB_READ_WRITE_TOKEN is the older, long-lived way.
 */
export function hasBlobCredential(env: Record<string, string | undefined>): boolean {
  return Boolean(env.BLOB_STORE_ID?.trim() || env.BLOB_READ_WRITE_TOKEN?.trim());
}

// ---------- counters ----------
// A put for every model call would use up a month's operations in one day, so each
// instance counts in memory and only now and then writes its own total and reads the
// others'. The daily caps are therefore approximate:
//   - A new instance waits at most 2.5 seconds for its first look at the others, then goes
//     on with its own counts until the look finishes. A look that fails is made again a
//     minute later; while the store is down each instance counts alone.
//   - Calls an instance has not written yet are unknown to the others, and are lost if it
//     stops: up to 19 for each instance, or more if over 20 calls arrive within 5 seconds.
//   - What the others wrote is seen late: after a minute at best, and only once this
//     instance has made 20 more calls or 10 minutes have passed.
// So the app can go over a cap by about 40 calls for each extra instance (more if calls come
// faster than 20 a minute, since a look is a minute old at best), and by up to 19 for each
// instance that stopped during the day. At the worst price that is, per instance,
// 40 lessons at 3 US cents = US$1.20, 40 re-reads at 1.1 cents = US$0.44, or 40 live
// readings at 0.05 cents = US$0.02. Acceptable: the caps exist to stop a runaway day,
// not to keep accounts, and one busy instance normally takes most calls.
export const FLUSH_EVERY = 20;
export const FLUSH_GAP_MS = 5_000;
export const REFRESH_MS = 60_000;
/** For an instance that hardly counts anything: a list is a paid operation too. */
export const REFRESH_IDLE_MS = 10 * 60_000;
/** The longest a pupil waits for a new instance's first look, which is many calls on a busy day. */
export const FIRST_LOOK_MS = 2_500;

type Counts = Record<string, number>;
interface Day {
  own: Counts;
  others: Counts;
  unwritten: number;
  writtenAt: number;
  writing: boolean;
  bumpsSinceRefresh: number;
  refreshedAt: number;
  looking: boolean;
  /** The last look did not succeed, so the next one comes sooner. */
  failed: boolean;
  /** The wait for the first look, over at its deadline at the latest. Later looks are not waited for. */
  firstWait: Promise<void> | null;
}

// ---------- the driver ----------

/** How long a report waits to learn the lesson's report ids before it is stored without the cap check. */
export const LIST_WAIT_MS = 2_000;
/** How long the ids of a lesson's reports are believed without listing them again. */
const IDS_MS = 10 * 60_000;
const READS_AT_ONCE = 8;
/**
 * What one view of the class board costs, for a lesson with N reports (retakes included):
 *   1 list (advanced). A page holds 1,000 blobs and a lesson about 400 reports, so one page.
 *   N reads (simple) the first time on an instance, afterwards only the new or changed ones.
 *   1 read of the lesson, through the CDN, so usually free.
 * A teacher refreshing would pay for a list each time, so the list is kept this long. A
 * report that came in through another instance can therefore show up 15 seconds late.
 */
export const BOARD_LIST_MS = 15_000;

/** Keeps a map from growing for as long as the instance lives: the oldest entry goes. */
function remember<V>(map: Map<string, V>, key: string, value: V, max: number) {
  map.delete(key);
  map.set(key, value);
  if (map.size > max) map.delete(map.keys().next().value!);
}

/**
 * A failure that a second try may well get past: the network, or the service's own 5xx
 * (the SDK only gives that as text). A call that already ran into CALL_TIMEOUT_MS is not
 * one: nobody can wait that long twice.
 */
function passing(e: unknown): boolean {
  return e instanceof TypeError || (e instanceof Error && /Failed to fetch blob: 5\d\d/.test(e.message));
}

export function blobStore(calls: BlobCalls = vercelBlob, now: () => number = Date.now): Store {
  const instance = randomUUID();

  /** Every key is made here, so no unchecked id can reach Blob. */
  const keyOf = (folder: string, ...ids: string[]) => {
    if (!ids.every((id) => SAFE_ID.test(id))) throw new Error(`Unsafe id for ${folder}`);
    return `${folder}/${ids.join("/")}`;
  };

  // The SDK retries its own writes and lists, but not reads.
  async function read(key: string, fresh: boolean) {
    try {
      return await calls.get(key, fresh);
    } catch (e) {
      if (!passing(e)) throw e;
      return calls.get(key, fresh);
    }
  }

  // A damaged blob is left out, so that it cannot take a whole board or the counters with
  // it. Named once in the log; never its contents, which may be a child's words.
  const damaged = new Set<string>();
  function parse<T>(key: string, text: string): T | null {
    try {
      const value: unknown = JSON.parse(text);
      if (typeof value === "object" && value !== null) return value as T;
    } catch {
      // Reported below. The parser's own message quotes the text.
    }
    if (!damaged.has(key)) {
      damaged.add(key);
      console.error(`[store] skipped ${key}: not valid JSON`);
    }
    return null;
  }

  async function listAll(prefix: string) {
    const all: { key: string; version: string }[] = [];
    let cursor: string | undefined;
    do {
      const page = await calls.list(prefix, cursor);
      all.push(...page.blobs);
      cursor = page.cursor;
    } while (cursor);
    return all;
  }

  // Blobs already read, by version: opening the class board again reads only what is new.
  const known = new Map<string, { version: string; text: string }>();
  async function readListed<T>(blobs: { key: string; version: string }[]): Promise<T[]> {
    const texts: (string | null)[] = new Array(blobs.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < blobs.length) {
        const i = next++;
        const { key, version } = blobs[i];
        const old = known.get(key);
        // Fresh, because reports and counters are overwritten and the CDN may hold the old one.
        const text = old?.version === version ? old.text : await read(key, true);
        if (text !== null) remember(known, key, { version, text }, 2000);
        texts[i] = text;
      }
    };
    await Promise.all(Array.from({ length: READS_AT_ONCE }, worker));
    return texts.flatMap((text, i) => {
      const value = text === null ? null : parse<T>(blobs[i].key, text);
      return value === null ? [] : [value];
    });
  }

  const reportIds = new Map<string, { at: number; ids: Promise<Set<string>> }>();
  function idsOf(lessonId: string): Promise<Set<string>> {
    const old = reportIds.get(lessonId);
    if (old && now() - old.at < IDS_MS) return old.ids;
    const prefix = `${keyOf("reports", lessonId)}/`;
    const ids = listAll(prefix).then((all) => new Set(all.map((b) => b.key.slice(prefix.length, -".json".length))));
    const entry = { at: now(), ids };
    remember(reportIds, lessonId, entry, 200);
    // A failed list must not be remembered; the caller still gets the error.
    ids.catch(() => reportIds.get(lessonId) === entry && reportIds.delete(lessonId));
    return ids;
  }

  const boardLists = new Map<string, { at: number; blobs: ReturnType<typeof listAll> }>();
  function boardList(lessonId: string) {
    const old = boardLists.get(lessonId);
    if (old && now() - old.at < BOARD_LIST_MS) return old.blobs;
    const entry = { at: now(), blobs: listAll(`${keyOf("reports", lessonId)}/`) };
    remember(boardLists, lessonId, entry, 200);
    // As above: a failed list is not kept.
    entry.blobs.catch(() => boardLists.get(lessonId) === entry && boardLists.delete(lessonId));
    return entry.blobs;
  }

  const days = new Map<string, Day>();
  function dayOf(day: string): Day {
    let d = days.get(day);
    if (!d) {
      d = {
        own: {},
        others: {},
        unwritten: 0,
        writtenAt: -Infinity,
        writing: false,
        bumpsSinceRefresh: 0,
        refreshedAt: -Infinity,
        looking: false,
        failed: false,
        firstWait: null,
      };
      remember(days, day, d, 3);
    }
    return d;
  }

  // Both catch their own errors: a counter that cannot be shared must not stop a lesson.
  async function write(day: string, d: Day) {
    const sent = d.unwritten;
    d.writing = true;
    d.writtenAt = now();
    try {
      await calls.put(`${keyOf("counters", day, instance)}.json`, JSON.stringify(d.own), true);
      d.unwritten -= sent;
    } catch (e) {
      console.error("[store] could not write the counters", e);
    } finally {
      d.writing = false;
    }
  }
  async function refresh(day: string, d: Day) {
    d.looking = true;
    d.refreshedAt = now();
    d.bumpsSinceRefresh = 0;
    try {
      const mine = `${keyOf("counters", day, instance)}.json`;
      const listed = await listAll(`${keyOf("counters", day)}/`);
      const sum: Counts = {};
      for (const counts of await readListed<Counts>(listed.filter((b) => b.key !== mine))) {
        for (const [name, n] of Object.entries(counts)) {
          if (typeof n === "number") sum[name] = (sum[name] ?? 0) + n;
        }
      }
      d.others = sum;
      d.failed = false;
    } catch (e) {
      d.failed = true;
      console.error("[store] could not read the other counters", e);
    } finally {
      d.looking = false;
    }
  }
  /** Only a new instance waits, and not for long: it knows nothing yet. After that nobody waits for a counter. */
  function lookAtOthers(day: string, d: Day): Promise<void> {
    if (!d.firstWait) {
      const look = refresh(day, d);
      keepAlive(look);
      d.firstWait = within(look, FIRST_LOOK_MS, undefined);
    } else if (!d.looking) {
      const age = now() - d.refreshedAt;
      const due = age >= REFRESH_IDLE_MS || (age >= REFRESH_MS && (d.failed || d.bumpsSinceRefresh >= FLUSH_EVERY));
      if (due) keepAlive(refresh(day, d));
    }
    return d.firstWait;
  }
  const total = (d: Day, name: string) => (d.own[name] ?? 0) + (d.others[name] ?? 0);

  return {
    kind: "blob",

    async getLesson(id) {
      if (!SAFE_ID.test(id)) return null;
      const key = `${keyOf("lessons", id)}.json`;
      // A lesson never changes, so the CDN's copy is right. Only its "not there" may be old
      // (asked for a moment before the lesson was made), so that is asked again at the source.
      const text = (await read(key, false)) ?? (await read(key, true));
      return text === null ? null : parse<StoredLesson>(key, text);
    },

    async addLesson(stored) {
      const key = `${keyOf("lessons", stored.lesson.id)}.json`;
      const text = JSON.stringify(stored);
      try {
        await calls.put(key, text, false);
        return true;
      } catch (e) {
        // The SDK has no error class for "already exists", so what is there decides. It may be
        // our own lesson: the SDK retries, and a first try can succeed without us hearing of it.
        const there = await read(key, true);
        if (there === null) throw e; // not taken: the write itself failed
        return there === text;
      }
    },

    async listReports(lessonId) {
      if (!SAFE_ID.test(lessonId)) return [];
      return readListed<SessionReport>(await boardList(lessonId));
    },

    // The cap is approximate: ids that other instances added since the last list are not
    // counted, so a few reports more than `cap` can get in. That is harmless; the cap only
    // keeps one lesson from filling the store. No report is ever lost to a race.
    // The write matters more than the cap: if the list is slow or fails, the report is
    // stored unchecked.
    async addReport(report, cap) {
      const key = `${keyOf("reports", report.lessonId, report.id)}.json`;
      const listed = idsOf(report.lessonId).catch((e) => {
        console.error("[store] could not list the reports; storing without the cap check", e);
        return null;
      });
      const ids = await within(listed, LIST_WAIT_MS, null);
      const isNew = ids !== null && !ids.has(report.id);
      if (isNew && ids.size >= cap) return false;
      ids?.add(report.id); // before the write, so reports sent at the same moment count each other
      try {
        await calls.put(key, JSON.stringify(report), true);
      } catch (e) {
        if (isNew) ids.delete(report.id);
        throw e;
      } finally {
        // After the write, so a list that began while it was under way is dropped too.
        boardLists.delete(report.lessonId);
      }
      return true;
    },

    async readCounter(name, day) {
      const d = dayOf(day);
      await lookAtOthers(day, d);
      return total(d, name);
    },

    async bumpCounter(name, day) {
      const d = dayOf(day);
      // Counted before anything is awaited, so calls at the same moment get different numbers.
      const own = (d.own[name] = (d.own[name] ?? 0) + 1);
      d.unwritten++;
      d.bumpsSinceRefresh++;
      // Not awaited: the model call that follows takes seconds. keepAlive holds the
      // instance until the write is done.
      if (!d.writing && d.unwritten >= FLUSH_EVERY && now() - d.writtenAt >= FLUSH_GAP_MS) keepAlive(write(day, d));
      await lookAtOthers(day, d);
      return own + (d.others[name] ?? 0);
    },
  };
}

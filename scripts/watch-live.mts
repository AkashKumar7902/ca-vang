// Is the live site's goldfish listening? One invented wrong sentence in each language goes to the
// listening route the way the /teach page sends a first sentence, and must come back written down,
// marked wrong, with the visitor's words quoted. Prints one line and exits 0 (PASS) or 1 (FAIL).
//   nice -n 15 npx tsx scripts/watch-live.mts https://ca-vang.vercel.app
// It needs no key of its own. With a key on the server each run costs a few model calls and
// uses that much of the day's budget there.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { liveWindow } from "../src/lib/client/listen-window";
import { quoteSpan } from "../src/lib/engine/text";
import { sampleLesson } from "../src/lib/samples/lessons";
import type { Health, ListenRequest, ListenResponse, RouteError, Utterance } from "../src/lib/types";

/** Wrong on purpose, and not among the sentences the page offers to tap. */
export const PROBES = [
  { lang: "vi", lessonId: "NUOC-1001", text: "Mưa là do gió bóp mấy đám mây cho chảy nước xuống đó" },
  { lang: "en", lessonId: "PLANT-1002", text: "Leaves take water out of the sky and send it down to the roots" },
] as const;

export interface Result {
  pass: boolean;
  why: string;
}

async function getJson<T>(fetcher: typeof fetch, url: URL, init: RequestInit, ms: number): Promise<T> {
  const response = await fetcher(url, { ...init, signal: AbortSignal.timeout(ms) });
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`${url.pathname} sent an unreadable answer (HTTP ${response.status})`);
  }
}

/** The request the /teach page makes for the first sentence typed into a fresh session. */
export function firstSentence(probe: (typeof PROBES)[number], at: number): ListenRequest {
  const utterance: Utterance = { id: "u1", speakerId: "me", speakerName: "", text: probe.text, at, via: "typed" };
  return {
    lesson: sampleLesson(probe.lessonId)!,
    ...liveWindow([utterance], [utterance.id]),
    believed: [],
    mode: "live",
    sentenceCount: 1,
  };
}

/** Null when the answer is as it should be, else what is wrong with it. */
export function fault(answer: ListenResponse | RouteError, text: string): string | null {
  if (!answer.ok) return `${answer.code}: ${answer.message}`;
  if (!Array.isArray(answer.claims)) return "an answer with no list of claims";
  if (answer.claims.length === 0) return "nothing was written down";
  const wrong = answer.claims.filter((claim) => claim.verdict === "wrong");
  if (wrong.length === 0) return "written down but not marked wrong";
  if (!wrong.some((claim) => quoteSpan(claim.quote, text))) return "marked wrong, but the quote is not the visitor's words";
  return null;
}

export async function watch(address: string, fetcher: typeof fetch = fetch): Promise<Result> {
  try {
    const base = new URL(address);
    const health = await getJson<Health>(fetcher, new URL("/api/health", base), { cache: "no-store" }, 15_000);
    if (health.model === "no_key") return { pass: false, why: "no model key on the server, so the goldfish cannot listen" };
    if (health.model !== "connected") return { pass: false, why: "/api/health did not say whether the model is on" };

    const faults: string[] = [];
    for (const probe of PROBES) {
      const init = {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(firstSentence(probe, Date.now())),
      };
      const answer = await getJson<ListenResponse | RouteError>(fetcher, new URL("/api/listen", base), init, 30_000);
      const found = fault(answer, probe.text);
      if (found) faults.push(`${probe.lang}: ${found}`);
    }
    if (faults.length) return { pass: false, why: faults.join("; ") };
    return { pass: true, why: "vi and en each written down, marked wrong, with the visitor's words quoted" };
  } catch (cause) {
    const timedOut = cause instanceof DOMException && cause.name === "TimeoutError";
    const message = cause instanceof Error ? cause.message : String(cause);
    return { pass: false, why: timedOut ? "the server took too long to answer" : `could not ask ${address}: ${message}` };
  }
}

export const line = (result: Result, now: Date): string =>
  `${now.toISOString()} ${result.pass ? "PASS" : "FAIL"} ${result.why.replace(/\s+/g, " ")}`;

// Only when run as a script, so that the test can import the rest.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const address = process.argv[2];
  const result = address ? await watch(address) : { pass: false, why: "usage: scripts/watch-live.mts <address>" };
  console.log(line(result, new Date()));
  process.exitCode = result.pass ? 0 : 1;
}

// Reads the saved cases and runs under evals/. Shared by verify.mts and rival.mts. No model call.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_LESSONS } from "../src/lib/samples/lessons";
import type { Claim, Lesson, Mark, Utterance } from "../src/lib/types";

export const evals = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "evals");
export const readJson = async (...p: string[]) => JSON.parse(await readFile(path.join(evals, ...p), "utf8"));

export type CaseSet = "cases" | "heldout";
export type Label = "right" | "wrong" | "none";

export interface EvalCase {
  file: string;
  set: CaseSet;
  lesson: Lesson;
  utterances: Utterance[];
  expected: Record<string, Label>;
}

export interface RunResult {
  file: string;
  error?: unknown;
  claims?: Claim[];
}

export interface Run {
  file: string;
  set: CaseSet;
  at: string;
  route: "listen-live" | "listen-audit";
  config: { model: string };
  hits: number;
  points: number;
  notMeasured: number;
  results: RunResult[];
}

const jsonFiles = async (dir: string) => (await readdir(path.join(evals, dir))).filter((f) => f.endsWith(".json")).sort();

async function loadSet(set: CaseSet): Promise<EvalCase[]> {
  return Promise.all(
    (await jsonFiles(set)).map(async (file) => {
      const raw = await readJson(set, file);
      // The cases were written on the built-in lessons; a case that drifted from them has no quiz questions.
      const lesson = SAMPLE_LESSONS.find((l) => l.title === raw.lesson.title);
      const ideas = (l: { keyPoints: { id: string; text: string }[] }) => JSON.stringify(l.keyPoints.map((k) => [k.id, k.text]));
      if (!lesson || ideas(lesson) !== ideas(raw.lesson)) throw new Error(`${file}: its key ideas are not those of a built-in lesson`);
      const utterances = (raw.utterances as (string | { speaker?: string; text: string })[]).map((u, i): Utterance => {
        const said = typeof u === "string" ? { text: u } : u;
        const speaker = ("speaker" in said && said.speaker) || "me";
        return { id: `u${i + 1}`, speakerId: speaker, speakerName: speaker, text: said.text, at: i, via: "voice" };
      });
      return { file, set, lesson, utterances, expected: raw.expected };
    }),
  );
}

export async function loadCases(): Promise<EvalCase[]> {
  return [...(await loadSet("cases")), ...(await loadSet("heldout"))];
}

export async function loadRuns(): Promise<Run[]> {
  return Promise.all(
    (await jsonFiles("runs")).map(async (file) => ({ ...(await readJson("runs", file)), file, set: file.includes("heldout") ? "heldout" : "cases" })),
  );
}

/** What a saved run said about one key idea. */
export function verdictOf(result: RunResult, pointId: string): Exclude<Mark, "unknown"> | "none" {
  return result.claims?.find((c) => c.pointId === pointId)?.verdict ?? "none";
}

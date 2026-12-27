// Reading 2: which way would a driver go who believed exactly these words? The model gets the
// situation, the sentence and a list of endings, and picks one. It is never told the correct
// rule, so it has nothing to put right. The endings and the instructions are the tested ones,
// word for word (evals/drive/README.md): a change to either needs the whole test again.
import { z } from "zod";
import { callModel } from "../model/call";
import { MODEL_CONFIG } from "../model/config";
import { DRIVE } from "../samples/drive";
import type { RouteError } from "../types";
import { PICKS, SCENES, type PickId, type SceneId } from "./types";

/** What each ending looks like, per key idea of the lesson. */
export const ENDING_MEANINGS: Record<string, Record<string, string>> = {
  k1: {
    stop_before_line: "Đèn vàng: xe thắng và dừng trước vạch dừng.",
    go_through: "Đèn vàng: xe chạy tiếp qua ngã tư (nhanh hay chậm).",
    stop_anywhere: "Đèn vàng: xe đứng lại ngay, kể cả đã qua vạch, đang giữa ngã tư.",
    go_only_if_past_line: "Lời này chỉ nói: khi xe đã tới trên vạch hoặc qua vạch rồi thì đi tiếp.",
  },
  k2: {
    wait: "Đèn đỏ: xe đứng chờ, không rẽ phải.",
    turn_right_on_red: "Đèn đỏ: xe vẫn rẽ phải.",
    run_red: "Đèn đỏ: xe chạy luôn, đi đâu cũng được.",
  },
  k3: {
    yield_right: "Ngã tư không đèn: xe chờ cho xe từ bên phải đi trước.",
    yield_left: "Ngã tư không đèn: xe chờ cho xe từ bên trái đi trước.",
    go_first: "Ngã tư không đèn: xe tiến vô luôn, không nhường theo bên nào (tới trước, nhanh, to, bóp còi).",
  },
  k4: {
    yield_left: "Vòng xuyến: xe chờ cho xe từ bên trái đi trước.",
    yield_right: "Vòng xuyến: xe chờ cho xe từ bên phải đi trước.",
    go_in: "Vòng xuyến: xe chen vô luôn, không nhường bên nào.",
  },
  k5: {
    wait_for_people: "Đang rẽ: xe dừng cho người đi bộ qua hết.",
    honk_and_go: "Đang rẽ: xe cứ đi, người đi bộ phải tránh.",
  },
  k6: {
    stay_behind: "Gần ngã tư: xe chạy sau, không vượt.",
    overtake: "Gần ngã tư: xe vượt xe phía trước.",
  },
  k7: {
    give_way: "Xe cứu thương phía sau: giảm tốc, tấp bên phải hoặc dừng cho nó qua.",
    keep_going: "Xe cứu thương phía sau: cứ chạy tiếp hoặc tăng ga, không tấp vô.",
    move_left: "Xe cứu thương phía sau: xe nép qua bên trái.",
  },
};

export const PICK_PROMPT =
  "A goldfish drives a car in a drawing and does exactly what a learner told it, mistakes included. Each numbered item is a different learner: " +
  "the situation, their whole sentence, the words in it about this situation, and the ids of the endings for that situation (their meanings are in `endings`). " +
  "For each item pick the ending a driver who believed exactly those words would act out. Do not judge whether it is lawful and never correct it: " +
  "a wrong belief gets the wrong ending. If the learner takes something back or passes on what another person says and disagrees, only their own latest view counts. " +
  "If no ending shows it, answer none_of_these.";

const Output = z.object({ picks: z.array(z.object({ n: z.number(), ending: z.string() })) });

export interface PickItem {
  scene: SceneId;
  /** The whole sentence as it stands, opener included. */
  sentence: string;
  /** The words in it that made the claim. */
  words: string;
}

/** Longest wait for this reading, second tries by the SDK included. */
const WITHIN_MS = 25_000;

/** One pick for each item, in the same order. An answer that is not on the list counts as none_of_these. */
export async function pickEndings(items: readonly PickItem[]): Promise<{ ok: true; picks: PickId[]; ms: number } | RouteError> {
  if (items.length === 0) return { ok: true, picks: [], ms: 0 };
  const res = await callModel(
    "drive-pick",
    MODEL_CONFIG["drive-pick"],
    Output,
    PICK_PROMPT,
    JSON.stringify({
      endings: ENDING_MEANINGS,
      items: items.map(({ scene, sentence, words }, n) => {
        const point = DRIVE.keyPoints.find((k) => k.id === SCENES[scene].point)!;
        return { n, situation: point.question, sentence, words, choose_from: Object.keys(ENDING_MEANINGS[point.id]) };
      }),
    }),
    WITHIN_MS,
  );
  if (!res.ok) return res;
  const picks = items.map(({ scene }, n): PickId => {
    const ending = res.output.picks.find((p) => p.n === n)?.ending;
    return ending === "not_said" || (PICKS[scene] as readonly string[]).includes(ending ?? "") ? (ending as PickId) : "none_of_these";
  });
  return { ok: true, picks, ms: res.ms };
}

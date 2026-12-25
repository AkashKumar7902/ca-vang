// Hardest-part probe (run once, early): can a model turn a messy spoken
// explanation into per-key-point claims with VERBATIM quotes, fast enough
// for a live conversation? Code checks every quote; the model's word is not trusted.
//
//   scripts/with-key.sh npx tsx scripts/probe-listen.mts
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const client = new Anthropic();

const lesson = {
  title: "Vòng tuần hoàn của nước trong tự nhiên",
  language: "vi",
  keyPoints: [
    { id: "k1", text: "Nước ở sông, hồ, biển bay hơi thành hơi nước nhờ sức nóng của Mặt Trời." },
    { id: "k2", text: "Hơi nước bay lên cao, gặp lạnh thì ngưng tụ thành những hạt nước rất nhỏ, tạo thành mây." },
    { id: "k3", text: "Các hạt nước trong mây lớn dần, nặng và rơi xuống thành mưa." },
    { id: "k4", text: "Nước mưa chảy về sông, suối, hồ, biển hoặc ngấm xuống đất." },
    { id: "k5", text: "Quá trình bay hơi, ngưng tụ, mưa lặp đi lặp lại không ngừng, tạo thành vòng tuần hoàn của nước." },
    { id: "k6", text: "Vòng tuần hoàn không tạo ra nước mới: lượng nước trên Trái Đất gần như không đổi, chỉ chuyển từ dạng này sang dạng khác." },
  ],
};

// What browser speech recognition tends to hand over from a 10-year-old: no
// punctuation, filler words, one idea said wrongly (clouds are smoke) and two
// key points never mentioned (k5, k6).
const utterances = [
  { id: "u1", text: "ờ thì cá vàng ơi hôm nay mình dạy bạn về nước nha nước ở biển với ở sông á trời nắng nóng thì nó bốc hơi lên nó bay lên trời" },
  { id: "u2", text: "rồi lên trên cao thì nó thành mây mây là khói á khói trắng bay trên trời" },
  { id: "u3", text: "xong rồi mây nặng quá thì nó rớt xuống thành mưa mưa rơi xuống đất rồi chảy ra sông" },
];

const Reply = z.object({
  claims: z.array(
    z.object({
      point_id: z.string(),
      verdict: z.enum(["taught_right", "taught_wrong"]),
      quote: z.string(),
      fish_believes: z.string(),
    }),
  ),
  fish_reply: z.object({
    mood: z.enum(["curious", "confused", "delighted", "thinking"]),
    text: z.string(),
    asks_about: z.string().nullable(),
  }),
});

const system = `You are the listening part of "Cá Vàng", a goldfish character that a child teaches out loud. The goldfish knows NOTHING except what the child says.

You get a lesson's key points and what the child has said so far (speech recognition text: no punctuation, fillers, small errors).

Return:
- claims: one entry for each key point the child's words actually teach, right or wrong.
  - verdict "taught_right": the child's words carry the idea of the key point correctly, in any wording.
  - verdict "taught_wrong": the child said something about that key point that contradicts it.
  - quote: copied EXACTLY, character for character, from ONE utterance of the child (a continuous span, at most about 25 words). Never fix spelling, never add punctuation, never merge utterances.
  - fish_believes: what the goldfish now believes, one short first-person sentence in the lesson's language, built only from the child's words (if the child taught it wrong, the goldfish believes the wrong thing).
  - Do not make a claim for a key point the child has not talked about. Mentioning a word is not teaching it.
- fish_reply: the goldfish answers like a curious younger classmate, in the lesson's language, at most 22 words, never explaining the lesson itself and never revealing the right answer. It asks ONE naive question that leads toward a key point not yet taught (asks_about = that key point's id), or null if all are taught.`;

function norm(s: string) {
  return s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

async function once(model: string, extra: Record<string, unknown>) {
  const t0 = performance.now();
  const res = await client.messages.parse({
    model,
    max_tokens: 2000,
    system,
    messages: [
      {
        role: "user",
        content: JSON.stringify({ lesson, child_said: utterances }),
      },
    ],
    output_config: { format: zodOutputFormat(Reply), ...(extra.output_config as object) },
    ...(extra.thinking ? { thinking: extra.thinking as never } : {}),
  } as never);
  const ms = Math.round(performance.now() - t0);
  const out = (res as { parsed_output: z.infer<typeof Reply> | null }).parsed_output;
  const all = utterances.map((u) => norm(u.text));
  const checked = (out?.claims ?? []).map((c) => ({
    ...c,
    quote_ok: all.some((u) => u.includes(norm(c.quote))),
  }));
  return { ms, stop: res.stop_reason, usage: res.usage, checked, reply: out?.fish_reply };
}

const runs: [string, string, Record<string, unknown>][] = [
  ["haiku-5-5 no-thinking", "claude-haiku-5-5", { thinking: { type: "disabled" }, output_config: { effort: "low" } }],
  ["haiku-5-5 low", "claude-haiku-5-5", { output_config: { effort: "low" } }],
  ["sonnet-5-6 low", "claude-sonnet-5-6", { output_config: { effort: "low" } }],
  ["opus-5-6 low", "claude-opus-5-6", { output_config: { effort: "low" } }],
];

for (const [label, model, extra] of runs) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await once(model, extra);
      console.log(`\n== ${label} run ${i + 1}: ${r.ms} ms, stop=${r.stop}, in=${r.usage.input_tokens} out=${r.usage.output_tokens}`);
      for (const c of r.checked) console.log(`   ${c.point_id} ${c.verdict} quote_ok=${c.quote_ok} | "${c.quote}" | fish: ${c.fish_believes}`);
      console.log(`   reply(${r.reply?.mood}, asks ${r.reply?.asks_about}): ${r.reply?.text}`);
    } catch (e) {
      console.log(`\n== ${label} run ${i + 1}: ERROR ${(e as Error).message.slice(0, 300)}`);
    }
  }
}

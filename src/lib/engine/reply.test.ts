import { describe, expect, it } from "vitest";
import type { Claim, Lang, ListenRequest } from "../types";
import { lesson, say } from "./fixtures";
import { fishReply, MAX_QUOTE_CHARS, shortQuote } from "./reply";

const kept = (pointId: string, quote: string, verdict: Claim["verdict"] = "right", utteranceId = "u1"): Claim => ({
  pointId, quote, verdict, utteranceId, fishBelieves: quote, speakerId: "me", speakerName: "Lan", at: 0, source: "live",
});
const evaporate = "Trời nắng á, nước bốc hơi lên trời";
const smoke = "mây là khói đó";
const holds = (pointId: string, said: string, verdict: Claim["verdict"] = "right") => ({ pointId, said, verdict, quote: said });

/** One sentence is said, `claims` are kept from it; `sentences` is its place in the session. */
function reply(
  text: string,
  claims: Claim[],
  { believed = [], sentences = 1, lang = "vi" }: { believed?: ListenRequest["believed"]; sentences?: number; lang?: Lang } = {},
) {
  const request = { lesson: { ...lesson, lang }, utterances: [say("u1", text)], newUtteranceIds: ["u1"], believed, sentenceCount: sentences };
  return fishReply(request, claims);
}

describe("fishReply", () => {
  it("quotes a new idea and asks for more, the count every third time, the same each time", () => {
    const lines = [1, 2, 3, 4, 5, 6].map((sentences) => reply(smoke, [kept("k2", "mây là khói")], { sentences }).text);
    expect(lines).toEqual([
      "«mây là khói». Mình ghi vô vở rồi nè! Rồi sao nữa bạn?",
      "Ồ! «mây là khói». Sao vậy hả bạn?",
      "Mình chép lại nha: «mây là khói». Mình mới ghi được 1/3 ý à. Còn gì nữa không bạn?",
      "Ồ! «mây là khói». Sao vậy hả bạn?",
      "Mình chép lại nha: «mây là khói». Còn gì nữa không bạn?",
      "«mây là khói». Mình ghi vô vở rồi nè! Mình mới ghi được 1/3 ý à. Còn gì nữa không bạn?",
    ]);
    const en = [1, 2, 3].map((sentences) => reply("clouds are smoke", [kept("k2", "clouds are smoke")], { sentences, lang: "en" }).text);
    expect(en).toEqual([
      "“clouds are smoke”. That's in my notebook now! And then?",
      "Oh! “clouds are smoke”. Why is that?",
      "Let me copy that down: “clouds are smoke”. I only have 1 of 3 things so far. What else is there?",
    ]);
  });

  it("counts several ideas taught at once", () => {
    const two = [kept("k1", "nước bốc hơi"), kept("k2", "mây là khói")];
    expect(reply("x", two).text).toBe("Bạn dạy một lúc 2 ý luôn! Mình ghi hết rồi nè. Còn nữa không bạn?");
    expect(reply("x", two, { lang: "en" }).text).toBe("2 things at once! I wrote them all down. Anything else?");
  });

  it("changes the notebook when an idea is taught differently, even beside a new one", () => {
    const believed = [holds("k2", smoke, "wrong")];
    const text = "Ủa, mình sửa lại trong vở nha: «mây là hạt nước nhỏ».";
    expect(reply("x", [kept("k2", "mây là hạt nước nhỏ")], { believed })).toMatchObject({ mood: "delighted", text });
    expect(reply("x", [kept("k2", "mây là hạt nước nhỏ"), kept("k1", "nước bốc hơi")], { believed }).text).toBe(text);
    // Wrong before and wrong again, but not the same thing.
    expect(reply("x", [kept("k2", "mây là bông gòn", "wrong")], { believed }).text).toContain("sửa lại");
    expect(reply("x", [kept("k2", "clouds are water drops")], { believed, lang: "en" }).text).toBe("Oh, I'll change my notebook: “clouds are water drops”.");
  });

  it("knows a repeat, whether the model credits it again or stays silent", () => {
    const believed = [holds("k1", evaporate), holds("k2", smoke, "wrong")];
    const text = "Cái này mình ghi rồi nè. Bạn dạy mình ý khác đi!";
    expect(reply("nước bốc hơi nè", [kept("k1", "nước bốc hơi")], { believed })).toMatchObject({ mood: "curious", text });
    expect(reply(smoke, [], { believed }).text).toBe(text);
    // "Not X they Y" with no comma: Y stands in the notebook, so saying it again is a repeat.
    const drops = [holds("k2", "clouds are not smoke they are tiny drops of water")];
    expect(reply("clouds are tiny drops of water", [], { believed: drops, lang: "en" }).text).toBe("I already have that one. Teach me a different bit!");
    expect(reply("clouds are smoke", [], { believed: drops, lang: "en" }).text).toContain("couldn't write anything down");
    // Nor is the opposite of a denial a repeat, should the model stay silent about it.
    expect(reply("nước có bốc hơi á", [], { believed: [holds("k1", "nước hổng có bốc hơi", "wrong")] }).text).toContain("chưa ghi được");
    // The same sentence read the other way is not a change the child made.
    expect(reply(smoke, [kept("k2", smoke)], { believed }).text).toBe(text);
  });

  it("says so when nothing was written, in two ways", () => {
    const vi = [1, 2, 3].map((sentences) => reply("hôm qua ăn phở", [], { sentences }));
    expect(vi.map((r) => r.mood)).toEqual(["confused", "confused", "confused"]);
    expect(vi[0].text).toBe("Câu đó mình chưa ghi được gì hết á. Bạn dạy mình về bài hôm nay đi!");
    expect(vi[1].text).not.toBe(vi[0].text);
    expect(vi[2].text).toBe(vi[0].text);
    expect(reply("noodles", [], { lang: "en" }).text).toBe("I couldn't write anything down from that. Tell me about today's lesson!");
  });

  it("asks for the quiz once every idea is held, right or wrong", () => {
    for (const verdict of ["right", "wrong"] as const) {
      const believed = [holds("k1", evaporate), holds("k2", smoke, verdict)];
      expect(reply("mưa rơi", [kept("k3", "mưa rơi", verdict)], { believed })).toMatchObject({
        mood: "delighted", text: "Vở mình đủ 3 ý rồi! Cho mình làm bài kiểm tra đi bạn!",
      });
    }
  });

  it("after that still says what each sentence did, and asks for the quiz instead of more ideas", () => {
    const believed = [holds("k1", evaporate), holds("k2", smoke, "wrong"), holds("k3", "mưa rơi")];
    const quiz = "Vở mình đủ 3 ý rồi! Cho mình làm bài kiểm tra đi bạn!";
    expect(reply("x", [kept("k2", "mây là hạt nước nhỏ")], { believed }).text).toBe(`Ủa, mình sửa lại trong vở nha: «mây là hạt nước nhỏ». ${quiz}`);
    expect(reply(smoke, [], { believed }).text).toBe(`Cái này mình ghi rồi nè. ${quiz}`);
    expect(reply("hôm qua ăn phở", [], { believed }).text).toBe(`Câu đó mình chưa ghi được gì hết á. ${quiz}`);
  });

  it("lets go of a sentence the child takes back, whatever idea it was filed under", () => {
    const believed = [holds("k1", evaporate), holds("k3", smoke, "wrong")];
    const said = "À mình nói lộn, mây hổng phải khói đâu, hơi nước lạnh nên thành mây";
    // One out, one in: a change, with the count of what is left.
    expect(reply(said, [kept("k2", "hơi nước lạnh nên thành mây")], { believed }).text).toBe("Ủa, mình sửa lại trong vở nha: «hơi nước lạnh nên thành mây».");
    expect(reply("mây hổng phải khói đâu", [], { believed })).toMatchObject({
      mood: "curious", text: "Ủa, vậy mình xóa câu này trong vở nha: «mây là khói đó». Giờ mình ghi sao hả bạn?",
    });
    // Never "all" while one of the three has just gone.
    expect(reply(said, [kept("k2", "hơi nước lạnh nên thành mây")], { believed: [...believed, holds("k2", "mây là bông gòn")] }).text).not.toContain("đủ");
  });

  it("takes out the line a child says to forget, in other words than the line's own", () => {
    const believed = [holds("k1", evaporate), holds("k2", "mây là bông gòn", "wrong")];
    expect(reply("cái mình nói về mây á, sai rồi, bỏ đi nha", [], { believed }).text).toBe(
      "Ủa, vậy mình xóa câu này trong vở nha: «mây là bông gòn». Giờ mình ghi sao hả bạn?",
    );
    expect(reply("forget what I said about the leaves, I was wrong", [], { believed: [holds("k1", "leaves eat smoke")], lang: "en" }).text).toBe(
      "Oh, I'll take this out of my notebook: “leaves eat smoke”. What should I write now?",
    );
  });

  it("never lets a verdict show: right and wrong get the same answer", () => {
    for (const [before, after] of [["right", "wrong"], ["wrong", "right"]] as const) {
      const other = { right: "wrong", wrong: "right" } as const;
      const at = (b: "right" | "wrong", a: "right" | "wrong") =>
        [[], [holds("k2", smoke, b)]].map((believed) => reply("x", [kept("k2", "mây là bông gòn", a)], { believed }));
      expect(at(before, after)).toEqual(at(other[before], other[after]));
      expect(at(before, before)).toEqual(at(after, after));
    }
  });

  it("still tells a change from a repeat for a caller that does not send the sentences", () => {
    const believed = [{ pointId: "k2", verdict: "wrong" as const }];
    expect(reply("x mây khói", [kept("k2", "mây khói", "wrong")], { believed }).text).toContain("ghi rồi");
    expect(reply("x mây khói", [kept("k2", "mây khói", "right")], { believed }).text).toContain("sửa lại");
  });
});

describe("shortQuote", () => {
  it("cuts between two words, within the limit, and leaves no comma hanging", () => {
    const long = "Trời nắng á, nước ở sông ở biển nó bay hơi lên trời, càng nóng càng bay lẹ";
    expect(shortQuote(long, long, "vi")).toBe("Trời nắng á, nước ở sông ở biển nó bay hơi lên trời, càng…");
    expect(shortQuote(`${"a".repeat(50)} trời, càng nóng`, "", "vi")).toMatch(/ trời…$/);
    for (const text of [long, "a".repeat(80), "ab ".repeat(40)]) expect(shortQuote(text, text, "vi").length).toBeLessThanOrEqual(MAX_QUOTE_CHARS);
    expect(shortQuote("a".repeat(60), "", "vi")).toBe("a".repeat(60));
    expect(shortQuote(" “Mây là khói.” ", "", "vi")).toBe("Mây là khói");
  });

  it("quotes what the child said in the end, not what they corrected", () => {
    const said = "Plants don't make their own food, people feed them. Wait no, they do make it, in the leaves";
    expect(shortQuote(said, "Plants make their own food, in the leaves.", "en")).toBe("they do make it, in the leaves");
    expect(fishReply({ lesson: { ...lesson, lang: "en" }, utterances: [say("u1", said)], newUtteranceIds: ["u1"], believed: [], sentenceCount: 1 }, [
      { ...kept("k1", said), fishBelieves: "Plants make their own food, in the leaves." },
    ]).text).toBe("“they do make it, in the leaves”. That's in my notebook now! And then?");
    const mây = "mây là khói từ mấy cái ống khói bay lên á à mình nói lộn mây là hơi nước lạnh quá thành giọt nước li ti";
    expect(shortQuote(mây, "Mây là hơi nước lạnh quá thành giọt nước li ti.", "vi")).toBe("mây là hơi nước lạnh quá thành giọt nước li ti");
    // A correction that itself carries nothing of the line is no reason to move.
    expect(shortQuote("Clouds are smoke from all the chimneys in the whole big city, sorry, let me go on", "Clouds are smoke from the chimneys.", "en")).toMatch(/^Clouds are smoke/);
  });

  it("shows the part the notebook line stands on when it comes late, and keeps the beginning when that says nearly as much", () => {
    const late = "my big brother says a lot of things about it but I think the green stuff in a leaf catches the sunshine";
    const cut = shortQuote(late, "The green stuff in a leaf catches the sunshine.", "en");
    expect(cut).toMatch(/^….*green stuff in a leaf catches the sunshine$/);
    expect(cut.length).toBeLessThanOrEqual(MAX_QUOTE_CHARS);
    const denied = "clouds are not smoke or anything like smoke at all of course because clouds are tiny drops of cold water";
    expect(shortQuote(denied, "Clouds are tiny drops of cold water.", "en")).toContain("tiny drops of cold water");
    const film = "mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa";
    expect(shortQuote(film, "Các hạt nước trong mây to lên, nặng quá thì rơi xuống thành mưa.", "vi")).toBe("mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống…");
    const slip = "à không phải khói đâu hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu tụ lại thành mây";
    expect(shortQuote(slip, "Hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu tụ lại thành mây.", "vi")).toBe(
      "…hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ…",
    );
  });

  it("does not leave the first empty words of the next part hanging", () => {
    const text = "The green stuff in a leaf catches the sunshine, that's how it gets energy";
    expect(shortQuote(text, text, "en")).toBe("The green stuff in a leaf catches the sunshine");
  });
});

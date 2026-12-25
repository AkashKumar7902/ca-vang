# Listening evals

Do the listening prompts mark what a child said the way a person would? Each case is one lesson, one transcript, and an expected verdict for every key point. The labels in these sets are not a person's: they were written by a second model that did not see the first model's output.

    scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-live
    scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-audit
    scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-live --model claude-sonnet-5-6

**Every case is one paid model call.** The script refuses to start when there are no cases, when a case is malformed, or when there is no key.

## A case: `evals/cases/<name>.json`

```json
{
  "note": "optional: what makes this case hard",
  "lesson": {
    "title": "Vòng tuần hoàn của nước",
    "lang": "vi",
    "keyPoints": [
      { "id": "k1", "text": "Nước ở sông, hồ, biển bay hơi nhờ sức nóng của Mặt Trời." },
      { "id": "k2", "text": "Hơi nước gặp lạnh thì ngưng tụ thành mây." }
    ]
  },
  "utterances": [
    "nước ở biển á trời nắng thì nó bốc hơi lên",
    { "speaker": "Minh", "text": "mây là khói á" }
  ],
  "expected": { "k1": "right", "k2": "wrong" }
}
```

- `lesson`: `title`, `lang` (`vi` or `en`) and `keyPoints` with `id` and `text`. A full `Lesson` from the app also works.
- `utterances`: in order, as speech recognition would give them (no punctuation, fillers, slips). A plain string, or `{ "speaker", "text" }` when several children talk.
- `expected`: exactly one entry per key point.
  - `right`: the child's words carry the idea, in any wording.
  - `wrong`: the child said something about it that contradicts it.
  - `none`: not taught. Mentioning the word, or asking about it, is not teaching.

Write the cases **without reading `src/lib/model/prompts.ts`**, or they only test what the prompt already says.

## What is measured

The whole transcript goes in one call, all of it new, and claims pass the same quote check as in the app. A point counts when the checked verdict equals the expected one; a claim thrown out by the quote check therefore counts as `none`. The live route in the app hears a session in several calls, which this does not reproduce. The goldfish's reply is saved in the run but not marked; the run says how many lines code replaced (`src/lib/engine/mouth.ts`). `npx tsx scripts/check-mouth.mts` puts the lines saved before that check existed through it, with no model call.

Each run is written to `evals/runs/<date and time>-<route>.json` with the model, misses, claims and rejected claims. Cases whose call failed are listed as "not measured" and left out of the total, and the script then exits with 1.

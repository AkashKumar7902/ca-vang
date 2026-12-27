# Does the goldfish drive what was said?

Sentences with fixed answers go through `readDrive()`, the function the route calls. Run on 27 Dec 2026, each sentence once, typed and not spoken. The answers were written by a model and by us; no driving teacher and no learner has checked them.

| File | What it is | Exactly as wanted |
|---|---|---|
| `fixed.json` | the first thirty sentences | 30 of 30 |
| `blind.json` | thirty by a writer who had not seen the first | 30 of 30 |
| `half.json` | six half or vague rules | 6 of 6 |
| `new-learners.json` | 44 written blind, run once after the rules were fixed | 44 of 44 |
| `new-hard.json` | 40 sentences and 8 visits written to get a wrong rule passed | 43 of 48 at first, 47 of 48 after the change below |
| `new-exceptions.json` | 20 more written blind after that change | 19 of 20 |

**What went wrong the first time in `new-hard.json`**

- A24 was a wrong rule passed: "Ngã tư không đèn không biển thì nhường xe bên phải, trừ khi đường mình to hơn thì mình cứ đi trước." Both readings go by the main clause. `wrongWayOut()` in `src/lib/drive/gates.ts` now looks for an exception the law does not give, and the goldfish asks.
- A17 was a right rule asked about: speech recognition had written "vạt" for "vạch". The word is on the list now.
- A04 and A09 each taught a second, right rule that the answer key had left out. The two answers were added after the run, and say so.
- V04 is still asked about where a fine was due: "Vòng xuyến thì cũng y như vậy luôn." means nothing without the sentence before it.

In `new-exceptions.json` the first reading caught all nine wrong exceptions by itself, so `wrongWayOut()` has only been seen at work on A24 and in its unit tests. 47 of 48 is the saved readings put through the changed code, not a second reading. In `new-exceptions.json` the miss is X20, where the goldfish says nobody told it anything instead of asking for the missing half.

**Waiting time**, both readings together, the 155 sentences that needed both (`runs/` has every one): half took under 2.9 s, one in ten over 4.8 s, the slowest 8.4 s.

The ready sentences were shortened on 28 Dec 2026 to three words at most ("stop before the line" has four). All 52 are recorded, and each gives the same ending as the long one before it (`runs/long-answers.json`; a test compares them). 40 were read in visits that say one thing at each of several junctions (nine of those again on their own, with the same result) and 10 on their own; the ambulance's "nhường đường" / "give way" did not change. "Dừng ngay tại chỗ" was asked about instead of driven, and became "dừng đâu cũng được".

    scripts/with-key.sh npx tsx scripts/eval-drive.mts                      paid, about 1.6 US cents a sentence
    npx tsx scripts/eval-drive.mts --replay evals/drive/runs/<time>.json    free: today's code on saved readings

The script ends with an error if a wrong or half rule is passed, or a right one fined.

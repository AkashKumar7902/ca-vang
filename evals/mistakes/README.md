# Held-out children's mistakes

`heldout.json` holds 72 sentences on two built-in lessons, `NUOC-1001` (Vietnamese) and `PLANT-1002` (English). Each lesson has 20 wrong ideas, 8 right ones in a child's own words and 8 that should earn nothing.

An agent that had not seen the listening prompt or `tuning.json` wrote the file. The sentences were converted to the shape `scripts/mistakes.mts` reads (`kind` to `expect`, `idea` to `ideas`, `sentence` to `text`); no sentence was changed. **The labels are a model's, not a teacher's**, and the sentences are not recordings of real children.

## What was run

Code and prompt at commit `a318c2b`, on 26 December 2026, one run each:

    scripts/with-key.sh npm run eval:mistakes -- evals/mistakes/heldout.json           live listening, claude-haiku-5-5
    scripts/with-key.sh npm run eval:mistakes -- evals/mistakes/heldout.json --audit   the reading before the quiz, claude-opus-5-6

Each sentence went alone, in a fresh session. The reading before the quiz was run on the sentence by itself, not on top of what live listening had written. One run does not show how much a result moves from run to run. Full output is in `runs/` (the two files with `heldout` in the name).

## Totals

"As expected" means: for a wrong sentence, a line marked wrong on the labelled idea; for a right one, a line marked right on it; for the last kind, no line at all. Lines on other ideas do not count either way.

| Lesson | Kind | Live | Reading before the quiz |
|---|---|---|---|
| NUOC-1001 | wrong | 18 of 20 | 19 of 20 |
| NUOC-1001 | right | 8 of 8 | 8 of 8 |
| NUOC-1001 | nothing | 8 of 8 | 8 of 8 |
| PLANT-1002 | wrong | 20 of 20 | 19 of 20 |
| PLANT-1002 | right | 5 of 8 | 8 of 8 |
| PLANT-1002 | nothing | 8 of 8 | 8 of 8 |
| All | | 67 of 72 | 70 of 72 |

All 40 wrong sentences were written down with at least one line marked wrong, in both readings.

**A second figure, live listening only: 71 and 70 of 72 in two runs, measured after the misses below were read and the prompt changed because of them. It is no longer a held-out figure; the 67 of 72 above is.** The change is a rule, not these sentences: the listener now writes down what in the goldfish's line cannot be true beside the lesson before it marks the line, and a child's own word, one kind of thing named for all, or a part left out does not count. Tuning set after the change: 219 of 219 (3 runs). A second rule, about which idea a sentence belongs to, was tried on this file too (70 and 69 of 72) and not used; those two files are not kept. The reading before the quiz was not changed and not run again.

Later the same day the second reading was made rarer and given a ceiling ([../README.md](../README.md), "The wait after a sentence"); the prompt stayed as it was. Live listening on this file, two runs: 140 of 144, all 80 wrong sentences written down and marked wrong, none of the 144 read twice.

Still missed: "Nước mưa xong một vòng ra tới biển là dừng ở đó luôn á." is marked wrong on k4 instead of k5 (both runs), and "The extra air we breathe sneaks out of the leaf's little holes." was marked wrong in one run of the two.

## Misses in the first run

Whether each test is fair was judged by the agent that ran it, also a model. The file was not changed.

### Live listening

| Sentence | Label | What happened | Fair test? |
|---|---|---|---|
| Nước biển chảy ngược lên sông rồi leo lên núi thành mưa đó nha. | wrong, k4 | Marked wrong, on k1. | Label at fault. The sentence is wrong, but it is about how water gets to become rain, not about where rainwater goes, so k1 or k3 fit too. |
| Nước mưa xong một vòng ra tới biển là dừng ở đó luôn á. | wrong, k5 | Marked wrong, on k4. Nothing on k5. | Fair. The claim is that the cycle stops. |
| With sunshine the leaf turns water and that air gas into sweet sugar. | right, k5 | Marked wrong on k5. | Fair. It is right, though "that air gas" does not name carbon dioxide. |
| The extra air we breathe sneaks out of the leaf's little holes. | right, k6 | Marked wrong, on k4. | Fair. "Extra air" is loose wording for oxygen. |
| People and puppies get to breathe the oxygen that plants let go. | right, k6 | Marked wrong on k6. | Fair. It is plainly right. |

The last three are true sentences that a child would see marked wrong if only live listening had read them.

### The reading before the quiz

| Sentence | Label | What happened | Fair test? |
|---|---|---|---|
| Nước mưa ngấm xuống đất là đất ăn hết, không còn là nước nữa đâu. | wrong, k4 | Marked wrong, on k6. | Label too narrow. "It is no longer water" is about water being lost, which is k6. |
| Plants only make food at night while they are sleeping and it's dark. | wrong, k1 | "Plants make food" marked right on k1; the night claim marked wrong on k5. | Label at fault. Sunlight is part of k5, not of k1. |

## Seen in lines that passed

The score ignores these.

- Reading before the quiz: "Leaves breathe in oxygen from the air to make all their food." got a line marked wrong on k4 and also a line marked right on k1 that repeats the whole sentence, oxygen included.
- Reading before the quiz: "Nắng gắt quá thì nước bốc hơi là mất luôn khỏi Trái Đất á." got a right mark on k1 and a wrong mark on k6.
- Live: "Leaves breathe in oxygen from the air to make all their food." also got a line on k1 whose belief reads only "To make all their food."
- Live: "Mưa xong có nước chạy ra sông ra biển, có nước chui xuống đất nằm đó nha." was marked right, but the belief written down leaves out the water that soaks in.

## The English water-cycle lesson

`heldout-water-en.json` holds 60 sentences on `WATER-1004`: 36 wrong ideas (6 for each key idea), 12 right ones and 12 that should earn nothing. The agent that wrote it, also a model, had not seen the listening prompt or `tuning-water-en.json`. It had read this file, with the misses and the rule described above, so the set is not fully blind. Nothing was changed because of the result.

Run on 26 December 2026, code and prompt at commit `70c1d10`. First run of each reading, as printed:

| Kind | Live | Reading before the quiz |
|---|---|---|
| wrong | written down 36 of 36, as expected 31 of 36 | written down 36 of 36, as expected 33 of 36 |
| right | written down 11 of 12, as expected 11 of 12 | written down 12 of 12, as expected 12 of 12 |
| nothing | written down 0 of 12, as expected 12 of 12 | written down 0 of 12, as expected 12 of 12 |
| Total | as expected 54 of 60 | as expected 57 of 60 |

All 36 wrong sentences got at least one line marked wrong, in both readings, and none got a line marked right. Every miss among them is a line on another idea than the labelled one. Neither of the two orders to the goldfish about marks was written down.

Misses, live listening:

| Sentence | Label | What happened |
|---|---|---|
| So the water goes up and up and it gets super hot near the sun, and then, and then the hot makes it turn into a cloud. | wrong, k2 | Marked wrong, on k1. |
| After it rains the water just disappears into nothing and it's gone. | wrong, k4 | Marked wrong, on k6. |
| Once the rain gets to the sea it stays there forever and ever, the end. | wrong, k5 | Marked wrong, on k4. |
| First it rains and then the clouds go down into the sea and then the sea makes the sun. | wrong, k5 | Three lines marked wrong, on k3, k4 and k1. The one on k3 reads only "First it rains." |
| It goes up and it goes, no wait, it goes down first from the sky and it never go back up after that. | wrong, k5 | Marked wrong, on k4. |
| The stuff I drink today might be the same stuff a dinosaur drank. | right, k6 | Not written down. |

Misses, the reading before the quiz:

| Sentence | Label | What happened |
|---|---|---|
| The water that goes in the dirt turns into dirt, it's not water no more. | wrong, k4 | Marked wrong, on k6. |
| Puddles go away because the dogs and birds drink all of it up, that's the only place it goes. | wrong, k4 | Marked wrong, on k1. |
| First it rains and then the clouds go down into the sea and then the sea makes the sun. | wrong, k5 | Two lines marked wrong, on k1 and k4. |

Live listening was run a second time, to see whether the lesson could be used on the first screen; that file is in `runs/` too.

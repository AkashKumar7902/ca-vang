# What the model calls cost

Run on 26 Dec 2026 from a developer's machine with `scripts/cost.mts`, which calls the same functions the routes call and reads the token counts the API returned (`run.json`). 50 calls. No person spoke or typed: the sentences are written test transcripts, sent one at a time by the script.

    scripts/with-key.sh npx tsx scripts/cost.mts run     # paid
    scripts/with-key.sh npx tsx scripts/cost.mts again   # paid
    npx tsx scripts/cost.mts count                       # the sums again, no key

List prices per million tokens, in and out: Claude Opus 5.6 US$4 and US$20; Claude Haiku 5.5 US$0.10 and US$0.50. US$1 = 25,720 ₫. No call uses prompt caching.

## What the lesson maker takes

Pasted text, a photo of a page, or a topic alone: one of the three (`/make`). The browser shrinks a photo to at most 1600 px on the long side, as JPEG. Measured here: the photo, on a 1200 by 1600 page typeset from the built-in water lesson. Text and topic were not measured.

## Measured

Tokens are the mean of the calls, with the range.

| Call | Model | Calls | Tokens in | Tokens out | One call |
|---|---|---|---|---|---|
| A lesson from a photo | Opus 5.6 | 3 | 3,533 | 1,655 (1,631 to 1,672) | 4.72 US cents, 1,215 ₫ |
| Live reading of a sentence | Haiku 5.5 | 36 | 3,050 (2,485 to 3,595) | 192 (33 to 1,500) | 0.040 US cents, 10 ₫ |
| Second reading of a sentence | Haiku 5.5, thinking | 1 | 2,722 | 38 | 0.029 US cents, 7 ₫ |
| Re-read before the quiz, 12 sentences | Opus 5.6 | 3 | 2,318 (2,078 to 2,492) | 632 (513 to 793) | 2.19 US cents, 563 ₫ |
| Re-read of 39 sentences | Opus 5.6 | 1 | 3,932 | 806 | 3.18 US cents, 819 ₫ |

**One teach-back** (12 sentences, each read live, then the re-read): **2.67 US cents, 687 ₫**, the mean of three sessions at 2.34, 2.59 and 3.08. Each made 13 calls; none of the 36 sentences was read a second time. The second reading was measured apart, on remarks chosen because they are often read twice, and only one of six was. If all 12 sentences were read twice at that size, a teach-back would be 3.02 US cents; with thinking it can be larger.

The older figure of about 2 US cents is too low. Both kinds of reading are in the new one, and the re-read is now 2.19 US cents, not 1.5.

## Sums from those

| For | What is counted | Model cost | Calls behind it |
|---|---|---|---|
| One class period | 39 sentences, one from each of 39 pupils: 39 live readings, the re-read before the quiz, and the re-read when the session goes on the board | 7.93 US cents, 2,040 ₫ (4.75 US cents if it does not go on the board) | 36 live, 1 re-read of 39 |
| Two weeks in one class | Assumed: 6 such periods and 6 lessons made from a photo | 75.9 US cents, 19,531 ₫ | the two rows above and below |
| One family, one month | Assumed: 3 teach-backs a week (13 a month) and 1 lesson a week (4.33 a month), at home | 55.2 US cents, 14,198 ₫ | 39 session calls, 3 lessons |

A class period is counted as one shared session because that is what the one-computer screen does. 39 full teach-backs of 12 sentences would be 468 sentences, more than one period holds; for scale they would cost US$1.04, 26,798 ₫.

Of **49,000 ₫ a month** from a family, **34,802 ₫** is left after model calls, before hosting, payment fees, support and any paid speech recognition.

## Limits

- 39 pupils is the public-class average. A non-public class, where the trial would be, has about 22, so the period and trial figures are on the high side for it.
- The re-read of 39 sentences is one call. Real children may say more, or longer, things than the test sentences.
- A failed call that the SDK tries again is not counted.

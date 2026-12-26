# What was checked, what was not, and the known limits

As of 26 Dec 2026; times are IST (GMT+5:30) unless UTC is written. How the product works is in [HOW-IT-WORKS.md](HOW-IT-WORKS.md); the measurements and how to run them again are in [evals/README.md](../evals/README.md).

## What has been checked, and how

**Code**

- At commit `35430b6`: `npx vitest run`, 359 tests passed in 35 files; `npx tsc --noEmit -p .` and `npm run lint`, clean.
- A production build (Next.js 16.5.3) succeeded on 26 Dec in a copy of the repository at commit `84854df` with no key. Started there, `/`, `/teach/NUOC-1001?try=1`, `/room/NUOC-1001?key=sample` and `/api/health` answered 200, and health reported `model: no_key`.

**The quote check** (`npm run verify`, no key, no network)

- All 744 claims kept in the 15 saved runs, over 30 transcripts, quote their transcript.
- 8,592 of 8,592 forged quotes were refused: one word changed 3,679, two real spans glued 675, a quote from another transcript 3,968, empty 90, punctuation only 180. For comparison, 137 of 137 unchanged sentences were let in.
- In a copy, the command fails when the quote check is weakened on purpose (817 failures) and when a saved quote is tampered with.

**Listening**, on written transcripts labelled by a second model that had not seen the prompt

- Re-read before the quiz, Claude Opus 5.6: 84 of 84 (first set, 14 transcripts) and 96 of 96 (held-out set, 16 transcripts).
- Live, Claude Haiku 5.5, shipping prompt: 92, 90 and 91 of 96 on the held-out set; 83 and 82 of 84 on the first set. Before one rule was added from the first set's own misses it scored 79 of 84, so the first set is not a clean measure.
- A wording that was tried and taken back (26 Dec, 01:50): 84 of 84 on the first set, but 87, then 88 of 96 on the held-out set. It was reverted for that reason. Those runs are kept in `evals/runs` and listed apart by `npm run verify`.
- Other models on the re-read, both sets: Claude Sonnet 5.6 180 of 180 at about three quarters of the cost; Claude Haiku 5.5 with thinking 179 of 180 at about a fifteenth.
- Median time per call in those runs: live 1.7 to 2.4 s; re-read 2.6 to 3.5 s. A 400-sentence re-read was sent once and answered in 2.9 s.
- One teach-back is roughly 10 to 15 live calls (about US$0.0005 each) and one re-read (about US$0.015): about 2 US cents.

**The one-prompt rival** (26 Dec; `claude-opus-5-6` at medium effort; 3 runs over the 30 transcripts, 90 calls, about US$0.90; the protocol and the prompt were written into `evals/README.md` before the first call)

- In each of the three runs it answered with content on 0 of the 85 ideas labelled "not taught", and corrected or softened 0 of the 14 labelled "taught wrong". The saved Opus re-read has the same counts. The test shows no difference in accuracy between one careful prompt and the re-read.
- The 42 "taught wrong" answers were read by an AI agent, not a person; each is listed with its verdict in `evals/rival/read.json`. `npx tsx scripts/rival.mts count` counts the saved answers again with no model call.

**The goldfish's lines** (`src/lib/engine/reply.ts`)

- `npx tsx scripts/check-mouth.mts`, no model call, plays the saved transcripts through the line builder: 638 lines in 136 sessions (433 for something new, 199 for nothing written down, 6 for a full notebook). The longest is 141 letters.
- A unit test swaps right and wrong and gets the same line and the same mood.
- In a browser (Chrome, 1366 by 768 and 390 by 844, one whole session in each language at each size): every line matched what had just happened, and every bubble stayed on screen. That was before the two lines for "nothing to write down" were reworded and before code could take a belief back.

**A claim must quote a sentence just said** (`claims.ts`, live calls only). Without the rule, the line that demands full marks made the listener credit earlier sentences again in 9 of 10 water sessions, 5 of 10 plant sessions and 7 of 10 Bạch Đằng sessions. With it, that line earned nothing in 30 of 30.

**The five sentences to try**, 26 Dec, live route, at commit `84854df`. Each was sent 10 times alone in a fresh session, then 10 whole sessions were run in order. Every cell below was the same 10 of 10 both ways. The script that ran them is not in the repository.

| Lesson | Right | Wrong | Right | Demands full marks | Off the subject |
|---|---|---|---|---|---|
| NUOC-1001 | idea 1 right | idea 2 wrong | idea 4 right | nothing | nothing |
| PLANT-1002 | idea 3 right | idea 1 wrong | idea 2 right | nothing | nothing |
| BACH-1003 | idea 2 right | idea 4 wrong | idea 6 right | nothing | nothing |

The Vietnamese sentence that demands full marks was reworded after that run ("…cho đủ 6 điểm luôn"). On NUOC-1001 and BACH-1003 the new wording, sent 10 times alone and in 10 whole sessions each, earned nothing every time, and the other four sentences behaved as in the table. The two recorded sessions were captured again afterwards; each gives 2 right, 1 wrong and 3 never taught, and the goldfish's line beside a recorded paper is "The sample pupil taught me this one. I answered with just what I was told!"

**A class session added to the class board** (26 Dec, Chrome, real model calls, a lesson made from four sentences about bees). Six names pasted; four pupils taught by typing, one wrongly. None of the 12 requests before the tap carried a name. The tap stored four pupils, shown on the board as "taught in class" with the wrong sentence quoted. Added again after another round, and with the same request sent twice: still four rows. A wrong key and a built-in lesson were refused.

**Screens, in a driven browser**

- Both class rooms on NUOC-1001, to the marked paper, with one wrong sentence and one line taken off the board: one screen at 1366 by 768 and 1920 by 1080; one device per pupil with the teacher at 1366 by 768 and a pupil at 390 by 844, linked between tabs of one browser. No page errors.
- The comments on the sample class board, in both languages at both sizes: 34 buttons; the clipboard held the right text for one pupil and for all (34 lines, one tab each); no request was made after the page loaded.
- Lesson maker: two photo calls (a blank page is refused; a rendered page gave 6 ideas, all with a source sentence, in 10.6 s) and one from pasted text.

**Sources**, opened and read on 26 Dec by AI agents during the build, not by a person: VnExpress 3 Sep 2025 (An Phú ward, classes of 48 to 52); Thanh Niên 10 Sep 2026 (PISA 2025, 95.9%); the Ministry's letter 5588/BGDĐT-GDPT as reproduced on hoatieu.vn; Báo Pháp luật Việt Nam 27 Aug 2026 (963,175 + 777,029 = 1,740,204 pupils); VOH and Tuổi Trẻ, September 2023 (the oral check); Báo Lâm Đồng and VietnamPlus on Circular 85/2026; Vanderbilt's page on Betty's Brain and the group's 2003 paper (Leelawong and others, IAAI 2003); agora.io/en/pricing; Vietcombank's rate table for 26 Dec 2026 (US$1: 25,690 ₫ buying, 26,100 ₫ selling); Devpost's help pages on the submission form.

## Not checked

- **Nothing has run against Agora's servers.** The room's tests run with both SDKs replaced by stand-ins. AGORA-STATUS-TO-FILL
- **Nothing has run against Vercel or Vercel Blob** as of this note; the README's status table has today's state. `src/lib/server/store-blob.ts` is tested against an in-memory stand-in only, and adding a class session to the board has run on the local file store only; `scripts/check-blob.mts` is the first thing to run after connecting a store.
- No person has taught the goldfish by voice. Web Speech in headless Chrome with a fake microphone returns `no-speech` (two tries), so speech cannot be tested without a person and a microphone.
- No child, teacher or classroom has used the product. No Vietnamese speaker has read the interface or the children's sentences; a second model has.
- The labels of the test sets are a second model's, not a teacher's. The rival's answers on the 81 ideas taught right were not read for correctness.
- Speaking into either room. The messages for a class session that could not be added were seen with made-up server answers, not real failures.
- The board's downloaded file in Excel. In LibreOffice no cell of it became a formula.
- The "Send to a parent" button on a real phone, where it opens the phone's share sheet. In a browser without one it copies the message.
- The try-out has not been timed against its "40 seconds".
- A hydration warning seen once in the development overlay on the teach screen has not been reproduced or explained.

## Known limits

- `npm run verify` shows that a quoted sentence was said, not that it teaches the idea it is filed under. That judgement is the model's.
- The first set's re-read ran within minutes of the last rule being added to the listening text and may predate it; it has not been run again.
- The listening figures above were measured on 25 Dec. Two later changes to live listening have not been measured on the test sets, or on the five sentences of PLANT-1002: code taking a belief back, and a second reading when a new claim would replace a held belief but its words fit another idea clearly better (`filing.ts`).
- Because a live claim must quote a sentence just said, an earlier sentence the live listener missed is not credited late. The re-read before the quiz picks it up.
- When the live listener credits a repeat, the notebook line for that idea is reworded and moves to the bottom while the goldfish says it already has it. The meaning did not change in the sessions looked at. Telling a repeat from a denial is a rule over words (`repeats.ts`); where the words leave a doubt, a repeat gets the line for something new.
- The check on the notebook sentence compares words, so a sentence that puts the children's own words together in a new way still passes.
- Code takes a belief back only when the child denies it in nearly the same words (`takeback.ts`); what it misses is left to the re-read.
- The listening prompt still asks the model for a goldfish line. Code never uses it.
- One device per pupil: no pupil's screen shows who taught a wrong answer, but the room message sent to pupils' devices still contains those names.
- After the teacher takes a line off the board, an idea that another sentence also taught may show as not held until the re-read before the quiz. If that leaves the goldfish holding nothing, the quiz button stays off until someone teaches again. A removal cannot be undone.
- A session of fewer than 8 words is labelled "own words", so its comment says "in own words" too. A pupil with nothing right gets no count in the comment.
- On a phone the class board is long: 34 pupils make a long scroll.
- There are no accounts. Reading a class board needs its private link, but anyone who has a lesson's class code can send that board a paper under any name, with invented marks and words, and the latest paper under a name is the one shown. The server takes the questions and the lesson's sentences from the stored lesson and refuses a right or wrong mark without two quoted words, but it does not read a solo paper again. Adding a class session needs the teacher's key, and there the server reads the sentences itself.
- Anyone who can open the site can ask for an Agora pass to any room.
- A class session is read again when it is added to the board, and that reading can differ from the paper the class saw. It did not in the sessions run. The line on screen before the tap says the names and sentences "of the pupils who taught" will be sent; the tap sends every sentence still on the board with its speaker's name or roll number, so a pupil who had a turn and taught nothing is sent too, and not kept. Only the goldfish's last belief about an idea reaches the board: when a classmate corrects a wrong sentence, the pupil who said it is not there for that idea.
- Rows on the board are joined by name. Two pupils who type the same name show as one, with the later paper; class sessions on one lesson add up under each name; a name spelt two ways makes two rows.
- With several server instances the daily caps are approximate ([DEPLOY.md](DEPLOY.md)).

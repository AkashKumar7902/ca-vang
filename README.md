# Cá Vàng: the AI is the pupil

A goldfish just sat a Grade 4 science quiz. It got 3 out of 6. "But I wrote what you taught me!" it says. And it did. It had been told that clouds are smoke. Two more answers nobody had taught it.

**In this classroom, the AI is the pupil.** A child of 9 to 12 teaches today's lesson to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child.

**One teacher, 39 pupils. A minute to hear each child explain is 39 minutes.** A teacher cannot sit with all 39. The pupils can teach the goldfish instead, alone or together, and the teacher gets one board: which ideas were taught wrong, and in whose words.

![The goldfish's marked paper: 3/6 in red, and question 2 wrong "because you said" clouds are smoke](pitch/shots/03-paper.png)

*Taught in Vietnamese, in four sentences typed by us. Question 2 is wrong "because you said" clouds are smoke that rises and gathers. The bubble: "Oh no, 1 marked wrong. But I wrote what you taught me!"*

**Try it, no account, no microphone:** https://ca-vang.vercel.app. The button "Try it in 40 seconds" opens five ready-made sentences to tap, one of them wrong and one a demand for full marks. Then type a wrong sentence of your own about the lesson. It will believe you.

**Film (2:07):** FILM-ADDRESS-TO-FILL | **Pitch deck:** https://ca-vang.vercel.app/deck.pdf, or [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf) | **The trial that could prove it wrong:** [docs/PILOT.md](docs/PILOT.md)

![The child's sentences in chalk, the goldfish in its bowl, and its notebook](pitch/shots/02-teach.png)

*Four sentences in chalk, one of them wrong. The goldfish says the words back (in Vietnamese): "Oh! «then clouds are smoke that rises and gathers». Why is that?"*

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson. Here it is turned round: the child is the teacher, and the goldfish's paper gets the red pen. "Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend. Both pictures are from the running product.

## Run it

Node.js 22.12 or later. None of these commands needs a key.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run verify       # no network; ends "Passed: every kept claim quotes the transcript, every forgery was refused."
    npx vitest run       # 446 unit tests
    npm run dev          # http://localhost:3000

Without a key the first screen and the sample board (`/board/NUOC-1001?key=sample`) work. Live teaching does not: the goldfish says it cannot hear, and a button plays a recorded session. To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by typing or through the microphone, in Vietnamese or English, then send the goldfish to the quiz. It writes down only what it is told, mistakes included, and says the child's words back. Taught wrong, it answers wrong; never taught, it writes "I don't know. Nobody taught me this."; a demand for full marks earns nothing. "Forget what I said about the clouds" crosses the line out, and the paper shows it. Teach it again and it sits the quiz again; days later it has forgotten some and asks. After a child has taught alone, a card for a parent gives three questions to ask tonight, starting with what was taught wrong. |
| A teacher | A lesson from pasted text or a photo of the page, each idea beside the sentence it came from, to check. One board for the class: the ideas to teach again, how many pupils taught each one wrong, and what they said. **The goldfish gets the mark; the child gets a comment:** the number stands under "Cá Vàng's paper", beside a comment for each pupil to copy. |
| A class | One computer at the front, no pupil devices. The teacher taps the name, or the roll number, of the pupil who is speaking, and the words go up under it. The paper afterwards names who taught each right answer. One tap then shows the session on the teacher's board, tagged "just taught". |

**Does a wrong sentence shame its pupil in front of the class?** While the goldfish is taught, every sentence, a wrong one too, stands under its pupil's name or number in front of the class. The goldfish never says right or wrong then: its line and its face are the same for both. On the paper the mistake is the goldfish's, quoted from "a classmate". A teacher who wants no child exposed teaches the wrong sentence herself. That is also our suggested lesson for one of the 12 periods of AI education that every class has a year from 2026-27: the class teaches the goldfish something wrong and sees it answer wrong.

## Who decides a mark

1. **The model judges.** It claims that a sentence taught one of the lesson's key ideas, right or wrong, quoting the child. The listening model is given the lesson's key ideas so that it can judge; the goldfish's answers use only the child's words. Claude Haiku 5.5 listens while the child talks. Before the quiz Claude Opus 5.6 reads the whole session again, and that reading replaces the live one.
2. **Code refuses any mark whose quoted words the child did not say**: the quote must be a continuous run of words in something a child said. Code never gives a mark; it can only refuse one. It prints the paper, counts the marks, builds the board, and writes every line in the goldfish's bubble. The notebook sentence, which is also the quiz answer, is worded by the model and checked by code against the child's words.
3. **So the child's words stand beside every right or wrong mark**, where a teacher can disagree.

| What was measured | Result | On what |
|---|---|---|
| The hard cases: ideas taught wrong, and ideas nobody taught | All 14 taught wrong were marked wrong. None of the 85 never taught got credit. With the 81 taught right, 180 of 180. | 30 written transcripts, 14 of them used while the prompt was written; the reading before the quiz, Claude Opus 5.6 |
| The same transcripts, read by others | Claude Sonnet 5.6: 180 of 180. Claude Haiku 5.5: 179 of 180. One careful prompt to a chatbot, in place of all this: 0 of the 85 answered, 0 of the 14 corrected or softened, in three runs; its answers on the 81 taught right were not read. | **So this set is too easy to rank models, and its answer key was written by a model.** The rival: Claude Opus 5.6; `npx tsx scripts/rival.mts count`, no key |
| Sentences written blind: 40 wrong ideas, 16 right ones in a child's words, 16 that should earn nothing | Live listening: 67 of 72 at the first run. The reading before the quiz: 70 of 72. All 40 wrong ideas were written down and marked wrong, in both. | Written by an agent that had seen neither the prompt nor our test sentences; each sentence sent alone. After the misses were read and a rule changed, live listening got 71 and 70 of 72, which is no longer a fair figure. [evals/mistakes/README.md](evals/mistakes/README.md) |
| Live listening on whole transcripts | 82 to 84 of 84 in four runs; 90 to 93 of 96 in six | The two sets of the first row, Claude Haiku 5.5, every run with the prompt that ships. Each transcript went in one call, while in the app a session is heard in several. The first set was in use while the prompt was written, and the runs on the second were read before the wording was settled, so neither is an untouched test. |
| Model calls for one teach-back | about 2 US cents | measured tokens at list prices, before live listening gained a second reading for some sentences; not measured again |
| The quote rule, attacked | 8,592 of 8,592 forged quotes refused | `npm run verify`: no key, no model call. It tests the rule, not whether a mark is right |

**Could one prompt to a chatbot do this?** The careful reading, yes: row two. A classroom needs the rest, and that is what is built here: the checked quote beside every mark, a notebook that grows in front of the child, one computer for a class, and its board. The runs behind these figures, with their misses: [evals/README.md](evals/README.md).

## Who pays, and what the owner buys

The crowded public class is why a teacher would want it, and for that teacher it stays free. The buyer is a non-public school, where a class has about 22 pupils. What its owner buys is something to show parents every week about what their child explained, which a mark book does not give him: three questions for tonight, starting with what the child taught wrong, and a comment on each pupil for the teacher to copy and edit. The child's own words are on the marked paper and on the teacher's board. The three questions come when a child teaches alone; the one-computer class screen has no such card.

| In Ho Chi Minh City | How many | What it means for us |
|---|---|---|
| **The schools we would ask first** | 162 non-public schools, with 76,099 pupils in grades 1 to 9 (2025-26) | Classes average 20.9 pupils in primary and 23.9 in lower secondary. We would go to the owner or principal. |
| Then: foreign-language and informatics centres | 1,871 centres, not all of which teach children | A child would explain the reading or the grammar point in English. The goldfish marks whether the idea is right, not the pronunciation. |
| Free for a teacher's class: public schools | 96 in 100 of the city's 1.71 million pupils in grades 1 to 9 | Circular 85/2026 keeps a public school's enrichment teaching free to pupils. A free class of 35, three lessons a month, costs us about US$2 a month. |
| The second step, after the first ten schools, untested: a public school that wants it for every class | 110,000 ₫ a pupil a month | What the city lets a public school collect, with parents' agreement, for technology and digital-learning services; one that pays its own way may charge up to double. 25,000 ₫ is less than a quarter of it, but whether this tool could be paid for under it is not known. |

**One pupil, one month.** 25,000 ₫ in, billed to the school (about US$1). About 6,800 ₫ of model calls, an upper figure: if every pupil taught three times a week, at school or on a family phone, that is 13 teach-backs a month at about 2 US cents each. About 18,000 ₫ is left, before hosting, payment fees, support and any paid speech recognition.

**The aim for year one: 10 of the 162 schools.** An average one has about 470 pupils in grades 1 to 9 (76,099 ÷ 162). 4,700 × 25,000 ₫ = 117.5 million ₫ a month (about US$4,500); model calls at the upper figure take 31.8 million ₫, which leaves about 86 million ₫. A sum, not a forecast.

**How we would reach them.** Through teachers, who can meet it in the year's AI periods and in free public classes; then to the owner, with what parents see: the three questions for tonight.

## What happens to a child's words

What a child types goes as text to our server, and on to Anthropic's model to be read. With the microphone, the browser turns speech into text; in Chrome that sends the sound to Google. Our server gets only the text; we store no sound. A teacher's own lesson stores a name or a roll number with the marks, the quoted sentences and the goldfish's answers. The one-computer class screen recommends roll numbers; a pupil who teaches alone is asked for a name. Before any child's sentence is kept, the pilot writes the rule with the school: who can delete it, and after how long.

## Where it stands

The main limits, each said here. All of them: [docs/NOTES.md](docs/NOTES.md).

| What | Status |
|---|---|
| Runs today, by typing, in Vietnamese and English, on our machine | Teaching; the try-out; the marked paper; the parent's questions; the lesson maker from text or a photo; one screen for a whole class, and its session on the board; the class board, its comments and its file to download; the bowl that forgets. |
| The public address | https://ca-vang.vercel.app, on Vercel since 26 Dec 2026 ([docs/DEPLOY.md](docs/DEPLOY.md)). Signed out, plain requests for the first screen, the try-out, the sample class and its board, the lesson maker, the deck and `/api/health` were answered. On 26 Dec the model key was not yet set there, so the goldfish could not be taught there. Without the key, or past the day's budget for model calls, the goldfish says it cannot hear and the screen offers a recorded session. Saving a teacher's own lesson and its board has run on our machine, not yet there. |
| Users | No child, teacher, family or classroom has used it, and no class has agreed to a trial. Every sentence in the tests, the pictures and the film was typed by us or written by a model; the sample class of 34 is made up. A second model has read the Vietnamese; no Vietnamese speaker has. No person has timed the try-out against the "40 seconds" of its button; a script reached the marked paper in 22.7 seconds, once, before the last changes to listening. |
| Voice | It is made to be taught aloud, and no person has taught it by voice. Written for Chrome and Safari; Firefox has to type. With a machine voice the microphone path ran from the button to the marked paper in Vietnamese, often misheard; in English the machine voice got no text back ([evals/voice/README.md](evals/voice/README.md) has every word). |
| The room for online classes, where each child has a device | Written and unit-tested: voice over Agora RTC, words over Agora Signaling ([docs/AGORA.md](docs/AGORA.md)). It has not run against Agora's servers; without keys it links tabs of one browser and says so on screen. AGORA-STATUS-TO-FILL |
| Marks | No teacher has marked the same sessions: the test sentences are written, not recorded from children, and their answer keys are a model's. A wrong idea is sometimes filed under a neighbouring idea. A true sentence in loose words can be heard as wrong while the goldfish is taught; the reading before the quiz replaces that. A teacher cannot yet overrule a mark. |
| Buyers | We have asked no school, and no owner has seen the price. What it costs to win a school is not known. Some of the 162 are international schools that may not buy. Plans and payment are not built. The fee rule and the circular we know from newspaper reports, not their texts, and we have not checked how the two fit together or bind a non-public school. |
| Stored words | There are no accounts, so anyone with a lesson's class code can send its board a paper under any name, with invented words. Nothing yet deletes what is stored. |
| Learning | It claims no learning gain. Nobody has measured one. |

## Prior work, and who built it

Pupils teaching a computer pupil is a research idea more than twenty years old: in Vanderbilt's Betty's Brain they draw concept maps. What we add: ordinary typed or spoken Vietnamese, every mark tied by code to the child's sentence, and a class's papers on one board.

One person built it, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026, 23:37 IST; submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec.

## Third-party tools, resources and libraries

- **Models:** the Anthropic API through @anthropic-ai/sdk: Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the reading before the quiz, lesson making, the one-prompt rival). Claude Sonnet 5.6 was run for comparison.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter; Vercel for hosting and @vercel/blob for storage. In the browser: the Web Speech API, Web Audio, BroadcastChannel. For the online room: agora-rtc-sdk-ng, agora-rtm, agora-token.
- **To build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome; ffmpeg and ffprobe; espeak-ng (the machine voice of the microphone test); the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces and content:** Be Vietnam Pro and Patrick Hand, under the SIL Open Font License, from Google Fonts. The sample lessons are our own wording of standard school topics; the goldfish, the tab icon, the thumbnail and the film's quiet bed are made for this product. No third-party picture or recording is used.

## Sources

- 39 pupils: the average public primary class in Ho Chi Minh City is 38.8 (non-public 20.9; lower secondary 43.3 and 23.9). Ho Chi Minh City Statistics Office, Statistical Yearbook 2025, table 217; preliminary figures for 2025-26, the merged city. The 39 minutes are our sum, one minute each.
- Pupils and schools: the same yearbook, tables 213 and 208. "About 22 in a class" is 76,099 non-public pupils in 3,417 classes (table 209).
- 1,871 centres: Giáo dục Việt Nam, 17 Sep 2026; no date is given for the count.
- 110,000 ₫: the city council's resolution 18/2025/NQ-HĐND for 2025-26 (Tuổi Trẻ, 27 Jul 2025); for 2026-27 the city's decision 70/2026/QĐ-UBND (Thanh Niên, 25 Sep 2026; Tiền Phong).
- Circular 85/2026/TT-BGDĐT: Báo Lâm Đồng and VietnamPlus.
- 12 periods of AI education: Ministry of Education and Training, letter 5588/BGDĐT-GDPT, 19 Aug 2026.
- Trả bài đầu giờ: VOH and Tuổi Trẻ, September 2023, on the oral check at the start of class. "Many remember" is our impression, not a survey.
- Betty's Brain: Leelawong and others, IAAI 2003.
- US$1 as 26,000 ₫: between Vietcombank's rates of 26 Dec 2026 (25,690 ₫ buying, 26,100 ₫ selling).

Every known limit, what was checked and how, the page numbers and our sums: [docs/NOTES.md](docs/NOTES.md). More: [how it works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the Agora room](docs/AGORA.md)

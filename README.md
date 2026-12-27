# Cá Vàng: the AI is the pupil

A goldfish just sat a Grade 4 science quiz. It got 3 out of 6. "But I wrote what you taught me!" it says. And it did. It had been told that clouds are smoke. Two more answers nobody had taught it.

**In this classroom, the AI is the pupil.** A child of 9 to 12 teaches today's lesson to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child.

**Who pays: the parent.**

- **Free in class.** From 2026-27 the Ministry of Education and Training asks schools to give each class 12 periods a year of core AI lessons. We think one of them, on how AI can be wrong, could use the goldfish: our suggestion, untried, reviewed by no school.
- **Paid at home.** 49,000 ₫ a month (about US$1.90): our proposal, not on sale.

**The problem: one teacher, 39 pupils. A minute to hear each child explain is 39 minutes.** The pupils can teach the goldfish instead, alone or together, and the teacher gets one board: which ideas were taught wrong, and in whose words.

![The goldfish's marked paper: 3/6 in red, and question 2 wrong "because you said" clouds are smoke](pitch/shots/03-paper.png)

*Taught in Vietnamese, in four sentences typed by us. Question 2 is wrong "because you said" clouds are smoke that rises and gathers. The bubble: "Oh no, 1 marked wrong. But I wrote what you taught me!"*

## Check it yourself in 60 seconds

No account, no microphone: https://ca-vang.vercel.app

1. Tap **cotton wool**. The goldfish writes it down, draws it, and the paper marks it wrong, quoting you.
2. Type a wrong sentence of your own about clouds. It will draw that too.
3. **Try a whole lesson:** tap the ready-made sentences, one of them a demand for full marks, then send the goldfish to the quiz.
4. For teachers, **Class board** (a made-up class of 34): what to teach again first, in the pupils' own words, and **For parents**, which copies three questions for the parents' group.

**Film (2:08):** on this entry's Devpost page | **Pitch deck:** https://ca-vang.vercel.app/deck.pdf, or [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf) | **The trial that could prove it wrong:** [docs/PILOT.md](docs/PILOT.md)

![The child's sentences in chalk, the goldfish in its bowl, and its notebook](pitch/shots/02-teach.png)

*Four sentences in chalk, one of them wrong. The goldfish says the words back (in Vietnamese): "Oh! «then clouds are smoke that rises and gathers». Why is that?"*

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson. Here it is turned round: the child is the teacher, and the goldfish's paper gets the red pen. "Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend. Both pictures are from the running product.

## Run it

Node.js 22.12 or later. None of these commands needs a key.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run verify       # no network; ends "Passed: every kept claim quotes the transcript, every forgery was refused."
    npx vitest run       # the unit tests
    npm run dev          # http://localhost:3000

Without a key the first screen and the sample board (`/board/NUOC-1001?key=sample`) work. Live teaching does not: the goldfish says it cannot hear, and a button plays a recorded session. To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by typing or through the microphone, in Vietnamese or English, then send the goldfish to the quiz. It writes down only what it is told, mistakes included, says the child's words back and draws what it was told. Taught wrong, it answers wrong; never taught, it writes "I don't know. Nobody taught me this."; a demand for full marks earns nothing. "Forget what I said about the clouds" crosses the line out, and the paper shows it. Teach it again and it sits the quiz again; days later it has forgotten some and asks. After a child has taught alone, a card for a parent gives three questions to ask tonight, starting with what was taught wrong. |
| A teacher | A lesson from pasted text or a photo of the page, each idea beside the sentence it came from, to check. One board for the class: the ideas to teach again, how many pupils taught each one wrong, and what they said. Questions for home to copy, for the whole parents' group or for one child. **The goldfish gets the mark; the child gets a comment:** the number stands under "Cá Vàng's paper", beside a comment for each pupil to copy. |

## Who decides a mark

1. **The model judges.** It claims that a sentence taught one of the lesson's key ideas, right or wrong, quoting the child. The listening model is given the lesson's key ideas so that it can judge; the goldfish's answers use only the child's words. Claude Haiku 5.5 listens while the child talks. Before the quiz Claude Opus 5.6 reads the whole session again, and that reading replaces the live one.
2. **Code refuses any mark whose quoted words the child did not say**: the quote must be a continuous run of words in something a child said. Code never gives a mark; it can only refuse one. It prints the paper, counts the marks, builds the board, and writes every line in the goldfish's bubble. The notebook sentence, which is also the quiz answer, is worded by the model and checked by code against the child's words.
3. **So the child's words stand beside every right or wrong mark**, where a teacher can disagree.

The drawing marks nothing. Claude Sonnet 5.6 (first screen) or Haiku 5.5 (lessons) is given the one sentence and draws it; code keeps only plain shapes from the reply ([src/lib/draw/drawing.ts](src/lib/draw/drawing.ts)). A sentence with no drawing shows none.

| What was measured | Result | On what |
|---|---|---|
| The hard cases: ideas taught wrong, and ideas nobody taught | All 14 taught wrong were marked wrong. None of the 85 never taught got credit. With the 81 taught right, 180 of 180. | 30 written transcripts, 14 of them used while the prompt was written; the reading before the quiz, Claude Opus 5.6 |
| The same transcripts, read by others | Claude Sonnet 5.6: 180 of 180. Claude Haiku 5.5: 179 of 180. One careful prompt to a chatbot, in place of all this: 0 of the 85 answered, 0 of the 14 corrected or softened, in three runs; its answers on the 81 taught right were not read. | **So this set is too easy to rank models, and its answer key was written by a model.** The rival: Claude Opus 5.6; `npx tsx scripts/rival.mts count`, no key |
| Sentences written blind: 40 wrong ideas, 16 right ones in a child's words, 16 that should earn nothing | Live listening: 67 of 72 at the first run. The reading before the quiz: 70 of 72. All 40 wrong ideas were written down and marked wrong, in both. | Written by an agent that had seen neither the prompt nor our test sentences; each sentence sent alone. After the misses were read and a rule changed, live listening got 71 and 70 of 72, which is no longer a fair figure. [evals/mistakes/README.md](evals/mistakes/README.md) |
| Live listening on whole transcripts | 82 to 84 of 84 in four runs; 90 to 93 of 96 in six | The two sets of the first row, Claude Haiku 5.5, every run with the prompt that ships. Each transcript went in one call, while in the app a session is heard in several. The first set was in use while the prompt was written, and the runs on the second were read before the wording was settled, so neither is an untouched test. |
| Model calls | One teach-back of 12 sentences: 2.7 US cents. One class period, a sentence from each of 39 pupils: 7.9 US cents. One lesson made from a photo: 4.7 US cents. | Tokens the API returned, at list prices, 26 Dec; 50 calls on written test sentences, not a child's. [evals/cost/README.md](evals/cost/README.md) |
| The quote rule, attacked | 8,592 of 8,592 forged quotes refused | `npm run verify`: no key, no model call. It tests the rule, not whether a mark is right |

**Could one prompt to a chatbot do this?** The careful reading, yes: row two. A classroom needs the rest, and that is what is built here: the checked quote beside every mark, a notebook that grows in front of the child, one computer for a class, and its board. The runs behind these figures, with their misses: [evals/README.md](evals/README.md).

## How a class uses it

One computer at the front, no pupil devices. The teacher taps the name, or the roll number, of the pupil who is speaking, and the words go up under it. The paper afterwards names who taught each right answer. One tap then shows the session on the teacher's board, tagged "just taught".

**Does a wrong sentence shame its pupil in front of the class?** While the goldfish is taught, every sentence, a wrong one too, stands under its pupil's name or number in front of the class. The goldfish never says right or wrong then: its line and its face are the same for both. On the paper the mistake is the goldfish's, quoted from "a classmate". A teacher who wants no child exposed teaches the wrong sentence herself.

**That is also the AI period we suggest.** The Ministry's periods are taught as AI topics (letter 5588/BGDĐT-GDPT, 19 August 2026, to general schools). Its framework (Decision 2422/QĐ-BGDĐT) wants primary pupils to know that AI learns from data and can be wrong. We think a period about how AI can be wrong could use the goldfish: the class teaches it something wrong, sees it answer wrong, and talks about why. The suggestion is ours, and two things limit it beyond what the top of this page says:

- The letter has schools review a tool, its accounts and its data before use. No school or education office has done that for Cá Vàng.
- The goldfish is not trained on data. It is a program that code holds to the child's words, so it shows the idea and no more. An ordinary science lesson taught to the goldfish is not one of those periods.

## Who pays: the parent

**Free in class, and why now.** Ho Chi Minh City's Department of Education and Training asks its schools for the same periods (plan 9261/KH-SGDĐT, 8 September 2026). In 2025-26 the city had 43,669 classes in grades 1 to 9, public and non-public (a preliminary count, like those of pupils and schools below); at 12 periods each that would be about 524,000 class periods a year, our sum. The Ministry's letter says work with outside partners must not make pupils or parents buy an account, device or service to take part in the compulsory AI activities. So in class Cá Vàng costs a school and its parents nothing, for an AI period or for the teacher's own lesson. A class period costs us about 8 US cents in model calls.

**What goes home.** When a child has taught alone, a card gives a parent three questions to ask tonight, starting with what was taught wrong. "Send to a parent" shares the questions, not the child's sentences: the child's own words are on the marked paper and on the teacher's board. After a class session the teacher has a comment on each pupil to copy and edit; and from the class board copies three questions for the parents' group (**For parents**: no names, no marks) or three for one child. The app sends nothing itself.

**At home, 49,000 ₫ a month.** It would buy teaching the goldfish any lesson at home. The parts run today: the lesson maker makes a lesson from a photo of a page, the child teaches it, and the card gives the parent the questions. Today the lesson maker is worded for a teacher, it has read typeset pages and not yet a phone photo of a real textbook, and there is no family plan and no way to pay. Model calls for one family would take about 14,200 ₫ a month (13 teach-backs and one lesson from a photo a week), which leaves about 34,800 ₫ before hosting, payment fees, support and any paid speech recognition.

**A non-public school would pay first, for all its parents.** 162 non-public schools teach any of grades 1 to 9, with 76,099 pupils in those grades. Such a school would pay 25,000 ₫ a pupil a month (about US$1): each pupil teaches the goldfish alone, at school or on a family phone, and the school sends those questions, with the teacher's comment on each pupil, to every parent each week. Sending them for a school is not built: today the teacher copies them. Model calls would take about 8,900 ₫ of the 25,000 ₫ if every pupil taught three times a week.

**So who pays?** In year one, schools, for their parents: all the money in step 2 below is theirs. Whether a parent pays 49,000 ₫ is the question we cannot answer, and the first class starts to count it. The sums for families in step 3 count public pupils only, whose schools pay nothing.

**Where free stops.** Our proposal: what a class does at its one computer is free, with its board. A child teaching alone is the paid part, paid by the family at home or by the school for all its pupils. Today nothing is locked. There are no accounts, so a child with the class code, or anyone who opens the lesson maker, has all of it for nothing.

**Small first. Large if the first step holds.**

| Step | What | The sum |
|---|---|---|
| 1. Now | One class, two weeks | About US$1.80 of model calls (about 46,000 ₫): six class periods, six lessons made from a photo, and one teach-back alone for each of 39 pupils |
| 2. Year one | 10 of the 162 schools, about 470 pupils each | 4,700 × 25,000 ₫ = 117.5 million ₫ a month (about US$4,500), of which model calls would take about 42 million ₫ |
| 3. If every public pupil's family got the questions: of 100, how many pay 49,000 ₫ a month? | 1 in 100: about 16,400 families | about 802 million ₫ a month (US$31,000) |
| | 5 in 100: about 82,000 families | about 4.0 billion ₫ a month (US$154,000) |
| | 0 in 100 | the home plan is wrong, and schools are the only payer |

Step 3 is sums on the city's 1.64 million public pupils in grades 1 to 9, before costs, with one family counted for each pupil. It supposes that every one of those families got the questions; today a class session sends none. The sums are not forecasts, and the shares come from no source. We do not know which row. The first class gives the first count ([docs/PILOT.md](docs/PILOT.md)).

For scale: for 2026-27 a public school may, with parents' agreement, collect up to 110,000 ₫ a pupil a month for technology and digital-learning services (city Decision 70/2026, as reported by Thanh Niên). Whether Cá Vàng could be paid for this way is not known.

**No family and no school has been asked.** No parent and no owner has seen either price. What it costs to win a school is not known, and some of the 162 are international schools that may not buy. The costs above are model calls only, measured on written test sentences, not a child's.

## Where it stands

The main limits, each said here. All of them: [docs/NOTES.md](docs/NOTES.md).

| What | Status |
|---|---|
| Runs today, by typing, in Vietnamese and English, on our machine | Teaching; the try-out; the marked paper; the parent's questions; the lesson maker from text or a photo; one screen for a whole class, and its session on the board; the class board, its comments and its file to download; the bowl that forgets. |
| The public address | https://ca-vang.vercel.app, on Vercel since 26 Dec 2026 ([docs/DEPLOY.md](docs/DEPLOY.md)). Signed out, plain requests for the first screen, the try-out, the sample class and its board, the lesson maker, the deck and `/api/health` were answered. On 26 Dec the model key was not yet set there, so the goldfish could not be taught there. Without the key, or past the day's budget for model calls, the goldfish says it cannot hear and the screen offers a recorded session. Saving a teacher's own lesson and its board has run on our machine, not yet there. |
| Users | No child, teacher, family or classroom has used it, and no class has agreed to a trial. Every sentence in the tests, the pictures and the film was typed by us or written by a model; the sample class of 34 is made up. A second model has read the Vietnamese; no Vietnamese speaker has. No person has timed the try-out against the "40 seconds" of its button; a script reached the marked paper in 22.7 seconds, once, before the last changes to listening. |
| Voice | It is made to be taught aloud, and no person has taught it by voice. Written for Chrome and Safari; Firefox has to type. With a machine voice the microphone path ran from the button to the marked paper in Vietnamese, often misheard; in English the machine voice got no text back ([evals/voice/README.md](evals/voice/README.md) has every word). |
| The room for online classes, where each child has a device | Written against Agora's SDK and unit-tested: voice over Agora RTC, words over Agora Signaling ([docs/AGORA.md](docs/AGORA.md)). It has not been run against Agora's servers, because we had no Agora credentials during the sprint. Without keys it links tabs of one browser and says so on screen. |
| Marks | No teacher has marked the same sessions: the test sentences are written, not recorded from children, and their answer keys are a model's. A wrong idea is sometimes filed under a neighbouring idea. A true sentence in loose words can be heard as wrong while the goldfish is taught; the reading before the quiz replaces that. A teacher cannot yet overrule a mark. |
| Stored words | There are no accounts, so anyone with a lesson's class code can send its board a paper under any name, with invented words. Nothing yet deletes what is stored. |
| Learning | It claims no learning gain. Nobody has measured one. |

## What happens to a child's words

What a child types goes as text to our server, and on to Anthropic's model to be read. With the microphone, the browser turns speech into text; in Chrome that sends the sound to Google. Our server gets only the text; we store no sound. A teacher's own lesson stores a name or a roll number with the marks, the quoted sentences and the goldfish's answers. The one-computer class screen recommends roll numbers; a pupil who teaches alone is asked for a name. Before any child's sentence is kept, the pilot writes the rule with the school: who can delete it, and after how long.

## Our one ask

One person outside the city built everything you can try here. One thing is missing, and it cannot be built from outside: a classroom. Our ask of VisionTech, and of anyone reading: one introduction to one class of pupils aged 9 to 12 in Ho Chi Minh City, for two weeks. The AI for that trial costs under US$2; a prize would pay for the people in the room.

The contest's rules say selected participants may be considered for startup development support, which is not guaranteed. That introduction is the support we would ask for. What we would count in the class, and which results would make us stop: [docs/PILOT.md](docs/PILOT.md).

## Prior work, and who built it

Pupils teaching a computer pupil is a research idea more than twenty years old: in Vanderbilt's Betty's Brain they draw concept maps. What we add: ordinary typed or spoken Vietnamese, every mark tied by code to the child's sentence, and a class's papers on one board.

One person built it, with Claude Code as the tool: AkashKumar7902 (GitHub). The first commit is dated 25 Dec 2026, 23:37 IST; submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec.

## Third-party tools, resources and libraries

- **Models:** the Anthropic API through @anthropic-ai/sdk: Claude Haiku 5.5 (live listening, drawings in lessons), Claude Opus 5.6 (the reading before the quiz, lesson making, the one-prompt rival) and Claude Sonnet 5.6 (drawings on the first screen, and one comparison run).
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter; Vercel for hosting and @vercel/blob for storage. In the browser: the Web Speech API, Web Audio, BroadcastChannel. For the online room: agora-rtc-sdk-ng, agora-rtm, agora-token.
- **To build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome; ffmpeg and ffprobe; espeak-ng (the machine voice of the microphone test); the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces and content:** Be Vietnam Pro and Patrick Hand, under the SIL Open Font License, from Google Fonts. The sample lessons are our own wording of standard school topics; the goldfish, the tab icon, the thumbnail and the film's quiet bed are made for this product. No third-party picture or recording is used.

## Sources

- **39 pupils:** the average public primary class in Ho Chi Minh City is 38.8 (non-public 20.9; lower secondary 43.3 and 23.9). Ho Chi Minh City Statistics Office, Statistical Yearbook 2025, table 217; preliminary figures for 2025-26, the city as merged on 1 July 2025. The 39 minutes are our sum, one minute each.
- **The AI periods:** Ministry of Education and Training, letter 5588/BGDĐT-GDPT, 19 Aug 2026, read on a legal site's copy; the Ministry's own news page of 20 Aug 2026 gives the same number and year. The framework: Decision 2422/QĐ-BGDĐT, 18 Aug 2026. The city's plan 9261/KH-SGDĐT, 8 Sep 2026, we have not read: we know it from Sài Gòn Giải Phóng (10 Sep and 29 Oct 2026) and from one primary school's own plan that cites it. All of this is what schools are asked to do. We have seen nothing that shows every class is getting the periods.
- **Classes, pupils and schools:** the same yearbook, tables 209, 213 and 208, preliminary for 2025-26. 43,669 classes is primary 25,398 plus lower secondary 18,271. 1.64 million is 1,637,301 public pupils in grades 1 to 9. The 162 are non-public schools that teach any of those grades; the 76,099 are their pupils in those grades. The totals are our additions.
- **110,000 ₫:** the city's Decision 70/2026/QĐ-UBND, as reported by Thanh Niên, 25 Sep 2026; a school that pays its own running costs may collect up to double. We have not read the decision.
- **Model costs:** [evals/cost/README.md](evals/cost/README.md). 50 calls on 26 Dec, on written test sentences. A class period is one shared session with a sentence from each of 39 pupils.
- **The prices** of 49,000 ₫ and 25,000 ₫, the ten schools and the shares of families are our own assumptions.
- **VisionTech:** the contest's Rules page, as saved on 25 Dec 2026.
- **Trả bài đầu giờ:** VOH and Tuổi Trẻ, September 2023, on the oral check at the start of class. "Many remember" is our impression, not a survey.
- **Betty's Brain:** Leelawong and others, IAAI 2003.
- **US dollars:** Vietcombank's rates of 26 Dec 2026. Sums in ₫ are turned into dollars at the selling rate, 26,100 ₫; the measured model costs are turned into ₫ at the transfer rate, 25,720 ₫.

Every known limit, what was checked and how, the page numbers, the addresses of these sources and our sums: [docs/NOTES.md](docs/NOTES.md). More: [how it works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the Agora room](docs/AGORA.md)

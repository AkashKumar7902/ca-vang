# Cá Vàng: the AI is the pupil

A goldfish just sat a Grade 4 science quiz. It got 3 out of 6. "But I wrote what you taught me!" it says. And it did: it had been told that clouds are smoke, and two answers it was never taught.

**In this classroom, the AI is the pupil.** One teacher, a whole class: who hears each child explain the lesson? Here a child of 9 to 12 teaches today's lesson to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child.

![The goldfish's marked paper: 3/6 in red, and question 2 wrong "because you said" clouds are smoke](pitch/shots/03-paper.png)

*Taught in Vietnamese, in four sentences typed by us. Question 2 is wrong "because you said" clouds are smoke that rises and gathers. The bubble: "Oh no, 1 marked wrong. But I wrote what you taught me!"*

**Which part is the AI?** A model is the goldfish's ears and notebook: it reads each sentence and writes down what was taught. Code keeps a notebook sentence only if the words that carry its meaning were said by a child (a dialect twin or another ending of a word may pass), then prints the paper from that notebook with no model call. Never taught, it writes "I don't know. Nobody taught me this." A teacher sees the same for the class: which ideas were taught wrong, in whose words.

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson to the class. Here it is turned round: the child is the teacher, and the goldfish's paper gets the red pen. And where a chatbot can answer for the child (95.9% of Vietnamese 15-year-olds have used one for schoolwork), this goldfish knows only what the child tells it.

**Try it, no account, no microphone:** LIVE-ADDRESS-TO-FILL. The button "Try it in 40 seconds" opens five ready-made sentences to tap, one of them wrong and one a demand for full marks. A script reached the marked paper in about 23 seconds; no person has been timed.

**Film (2:15):** FILM-ADDRESS-TO-FILL | **Pitch deck:** [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf) | **The trial that could prove it wrong:** [docs/PILOT.md](docs/PILOT.md)

![The child's sentences in chalk, the goldfish in its bowl, and its notebook](pitch/shots/02-teach.png)

*Four sentences in chalk, one of them wrong. The goldfish says the words back (in Vietnamese): "Oh! «then clouds are smoke that rises and gathers». Why is that?"*

"Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend. Both pictures are from the running product.

## Run it

Node.js 22.12 or later. None of these commands needs a key.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run verify       # no network; ends "Passed: every kept claim quotes the transcript, every forgery was refused."
    npx vitest run       # 375 unit tests
    npm run dev          # http://localhost:3000

Without a key the first screen and the sample board (`/board/NUOC-1001?key=sample`) work. Live teaching does not: the goldfish says it cannot hear, and a button plays a recorded session. To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by typing or by voice, in Vietnamese or English, then send the goldfish to the quiz. If the microphone caught no words, the board says so. A line the goldfish crossed out before the quiz is shown on the paper. Teach it again and it sits the quiz again; days later it has forgotten some and asks. A parent gets three questions to ask tonight, starting with what went wrong. |
| A teacher | A lesson from pasted text or a photo of the page, each idea beside the sentence it came from, to check. One board for the class. **The goldfish gets the mark; the child gets a comment:** the number stands under "Cá Vàng's paper", beside a comment for each pupil to copy. |
| A class | One computer at the front, no pupil devices. The teacher taps the name, or the roll number, of the pupil who is speaking, and the words go up under it. So while the goldfish is taught, a wrong sentence stands under its pupil's name on the class screen; the paper afterwards names who taught each right answer and says only "a classmate" for a wrong one. One tap then shows the session on the teacher's board, tagged "just taught". |

## What happens to a child's words

What a child types goes as text to our server, and on to Anthropic's model to be read. With the microphone, the browser turns speech into text; in Chrome that sends the sound to Google. Our server gets only the text; we store no sound. A teacher's own lesson stores a name or a roll number with the marks, the quoted sentences and the goldfish's answers. The one-computer class screen recommends roll numbers; a pupil who teaches alone is asked for a name. Who can delete these, and how long they are kept, is not decided: it is the first rule the pilot has to write.

## Who can pay

| In Ho Chi Minh City | How many | What we know |
|---|---|---|
| Non-public schools: the pupils a sale can reach now | 76,099 pupils in grades 1 to 9, in 162 schools (2025-26) | Classes average 20.9 pupils in primary and 23.9 in lower secondary, small enough for every child to have a turn at one computer. We expect the owner or principal to decide, and have asked none; the 162 include international schools, which may not be buyers. |
| Foreign-language and informatics centres: the less certain buyer | 1,871 centres | Not all teach children, and the goldfish marks whether the idea is right, not the pronunciation. In a centre the child would explain the reading or the grammar point in English. |
| Public schools: the scale beyond | 96 in 100 of the city's 1.71 million pupils in grades 1 to 9 | We charge nothing today: Circular 85/2026 keeps a public school's enrichment teaching free to pupils. The city lets a public school collect, with parents' agreement, up to 110,000 ₫ a pupil a month for technology and digital-learning services; 25,000 ₫ is less than a quarter of that. Whether this tool could be paid for under it is not known: we have asked no school, have read newspaper reports and not the resolution, and have not checked the circular against that fee. |

**One pupil, one month.** 25,000 ₫ in, billed to the school (about US$1). About 6,800 ₫ of model calls: three teach-backs a week are 13 a month, at about 2 US cents each. About 18,000 ₫ is left, before hosting, payment fees and support, and only while the browser's free speech recognition is used: a paid one would lower it, and we have not priced one.

**The aim for year one: 10 of the 162 schools.** An average one has about 470 pupils in grades 1 to 9 (76,099 ÷ 162). 4,700 × 25,000 ₫ = 117.5 million ₫ a month (about US$4,500); model calls take 4,700 × 6,760 ₫ = 31.8 million ₫, which leaves about 86 million ₫. A sum, not a forecast.

**How they are reached, as planned.** The 12 periods of AI education a year that every class has from 2026-27, and free public classes (about US$2 a month to us for a class of 35), bring teachers to it. To an owner we would show what parents see: the three questions for tonight. A family may pay 49,000 ₫ a month for the goldfish at home, and never has to.

**Not known:** what it costs to win a school; the pilot is how it gets known. No buyer has seen these prices.

## How the marks are made, and who decides what

**Every right or wrong mark carries the child's own words, and code refuses any mark whose quoted words are not a continuous run of words the child said.** Check it on any paper.

**Who decides what.** The model claims that a sentence taught one of the lesson's key ideas, right or wrong, quoting the child. Before the quiz a stronger model reads the whole session again (the **re-read**), and its reading replaces the live one. So whether a kept sentence is right or wrong is the model's judgement; the first two rows below measure it. Code never gives a mark; it can only refuse one. It prints the paper, counts the marks, builds the board, and writes every line in the goldfish's bubble; the notebook sentence, which is also its quiz answer, is worded by the model and checked by code (above). So the child's words stand beside the mark, where a teacher can disagree.

| What | Result | On what |
|---|---|---|
| The re-read marks a key idea as the answer key does | 180 of 180: all 14 ideas taught wrong, none of the 85 never taught, all 81 taught right | 30 written transcripts, 14 of them used while the prompt was written; Claude Opus 5.6 |
| The live listening model | 90, 91 and 92 of 96 in three runs | the held-out set: the 16 transcripts written after the marking rules were last changed, each sent whole in one call (in the app a session is heard in several); Claude Haiku 5.5 |
| One prompt to a chatbot, in place of all this | Answered 0 of the 85 ideas nobody taught; corrected or softened 0 of the 14 wrong teachings; the same in three runs, and the same counts as our re-read | the same 30 transcripts, Claude Opus 5.6; `npx tsx scripts/rival.mts count`, no key |
| Model calls for one teach-back | about 2 US cents | measured tokens at list prices |
| An attempt to get round the quote rule | 8,592 of 8,592 forged quotes refused | `npm run verify`: no key, no model call. It tests the rule, not whether a mark is right |

**Could one prompt to a chatbot do this?** The careful reading, yes. We ran the rival a sceptic would name and published the result whatever it said: one careful prompt was as restrained as our re-read (row three). A classroom needs the rest, and that is what is built here: the checked quote beside every mark, a notebook that grows in front of the child, one computer for a class, and its board.

The transcripts are written, not recorded from children, and a second model wrote the answer key without seeing the first model's output; a teacher's marks are the next test. Every run, with its misses: [evals/README.md](evals/README.md).

## Where it stands

| What | Status |
|---|---|
| Teaching by typing in Vietnamese and English; the try-out; the marked paper; the parent's questions; the lesson maker from text or a photo; the class board, its comments and its file to download; the bowl that forgets | Runs today |
| One screen, whole class, and its session on the class board | Runs today by typing at the front computer. |
| Teaching by voice | Written, for Chrome and Safari; Firefox has to type. The microphone path has run from the button to the marked paper in Vietnamese with a machine voice, which was often misheard ([evals/voice/README.md](evals/voice/README.md) has every word). No person has taught it by voice. How well it hears a ten-year-old is the first thing the pilot measures. |
| A room for online classes where each child has a device | Written and unit-tested: voice over Agora RTC, words over Agora Signaling ([docs/AGORA.md](docs/AGORA.md)). It has not run against Agora's servers; without keys it links tabs of one browser and says so on screen. AGORA-STATUS-TO-FILL |
| The public address | Written to deploy on Vercel ([docs/DEPLOY.md](docs/DEPLOY.md)). DEPLOY-STATUS-TO-FILL |
| A classroom | No child, teacher, family or classroom has used it. It claims no learning gain. |
| A teacher overruling a mark; accounts (anyone with a lesson's class code can send its board a paper under any name, with invented words); a way to delete what is stored; plans and payment | Not built |

## Prior work, and who built it

Pupils teaching a computer pupil is a research idea more than twenty years old: in Vanderbilt's Betty's Brain they draw concept maps. What we add: ordinary typed or spoken Vietnamese, every mark tied by code to the child's sentence, and a class's papers on one board.

One person built it, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026, 23:37 IST; submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec.

## Third-party tools, resources and libraries

- **Models:** the Anthropic API through @anthropic-ai/sdk: Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the re-read, lesson making, the one-prompt rival). Claude Sonnet 5.6 was run for comparison.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter; @vercel/blob for storage when deployed. In the browser: the Web Speech API, Web Audio, BroadcastChannel. For the online room: agora-rtc-sdk-ng, agora-rtm, agora-token.
- **To build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome; ffmpeg and ffprobe; espeak-ng (the machine voice of the microphone test); the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces and content:** Be Vietnam Pro and Patrick Hand, under the SIL Open Font License, from Google Fonts. The sample lessons are our own wording of standard school topics; the sample class of 34 pupils is made up and labelled so; the goldfish, the tab icon, the thumbnail and the film's quiet bed are made for this product.

## Sources

- The oral check: VOH and Tuổi Trẻ, September 2023. "Many remember" is our impression, not a survey.
- 95.9%: OECD PISA 2025, as reported by Thanh Niên, 10 Sep 2026.
- Pupils, schools, class sizes: Ho Chi Minh City Statistics Office, Statistical Yearbook 2025; preliminary figures for 2025-26, the merged city. 1,871 centres: Giáo dục Việt Nam, 17 Sep 2026.
- 110,000 ₫: the city council's resolution 18/2025/NQ-HĐND (Tuổi Trẻ, 27 Jul 2025); for 2026-27 the city's decision 70/2026/QĐ-UBND (Thanh Niên, 25 Sep 2026; Tiền Phong). A public school that pays its own way may charge up to double. Circular 85/2026/TT-BGDĐT: Báo Lâm Đồng and VietnamPlus. We have read none of these texts, nor checked how either binds non-public schools.
- 12 periods of AI education: Ministry of Education and Training, letter 5588/BGDĐT-GDPT, 19 Aug 2026.
- Betty's Brain: Leelawong and others, IAAI 2003.
- US$1 as 26,000 ₫: between Vietcombank's rates of 26 Dec 2026 (25,690 ₫ buying, 26,100 ₫ selling).

Every known limit, the page numbers and our sums: [docs/NOTES.md](docs/NOTES.md). More: [how it works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the Agora room](docs/AGORA.md)

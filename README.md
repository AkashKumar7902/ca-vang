# Cá Vàng: the AI is the pupil

**In this classroom, the AI is the pupil.** A child of 9 to 12 teaches today's lesson to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child.

![The goldfish's marked paper: one answer wrong "because you said" clouds are smoke, and two answers "never taught"](pitch/shots/04-paper-rows.png)

*Taught in Vietnamese. Question 2, "What are clouds made of?", is marked wrong "because you said" clouds are smoke that rises and gathers. Questions 5 and 6: "I don't know. Nobody taught me this."*

Taught wrong, it answers wrong, and the red pen quotes the words that caused it. When the paper comes back the goldfish says: "But I wrote what you taught me!" And it did. Asked about something nobody taught it, it writes "I don't know. Nobody taught me this." That scores no mark, and it shows what nobody has taught yet. A teacher sees the same for the whole class: which ideas were taught wrong, and in whose words.

While it is taught, the goldfish says the child's own words back and asks for more: "“clouds are smoke”. That's in my notebook now! And then?" No model writes a word of that. Code does, from what the child just said.

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson in front of the class. Here it is turned round. The child is the teacher, and the goldfish's paper gets the red pen. The goldfish failed, not the child.

95.9% of Vietnamese 15-year-olds have used an AI chatbot for schoolwork. A chatbot can answer for the child. This goldfish cannot: it knows only what the child tells it.

**Try it in 40 seconds, no account, no microphone:** LIVE-ADDRESS-TO-FILL. Tap the five ready-made sentences (two right, one wrong, one that demands full marks, and one off the subject), then send the goldfish to the quiz.

**Film:** FILM-ADDRESS-TO-FILL | **Pitch deck:** [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf) | **The trial that could prove it wrong:** [docs/PILOT.md](docs/PILOT.md)

![The child's sentences in chalk; the goldfish saying the child's words back; its notebook holding only what it was told, including that clouds are smoke](pitch/shots/02-teach.png)

*Four sentences in chalk, one of them wrong. In the bubble: "Oh! «clouds are smoke that rises and gathers». Why is that?"*

"Cá vàng" is goldfish. "Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend. Both pictures are captured from the running product.

## Run it

Node.js 22.12 or later (22 or 24). None of these commands needs a key.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run verify       # no network; ends "Passed: every kept claim quotes the transcript, every forgery was refused."
    npx vitest run       # unit tests
    npm run dev          # http://localhost:3000

Without a key the first screen and the sample class board (`/board/NUOC-1001?key=sample`) work. Live teaching does not: the goldfish says it cannot hear, and a button plays a recorded session. To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by typing or by voice, in Vietnamese or English, then send the goldfish to the quiz. Teach it again and it sits the quiz again. Days later it has forgotten some of the lesson and asks to be taught again. |
| A parent | Three questions to ask tonight, starting with what the goldfish got wrong or was never taught. One tap on "Send to a parent" passes them on. |
| A teacher | A lesson from pasted text or a photo of the page, each idea shown beside the sentence it came from for the teacher to check. One board for the class: which idea to teach again, how many pupils taught it wrong, and what they said. **The goldfish gets the mark; the child gets a comment:** one for each pupil to copy, put together by code from the marked paper. |
| A class | One screen, whole class ("Một máy, cả lớp"): one computer at the front and no pupil devices. The teacher taps the name of the pupil who is speaking. The marked paper names who taught each right answer and says "a classmate" for a wrong one. Then one tap, "Add to the class board", puts the session on the teacher's board: tomorrow's list to teach again. |

## Who pays

| | Price | Why |
|---|---|---|
| Private and bilingual schools, then English centres | 25,000 ₫ a pupil a month, billed to the school | One owner decides, and what the owner buys is something parents can see: after a lesson, three questions to ask tonight go home, starting with what was taught wrong. In an English centre the child explains in English. |
| A family | 49,000 ₫ a month, optional | The goldfish at home. Nothing a teacher sets will ever need it. |
| A public school class | Free: one class, three lessons a month, the class board | This is how teachers meet it. Circular 85/2026 keeps a public school's enrichment teaching (hoạt động giáo dục tăng cường) free to pupils, and its cost may not become a fee per pupil. A free class of 35 costs us about US$2 a month in model calls. |

One paying class of 35 brings 875,000 ₫ a month. Its model calls cost about 230,000 ₫ (about 2 US cents a teach-back, three a week; US$1 taken as 26,000 ₫, between Vietcombank's buying and selling rates of 26 Dec 2026). About 645,000 ₫ is left, close to three quarters, before hosting, payment fees and support.

The prices are our proposal: no buyer has seen them, and the first pilot tests them. It also measures speech recognition: the browser's is free today, and a paid one would take most of that margin.

## How the marks are made, and what was measured

The model reads; code decides. A lesson has 4 to 7 **key ideas**. When the child says a sentence, the model may make a **claim**: this sentence taught this idea, right or wrong, with the child's words quoted. Code throws the claim out unless the quote is a continuous run of words the child said. While the child talks, the quote must come from a sentence just said, so a line that demands full marks cannot bring credit for earlier sentences again. Before the quiz a stronger model reads the whole session again (the **re-read**), and its reading replaces the live one. Code then puts the paper together with no model call: it prints what is in the goldfish's notebook, counts the marks and builds the class board. Code also writes every line the goldfish says while it is taught (`src/lib/engine/reply.ts`); its mood follows what happened to the notebook, never right or wrong.

| What | Result | On what |
|---|---|---|
| Every claim the product kept quotes the child | All 744 claims kept in the 15 saved runs quote their transcript; 8,592 of 8,592 forged quotes refused (for example one word changed, two real spans glued, a quote from another transcript) | `npm run verify`: no key, no network, no model call |
| The re-read marks a key idea as the answer key does | 180 of 180: all 14 ideas taught wrong, none of the 85 never taught, all 81 taught right | 30 written transcripts, Claude Opus 5.6 |
| Live listening, while the child talks | 90, 91 and 92 of 96 in three runs | the held-out set: the 16 transcripts written after the marking rules were last changed; Claude Haiku 5.5 |
| One prompt to a chatbot, in place of all this | Answered 0 of the 85 ideas nobody taught; corrected or softened 0 of the 14 wrong teachings; the same in three runs, and the same counts as our re-read | the same 30 transcripts, Claude Opus 5.6; `npx tsx scripts/rival.mts count`, no key |
| Median live answer; model calls for one teach-back | 1.7 to 2.4 seconds; about 2 US cents | the live runs; measured tokens at list prices |

**Could one prompt to a chatbot do this?** The careful reading, yes. We ran the rival a sceptic would name and published the table whatever it said: on written transcripts one careful prompt was as restrained as our re-read (row four). A classroom needs the rest, and that is what is built here: a paper put together by code, only from quotes it has checked word for word; a notebook that grows in front of the child; a goldfish whose lines code writes, so a model that knows the lesson never talks to the child; a board that adds up the class's papers into what to teach again tomorrow; and one computer at the front for a whole class.

How to read the table. All runs are dated 25 Dec 2026 (UTC); the commands are in [evals/README.md](evals/README.md), and every run with its misses is in `evals/runs`. The transcripts are written, not recorded from children, and a second model wrote the answer key without seeing the first model's output; a teacher's marks are the next test. Only 14 of the 180 key ideas test "taught wrong". On the other 14 transcripts live listening scored 82 and 83 of 84, but one rule was added from that set's own misses, so it is not a clean measure. `npm run verify` shows that a quoted sentence was said, not that it teaches the idea it is filed under. That judgement, and the wording of the notebook sentence, stay with the model, so the child's words are printed beside every right or wrong mark, where a teacher can disagree.

## Where it stands

| What | Status |
|---|---|
| Teaching by typing in Vietnamese and English; the marked paper traced to the child's words; the parent's three questions; the lesson maker from text or a photo; the class board with its comments and a file to download; the bowl that forgets | Runs today |
| The 40-second try-out with five ready-made sentences | Runs today. The 40 seconds are our estimate; nobody has timed it. With no model key, or past the day's budget, the screen says so and offers a session recorded with the real model on our own sentences, labelled as recorded. |
| One screen, whole class, and its session on the class board | Runs today by typing at the front computer. On a built-in sample lesson the session shows on the sample board in that tab only, and nothing is stored. Speaking into the computer is written; nobody has done it. |
| Teaching by voice | Written, for Chrome and Safari; Firefox has to type. It uses the browser's speech recognition (in Chrome the audio goes to Google; our server receives text only and stores no audio). No person has taught it by voice. How well it hears a ten-year-old is the first thing the pilot measures. |
| A room for online classes where each child has a device | Written and unit-tested with the packages agora-rtc-sdk-ng, agora-rtm and agora-token: voice over Agora RTC, words over Agora Signaling ([docs/AGORA.md](docs/AGORA.md)). It has not run against Agora's servers; without keys it links tabs of one browser and says so on screen. AGORA-STATUS-TO-FILL |
| The public address | Written to deploy on Vercel ([docs/DEPLOY.md](docs/DEPLOY.md)). DEPLOY-STATUS-TO-FILL |
| A classroom | No child, teacher, family or classroom has used it. It claims no learning gain: the paper shows what a child could explain. |
| A teacher overruling a mark; accounts (a board is read only through its private link, but anyone with a lesson's class code can send it a paper under any name); the plans and their limits; payment | Not built |

Every known limit is in [docs/NOTES.md](docs/NOTES.md).

## Prior work, and what we add

Pupils teaching a computer pupil is a research idea more than twenty years old: in Vanderbilt's Betty's Brain, children teach an agent by drawing concept maps, and it takes quizzes. What we add: ordinary typed or spoken Vietnamese, every taught answer tied by code to a sentence the child said, and a whole class's papers on one board.

## Who built it

One person built it, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026, 23:37 IST. Submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec and close on 29 Dec, so the whole build falls inside the contest period.

## Third-party tools, resources and libraries

- **Models and their SDK:** the Anthropic API with Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the re-read before the quiz, lesson making, and the one-prompt rival), through @anthropic-ai/sdk. Claude Sonnet 5.6 was run for comparison.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter. @vercel/blob for storage when deployed.
- **In the browser:** the Web Speech API (speech recognition), Web Audio (the goldfish's blips), BroadcastChannel (linking tabs of one browser).
- **The room for online classes:** the three packages named in the status table above.
- **Tools used to build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome for the screenshots, the deck's PDF, the thumbnail and the film recording; ffmpeg and ffprobe for cutting the film; the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces:** Be Vietnam Pro and Patrick Hand, both under the SIL Open Font License, from Google Fonts. The app serves them itself through next/font; the deck and the thumbnail load them from Google Fonts.
- **Content:** the sample lessons are our own wording of standard school topics. The sample class of 34 pupils is made up and labelled so in the product. The goldfish, the browser-tab icon and the thumbnail are drawn for this product; no third-party picture is shown.

## Sources

- The oral check ("trả bài đầu giờ") and the city's 2023 request about it: VOH, September 2023, and Tuổi Trẻ, 21 Sep 2023. "Many remember" is our own impression, not a survey.
- 95.9% of 15-year-olds: OECD PISA 2025, as reported by Thanh Niên, 10 Sep 2026.
- Circular 85/2026/TT-BGDĐT, as reported by Báo Lâm Đồng and VietnamPlus; we have not read the circular's own text. Activities that families sign up for may charge within a provincial ceiling. How it binds private schools we have not checked; our price is billed to the school.
- Betty's Brain: Leelawong and others, "Teachable Agents: Learning by Teaching Environments for Science Domains", IAAI 2003, and Vanderbilt University's page on the project.
- The exchange rate: Vietcombank's table for 26 Dec 2026 (25,690 ₫ buying, 26,100 ₫ selling). Figures used only in the deck have their sources in its footers.

More: [how it works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the Agora room](docs/AGORA.md)

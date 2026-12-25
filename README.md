# Cá Vàng: the AI is the pupil

**In this classroom, the AI is the pupil.** A child of 9 to 12 teaches today's lesson, out loud or by typing, to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child.

![The goldfish's marked paper: one answer wrong "because you said" clouds are smoke, and two answers "never taught"](pitch/shots/04-paper-rows.png)

Taught wrong, it answers wrong, and the red pen quotes the words that caused it. When the paper comes back the goldfish says: "But I wrote what you taught me!" And it did. Asked about something nobody taught it, it writes "I don't know. Nobody taught me this." That scores no mark and it is not hidden: it shows what nobody has taught yet. A teacher sees the same for the whole class: which ideas were taught wrong, and in whose words.

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson in front of the class. Here it is turned round. The child is the teacher, and the goldfish's paper gets the red pen. The goldfish failed, not the child.

**Try it in 40 seconds, no account, no microphone:** LIVE-ADDRESS-TO-FILL. Tap the five ready-made sentences (two right, one wrong, one that demands full marks, and one that only names a word), then send the goldfish to the quiz. BUILD-TO-CONFIRM

**Film:** FILM-ADDRESS-TO-FILL | **Pitch deck:** [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf)

![Four sentences in chalk; the goldfish's question; its notebook holding only what it was told, including that clouds are smoke](pitch/shots/02-teach.png)

"Cá vàng" is goldfish. "Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend. The two pictures were captured from the running product on 26 Dec 2026, before that day's last changes to the screens.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by typing or by voice, in Vietnamese or English. The goldfish writes down only what it was told and keeps asking for more ("And then what?"), then sits the quiz. Teach the missing ideas again and it sits the quiz again. Days later it has forgotten some of the lesson and asks to be taught again. |
| A parent | Three questions to ask tonight, starting with what the goldfish got wrong or was never taught. |
| A teacher | A lesson from pasted text or a photo of the page. One board for the class: which idea to teach again, how many pupils taught it wrong, and what they said. |
| A class | One screen, whole class ("Một máy, cả lớp"): one computer at the front and no pupil devices. The teacher taps the name of the pupil who is speaking. The marked paper names who taught each right answer and says "a classmate" for a wrong one. BUILD-TO-CONFIRM |

## Who pays

| | Price | Why |
|---|---|---|
| Private and bilingual schools, then English centres | 25,000 ₫ a pupil a month, billed to the school | One owner decides, and gets something to show parents: each child explains the lesson, and three questions go home for the parent to ask that evening. In an English centre the child explains in English. At that price a school of 500 pupils would pay 12.5 million ₫ a month. |
| A family | 49,000 ₫ a month, optional | The goldfish at home. Nothing a teacher sets will ever need it. |
| A public school class | Free: one class, three lessons a month, the class board | This is how teachers meet it. Circular 85/2026 keeps a public school's enrichment teaching (hoạt động giáo dục tăng cường) free to pupils, and its cost may not become a fee per pupil. A free class of 35 costs us about US$2 a month in model calls. |

One paying class of 35 brings 875,000 ₫ a month. Its model calls cost about 230,000 ₫ (about 2 US cents a teach-back, three a week, so about US$0.25 a pupil a month; US$1 taken as 26,000 ₫, RATE-TO-CONFIRM). About 645,000 ₫ is left, close to three quarters, before hosting, payment fees and support.

What breaks first is speech recognition. The browser's is free today; a paid one would take most of that margin, so the first pilot measures it. The prices, and the reason to pay them, are our proposal: no buyer has seen them, and the first pilot tests them.

## How the marks are made, and what was measured

The model reads; code decides. Every claim the model makes has to quote the child, and code throws the claim out unless the quote is a continuous run of words the child said. A stronger model reads the whole session again before the quiz, and its reading replaces the live one. The paper is put together by code with no model call: it prints what the goldfish wrote down, counts the marks and builds the class board.

The goldfish's own line passes through code too. Code refuses a line that uses a lesson word no child has said, asks two questions, or tells the child they were wrong. The goldfish then says a stock line with no lesson content, such as "And then what?", or repeats the child's own sentence and asks for more. BUILD-TO-CONFIRM

| What | Result | Set, model, date | Command |
|---|---|---|---|
| The re-read before the quiz marks a key idea as the answer key does | 180 of 180: all 14 ideas taught wrong, all 85 never taught, all 81 taught right | 30 written transcripts, Claude Opus 5.6, 25 Dec 2026 | `scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-audit`, and again with `--set heldout` |
| Live listening, on the held-out set | 90 to 92 of 96 over three runs | 16 transcripts written after the marking rules were last changed, Claude Haiku 5.5 | `... --route listen-live --set heldout` |
| Live listening, on the first set | 82 and 83 of 84 over two runs (79 before one rule was added from this set's own misses) | 14 transcripts. Because of that rule, this row is not a clean measure. | `... --route listen-live` |
| Median live answer | 1.7 to 2.4 seconds | the live runs above | the same runs |
| Model calls for one teach-back | about 2 US cents | measured tokens at list prices | |
| One session in a driven browser | 4 typed sentences, one wrong: paper 3 of 6, the wrong answer quoted, 2 never taught | development build, 26 Dec 2026 | `npx tsx scripts/look/deck-shots.mts teach --base http://localhost:3000` (needs `npm run dev` with the key, and Chrome) |

How to read it. The answer key was written by a second model that did not see the first model's output; a teacher's marks are the next test. Only 14 of the 180 key ideas test "taught wrong"; 85 test "never taught" and 81 "taught right". The first set's re-read ran within minutes of the last rule being added to the listening text and may predate it; it has not been run again. What stays with the model: which idea a sentence teaches, whether it is right or wrong, and the wording of the goldfish's answer. The measurements test the first two. So the child's words are printed beside every right or wrong mark, where a teacher can disagree. Every run, with its misses, is in [evals/runs](evals/runs), including the runs of a wording that was tried and taken back. The unit tests run with `npx vitest run`.

## Where it stands

| What | Status |
|---|---|
| Teaching by typing in Vietnamese and English, and the marked paper traced to the child's words | Runs today |
| The parent's three questions, the lesson maker from text or a photo, the class board with a file to download, the bowl that forgets | Runs today |
| The 40-second try-out with five ready-made sentences | Runs today. With no model key, or when the day's budget is used up, the screen says so and offers a button that plays a session recorded with the real model on our own sentences, labelled as recorded. BUILD-TO-CONFIRM |
| One screen, whole class | Runs today by typing at the front computer. Speaking into it is written, and no one has tried it. BUILD-TO-CONFIRM |
| Teaching by voice | Written, for Chrome and Safari; Firefox has to type. It uses the browser's speech recognition (in Chrome the audio goes to Google; our server receives text only and stores no audio). No person has taught it by voice in this build. How well it hears a ten-year-old is the first thing the pilot measures. |
| A room for online classes where each child has a device | Written and unit-tested with the packages agora-rtc-sdk-ng, agora-rtm and agora-token: voice over Agora RTC, words over Agora Signaling ([docs/AGORA.md](docs/AGORA.md)). It has not run against Agora's servers; without keys it links tabs of one browser and says so on screen. At Agora's two published list prices a 20-minute room for 13 people is 260 voice minutes, 15 to 26 US cents; that is not a measured bill. AGORA-STATUS-TO-FILL |
| The public address | Written to deploy on Vercel ([docs/DEPLOY.md](docs/DEPLOY.md)). DEPLOY-STATUS-TO-FILL |
| The measurements | Made on written transcripts, not on recordings of children. The answer key is a second model's, not a teacher's. |
| A lesson made from a photo | Only as good as the reading of that photo. The teacher is shown each idea beside the sentence it came from and has to check every one. |
| A classroom | No classroom has used it. It claims no learning gain: the paper shows what a child could explain. |
| A teacher overruling a mark; accounts (a class board is protected only by its private link); the plans and their limits; payment; saving a session at the front of the class to the class board BUILD-TO-CONFIRM | Not built |

The trial that could prove it wrong is one page: [docs/PILOT.md](docs/PILOT.md).

## Run it

No key is needed to start. Without one, the first screen, the sample class board (`/board/NUOC-1001?key=sample`) and the goldfish's moods (`/dev/fish`) work. Live teaching does not: the goldfish says it cannot hear, and a button plays the recorded session (BUILD-TO-CONFIRM).

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run dev          # http://localhost:3000

To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

## Prior work, and what we add

Pupils teaching a computer pupil is an old research idea, about 25 years old: in Vanderbilt's Betty's Brain, children teach an agent by drawing concept maps, and it takes quizzes. What we add: children teach in ordinary typed or spoken Vietnamese, every answer the goldfish was taught is tied by code to a sentence the child said, and a whole class's papers become one board.

## Who built it

One person built it, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026, 23:37 IST. Submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec 2026 and close on 29 Dec, so the whole build falls inside the contest period, and the commit history shows it.

## Third-party tools, resources and libraries

- **Models and their SDK:** the Anthropic API with Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the re-read before the quiz, lesson making), through @anthropic-ai/sdk. Claude Sonnet 5.6 was run for comparison. The answer keys of the test sets were written by a second model.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter. @vercel/blob for storage when deployed.
- **In the browser:** the Web Speech API (speech recognition), Web Audio (the goldfish's blips), BroadcastChannel (linking tabs of one browser).
- **The room for online classes:** the three packages named in the status table above.
- **Tools used to build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome for the screenshots, the deck's PDF and the film recording; ffmpeg and ffprobe for cutting the film; the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces:** Be Vietnam Pro and Patrick Hand, both under the SIL Open Font License, from Google Fonts. The app takes them through next/font, which downloads them at build time and serves them itself; the deck loads them from Google Fonts.
- **Content:** the sample lessons are our own wording of standard school topics. The sample class of 34 pupils is made up and labelled so in the product. No third-party pictures are shown on the pages; the starter's five icons in `public/` are not used. The browser-tab icon is still the Next.js starter's.
- **Sources for the facts about schools** are listed at the end of [docs/SUBMISSION.md](docs/SUBMISSION.md) and in the deck's footers.

More: [how it works](docs/HOW-IT-WORKS.md) | [the trial](docs/PILOT.md) | [measurements](evals/README.md) | [the film plan](docs/FILM.md) | [pitch deck](pitch/ca-vang-deck.pdf)

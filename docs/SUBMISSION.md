# Devpost entry: text to paste, field by field

Hackathon: Agora Edtech Sprint (HCM). Closes 29 Dec 2026, 03:30 IST. The form is Akash's to send; this file is the text for it.

Markers still to fill before sending are written in capitals ending `-TO-FILL`. Search for `TO-FILL` and leave none.

## Project name

Cá Vàng

## Elevator pitch (Devpost allows 200 characters)

Children teach today's lesson, out loud, to a goldfish that knows nothing. It sits the quiz with only what it was told, and the marked paper quotes the child. Live, a whole class teaches one goldfish.

(200 characters.)

Shorter versions, for wherever a field is smaller:

- 10 words: Children teach the goldfish. Its quiz shows what they understand.
- 25 words: Children teach the lesson out loud to a goldfish that knows nothing. Its quiz paper quotes their words and shows teachers what the class understands.

## About the project (Markdown)

### Inspiration

In one Ho Chi Minh City ward the primary classes have 48 to 52 pupils (VnExpress, 3 Sep 2025). PISA 2025 found that 95.9% of Vietnamese 15-year-olds have used an AI chatbot for schoolwork, the highest of the 83 countries and economies surveyed (Thanh Niên, 10 Sep 2026). And the Ministry of Education and Training's guidance on AI in schools (letter 5588/BGDĐT-GDPT, 19 Aug 2026) asks that assessment weigh "the process" and the pupil's "ability to explain and to verify".

When a chatbot can write the homework, a child's own explanation is the evidence that is left. A teacher with fifty pupils cannot listen to fifty explanations. Most AI tutors explain to the child. We turned it round.

"Não cá vàng", goldfish brain, is what Vietnamese children call a forgetful friend. So the pupil is a goldfish.

### What it does

- **A child teaches.** By voice or by typing, in Vietnamese or English. Their words go up on the board in chalk. The goldfish is built to write in its notebook only what it was told, mistakes included. It is built not to explain, correct or hint: it asks what a younger classmate would ask.
- **The goldfish sits the quiz** with exactly that knowledge. Taught wrong, it answers wrong, and the red pen says "Because you said:" and quotes the child. Never taught, it writes "I don't know. Nobody taught me this." That scores no mark: it shows what nobody has taught yet. The goldfish failed, not the child, so the child teaches the missing ideas again and it retakes the quiz.
- **A parent** gets three questions to ask at dinner, starting with what the goldfish got wrong.
- **A teacher** makes a lesson from pasted text or a photo of the textbook page, and gets a class board: which idea to teach again first, how many pupils taught it wrong, and what exactly they said. CSV for the gradebook. A pupil's report is sent only when they finish a teacher-made lesson on their own; built-in sample lessons and live rooms send none.
- **A live class** teaches one goldfish together, and its paper names whose words taught each answer. The teacher sees who has not spoken yet.
- **Days later** the goldfish has forgotten some of it, on a spaced schedule, and asks to be taught again.

### How we built it

- **Agora** is what the live room is written for (it has not yet run on Agora's servers): the RTC SDK for the children's voices, the Signaling SDK for their recognised words and the room's shared state, and a token route on our server. The teacher's tab is the room's authority and the only caller of the model. AGORA-STATUS-TO-FILL
- **Claude** does the reading. Claude Haiku 5.5 listens while the child talks (median 1.8 to 2.4 seconds a reading in our test runs). Claude Opus 5.6 re-reads the whole session before the quiz and makes lessons from text or a photo.
- **The model reads; code decides.** Every claim the model makes must quote the child, and code throws the claim out unless the quote is a continuous run of words the child actually said. The re-read replaces the live reading, so it can withdraw credit given too easily; if it fails, the live reading is used and the paper says so. The quiz, the score, the forgetting schedule and the class board are plain code with no model call.
- Speech is turned into text by the browser's own speech recognition (Web Speech API; in Chrome that sends the audio to Google). Our server receives text only and stores no audio. In a live room over Agora the voices travel through Agora (not yet run: AGORA-STATUS-TO-FILL).
- Next.js, React and TypeScript, written to deploy on Vercel and not yet run there. DEPLOY-STATUS-TO-FILL

### What we measured

On 30 written test transcripts (180 key points) labelled before scoring: the re-read marked 180 of 180 as labelled. Live listening marked 92 of 96 on a second set written after its marking rules were last changed; the re-read, run on the same transcripts, marked all four of those misses as labelled. The transcripts are written, not recorded from children, and the labels came from a second model that had not seen the prompt, not from teachers. A teach-back costs about 2 US cents in model calls.

### Business model

- **Teacher: free.** One class, three lessons a month. This is how a school meets the product.
- **School or centre: 25,000 ₫ a pupil a month**, billed by class and term: unlimited lessons, live rooms, class boards.
- **Family: 49,000 ₫ a month**: the goldfish at home, the forgetting schedule and the parent's questions.

A pupil who teaches three times a week costs us about US$0.25 a month in model calls, and Agora's first 10,000 RTC minutes a month are free. Vietnam has 19.08 million school pupils; Ho Chi Minh City's primary and lower-secondary schools alone have 1.74 million. One percent of those is 17,400 pupils, or about 3.9 billion ₫ a year at the school price. Households already spend 9.5 million ₫ a year per learner on education, 21.4% of it on extra classes (National Statistics Office, 2024). These prices are our proposal; no buyer has seen them yet.

### Challenges we ran into

- The live listener was generous: it gave credit when a child only named a topic or asked a question. We added a rule, measured again on transcripts it had never seen, and let the slower re-read overrule it before every quiz.
- A long class kills a "send the whole transcript" design. Live calls now carry the recent part plus what the goldfish already believes.
- Making "I don't know" feel like a result. It took the paper, the red pen and a goldfish that is sad for itself, not disappointed in the child.

### What it cannot do yet

No classroom has used it, and we claim no learning gain: it shows what a child can explain. How well browser speech recognition hears a ten-year-old on a cheap phone has not been measured. A teacher cannot yet overrule a mark. There are no school accounts.

### What's next

Three pilot classes in Ho Chi Minh City, one of them an after-school centre. Measure recognition on real pupils and add Agora Real-Time STT where the browser falls short. Teacher overrule. The parent card through Zalo. A pricing test with two schools.

## Built with (tags)

agora, agora-rtc, agora-signaling, claude, anthropic, next.js, react, typescript, web-speech-api, vercel

## Links

- Try it: LIVE-ADDRESS-TO-FILL
- Code: https://github.com/AkashKumar7902/ca-vang (must be public, or shared with the judges, before sending)
- Film: FILM-ADDRESS-TO-FILL
- Pitch deck: `pitch/ca-vang-deck.pdf` in the repository; upload the PDF where the form asks for the deck.

## Third-party tools and services (the rules ask for these to be named)

Anthropic API (Claude Haiku 5.5, Claude Opus 5.6); Agora RTC SDK, Signaling SDK and token library; the browser's Web Speech API; Next.js, React, zod; Vercel hosting and Vercel Blob (written for, not yet run on them: DEPLOY-STATUS-TO-FILL); the typefaces Be Vietnam Pro and Patrick Hand (SIL Open Font License); Claude Code wrote most of the code under direction. The sample lessons are our own wording of standard school topics. The sample class of 34 pupils is made up and labelled so in the product.

## Pictures for the gallery (in this order)

1. `pitch/shots/02-teach.png`: teaching.
2. `pitch/shots/04-paper-rows.png`: the marked paper with a wrong answer and two "never taught".
3. `pitch/shots/07-board.png`: the class board.
4. `pitch/shots/11-room-paper.png`: the live room's paper, "Because Lan said".
5. `pitch/shots/05-teach-phone.png`: at phone size.

## Before sending

- Every `TO-FILL` in this file, README.md and the deck is filled or removed.
- Each link opens in a private window, signed out. Play the film for ten seconds.
- `python3 ~/built-to-be-checked/skills/hackathon-build/scripts/presubmit_check.py ~/ca-vang` is clean.
- The form may have extra questions from the organisers that this file could not see; answer them from the sections above.

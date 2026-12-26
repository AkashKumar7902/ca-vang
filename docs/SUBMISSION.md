# The Devpost entry: its text, and what to paste where

This page is for the person who sends the entry: the text of the Devpost page, and what to settle first. Hackathon: Agora Edtech Sprint (HCM). Submissions close 29 Dec 2026, 03:30 IST.

| Devpost field | What goes in it |
|---|---|
| Project name | `Cá Vàng: the AI is the pupil` |
| Elevator pitch (tagline) | The 140-character line under "Tagline". Use the 189-character one only if the field takes 200. |
| Thumbnail | `pitch/thumbnail.png`: 1500 by 1000, the 3:2 Devpost recommends, PNG, under its 5 MB limit. |
| Project story ("About the project") | Everything between "Start of the About text" and "End of the About text". The field takes Markdown. |
| Built with | The twelve tags under "Built with". Devpost allows 25. |
| Try it out links | LIVE-ADDRESS-TO-FILL, then https://github.com/AkashKumar7902/ca-vang |
| Image gallery | The eight pictures under "Pictures", in that order, each with its sentence. |
| Video demo link | FILM-ADDRESS-TO-FILL. It must be a public YouTube or Vimeo address. See "The film" below for which file to upload. |
| Pitch deck | Devpost's form has no field for one. The About text says where the deck is. If the organisers' own step takes a file, upload `pitch/ca-vang-deck.pdf`. |
| The last step | Press Submit. A draft is not a submission. Answer any extra question from the organisers out of the sections below. |

Markers to settle before sending. Search every document for `TO-FILL` and `TO-CONFIRM` and leave none:

- `LIVE-ADDRESS-TO-FILL`, `FILM-ADDRESS-TO-FILL`: the two addresses.
- `DECK-ADDRESS-TO-FILL`: the live address followed by `/deck.pdf`, once the site is up (the file is `public/deck.pdf`, deployed with the site). One line of the About text.
- `OWNER-NAME-TO-CONFIRM`: the builder's name as he wants it shown.
- `AGORA-STATUS-TO-FILL`: one line under "Where it stands". Replace it with what is true on the day.
- `DEPLOY-STATUS-TO-FILL`: one line, in the README's status table only.

## Tagline

For a field of 140 characters (136, counted; it contains "AI" and "pupil"):

The AI is the pupil. A child teaches a goldfish that knows nothing; it sits the quiz, and its marked paper quotes the child's own words.

For a field of 200 characters (189):

The AI is the pupil. A child teaches today's lesson to a goldfish that knows nothing. It sits the quiz with only that. Its marked paper quotes the child and shows a teacher what went wrong.

In Vietnamese, for a caption: Ở lớp này, AI mới là học trò.

## About the project (Markdown)

Start of the About text.

*A goldfish just sat a Grade 4 science quiz. It got 3 out of 6. "But I wrote what you taught me!" it says. And it did: it had been told that clouds are smoke, and two answers it was never taught.*

**In this classroom, the AI is the pupil.**

One teacher, a whole class. Who hears each child explain the lesson?

A child of 9 to 12 teaches today's lesson to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told, and its marked paper quotes the child: *Wrong, because you said "clouds are smoke."* What nobody taught it, it answers: *"I don't know. Nobody taught me this."* The teacher gets the same for the class: which ideas were taught wrong, and in whose words.

**Which part is the AI?** A model is the goldfish's ears and notebook: it reads each sentence and writes down what was taught. Code keeps a notebook sentence only if the words that carry its meaning were said by a child (a dialect twin or another ending of a word may pass), then prints the paper from that notebook with no model call.

**Try it, no account, no microphone:** LIVE-ADDRESS-TO-FILL. The button "Try it in 40 seconds" opens five ready-made sentences to tap, one of them wrong, one a demand for full marks. A script reached the marked paper in about 23 seconds; no person has been timed. In English it opens a plant lesson, where the wrong idea is "it eats the soil" and the paper reads 2 out of 6.

**Pitch deck:** DECK-ADDRESS-TO-FILL, and in the repository.

### The problem

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson to the class. In 2023 the city's education director asked teachers to stop calling pupils up without warning; his department said pupils come to class afraid of it. Hearing a child explain is still good evidence, but in An Phú ward's primary schools a class has 48 to 52 pupils.

Here it is turned round: the child is the teacher, and the goldfish's paper gets the red pen. ("Não cá vàng", goldfish brain, is the joking name for a forgetful friend.) And where a chatbot can answer for the child (95.9% of Vietnamese 15-year-olds have used one for schoolwork), this goldfish knows only what the child tells it.

### What it does

- **A child teaches**, by typing or by voice, in Vietnamese or English. The goldfish writes down only what it was told, mistakes included, says the child's words back and asks for more: *"“clouds are smoke”. That's in my notebook now! And then?"*
- **The goldfish sits the quiz** with exactly that. "I don't know" scores no mark, and a line that demands full marks earns nothing. A line the goldfish crossed out before the quiz is shown on the paper. Then the child teaches it again. A parent gets three questions to ask tonight, starting with what went wrong. Days later it has forgotten some and asks again.
- **A teacher** makes a lesson from pasted text or a photo of the page, checks each key idea beside the sentence it came from, and gets one board for the class. **The goldfish gets the mark; the child gets a comment:** on the board the number stands under "Cá Vàng's paper", beside a comment for each pupil.
- **One screen, whole class.** One computer at the front, no pupil devices. The teacher taps the name or roll number of the pupil who is speaking, and the words go up under it. So a wrong sentence stands under its pupil's name on the class screen while the goldfish is taught; the paper afterwards names who taught each right answer and says only "a classmate" for a wrong one. One tap puts the session on the teacher's board, tagged "just taught".

### What happens to a child's words

- What a child types goes as text to our server, and on to Anthropic's model to be read.
- If the microphone is used, the browser turns the speech into text; in Chrome that sends the sound to Google. Our server gets only the text, and we store no sound.
- A teacher's own lesson stores each paper: a name or a roll number, with the marks, the quoted sentences and the goldfish's answers. The one-computer class screen recommends roll numbers; a pupil who teaches alone is asked for a name.
- Who can delete these, and how long they are kept, is not decided. It is the first rule the pilot has to write.
- There are no accounts: anyone with a lesson's class code can send its board a paper under any name, with invented words.

### Who can pay

- **A sale can reach 76,099 pupils now:** grades 1 to 9 in the city's 162 non-public schools (2025-26), in classes of about 21 to 24, small enough for every child to have a turn at one computer. We expect the owner or principal to decide, and have asked none; the 162 include international schools, which may not be buyers.
- **Less certain:** 1,871 foreign-language and informatics centres. Not all teach children, and the goldfish marks whether the idea is right, not the pronunciation; in a centre the child would explain the reading or the grammar point in English.
- **The scale beyond:** about 1.71 million pupils in grades 1 to 9, 96 in 100 of them in public schools, where we charge nothing today: Circular 85/2026 keeps a public school's enrichment teaching free to pupils. The city lets a public school collect, with parents' agreement, up to 110,000 ₫ a pupil a month for technology and digital-learning services; 25,000 ₫ is less than a quarter of that. Whether this tool could be paid for under it is not known: we have asked no school, and have read newspaper reports, not the resolution.

### Business model

- **A pupil, a month:** 25,000 ₫ in (about US$1), billed to the school; about 6,800 ₫ of model calls (three teach-backs a week at about 2 US cents); about 18,000 ₫ left, before hosting, payment fees and support, and only while the browser's free speech recognition is used.
- **The aim for year one: 10 of the 162 schools.** An average one has about 470 pupils in grades 1 to 9 (76,099 ÷ 162). 4,700 × 25,000 ₫ = 117.5 million ₫ a month (about US$4,500), and about 86 million ₫ after model calls. A sum, not a forecast.
- **How they are reached, as planned.** From 2026-27 every class has 12 periods of AI education a year (letter 5588/BGDĐT-GDPT, 19 Aug 2026); our suggestion for one: the class teaches the goldfish something wrong and sees it answer wrong. Those periods and free public classes (about US$2 a month each to us) bring teachers to it. To an owner we would show what parents see: the three questions for tonight. A family may pay 49,000 ₫ a month for the goldfish at home, and never has to.
- **Not known:** what it costs to win a school; the pilot is how it gets known. No buyer has seen these prices.

### Who decides a mark

**Every right or wrong mark carries the child's own words, and code refuses any mark whose quoted words are not in what the child said.** Check it on any paper.

- **The model judges.** Claude Haiku 5.5 reads each sentence as the child talks; before the quiz Claude Opus 5.6 reads the whole session again, and its reading replaces the live one. Whether a kept sentence is right or wrong is the model's judgement, so the child's words stand beside the mark, where a teacher can disagree.
- **Code does the rest:** it checks each quote word for word, prints the paper, counts the marks, builds the class board, and writes every line the goldfish says while it is taught. Of what the goldfish says or writes, the model words only the notebook sentence, checked as said above.
- **The judgement, measured.** On 30 written test sessions the re-read marked wrong **all 14 ideas taught wrong** and gave no credit for any of the **85 nobody had taught**. The live listening model agreed with the answer key on **90, 91 and 92 of 96** in three runs on held-out sessions (written after the marking rules were last changed), each sent whole in one call; in the app a session is heard in several. A second model wrote the answer key; a teacher's marks are the next test.
- **Could one prompt to a chatbot do this?** The careful reading, yes: we ran that rival and published its answers. In three runs on the same sessions, one prompt to Claude Opus 5.6 was as restrained as our re-read (0 of the 85 untaught ideas answered, 0 of the 14 wrong teachings corrected or softened). A classroom needs the rest, which we built: the checked quote beside every mark, a notebook that grows while the child talks, one computer for the whole class, and the board.
- **Other checks:** 375 unit tests; and `npm run verify` (no key) tries to get round the quote rule with 8,592 forged quotes, all refused. That shows the rule holds, not that a mark is right.
- **Built inside the contest** by one person, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026; submissions opened on 22 Dec.

### Where it stands

**Runs today:** everything under "What it does", by typing, in Vietnamese and English.

**Not yet:**

- No person has taught it by voice. The microphone path has run from the button to the marked paper in Vietnamese with a machine voice, which was often misheard. How well the browser hears a ten-year-old is the first thing the pilot measures.
- The voice room for online classes, where each child has a device, is written with Agora RTC and Agora Signaling and unit-tested, but has not run on Agora's servers. AGORA-STATUS-TO-FILL
- Not built: a teacher's overrule of a mark, plans and payment, and accounts.
- No child, teacher, family or classroom has used it. Do children learn more with it? "I don't know. Nobody has measured it," says the goldfish, and we do not claim it: the paper shows what a child could explain.

### What's next, and our one ask

An introduction to one class in Ho Chi Minh City, in a non-public school, for two weeks; none is agreed. The teacher marks each key idea from the child's words without seeing the goldfish's paper; if the two do not match, the class board does not ship until a teacher can overrule a mark. The plan is one page, `docs/PILOT.md`. Cá Vàng is looking for its first classroom.

### Sources

- The 2023 request on oral checks: VOH, September 2023, and Tuổi Trẻ, 21 Sep 2023. "Many remember" is our impression, not a survey.
- 95.9%: OECD PISA 2025, as reported by Thanh Niên, 10 Sep 2026.
- Classes of 48 to 52: An Phú's five primary schools, in the former Bình Dương province; VnExpress, 3 Sep 2025.
- Pupils, schools and class sizes: Ho Chi Minh City Statistics Office, Statistical Yearbook 2025; preliminary figures for 2025-26, the merged city. Tables, pages and our sums are in `docs/NOTES.md`.
- 1,871 centres: Giáo dục Việt Nam, 17 Sep 2026; no date is given for the count.
- 110,000 ₫: the city council's resolution 18/2025/NQ-HĐND for 2025-26 (Tuổi Trẻ, 27 Jul 2025) and the city's decision 70/2026/QĐ-UBND for 2026-27 (Thanh Niên, 25 Sep 2026; Tiền Phong). A public school that pays its own way may charge up to double.
- Circular 85/2026/TT-BGDĐT: as reported by Báo Lâm Đồng and VietnamPlus, not read in its own text. How it fits with the 110,000 ₫ line, and how either binds non-public schools, we have not checked.
- Prior work: in Vanderbilt's Betty's Brain (Leelawong and others, IAAI 2003) children taught an agent by drawing concept maps. We add ordinary typed or spoken Vietnamese, every mark tied by code to the child's sentence, and one board for a class.
- US$1 is taken as 26,000 ₫ (Vietcombank, 26 Dec 2026: 25,690 ₫ buying, 26,100 ₫ selling). Three teach-backs a week are 13 a month: 13 × 2 US cents = 26 US cents = 6,760 ₫.

### Third-party tools, resources and libraries

- **Models:** the Anthropic API through @anthropic-ai/sdk: Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the re-read, lesson making, the one-prompt rival). Claude Sonnet 5.6 was run for comparison.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter; @vercel/blob for storage when deployed.
- **In the browser:** the Web Speech API, Web Audio, BroadcastChannel. For the online room: agora-rtc-sdk-ng, agora-rtm and agora-token.
- **To build, test and present:** Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome; ffmpeg and ffprobe; espeak-ng (the machine voice of the microphone test); the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces:** Be Vietnam Pro and Patrick Hand, under the SIL Open Font License, from Google Fonts.
- **Content:** the sample lessons are our own wording of standard school topics. The sample class of 34 pupils is made up and labelled so. The goldfish, the browser-tab icon, the thumbnail and the film's quiet bed are made for this product; no third-party picture or recording is used.

End of the About text.

## Built with

1. claude
2. anthropic
3. next.js
4. react
5. typescript
6. zod
7. web-speech-api
8. web-audio-api
9. vitest
10. playwright
11. ffmpeg
12. node.js

Add `vercel` only when the public address runs there. Add `agora-rtc` and `agora-signaling` only if the room has run against Agora's servers by the final edit.

## The film

2:15 (2:14.8), 1920 by 1080. It opens on the joke: the marked paper with its red 3/6 and the goldfish's line, then the sentence, then "One teacher, a whole class. Who hears each child explain the lesson?". It is typed and says so on screen; no person speaks in it. The plan and every caption are in [docs/FILM.md](FILM.md); the takes and the measured sound levels are in `film/README.md`.

There are two files with the same pictures, and nobody has listened to either: the levels were measured only.

- `film/ca-vang-film.mp4`: the goldfish's tones alone, with silences between them of up to 31.7 seconds.
- `film/ca-vang-film-music.mp4`: the same with a quiet bed under it, made by the build's own code. No measured silence.

To do: listen to both from start to end and choose one. Build again with the public address, so that the end card carries it: `nice -n 15 npx tsx scripts/film/build.mts --address https://ADDRESS` (no model call). Upload the chosen file to YouTube, public, titled "Cá Vàng: the AI is the pupil (demo, 2 minutes)".

Beside a marked paper the film adds the goldfish's line in tones, as `film/README.md` and `docs/FILM.md` say. Since commit `a1fdcd9` the product plays those tones itself, which those two pages do not yet say. The film's takes are older and are not affected. Before a take is recorded again, empty `PAPER_LINES` in `scripts/film/script.ts`, or the tones may sound twice.

## Pictures

1. `pitch/shots/03-paper.png`: 3 out of 6. "But I wrote what you taught me!" says the goldfish. Question 2 is wrong "because you said" clouds are smoke.
2. `pitch/shots/04-paper-rows.png`: Never taught: "I don't know. Nobody taught me this." Beside the paper, three questions for a parent to ask tonight.
3. `pitch/shots/02-teach.png`: It writes down only what the child says, mistakes included, and says the child's words back.
4. `pitch/shots/13-one-screen.png`: In class, one computer. The teacher taps who is speaking, and the words go up under the name. (Made-up names.)
5. `pitch/shots/15-class-on-board.png`: One tap after the quiz, and the board shows the session: "Just taught: 4 pupils, 4 sentences, 1 of them wrong", with the wrong sentence tagged "just taught". (Sample board: a made-up class plus the session just taught, kept in that tab only.)
6. `pitch/shots/08-board-grid.png`: The goldfish gets the mark: the number stands under "Cá Vàng's paper". The child gets a comment to copy. (Sample class, made up.)
7. `pitch/shots/16-parent-card.png`: What goes home: three questions to ask tonight, starting with the idea that was taught wrong.
8. `pitch/shots/14-tryout.png`: The try-out in English: five ready-made sentences to tap, no microphone.

All were retaken from the running product on 26 Dec (commit `3f40a81`), and the deck rebuilt from them; [pitch/shots/README.md](../pitch/shots/README.md) says what each shows. The README opens with 03 and 02; the deck uses 02, 03, 04, 07, 12, 13, 14, 15 and 16, and its cover uses the gallery card.

## Before sending

- No pictured screen has changed since the pictures were taken. The product changed once afterwards (commit `a1fdcd9`: a line on the board when the microphone heard nothing, the goldfish's tones beside the paper, and its line when a blank comes from a crossed-out line). None of the sixteen pictures shows such a moment, but they were not compared again. If a screen has changed, retake them and rebuild the deck.
- The repository is public. Today it is private, so its address answers "not found" to a signed-out visitor, and nothing in it can be checked. Before opening it: choose a licence, add a LICENSE file and one line in the README; decide whether `film/README.md` (the film's build notes) and this page stay in it; and know that the first commit's author address becomes public with it.
- No `TO-FILL` and no `TO-CONFIRM` is left in this file, in README.md, in the deck or in the other documents.
- Each link opens in a private window, signed out. The film is public, not unlisted. Play it for ten seconds.
- Time the try-out once by hand, from the first tap to the marked paper. So far only a script has done it (22.7 seconds, once, run by a tester; the script is not in the repository). If a person needs longer than 40 seconds, change the button's label on the product's first screen, and the label where this page, the README and the deck quote it. Then replace "no person has been timed" with the time.
- Tap "Send to a parent" once on a real phone and read the message it shares.
- A Vietnamese speaker has read the interface and the children's sentences. So far the Vietnamese has been checked by a second model, not by a person.
- If the form does not draw a Markdown element, turn it into plain lines.
- The status says Submitted, not Draft.

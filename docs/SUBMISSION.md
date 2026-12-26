# The Devpost entry: its text, and what to paste where

This page is for the person who sends the entry: the text of the Devpost page, and what to settle first. Hackathon: Agora Edtech Sprint (HCM). Submissions close 29 Dec 2026, 03:30 IST.

| Devpost field | What goes in it |
|---|---|
| Project name | `Cá Vàng: the AI is the pupil` |
| Elevator pitch (tagline) | The 140-character line under "Tagline". Use the 189-character one only if the field takes 200. |
| Thumbnail | `pitch/thumbnail.png`: 1500 by 1000, the 3:2 Devpost recommends, PNG, under its 5 MB limit. |
| Project story ("About the project") | Everything between "Start of the About text" and "End of the About text". The field takes Markdown. |
| Built with | The thirteen tags under "Built with". Devpost allows 25. |
| Try it out links | https://ca-vang.vercel.app, then https://github.com/AkashKumar7902/ca-vang |
| Image gallery | The eight pictures under "Pictures", in that order, each with its sentence. |
| Video demo link | FILM-ADDRESS-TO-FILL. It must be a public YouTube or Vimeo address. See "The film" below for which file to upload. |
| Pitch deck | Devpost's form has no field for one. The About text gives its address, https://ca-vang.vercel.app/deck.pdf. If the organisers' own step takes a file, upload `pitch/ca-vang-deck.pdf`. |
| The last step | Press Submit. A draft is not a submission. Answer any extra question from the organisers out of the sections below. |

Markers to settle before sending. Search every document for `TO-FILL` and `TO-CONFIRM` and leave none:

- `FILM-ADDRESS-TO-FILL`: the film's public address.
- `OWNER-NAME-TO-CONFIRM`: the builder's name as he wants it shown.
- `AGORA-STATUS-TO-FILL`: one line under "Where it stands". Replace it with what is true on the day.

Where they stand now: this file, README.md and `pitch/deck.html` hold all three; `AGORA-STATUS-TO-FILL` is also in docs/AGORA.md, docs/HOW-IT-WORKS.md, docs/NOTES.md and docs/FILM.md. docs/FILM.md still writes `LIVE-ADDRESS-TO-FILL` where it describes the end card; the film itself carries https://ca-vang.vercel.app.

The live address (https://ca-vang.vercel.app) and the deck's address are filled in. **The About text is written for the day on which the model key is on the server.** On 26 Dec it was not: the goldfish at the public address said it could not hear, and the try-out offered a recorded session. Do not paste the About text, open the repository or send the deck before the first check under "Before sending" has passed. The limit headed "The public address" depends on the day too, and is yours to check there.

## Tagline

For a field of 140 characters (136, counted; it contains "AI" and "pupil"):

The AI is the pupil. A child teaches a goldfish that knows nothing; it sits the quiz, and its marked paper quotes the child's own words.

For a field of 200 characters (189):

The AI is the pupil. A child teaches today's lesson to a goldfish that knows nothing. It sits the quiz with only that. Its marked paper quotes the child and shows a teacher what went wrong.

In Vietnamese, for a caption: Ở lớp này, AI mới là học trò.

## About the project (Markdown)

Start of the About text.

*A goldfish just sat a Grade 4 science quiz. It got 3 out of 6. "But I wrote what you taught me!" it says. And it did. It had been told that clouds are smoke. Two more answers nobody had taught it.*

**In this classroom, the AI is the pupil.**

One teacher, 39 pupils. A minute to hear each child explain is 39 minutes. (Ho Chi Minh City's public primary classes average 38.8: the city's Statistical Yearbook 2025, for 2025-26.) The pupils can teach the goldfish instead, alone or together.

### Try it

**https://ca-vang.vercel.app** No account, no microphone. The button "Try it in 40 seconds" opens five ready-made sentences to tap: one is wrong, one demands full marks. Then type a wrong sentence of your own about the lesson. It will believe you.

Film, 2 minutes: FILM-ADDRESS-TO-FILL. Pitch deck: https://ca-vang.vercel.app/deck.pdf. Code: https://github.com/AkashKumar7902/ca-vang.

### What it does

- **A child of 9 to 12 teaches** today's lesson, in Vietnamese or English. The goldfish writes down only what it is told, mistakes included, and says the child's words back: *"“clouds are smoke”. That's in my notebook now! And then?"*
- **The goldfish sits the quiz** with exactly that. Taught wrong, it answers wrong, and the red pen quotes the child: *Wrong, because you said "clouds are smoke."* Never taught, it writes *"I don't know. Nobody taught me this."* A demand for full marks earns nothing.
- **The child teaches it again**, and the paper changes. A parent gets three questions to ask tonight.
- **A teacher** makes a lesson from pasted text or a photo of the page, and gets one board for the class: which ideas were taught wrong, and in whose words.
- **Trả bài đầu giờ, turned round.** Many here remember reciting yesterday's lesson when the teacher called their name. Now the goldfish's paper gets the red pen.

### Who decides a mark

- **The model judges.** It is given the lesson's key ideas so that it can judge; the goldfish's answers use only the child's words. Claude Haiku 5.5 listens while the child talks; before the quiz Claude Opus 5.6 reads the whole session again, and its reading replaces the live one.
- **Code refuses any mark whose quoted words the child did not say.** It also prints the paper and writes every line the goldfish speaks.
- **So the child's words stand beside every right or wrong mark**, where a teacher can disagree.

The numbers, hard cases first. In 30 written sessions the reading before the quiz marked wrong **all 14 ideas taught wrong** and gave no credit for any of the **85 nobody had taught**. On these hard cases smaller models and one careful prompt to a chatbot score about the same, so the set is too easy to rank models, and its answer key was written by a model. A harder test: an agent that had not seen our prompt wrote 72 sentences, 40 of them wrong ideas. At the first run live listening got **67 of 72**, and **all 40 wrong ideas** were written down and marked wrong.

### How a class uses it

One computer at the front, no pupil devices. The teacher taps the name or roll number of the pupil who is speaking, and the words go up under it for the class to see, a wrong sentence too. After the quiz, one tap puts the session on the teacher's board.

Does a wrong sentence shame its pupil? The goldfish never says right or wrong while it is being taught, and on the paper the mistake is the goldfish's, quoted from "a classmate". A teacher who wants no child exposed teaches the wrong sentence herself: our suggested lesson for one of the 12 periods of AI education every class has a year from 2026-27.

### Who pays, and what the owner buys

The crowded public class is why a teacher would want it, and for that teacher it stays free. The buyer is a non-public school with about 22 pupils a class. Its owner buys something to show parents every week about what their child explained, which a mark book does not give him: three questions for tonight, starting with what the child taught wrong (given when a child teaches alone; the class screen has no such card), and a comment on each pupil for the teacher to copy and edit.

- **The schools we would ask first: 162, with 76,099 pupils** in grades 1 to 9.
- **25,000 ₫ a pupil a month** (about US$1), billed to the school. Model calls take about 6,800 ₫, an upper figure: if every pupil taught three times a week, at school or on a family phone. About 18,000 ₫ is left, before hosting, payment fees, support and any paid speech recognition.
- **The aim for year one: 10 of the 162**, about 470 pupils each. 4,700 × 25,000 ₫ = 117.5 million ₫ a month (about US$4,500). A sum, not a forecast.

After that:

- 1,871 foreign-language and informatics centres, not all of which teach children.
- Public schools: 96 in 100 of the city's 1.71 million pupils in grades 1 to 9.
- The second step, after the first ten schools, untested: a public school that wants it for every class. With parents' agreement it may collect up to 110,000 ₫ a pupil a month for technology and digital-learning services; whether that could pay for this tool is not known.

### Where it stands

**Runs today, by typing, on our machine:** everything described above.

**The main limits** (all of them: `docs/NOTES.md`):

- **Users.** No child, teacher, family or classroom has used it. Every sentence in our tests and film was typed by us or written by a model. No person has timed the try-out.
- **Voice.** It is made to be taught aloud, and no person has taught it by voice. A machine voice reached the marked paper in Vietnamese only, often misheard.
- **Agora.** The room for online classes, one device a child, is written with Agora RTC and Agora Signaling and unit-tested. It has not run on Agora's servers. AGORA-STATUS-TO-FILL
- **Marks.** No teacher has marked the same sessions. A wrong idea is sometimes filed under a neighbouring idea, and a teacher cannot yet overrule a mark.
- **Buyers.** We have asked no school, and no owner has seen the price. What it costs to win a school is not known. Some of the 162 are international schools that may not buy. Payment is not built. The public schools' fee rule we know from newspaper reports, not its text.
- **Stored words.** There are no accounts, so anyone with a lesson's class code can send its board a paper under any name. Nothing yet deletes what is stored.
- **The public address.** Without our model key, or past the day's budget, the goldfish there offers a recorded session. Saving a teacher's own lesson and its board has run on our machine, not yet there.
- **Learning.** Do children learn more with it? "I don't know. Nobody has measured it," says the goldfish.

### What happens to a child's words

What a child types goes as text to our server and on to Anthropic's model. Speech becomes text in the browser (Chrome sends the sound to Google); we store no sound. A teacher's own lesson stores each paper under a name or roll number; the class screen recommends numbers. Before any child's sentence is kept, the pilot writes the rule: who can delete it, and after how long.

### Our one ask

An introduction to one class in Ho Chi Minh City, in a non-public school, for two weeks. Its teacher marks each key idea without seeing the goldfish's paper. If the two do not match, the class board does not ship until a teacher can overrule a mark (`docs/PILOT.md`).

### Built with, and acknowledgements

Built during the contest by one person, OWNER-NAME-TO-CONFIRM, with Claude Code as the tool. First commit: 25 Dec 2026; submissions opened 22 Dec.

- **Models:** Claude Haiku 5.5 and Claude Opus 5.6 through the Anthropic API and @anthropic-ai/sdk; Claude Sonnet 5.6 for comparison.
- **The app:** Next.js, React, react-dom, TypeScript with its type packages, zod, the create-next-app starter, Vercel and @vercel/blob.
- **In the browser:** the Web Speech API, Web Audio, BroadcastChannel; for the online room agora-rtc-sdk-ng, agora-rtm and agora-token.
- **To build, test and present:** Vitest, tsx, ESLint with eslint-config-next, playwright-core with Google Chrome, ffmpeg and ffprobe, espeak-ng (the machine voice), the DejaVu Sans font, Node.js, npm, git and GitHub.
- **Typefaces:** Be Vietnam Pro and Patrick Hand (SIL Open Font License, Google Fonts).
- **Content:** the lessons, pictures and sounds are our own.
- **Prior work:** in Vanderbilt's Betty's Brain (Leelawong and others, IAAI 2003) children taught a computer pupil by drawing concept maps. We add ordinary Vietnamese, every mark tied by code to the child's sentence, and a class board.
- **Sources** for every figure: the repository's README.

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
13. vercel

Add `agora-rtc` and `agora-signaling` only if the room has run against Agora's servers by the final edit.

## The film

2:06.7, 1920 by 1080, recorded from the running product on 26 Dec. It opens on the joke: the marked paper with its red 3/6 and the goldfish's line, then the sentence, then "One teacher, 39 pupils. A minute to hear each child explain is 39 minutes." From 1:07 a class of five made-up pupils teaches at one computer; the fifth says that clouds are white cotton wool, the goldfish writes that down too, and the paper reads 4 out of 6. It is typed and says so on screen; no person speaks in it. The end card carries https://ca-vang.vercel.app. The plan and every caption are in [docs/FILM.md](FILM.md); the takes, the times and the measured sound levels are in `film/README.md`.

There are two files with the same pictures and the same goldfish tones. Nobody has listened to either: the levels were measured only.

- `film/ca-vang-film.mp4`: the tones alone, with silence between them, the longest 33.6 seconds.
- `film/ca-vang-film-music.mp4`: the same with a quiet bed under it, made by the build's own code. No measured silence.

To do, in this order:

1. Listen to both files from start to end, choose one, and upload only that one to YouTube, public, titled "Cá Vàng: the AI is the pupil (demo, 2 minutes)". Its address replaces `FILM-ADDRESS-TO-FILL` in this file, the README and `pitch/deck.html`.
2. To add your voice, optional: watch the film with the sound off and read each paragraph of the narration in `docs/FILM.md` aloud when its first caption appears (the start times are listed in `film/README.md`). Record it as one audio file that starts when the film starts, save it as `film/voice/narration.m4a` (or .wav or .mp3), and build again with the command below. The build lowers the tones and the bed under the voice, in both files; nothing else changes.
3. A short film of a person teaching it aloud, optional: save it as `film/voice/take.mp4` (or .webm or .mov), up to 8 seconds. The build lays it in before the class; the film then runs 2:14.7.

The build, with no model call, two to four minutes:

    nice -n 15 npx tsx scripts/film/build.mts --address https://ca-vang.vercel.app

## Pictures

1. `pitch/shots/03-paper.png`: 3 out of 6. "But I wrote what you taught me!" says the goldfish. Question 2 is wrong "because you said" clouds are smoke.
2. `pitch/shots/04-paper-rows.png`: Never taught: "I don't know. Nobody taught me this." Beside the paper, three questions for a parent to ask tonight.
3. `pitch/shots/02-teach.png`: It writes down only what the child says, mistakes included, and says the child's words back.
4. `pitch/shots/13-one-screen.png`: In class, one computer. The teacher taps who is speaking, and the words go up under the name. (Made-up names.)
5. `pitch/shots/15-class-on-board.png`: One tap after the quiz, and the board shows the session: "Just taught: 4 pupils, 4 sentences, 1 of them wrong", with the wrong sentence tagged "just taught". (Sample board: a made-up class plus the session just taught, kept in that tab only.)
6. `pitch/shots/08-board-grid.png`: The goldfish gets the mark: the number stands under "Cá Vàng's paper". The child gets a comment to copy. (Sample class, made up.)
7. `pitch/shots/16-parent-card.png`: What goes home: three questions to ask tonight, starting with the idea that was taught wrong.
8. `pitch/shots/14-tryout.png`: The try-out in English: five ready-made sentences to tap, no microphone.

All were retaken from the running product on 26 Dec (commit `3f40a81`), and the deck rebuilt from them; [pitch/shots/README.md](../pitch/shots/README.md) says what each shows. The README opens with 03 and 02; the deck uses 02, 03, 04, 07, 12, 13, 14, 15 and 16, and its cover uses the gallery card. The closing paragraph of `pitch/shots/README.md` ("In the deck now") is behind these lists and is still to be corrected.

## Before sending

- Open https://ca-vang.vercel.app/api/health and see that `model` is not `no_key`. On 26 Dec, 13:21 IST, it was `no_key`: the key is set on Vercel by the builder ([DEPLOY.md](DEPLOY.md), section 3) and takes effect only after another production deployment. Without it the try-out plays a recorded session, and "It will believe you" in the About text, the README and the deck is not true there. Nothing goes out before this check passes.
- When it has passed, type one wrong sentence of your own on the public address and see that the goldfish writes it down. Then, in the README's row "The public address", delete the sentence that begins "On 26 Dec the model key was not yet set there".
- On the public address, make a lesson at `/make`, teach it in a private window, and open its board ([DEPLOY.md](DEPLOY.md), section 6). When that has worked, delete the sentence "Saving a teacher's own lesson and its board has run on our machine, not yet there." from the About text, the README and the deck's status page. Until then it stays. The sentence before it, about the model key and the day's budget, is true on any day and stays.
- The deck at https://ca-vang.vercel.app/deck.pdf is the one deployed last. On 26 Dec it was still the earlier deck of 12 pages; the one in this repository has 11. Deploy again after the last change to `pitch/deck.html`, and open the address to see the 11.
- The pictures were taken again after the listening changes of 26 Dec and compared with the ones in `pitch/shots`: none had to be replaced. The teach and class screens changed once more after that (the goldfish's thought, "Let me think…", and the class screen's list of crossed-out ideas); no picture shows either moment, and the pictures were not compared again. No paper among them shows a row marked "Crossed out" or "Added when reading the notebook again before the quiz". If a screen changes again, retake them and rebuild the deck.
- The repository is public. At the last check it was private, so its address answered "not found" to a signed-out visitor, and nothing in it could be checked. Before opening it: choose a licence, add a LICENSE file and one line in the README; decide whether `film/README.md` (the film's build notes) and this page stay in it; and know that the first commit's author address becomes public with it.
- No `TO-FILL` and no `TO-CONFIRM` is left in this file, in README.md, in the deck or in the other documents. After changing `pitch/deck.html`, rebuild both PDFs: `nice -n 15 npx tsx scripts/look/deck.mts`, then deploy again so that `/deck.pdf` is the new one.
- Each link opens in a private window, signed out. The film is public, not unlisted. Play it for ten seconds.
- Time the try-out once by hand, from the first tap to the marked paper. If a person needs longer than 40 seconds, change the button's label on the product's first screen, and the label where this page, the README and the deck quote it. If not, delete "No person has timed the try-out" from the About text, the README and the deck.
- Tap "Send to a parent" once on a real phone and read the message it shares.
- A Vietnamese speaker has read the interface and the children's sentences. So far the Vietnamese has been checked by a second model, not by a person.
- If the form does not draw a Markdown element, turn it into plain lines.
- The status says Submitted, not Draft.

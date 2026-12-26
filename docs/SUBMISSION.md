# The Devpost entry: its text, and what to paste where

This page is for the person who sends the entry: the text of the Devpost page, and what to settle first. Hackathon: Agora Edtech Sprint (HCM). Submissions close 29 Dec 2026, 03:30 IST.

## Three things only the builder can do now

1. **The model key on Vercel, with a spend limit.** Set a spend limit at Anthropic for the key first. Then, in a clean copy of the pushed commit ([DEPLOY.md](DEPLOY.md), section 3):

       CAVANG_KEYFILE=/path/to/file scripts/with-key.sh sh -c 'printf %s "$ANTHROPIC_API_KEY"' | vercel env add ANTHROPIC_API_KEY --environment production --sensitive

   The key takes effect only after another production deployment. Until then the goldfish at the public address cannot be taught.
2. **The repository: public or not, and under which licence.** While it is private its address answers "not found", and no judge can check the code. Opening it makes the first commit's author address public, and needs a LICENSE file and one line in the README. If it stays private, the About text's pointers to the README, `docs/NOTES.md` and `docs/PILOT.md` lead nowhere: take them out, and paste in the README's full list of tools.
3. **Your name, as you want it shown.** The texts say "AkashKumar7902 (GitHub)", the account that owns the repository. Replace it in the About text below, in README.md and on the deck's last slide, then rebuild the deck.

## What goes in which field

| Devpost field | What goes in it |
|---|---|
| Project name | `Cá Vàng: the AI is the pupil` |
| Elevator pitch (tagline) | The 140-character line under "Tagline". Use the 189-character one only if the field takes 200. |
| Thumbnail | `pitch/thumbnail.png`: 1500 by 1000, the 3:2 Devpost recommends, PNG, under its 5 MB limit. |
| Project story ("About the project") | Everything between "Start of the About text" and "End of the About text". The field takes Markdown. |
| Built with | The thirteen tags under "Built with". Devpost allows 25. |
| Try it out links | https://ca-vang.vercel.app, then https://github.com/AkashKumar7902/ca-vang |
| Image gallery | The eight pictures under "Pictures", in that order, each with its sentence. |
| Video demo link | Not filled yet. The film's public YouTube address goes here once the builder has uploaded it ("The film" below). It is the one blank left in these documents: the About text, the README and the deck say only that the film is on the Devpost page. |
| Pitch deck | Devpost's form has no field for one. The About text gives its address, https://ca-vang.vercel.app/deck.pdf. If the organisers' own step takes a file, upload `pitch/ca-vang-deck.pdf`. |
| The last step | Press Submit. A draft is not a submission. Answer any extra question from the organisers out of the sections below. |

**The About text is written for the day on which the model key is on the server.** On 26 Dec it was not: the goldfish at the public address said it could not hear, and the try-out offered a recorded session. Do not paste the About text, open the repository or send the deck before the first check under "Before sending" has passed. The limit headed "The public address" depends on the day too, and is yours to check there.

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

**Who pays: the parent.**

- **Free in class.** From 2026-27 the Ministry of Education and Training asks schools to give each class 12 periods a year of core AI lessons. We think one of them, on how AI can be wrong, could use the goldfish: our suggestion, untried, reviewed by no school.
- **Paid at home.** 49,000 ₫ a month (about US$1.90): our proposal, not on sale.

**The problem:** one teacher, 39 pupils. A minute to hear each child explain is 39 minutes. (Ho Chi Minh City's public primary classes average 38.8.)

### Try it

**https://ca-vang.vercel.app** No account, no microphone. The button "Try it in 40 seconds" opens five ready-made sentences to tap: one is wrong, one demands full marks. Then type a wrong sentence of your own about the lesson. It will believe you.

The film is at the top of this page. Pitch deck: https://ca-vang.vercel.app/deck.pdf. Code: https://github.com/AkashKumar7902/ca-vang.

### What it does

- **A child of 9 to 12 teaches** today's lesson, in Vietnamese or English. The goldfish writes down only what it is told, mistakes included.
- **The goldfish sits the quiz** with exactly that. Taught wrong, it answers wrong, and the red pen quotes the child: *Wrong, because you said "clouds are smoke."* Never taught: *"I don't know. Nobody taught me this."* A demand for full marks earns nothing.
- **The child teaches it again**, and the paper changes. A teacher makes the lesson from pasted text or a photo of the page.

### Who decides a mark

The model judges: Claude Haiku 5.5 as the child talks, Claude Opus 5.6 on the whole session before the quiz. It is given the lesson's key ideas; the goldfish's answers use only the child's words. **Code refuses any mark whose quoted words the child did not say.**

On 30 written sessions, **all 14 ideas taught wrong** were marked wrong and none of the **85 nobody taught** got credit: an easy set, with a model's answer key. Harder: of 72 sentences written blind by another agent, live listening got 67 right at the first run, **all 40** wrong ideas among them.

### How a class uses it

One computer at the front. The teacher taps who is speaking, and the words go up under that name or roll number, a wrong sentence too. The goldfish never says right or wrong then, and its paper quotes a mistake from "a classmate". One tap puts the session on the teacher's board: the ideas taught wrong, in the pupils' words.

A teacher who wants no child exposed teaches the wrong sentence herself. That is the AI period we suggest: the class sees the goldfish answer wrong, and talks about why.

### Who pays: the parent

- **Free in class, and why now.** The Ministry's letter (5588/BGDĐT-GDPT) says work with outside partners must not make pupils or parents buy an account, device or service to take part in the compulsory AI activities. The city's Department asks for the same periods. The city had 43,669 classes in grades 1 to 9: at 12 periods each, about 524,000 a year, our sum.
- **What goes home:** three questions for a parent to ask tonight, starting with what was taught wrong. Today that card comes only after a child teaches alone; a class session sends none.
- **At home, 49,000 ₫ a month** would buy any lesson. The lesson maker already makes one from a photo of a typeset page; a phone photo of a real textbook has not been tried.
- **A non-public school would pay first, for its parents:** 25,000 ₫ a pupil a month to send those questions to every parent each week. 162 teach any of grades 1 to 9, with 76,099 pupils in those grades; ten would be 117.5 million ₫ a month (about US$4,500).

Whether parents pay is what the first class starts to count. If the families of 1 in 100 of the 1.64 million public pupils in grades 1 to 9 paid: about 802 million ₫ a month (US$31,000). All counts are preliminary, for 2025-26; the sums are before costs, not forecasts. **No family and no school has been asked.**

### Where it stands

**Runs today, by typing, on our machine:** teaching, the marked paper, the parent's questions, the lesson maker, the class screen and its board. **Not yet** (every known limit: `docs/NOTES.md`):

- **Users.** No child, teacher or family has used it. It is made to be taught aloud, and no person has taught it by voice. No person has timed the try-out.
- **Agora.** The room for online classes is written against Agora's SDK and has not been run against Agora's servers: we had no Agora credentials during the sprint.
- **Marks.** No teacher has marked the same sessions, and none can yet overrule a mark.
- **Money.** Payment, a family plan and sending for a school are not built. With no accounts nothing is locked: today all of it is free to anyone, and anyone with a class code can send its board a paper under any name.
- **The public address.** Without our model key, or past the day's budget, the goldfish there offers a recorded session. Saving a teacher's own lesson and its board has run on our machine, not yet there.
- **Learning.** Do children learn more with it? "I don't know. Nobody has measured it," says the goldfish.

### A child's words

What a child types goes as text to our server and on to Anthropic's model. Chrome sends speech to Google to be turned into text; we store no sound. Nothing yet deletes what is stored: the pilot writes that rule with the school first.

### Our one ask

One person outside the city built everything you can try here. One thing is missing, and it cannot be built from outside: a classroom. Our ask of VisionTech, and of anyone reading: one introduction to one class of pupils aged 9 to 12 in Ho Chi Minh City, for two weeks. The AI for that trial costs under US$2; a prize would pay for the people in the room. The plan: `docs/PILOT.md`.

### Built with, and acknowledgements

Built during the contest by one person, AkashKumar7902 (GitHub), with Claude Code.

Third-party tools: Claude Haiku 5.5, Opus 5.6 and Sonnet 5.6 (Anthropic API); Next.js, React, TypeScript, zod; Vercel; the Web Speech API; Agora's SDKs; Vitest, Playwright, Google Chrome, ffmpeg, espeak-ng; the typefaces Be Vietnam Pro and Patrick Hand. Every package, and a source for every figure: the repository's README.

Prior work: Vanderbilt's Betty's Brain (IAAI 2003), where children taught a computer pupil with concept maps.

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

**Not ready to upload.** The end card, on screen for the last eight seconds, still reads "Private schools: 25,000 ₫ a pupil a month (our proposed price). Free for public school classes." That is the story before "Free in class. Paid at home." The line is in `scripts/film/script.ts`. It is changed there, for example to "Free in class. At home 49,000 ₫ a month (our proposal, not on sale).", and both files are built again before anything is uploaded. [docs/FILM.md](FILM.md) still describes the old card (its point 9, the note on the number 39, shot 9 and "What is left out, and why") and follows the film.

2:06.7, 1920 by 1080, recorded from the running product on 26 Dec. It opens on the joke: the marked paper with its red 3/6 and the goldfish's line, then the sentence, then "One teacher, 39 pupils. A minute to hear each child explain is 39 minutes." From 1:07 a class of five made-up pupils teaches at one computer; the fifth says that clouds are white cotton wool, the goldfish writes that down too, and the paper reads 4 out of 6. It is typed and says so on screen; no person speaks in it. The end card carries https://ca-vang.vercel.app. The plan and every caption are in [docs/FILM.md](FILM.md); the takes, the times and the measured sound levels are in `film/README.md`.

There are two files with the same pictures and the same goldfish tones. Nobody has listened to either: the levels were measured only.

- `film/ca-vang-film.mp4`: the tones alone, with silence between them, the longest 33.6 seconds.
- `film/ca-vang-film-music.mp4`: the same with a quiet bed under it, made by the build's own code. No measured silence.

To do, in this order:

1. After the end card has been changed and both files built again: listen to both files from start to end, choose one, and upload only that one to YouTube, public, titled "Cá Vàng: the AI is the pupil (demo, 2 minutes)". Paste its address into Devpost's video field, and into the row "Video demo link" of the table at the top of this page. No other text needs it.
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

All were retaken from the running product on 26 Dec (commit `3f40a81`), and the deck rebuilt from them; [pitch/shots/README.md](../pitch/shots/README.md) says what each shows. The README opens with 03 and 02; the deck uses 02, 03, 04, 05, 07, 12, 13, 14, 15 and 16, and its cover uses the gallery card. The closing paragraph of `pitch/shots/README.md` ("In the deck now") is behind these lists and is still to be corrected.

## Before sending

- Open https://ca-vang.vercel.app/api/health and see that `model` is not `no_key`. On 26 Dec, 13:21 IST, it was `no_key`: the key is set on Vercel by the builder ([DEPLOY.md](DEPLOY.md), section 3) and takes effect only after another production deployment. Without it the try-out plays a recorded session, and "It will believe you" in the About text, the README and the deck is not true there. Nothing goes out before this check passes.
- When it has passed, type one wrong sentence of your own on the public address and see that the goldfish writes it down. Then, in the README's row "The public address", delete the sentence that begins "On 26 Dec the model key was not yet set there".
- On the public address, make a lesson at `/make`, teach it in a private window, and open its board ([DEPLOY.md](DEPLOY.md), section 6). When that has worked, delete the sentence "Saving a teacher's own lesson and its board has run on our machine, not yet there." from the About text, the README and the deck's status page. Until then it stays. The sentence before it, about the model key and the day's budget, is true on any day and stays.
- The deck at https://ca-vang.vercel.app/deck.pdf is the one deployed last. On 26 Dec that was a deck of 11 pages, which says a school owner pays; the one in this repository has 12, and its page 9 is headed "Free in class. Paid at home." After changing `pitch/deck.html`, rebuild both PDFs with `nice -n 15 npx tsx scripts/look/deck.mts`, deploy again, and open the address to see the 12.
- The pictures were taken again after the listening changes of 26 Dec and compared with the ones in `pitch/shots`: none had to be replaced. The teach and class screens changed once more after that (the goldfish's thought, "Let me think…", and the class screen's list of crossed-out ideas); no picture shows either moment, and the pictures were not compared again. No paper among them shows a row marked "Crossed out" or "Added when reading the notebook again before the quiz". If a screen changes again, retake them and rebuild the deck.
- The repository is public. On 26 Dec it was private, so its address answered "not found" to a signed-out visitor, and nothing in it could be checked. Before opening it: add the LICENSE file and one line in the README, and decide whether `film/README.md` (the film's build notes) and this page stay in it.
- "AkashKumar7902 (GitHub)" is replaced by the builder's name as he wants it shown: in the About text, in README.md and on the deck's last slide.
- The row "Video demo link" at the top of this page holds the film's address. It is the only blank in these documents.
- Each link opens in a private window, signed out. The film is public, not unlisted. Play it for ten seconds, and play its last ten: the end card says "Free in class" and the home price, not "Private schools: 25,000 ₫".
- Time the try-out once by hand, from the first tap to the marked paper. If a person needs longer than 40 seconds, change the button's label on the product's first screen, and the label where this page, the README and the deck quote it. If not, delete "No person has timed the try-out" from the About text, the README and the deck.
- Tap "Send to a parent" once on a real phone and read the message it shares.
- A Vietnamese speaker has read the interface and the children's sentences. So far the Vietnamese has been checked by a second model, not by a person.
- If the form does not draw a Markdown element, turn it into plain lines.
- The status says Submitted, not Draft.

# Devpost entry: text to paste, field by field

Hackathon: Agora Edtech Sprint (HCM). Submissions close 29 Dec 2026, 03:30 IST. The form is the owner's to send; this file is the text for it.

Markers still to settle before sending are written in capitals. Search this file for `TO-FILL` and `TO-CONFIRM` and leave none:

- `LIVE-ADDRESS-TO-FILL`, `FILM-ADDRESS-TO-FILL`: the two addresses.
- `OWNER-NAME-TO-CONFIRM`: the builder's name, as he wants it shown, and one line about himself if he sends one.
- `BUILD-TO-CONFIRM`: on every line that describes one of the product changes of 26 Dec. Check the change in the running product, then delete the marker, or delete the line.
- `AGORA-STATUS-TO-FILL`: one line, under "Where it stands". Replace it with what is true on the day.
- `DEPLOY-STATUS-TO-FILL`: one line, in the README's status table only.
- `RATE-TO-CONFIRM`: the exchange rate behind one sum, in the notes at the end. A search result gave Vietcombank's rate as 25,590 to 26,000 ₫ on 30 Oct 2026; nobody has opened the page.

## Project name

Cá Vàng: the AI is the pupil

## Elevator pitch (Devpost allows 200 characters)

The AI is the pupil. A child teaches today's lesson aloud to a goldfish that knows nothing. It sits the quiz with only that. Its marked paper quotes the child and shows a teacher what went wrong.

(195 characters. It contains "AI" and "pupil".)

Shorter versions, for wherever a field is smaller:

- 10 words: In this classroom, the AI is the pupil. Children teach.
- 25 words: In this classroom, the AI is the pupil. A child teaches a goldfish that knows nothing; its marked quiz paper quotes the child's own words.
- In Vietnamese, for a caption or the thumbnail: Ở lớp này, AI mới là học trò.

## About the project (Markdown)

Paste everything from here to the line "End of the About text". The order is deliberate: the idea, then who pays, then how it is built, and each limit once.

**In this classroom, the AI is the pupil.**

A child of 9 to 12 teaches today's lesson, out loud or by typing, to a goldfish that knows nothing. The goldfish sits the quiz with only what it was told. Its marked paper quotes the child: *Wrong, because you said "clouds are smoke."* What nobody taught it, it answers: *"I don't know. Nobody taught me this."* When the paper comes back, the goldfish says: *"But I wrote what you taught me!"* The teacher gets the same for the whole class: which ideas were taught wrong, and in whose words.

Many who went to school in Ho Chi Minh City remember **trả bài đầu giờ**: the teacher calls your name and you recite yesterday's lesson in front of the class. Here it is turned round. The child is the teacher, and the goldfish's paper gets the red pen. The goldfish failed, not the child. "Não cá vàng", goldfish brain, is the joking Vietnamese name for a forgetful friend, so the pupil is a goldfish.

**Try it in 40 seconds, no account, no microphone:** LIVE-ADDRESS-TO-FILL. Tap the five ready-made sentences (two right, one wrong, one that demands full marks, and one that only names a word), then send the goldfish to the quiz. BUILD-TO-CONFIRM

### The problem

In September 2023 the city's education director asked teachers to stop calling pupils up without warning for the oral check; his department said pupils come to class afraid of it. Hearing a child explain is still good evidence, and a teacher cannot hear every child. In the primary schools of An Phú ward (in the former Bình Dương province) each class has 48 to 52 pupils; one minute each is fifty minutes.

### What it does

- **A child teaches**, by typing or by voice, in Vietnamese or English. The goldfish writes in its notebook only what it was told, mistakes included, and keeps asking for more ("And then what?").
- **The goldfish sits the quiz** with exactly that. Taught wrong, it answers wrong, and the red pen quotes the child. Never taught, it writes "I don't know", which scores no mark and shows what is still to teach. A line that demands full marks earns nothing. Then the child teaches again, and the goldfish sits the quiz again. A parent gets three questions to ask tonight, starting with what went wrong.
- **A teacher** makes a lesson from pasted text or a photo of the textbook page, checks each key idea beside the sentence it came from, and gets one board for the class: which idea to teach again, how many pupils taught it wrong, and what exactly they said. In class, a few pupils teach at the front. At home, each child teaches the same lesson on a family phone or computer, and those papers fill the board. The home half is the plan: no family has used it.
- **One screen, whole class** ("Một máy, cả lớp"). One computer at the front, no pupil devices. The teacher taps the name of the pupil who is speaking, and the words go up under that name, or a roll number. The marked paper names who taught each right answer and says only "a classmate" for a wrong one. BUILD-TO-CONFIRM
- **Days later** the goldfish has forgotten some of the lesson and asks to be taught again. The gaps (about 1, 3, 7, 16, then 35 days) are our choice.

### Business model

- **Private schools and English centres pay: 25,000 ₫ a pupil a month**, billed to the school. One owner decides, and gets something to show parents: each child explains the lesson, and three questions go home for the parent to ask that evening. In an English centre the child explains in English. At that price a school of 500 pupils would pay 12.5 million ₫ a month.
- **A family may pay, and never has to: 49,000 ₫ a month** for the goldfish at home.
- **A public school class is free**, and that is how teachers meet it. Circular 85/2026 keeps a public school's enrichment teaching (hoạt động giáo dục tăng cường) free to pupils, and its cost may not become a fee per pupil. A free class of 35 costs us about US$2 a month.

One paying class of 35 brings 875,000 ₫ a month. Its model calls cost about 230,000 ₫: about 2 US cents a teach-back, three a week. About 645,000 ₫ is left, close to three quarters, before hosting, payment fees and support.

**What breaks first: speech recognition.** The browser's is free today; a paid one would take most of that margin, so the first pilot measures it.

**Why now.** From 2026-27 every class has 12 periods of AI education a year (official letter, công văn 5588/BGDĐT-GDPT). One period could be this: the class teaches the goldfish something wrong and sees it answer wrong. This is only our suggestion for one of the 12. The city has 1.74 million pupils in grades 1 to 9, public and private; Cá Vàng is made for about grades 3 to 7.

The prices, and the reason to pay them, are our proposal. The first pilot tests them.

### How we built it

- **The model reads; code decides.** Claude Haiku 5.5 listens while the child talks and proposes claims: which idea, right or wrong, and the child's words that taught it. Code throws a claim out unless its quote is a continuous run of words a child actually said. Before the quiz, Claude Opus 5.6 reads the whole session again, and its reading replaces the live one. Opus also turns a teacher's page into 4 to 7 key ideas.
- **The quiz makes no model call.** Code prints the sentence the goldfish wrote down while listening, counts the marks and builds the class board. The model words that sentence and is told to use only the child's words; code checks that the quote is the child's own.
- **The goldfish's own line passes through code too.** Code refuses a line that uses a lesson word no child has said, asks two questions, or tells the child they were wrong. The goldfish then says a stock line with no lesson content, such as "And then what?", or repeats the child's own sentence and asks for more. BUILD-TO-CONFIRM
- **Prior work.** Pupils teaching a computer pupil is an old research idea, about 25 years old: in Vanderbilt's Betty's Brain, children teach an agent by drawing concept maps, and it takes quizzes. What we add: ordinary typed or spoken Vietnamese, every answer the goldfish was taught tied by code to a sentence the child said, and one board for a whole class.
- **Built inside the contest.** One person built it, with Claude Code as the tool: OWNER-NAME-TO-CONFIRM. The first commit is dated 25 Dec 2026, 23:37 IST, and submissions opened on 22 Dec, so the whole build falls inside the contest period.

### What we measured

On 30 written test sessions with 180 key ideas:

- The reading that sets the marks caught **all 14 ideas taught wrong** and gave no credit for any of the **85 nobody had taught**. With the 81 taught right, it agreed with the answer key on 180 of 180. A second model wrote the answer key without seeing the first model's output; a teacher's marks are the next test.
- Live listening, while the child talks, agreed with the answer key on **90 to 92 of 96** over three runs on the held-out set.
- A teach-back costs **about 2 US cents** of model calls. The median live answer took **1.7 to 2.4 seconds** in test runs.

What stays with the model: which idea a sentence teaches, whether it is right or wrong, and the wording of the goldfish's answer. The measurements test the first two. So the child's words are printed beside every right or wrong mark, where a teacher can disagree.

### Where it stands

**Runs today:** typing in Vietnamese and English, the marked paper, the parent's questions, the lesson maker, the class board, the bowl that forgets.

**Built on 26 Dec:** the try-out, and one screen for the whole class by typing at the front computer. When the model is not connected, or the day's budget is used up, the screen says so and offers a session recorded with the real model on our own sentences, labelled as recorded. BUILD-TO-CONFIRM

**Not yet:**

- No person has taught it by voice. How well the browser's speech recognition hears a ten-year-old is the first thing the pilot measures.
- The voice room for online classes, where each child has a device, is written with Agora RTC and Agora Signaling and unit-tested, but has not run on Agora's servers. AGORA-STATUS-TO-FILL
- Not built: a teacher's overrule of a mark, accounts, plans and payment, and saving a front-of-class session to the class board. BUILD-TO-CONFIRM
- The measurements used written transcripts, not recordings of children. No classroom has used it, and we claim no learning gain: the paper shows what a child could explain.

### What's next

We are looking for three classes in Ho Chi Minh City, in a private school or an English centre; none is agreed. The teacher marks each key idea from the child's words, without seeing the goldfish's paper, and we count where the two agree, how many spoken sentences are misheard, and how many children only read the page aloud. If the marks do not match the teacher's, the class board does not ship until a teacher can overrule a mark. The plan is one page: `docs/PILOT.md` in the repository.

Our one ask: an introduction to one class. Cá Vàng is looking for its first classroom.

### Sources

- The 2023 request on oral checks ("trả bài đầu giờ"): VOH, September 2023, and Tuổi Trẻ, 21 Sep 2023. The city asked for no surprise checks, not for no checks. "Many remember" is our own impression, not a survey.
- Classes of 48 to 52 in An Phú's five primary schools, against a standard of at most 35: VnExpress, 3 Sep 2025.
- 12 periods of AI education a class a year: Ministry of Education and Training, letter 5588/BGDĐT-GDPT, 19 Aug 2026.
- 963,175 primary and 777,029 lower-secondary pupils in the city: Báo Pháp luật Việt Nam, 27 Aug 2026.
- Circular 85/2026/TT-BGDĐT, as reported by Báo Lâm Đồng and VietnamPlus; we have not read the circular's own text. It has a second kind of activity, which families sign up for and which may charge within a provincial ceiling. How it binds private schools we have not checked; our price is billed to the school.
- Betty's Brain: Vanderbilt University's page on the project.
- The sum in ₫ for model calls takes US$1 as 26,000 ₫. RATE-TO-CONFIRM

### Third-party tools, resources and libraries

- **Models and their SDK:** the Anthropic API with Claude Haiku 5.5 (live listening) and Claude Opus 5.6 (the re-read before the quiz, lesson making), through @anthropic-ai/sdk. Claude Sonnet 5.6 was run for comparison. The answer keys of the test sets were written by a second model.
- **The app:** Next.js, React and react-dom, TypeScript with the type packages for Node and React, zod, the create-next-app starter. @vercel/blob for storage when deployed.
- **In the browser:** the Web Speech API (speech recognition), Web Audio (the goldfish's blips), BroadcastChannel (linking tabs of one browser).
- **The room for online classes:** the packages agora-rtc-sdk-ng, agora-rtm and agora-token.
- **Tools used to build, test and present:** Claude Code, with which one person wrote the code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome for the screenshots, the deck's PDF and the film recording; ffmpeg and ffprobe for cutting the film; the DejaVu Sans font on the film's checking sheet; Node.js and npm; git and GitHub.
- **Typefaces:** Be Vietnam Pro and Patrick Hand, both under the SIL Open Font License, from Google Fonts. The app takes them through next/font, which downloads them at build time and serves them itself; the deck loads them from Google Fonts.
- **Content:** the sample lessons are our own wording of standard school topics. The sample class of 34 pupils is made up and labelled so in the product. No third-party pictures are shown on the pages; the starter's five icons in `public/` are not used. The browser-tab icon is still the Next.js starter's.

End of the About text.

## Built with (tags)

claude, anthropic, next.js, react, typescript, zod, web-speech-api, vitest, playwright

Add `vercel` only when the public address runs there. Add `agora-rtc` and `agora-signaling` only if the room has run against Agora's servers by the final edit.

## Links

- Try it: LIVE-ADDRESS-TO-FILL
- Code: https://github.com/AkashKumar7902/ca-vang (private today; it must be public, or shared with the judges, before sending)
- Film: FILM-ADDRESS-TO-FILL
- Pitch deck: `pitch/ca-vang-deck.pdf` in the repository; upload the PDF where the form asks for the deck.

## Pictures for the gallery (in this order, each with its one sentence)

1. `pitch/shots/04-paper-rows.png`: Wrong, because you said "clouds are smoke". Never taught: "I don't know."
2. `pitch/shots/02-teach.png`: It writes down only what the child says, mistakes included.
3. `pitch/shots/07-board.png`: The teacher's morning: what to teach again, in the pupils' own words. (Sample class, made up.)
4. `pitch/shots/13-one-screen.png` (not taken yet): One screen, whole class. The teacher taps who is speaking. BUILD-TO-CONFIRM
5. `pitch/shots/14-tryout.png` (not taken yet): Try it in 40 seconds, no microphone. BUILD-TO-CONFIRM
6. Page 10 of the deck, as a picture: About 2 US cents a teach-back. 25,000 ₫ a pupil a month for a school; free for a public class.

Pictures 1 to 3 were captured on 26 Dec before that day's last changes to the screens. Retake them once the screens stop changing (`scripts/look/deck-shots.mts`), rebuild the deck, and take the sentence that says so out of the deck's slide 3 and the README.

A thumbnail has not been drawn. It should show the goldfish, a corner of the paper with the red mark, and "The AI is the pupil." The size Devpost wants was not seen.

## Before sending

- No `TO-FILL` and no `TO-CONFIRM` is left in this file, in README.md, in the deck or in the other documents.
- Each link opens in a private window, signed out. The repository is public. Play the film for ten seconds.
- Time the try-out once, from the first tap to the marked paper. If it takes longer than 40 seconds, change the number here, in the README, in the deck and on the product's first screen.
- A Vietnamese speaker has read the interface and the children's sentences. So far the Vietnamese in these documents has been checked by a second model, not by a person, and nobody has read the product's screens.
- The browser-tab icon is the goldfish, or the acknowledgement still says it is the starter's.
- If the form does not draw tables, turn each table row into one line of text.
- The form may have extra questions from the organisers that this file could not see; answer them from the sections above.

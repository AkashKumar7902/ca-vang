# How Cá Vàng works

In this classroom, the AI is the pupil. A child teaches a goldfish that knows nothing; the goldfish sits the quiz with only what it was told; every right or wrong mark on its paper quotes the child.

One page. The rule behind all of it: **the model reads, code decides.**

Lines that end in `BUILD-TO-CONFIRM` describe product changes made on 26 Dec 2026. A later pass checks each one in the running product and removes the marker.

## A teach-back, step by step

1. **The child speaks or types.** Speech is turned into text by the browser's own speech recognition (Web Speech API, `vi-VN` or `en-US`). Our server receives text only.
2. **Live listening** (`POST /api/listen`, Claude Haiku 5.5, thinking off). The model gets the lesson's key ideas, what the goldfish already believes, and the recent part of what was said. It returns *claims*: which key idea, taught right or taught wrong, the child's words that taught it, and the sentence the goldfish writes down. It also proposes one short line for the goldfish to say. The median answer took 1.7 to 2.4 seconds in test runs.
3. **The quote check** (`src/lib/engine/claims.ts`, `text.ts`). Code throws out any claim whose quote is not a continuous run of whole words inside one thing a child actually said (compared after lower-casing and dropping punctuation). A claim that cannot point at the child's words does not exist.
4. **The goldfish's own line** (`src/lib/engine/mouth.ts`). The line the model proposed passes through code before the child sees it. Code refuses a line that uses a lesson word no child has said, asks two questions, runs past 140 characters, or tells the child they were wrong ("But you said..."). The goldfish then says a stock line with no lesson content, such as "And then what?" or "Is there more?"; one turn in four, if the child's sentence is short, it repeats that sentence and asks for more. Most of what the goldfish says is now a stock line. The check compares words, so a clue phrased in other words still passes. BUILD-TO-CONFIRM
5. **The re-read before the quiz** (same route, Claude Opus 5.6, low effort). The whole session is read again in one call, and its checked claims **replace** the live ones, so it can also withdraw credit the live listener gave too easily. If this call fails, the quiz uses the live claims and the paper says so.
6. **The quiz** (`src/lib/engine/quiz.ts`), with no model call. Code prints the sentence the goldfish wrote down while listening, counts the marks and lays out the paper. For each key idea: taught right, the goldfish answers with that sentence and is marked right; taught wrong, it answers with the wrong sentence, is marked wrong, and the paper shows the child's words and what the lesson says; never taught, it writes "I don't know. Nobody taught me this." and scores no mark. The model words the goldfish's sentence and is told to use only the child's words. Code checks that the quote is the child's own; in one saved run the child's words were "stomach a" and the goldfish's sentence said "stomata".
7. **Own words** (`ownWords.ts`). The child's words are compared with the lesson text. A session that is mostly the page read aloud is labelled so on the class board.
8. **Forgetting** (`memory.ts`). Each idea it got right starts to fade after about 1, 3, 7, 16, then 35 days. Teaching it again after a gap moves it to the next, longer gap; repeating it straight away does not. Coming back to a lesson after a gap is a well-supported idea; these gaps are our choice. The bowl is a reminder to explain again, not a measure of the child's memory. It lives in the browser, with the bowl on the first screen.

What stays with the model: which idea a sentence teaches, whether it is right or wrong, and the wording of the goldfish's answer. The measurements test the first two. That is why the child's words are printed beside every right or wrong mark, where a teacher can disagree.

Added on 26 Dec: code also checks the goldfish's written sentence, and one that uses a lesson word nobody said is replaced in the notebook by the child's own words. BUILD-TO-CONFIRM

## Trying it without a microphone

The first screen offers "Try it in 40 seconds, no microphone". The visitor taps five ready-made sentences: two right, one wrong, one that demands full marks, and one that only names a word of the lesson. The quiz button lights up when all five are used. The sentences are our own words for what a child might say, and they go through the same listening call as anything typed. The 40 seconds have not been timed. BUILD-TO-CONFIRM

With no model key on the server, or when the day's budget is used up, the goldfish says it cannot hear and the screen offers a button, "Watch a recorded session". It plays a session recorded with the real model on our own sentences (`src/lib/samples/recorded/`), labelled on screen as recorded, with its date. Nothing is sent while it plays. BUILD-TO-CONFIRM

The first screen's top line is the reversal, "In this classroom, the AI is the pupil", and not a claim about learning. BUILD-TO-CONFIRM

## A lesson

A teacher pastes text or photographs a page (`POST /api/lesson`, Claude Opus 5.6). The model returns 4 to 7 key ideas, each with a quiz question, a question for a parent to ask at home, and the sentence of the teacher's material it came from. Code checks that the sentence is really in the pasted text, or, for a photo, in the model's own transcription of the page; an idea whose sentence is not found is shown without one. Either way the screen asks the teacher to check each idea against the material. A lesson can also be made from a topic alone, and then no idea has a source sentence. The class gets a short code; the teacher gets a private link to the class board.

## The class board

When a pupil finishes teaching a teacher-made lesson on their own (not a built-in sample, and not in a class session), the browser sends a report (`POST /api/report`): the name they typed, the mark and quoted words for each idea, the own-words label and counts. `src/lib/engine/board.ts` turns a lesson's reports into the board: ideas ordered by how many pupils taught them wrong or not at all, the wrong sentences grouped with who said them, and a pupils-by-ideas grid. No model call.

## One screen, whole class

"Một máy, cả lớp": one computer at the front of the room and no pupil devices. The teacher pastes the class list, or chooses roll numbers so that no name is on the screen, then taps the pupil who is speaking. What that pupil says is typed at the teacher's computer and goes up under that pupil's name or number, and the same listening as above runs over it. Speaking into that computer is written, and no one has tried it; one microphone for a whole room is the harder case. A sentence entered while no name is tapped is not written down. BUILD-TO-CONFIRM

The marked paper names who taught each right answer and does not name who taught a wrong one: it says "a classmate". While the class teaches, each sentence does stand under its pupil's name, unless the teacher uses roll numbers. Names behind mistakes are in a closed section for the teacher on the same screen. The teacher ends with a short list to copy: ideas taught wrong, and ideas nobody taught. The session is not saved to the class board. BUILD-TO-CONFIRM

## A room for online classes

For classes where each child has a device, a second kind of room exists in the code: each device recognises its own pupil's speech and sends the words, and the teacher's tab, the only caller of the model, runs the same listening over everyone's words. It is written and unit-tested for voice over Agora RTC and words over Agora Signaling, with tokens from `/api/agora/token`, and it has not run against Agora's servers; without keys it links tabs of one browser through `BroadcastChannel` and says so on screen. See [AGORA.md](AGORA.md). AGORA-STATUS-TO-FILL

## What is kept, and where

| Kept | Where | Holds |
|---|---|---|
| Lessons made by teachers | server store | the text or the model's reading of the photo, key ideas, a private key for the board |
| Session reports | server store | typed first name, marks, the quoted words, the goldfish's answers, counts |
| Daily call counts | server store | numbers only |
| The bowl's memory, the name, the language | the pupil's browser | the bowl's memory stays there; the name goes with the teaching requests and the report; the lesson's language goes with requests |
| The child's sentences and last paper | the pupil's browser | they stay there |
| The class list, the front-of-class session, and the teacher's lessons with their private keys | the teacher's browser | the list is not sent to the server |

No audio reaches our server or is stored by it. In Chrome, the browser's speech recognition sends the audio to Google.

The built-in lessons, the made-up sample class, the try-out sentences and the recorded sessions are files in `src/lib/samples/`. BUILD-TO-CONFIRM

## Limits on spending

Every model call passes `src/lib/server/guard.ts`: an allowance per caller, and a daily cap for the whole app per kind of call. Past a cap the call is refused until tomorrow, and no model call is made. One teach-back costs about 2 US cents in model calls.

## Models

| Job | Model | Measured |
|---|---|---|
| Live listening | Claude Haiku 5.5 | agreed with the labels on 90 to 92 of 96 key ideas over three runs on the held-out set, and on 82 and 83 of 84 over two runs on the first set (79 before one rule was added from that set's own misses) |
| Re-read before the quiz | Claude Opus 5.6 | agreed with the labels on 180 of 180 key ideas over 30 written transcripts: all 14 taught wrong, all 85 never taught, all 81 taught right |
| Lesson making | Claude Opus 5.6 | reads pasted text or a photographed page; not scored |

Only 14 of the 180 key ideas test "taught wrong"; 85 test "never taught" and 81 "taught right". The transcripts are written, not recorded from children, and the labels were written by a second model that did not see the first model's output. Measurements and how to run them again: [evals/README.md](../evals/README.md). What runs today and what does not: the status table in the [README](../README.md).

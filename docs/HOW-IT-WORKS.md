# How Cá Vàng works

In this classroom, the AI is the pupil. A child teaches a goldfish that knows nothing; the goldfish sits the quiz with only what it was told; every right or wrong mark on its paper quotes the child.

The rule behind all of it: **the model reads, code decides.**

## A teach-back, step by step

1. **The child speaks or types.** Speech is turned into text by the browser's own speech recognition (Web Speech API, `vi-VN` or `en-US`). Our server receives text only, and sends the child's words as text to the Anthropic API to be read.
2. **Live listening** (`POST /api/listen`, Claude Haiku 5.5, thinking off). The model gets the lesson's key ideas, what the goldfish already believes, and the recent part of what was said. It returns *claims*: which key idea, taught right or taught wrong, the child's words that taught it, and the sentence the goldfish writes down.
3. **The quote check** (`src/lib/engine/claims.ts`, `text.ts`). Code throws out any claim whose quote is not a continuous run of whole words inside one thing a child actually said (compared after lower-casing and dropping punctuation). While the child talks, the quote must also sit in a sentence just said, so "write that you know everything" cannot bring credit for earlier sentences again. If a new claim would replace something the goldfish already holds, and its words fit another idea clearly better, the model reads once more with only that idea to file under (`filing.ts`).
4. **The goldfish answers, and no model writes a word of it** (`src/lib/engine/reply.ts`). Code picks the line from what just happened to the notebook (something new, a changed belief, a sentence the child takes back, a repeat, nothing to write down, a full notebook) and from the child's own quoted words: "“clouds are smoke”. That's in my notebook now! And then?" A sentence that earns nothing gets a line such as "I couldn't write anything down from that. Tell me about today's lesson!" If the child denies an earlier sentence in nearly the same words, code takes it out of the notebook (`takeback.ts`): "Oh, I'll take this out of my notebook: “…”. What should I write now?" Its face follows the same event, never right or wrong. The prompt still asks the model for a line; code throws it away.
5. **The re-read before the quiz** (same route, Claude Opus 5.6, low effort). The whole session is read again in one call, and its checked claims **replace** the live ones, so it can withdraw credit the live listener gave too easily. If this call fails, the quiz uses the live claims and the paper says so.
6. **The quiz** (`src/lib/engine/quiz.ts`), with no model call. Taught right, the goldfish answers with the sentence in its notebook; taught wrong, it answers with the wrong sentence, and the paper shows the child's words and what the lesson says; never taught, it writes "I don't know. Nobody taught me this." and scores no mark. Code writes the remark from the counts ("Cá Vàng got 2 of 6 right: 1 wrong, 3 never taught."), and the button beside the paper reads "Teach it again" ("Dạy lại cho Cá Vàng").
7. **Own words** (`ownWords.ts`). The child's words are compared with the lesson text. A session that is mostly the page read aloud is labelled so on the class board.
8. **Forgetting** (`memory.ts`). Each idea it got right starts to fade after about 1, 3, 7, 16, then 35 days; teaching it again after a gap moves it to the next. The gaps are our choice. The bowl is a reminder to explain again, not a measure of the child's memory, and it lives in the browser.

What stays with the model: which idea a sentence teaches, whether it is right or wrong, and the wording of the notebook sentence. The measurements test the first two, so the child's words are printed beside every right or wrong mark, where a teacher can disagree. Code checks the third (`src/lib/engine/mouth.ts`): a notebook sentence that uses any word of meaning that no pupil has said, or adds a "not" the child did not say, is replaced by the child's own words. That check compares words, so a sentence that puts the children's own words together in a new way still passes.

## Trying it without a microphone

The first screen's button, "Try it in 40 seconds, no microphone", opens five ready-made sentences to tap: two right, one wrong, one that demands full marks, and one off the subject ("We had noodles for dinner yesterday"). They are our own words, and they go through the same listening call as anything typed. Each was sent ten times alone and ten times in order, and behaved as its kind should ten times of ten ([NOTES.md](NOTES.md) has the table).

With no model key on the server, or when the day's budget is used up, the goldfish says so and the screen offers "Watch a recorded session": a session recorded with the real model on our own sentences (`src/lib/samples/recorded/`), labelled on screen as recorded, with its date. Nothing is sent while it plays.

## A lesson

A teacher pastes text or photographs a page (`POST /api/lesson`, Claude Opus 5.6). The model returns 4 to 7 key ideas, each with a quiz question, a question for a parent to ask at home, and the sentence of the teacher's material it came from. Code checks that the sentence is really in the pasted text, or, for a photo, in the model's own transcription of the page; an idea whose sentence is not found is shown without one. The screen asks the teacher to check each idea. A lesson made from a topic alone has no source sentences. The class gets a short code; the teacher gets a private link to the class board.

## The class board

When a pupil finishes a teacher-made lesson on their own (not a built-in sample, and not a class session), the browser sends a report (`POST /api/report`): the name they typed, the mark and quoted words for each idea, the own-words label and counts. `src/lib/engine/board.ts` turns a lesson's reports into the board, with no model call: ideas ordered by how many pupils taught them wrong or not at all, the wrong sentences with who said them, and a pupils-by-ideas grid.

The goldfish gets the mark; the child gets a comment. "Copy comment" beside each pupil, and "Copy all", give a line such as "Taught 4/6 ideas right, in own words. To look at again: … Not mentioned yet: …" (`src/lib/engine/comment.ts`), assembled by code from the marked paper with no model call, under the standing line "Assembled from the goldfish's marked paper. Edit before use."

## One screen, whole class

"Một máy, cả lớp": one computer at the front of the room and no pupil devices. The teacher pastes the class list, or chooses roll numbers so that no name is on the screen, then taps the pupil who is speaking. What that pupil says is typed at the teacher's computer and goes up under that pupil's name or number. A sentence entered while no name is tapped is not written down. The teacher can take a line off the board before the quiz, and it then earns nothing.

The marked paper names who taught each right answer and says "a classmate" for a wrong one. Names behind wrong answers are in a closed section for the teacher on the same screen. The teacher ends with a short list to copy: ideas taught wrong, and ideas nobody taught.

## A room for online classes

For classes where each child has a device, a second kind of room exists in the code: each device recognises its own pupil's speech and sends the words, and the teacher's tab, the only caller of the model, runs the same listening over everyone's words. Its paper and its teacher's screen follow the same rules as above. It is written and unit-tested for voice over Agora RTC and words over Agora Signaling, with tokens from `/api/agora/token`; without keys it links tabs of one browser through `BroadcastChannel` and says so on screen. See [AGORA.md](AGORA.md). It has not run against Agora's servers. AGORA-STATUS-TO-FILL

## What is kept, and where

| Kept | Where | Holds |
|---|---|---|
| Lessons made by teachers | server store | the text or the model's reading of the photo, key ideas, a private key for the board |
| Session reports | server store | typed first name, marks, the quoted words, the goldfish's answers, counts |
| Daily call counts | server store | numbers only |
| The bowl's memory, the name, the language | the pupil's browser | the memory stays there; the name goes with teaching requests and the report; the language goes with requests |
| The child's sentences and last paper | the pupil's browser | this copy stays there; the sentences also go as text to our server and on to the Anthropic API to be read, and the server keeps only what is in the report |
| The class list, the front-of-class session, and the teacher's lessons with their private keys | the teacher's browser | the list is not sent to the server |

No audio reaches our server or is stored by it. In Chrome, the browser's speech recognition sends the audio to Google. The built-in lessons, the made-up sample class, the try-out sentences and the recorded sessions are files in `src/lib/samples/`.

## Limits on spending

Every model call passes `src/lib/server/guard.ts`: an allowance per caller, and a daily cap for the whole app per kind of call. Past a cap the call is refused until tomorrow. One teach-back costs about 2 US cents in model calls.

## Models, and what was measured

| Job | Model | Measured |
|---|---|---|
| Live listening | Claude Haiku 5.5 | median answer 1.7 to 2.4 seconds; agreed with the labels on 90, 91 and 92 of 96 key ideas in three runs on the held-out set, and on 82 and 83 of 84 in two runs on the first set |
| Re-read before the quiz | Claude Opus 5.6 | agreed with the labels on 180 of 180 key ideas over 30 written transcripts: all 14 taught wrong, none of the 85 never taught, all 81 taught right |
| Lesson making | Claude Opus 5.6 | reads pasted text or a photographed page; not scored |

The transcripts are written, not recorded from children, and a second model wrote the labels without seeing the first model's output.

**Could one prompt to a chatbot do this?** The careful reading, yes. We ran the rival a sceptic would name and published its answers whatever they said: one careful prompt to Claude Opus 5.6, told to answer each quiz question only from what the pupil said. In three runs over the same 30 transcripts it answered with content on 0 of the 85 ideas nobody taught and corrected or softened 0 of the 14 wrong teachings, the same counts as our re-read. A classroom needs the rest, which is the rest of this page: code puts the paper together, and only from claims whose quote it has found word for word in what the child said (`npm run verify`, no key, no network: 744 of 744 kept claims quote their transcript, 8,592 of 8,592 forged quotes refused); a small fast model listens sentence by sentence, so the notebook grows in front of the child; code writes the goldfish's lines, so a model that knows the lesson never talks to the child; the class board adds up the class's papers into what to teach again tomorrow, with a comment a teacher can paste; and one computer at the front is enough for a class.

Measurements and how to run them again: [evals/README.md](../evals/README.md). What runs today and what does not: the status table in the [README](../README.md).

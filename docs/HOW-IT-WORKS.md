# How Cá Vàng works

One page. The rule behind all of it: **the model reads, code decides.**

## A teach-back, step by step

1. **The child speaks or types.** Speech is turned into text in the browser (Web Speech API, `vi-VN` or `en-US`). Only text leaves the device; no audio is sent to our server or stored.
2. **Live listening** (`POST /api/listen`, Claude Haiku 5.5, thinking off). The model gets the lesson's key ideas, what the goldfish already believes, and the recent part of what was said. It returns *claims*: which key idea, taught right or taught wrong, the child's words that taught it, and the sentence the goldfish now believes. It also returns one short line for the goldfish to say: a question a classmate would ask, never a hint or a correction.
3. **The quote check** (`src/lib/engine/claims.ts`, `text.ts`). Code throws out any claim whose quote is not a continuous run of whole words inside one thing a child actually said (compared after lower-casing and dropping punctuation). A claim that cannot point at the child's words does not exist.
4. **The re-read before the quiz** (same route, Claude Opus 5.6, low effort). The whole session is read again in one call, and its checked claims **replace** the live ones, so it can also withdraw credit the live listener gave too easily. If this call fails, the quiz uses the live claims and the paper says so.
5. **The quiz** (`src/lib/engine/quiz.ts`), with no model call. For each key idea: taught right, the goldfish answers with what it believes and is marked right; taught wrong, it answers with the wrong belief, is marked wrong, and the paper shows the child's words and what the lesson says; never taught, it writes "I don't know. Nobody taught me this."
6. **Own words** (`ownWords.ts`). The child's words are compared with the lesson text. A session that is mostly the page read aloud is labelled so on the class board.
7. **Forgetting** (`memory.ts`). Each taught idea fades with a half-life of 1, 3, 7, 16 then 35 days. Teaching it again after a gap moves it to the next, longer half-life; repeating it straight away does not. This lives in the browser, with the bowl on the home page.

## A lesson

A teacher pastes text or photographs a page (`POST /api/lesson`, Claude Opus 5.6). The model returns 4 to 7 key ideas, each with a quiz question, a question for a parent to ask at home, and the sentence of the teacher's material it came from. Code checks that the sentence is really in the pasted text, or, for a photo, in the model's own transcription of the page; an idea whose sentence is not found is shown without one. Either way the screen asks the teacher to check each idea against the material. A lesson can also be made from a topic alone, and then no idea has a source sentence. The class gets a short code; the teacher gets a private link to the class board.

## The class board

When a pupil finishes, the browser sends a report (`POST /api/report`): the name they typed, the mark and quoted words for each idea, the own-words label and counts. `src/lib/engine/board.ts` turns a lesson's reports into the board: ideas ordered by how many pupils taught them wrong or not at all, the wrong sentences grouped with who said them, and a pupils-by-ideas grid. No model call.

## The live room

The teacher's tab is the room's authority and the only caller of the model. Pupils' devices recognise their own pupil's speech and send the words; the teacher's tab runs the same listening as above over everyone's words, and sends the room's state back. Two transports carry this:

- **Agora** (when `AGORA_APP_ID` is set): RTC for the voices, Signaling for the words and the room's state, with tokens from `/api/agora/token`. See [AGORA.md](AGORA.md).
- **One browser** (otherwise): tabs of the same browser linked by `BroadcastChannel`, labelled on screen as a one-computer trial.

## What is kept, and where

| Kept | Where | Holds |
|---|---|---|
| Lessons made by teachers | server store | the text or the model's reading of the photo, key ideas, a private key for the board |
| Session reports | server store | typed first name, marks, the quoted words, counts |
| Daily call counts | server store | numbers only |
| The bowl's memory, the name, the language | the pupil's browser | nothing leaves it |

The built-in lessons and the made-up sample class are files in `src/lib/samples/`.

## Limits on spending

Every model call passes `src/lib/server/guard.ts`: an allowance per caller, and a daily cap for the whole app per kind of call. Past a cap the goldfish says it cannot hear until tomorrow; nothing is charged.

## Models

| Job | Model | Why |
|---|---|---|
| Live listening | Claude Haiku 5.5 | answers in about 2 seconds for about US$0.0005 |
| Re-read before the quiz | Claude Opus 5.6 | 180 of 180 on our two test sets; Claude Sonnet 5.6 also scored 180 of 180 at about three quarters of the cost |
| Lesson making | Claude Opus 5.6 | reads a photographed page; 7 to 11 seconds |

Measurements and how to re-run them: [evals/README.md](../evals/README.md).

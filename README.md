# Cá Vàng: children teach the lesson to a goldfish, and its quiz paper shows what they understand

A child teaches today's lesson out loud to a goldfish that knows nothing. It sits the quiz with only what it was told, and the marked paper quotes the child.

Asked about something nobody taught it, the goldfish writes "I don't know. Nobody taught me this." It scores no mark, and it is not hidden: it shows what nobody has taught yet.

![Four sentences a child typed, in chalk; the goldfish's question; its notebook holding only what it was told, including that clouds are smoke](pitch/shots/02-teach.png)

![The marked paper: one answer wrong "because you said" clouds are smoke, and two answers "never taught"](pitch/shots/04-paper-rows.png)

"Cá vàng" is goldfish. "Não cá vàng", goldfish brain, is what Vietnamese children call a forgetful friend.

**Try it:** LIVE-ADDRESS-TO-FILL. No account. Pick the water-cycle lesson, type or say a few sentences (say one wrong on purpose), and send the goldfish to the quiz. Then open the sample class board, or a live room in two tabs.

## Run it

No key is needed to start. Without one, the landing page, the sample class board (`/board/NUOC-1001?key=sample`) and the goldfish's moods (`/dev/fish`) work; teaching does not, and the goldfish says the server is not connected.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npm run dev          # http://localhost:3000

To teach it, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again. A teach-back costs about 2 US cents in model calls. The live room is written for Agora and has not yet run on it (AGORA-STATUS-TO-FILL); it takes `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE` ([docs/AGORA.md](docs/AGORA.md)), and without them it links tabs of one browser, and says so on screen.

## What is in it

| For | What they get |
|---|---|
| A pupil | Teach by voice or typing, in Vietnamese or English. The goldfish is built to write down only what it was told, asks what a classmate would ask, then sits the quiz. Teach the missing ideas again and it retakes it. Days later it has forgotten some, on a schedule. |
| A parent | Three questions to ask at dinner, starting with what the goldfish got wrong or was never taught. |
| A teacher | A lesson from pasted text or a photo of the page. A class board: which idea to teach again first, how many taught it wrong, and what they said. CSV. It is built from pupils who finish a teacher-made lesson on their own; built-in sample lessons and live rooms send no report. |
| A class | A live room: everyone teaches one goldfish, and its paper names whose words taught each answer. |

## What was measured

The model reads; code decides. Every claim the model makes has to quote the child, and code throws the claim out unless the quote is a continuous span of something the child said. A stronger model re-reads everything before the quiz, and its reading replaces the live one; if that call fails, the live reading is used and the paper says so. The quiz, the score and the class board are plain code.

| What | Result | Set, model, date | Command |
|---|---|---|---|
| The re-read before the quiz marks a key point as the label does | 180 of 180 | 30 written transcripts, Claude Opus 5.6, 25 Dec 2026 | `scripts/with-key.sh npx tsx scripts/eval-listen.mts --route listen-audit`, and again with `--set heldout` (with `ANTHROPIC_API_KEY` set in the shell) |
| Live listening, on transcripts written after the claim rules were last changed | 92 of 96 | 16 transcripts, Claude Haiku 5.5, 25 Dec 2026 (one sentence of the live prompt, about long lessons, changed after this run) | `... --route listen-live --set heldout` |
| Live listening, on the first set | 83 of 84 | 14 transcripts. One rule was added from this set's own misses (79 before), so this row is not a clean measure. | `... --route listen-live` |
| One session in a driven browser | 4 typed sentences, one wrong: paper 3 of 6, the wrong answer quoted, 2 never taught | development build, 26 Dec 2026 | `npx tsx scripts/look/deck-shots.mts teach --base http://localhost:3000` (needs `npm run dev` with the key, and Chrome) |
| Unit tests | 141 passed | 26 Dec 2026 | `npx vitest run` |

The four live misses: a right answer kept after another child contradicted it; that child's wrong claim about rain counted against a different idea (how clouds form); a confident mistake not noticed; a half-remembered name given credit. The re-read marked all four as labelled. Each run, with its misses, is in [evals/runs](evals/runs).

## What it cannot do

- No classroom has used it, and it claims no learning gain. It shows what a child can explain; that is all it measures.
- The test transcripts are written, not recorded. The labels were written by a second model that had not seen the prompt, not by teachers.
- Speech is turned into text by the browser's own speech recognition (written for Chrome and Safari; Firefox has to type); in Chrome that sends the audio to Google. Our server receives text only and stores no audio. In a live room over Agora the voices travel through Agora (not yet run: AGORA-STATUS-TO-FILL). No person has yet taught it by voice in this build, and how well it hears a ten-year-old on a cheap phone in a noisy room has not been measured.
- A live room's result is not yet saved to the class board.
- The live room over Agora (voice, messages, tokens) is written and unit-tested with the SDKs replaced by stand-ins. AGORA-STATUS-TO-FILL
- A teacher cannot overrule a mark. There are no accounts: a class board is protected only by its private link.
- A lesson made from a photo is only as good as the reading of that photo; the teacher is shown each idea, with the sentence it came from when code finds that sentence in the model's transcription, and has to check every one.

More: [how it works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the live room](docs/AGORA.md) | [pitch deck](pitch/ca-vang-deck.pdf)

Built for the Agora Edtech Sprint (HCM), December 2026, with the Anthropic API (Claude Haiku 5.5 and Opus 5.6), the Agora RTC and Signaling SDKs, the browser's Web Speech API, Next.js and React, and the typefaces Be Vietnam Pro and Patrick Hand. Most of the code was written by Claude Code under direction. The sample lessons are our own wording of standard school topics; the sample class is made up and labelled so.

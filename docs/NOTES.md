# Working notes

Dated notes for whoever picks this build up next. Times are IST (GMT+5:30).

## The contest (read 25 Dec 2026 from the Devpost pages)

- Agora Edtech Sprint (HCM), organiser VisionTech. https://agora-edtech-sprint-hcm.devpost.com/
- Submissions close **29 Dec 2026, 03:30 IST**. Judging 30 Dec to 1 Jan. Winners 1 Jan.
- Must submit: project description, repository link, demo video, pitch deck. Must have a working prototype, a business model, and name third-party tools.
- Judged on: innovation and originality; technical implementation; market potential and scalability; business model and revenue potential; demonstration and pitch quality.
- Prizes: 3 x USD 2,000, 20 x USD 100. Judges: Anthony Vo and Serena (VisionTech).
- No video length limit is stated. The Agora SDK is not required by the rules; it is in the title.

## The idea, and why this one

Cá Vàng ("goldfish"; "não cá vàng" is the Vietnamese idiom for a forgetful head). A child teaches today's lesson out loud to an AI goldfish that knows only what the child says. The goldfish then sits the quiz with exactly that knowledge. The paper is marked with each answer traced to the child's quoted words; "I don't know, nobody taught me this" is a correct answer. Teachers see, for the whole class, which ideas were taught wrong and in which words. In a live room a class teaches one goldfish together and the paper names whose words taught what.

- Eight rival entries found on GitHub on 25 Dec (READMEs read): AI as the pupil, 0 of 8. Agora SDK used, 1 of 8. Live multi-user room, 3 of 8. Teacher view, about 5 of 8.
- Saturated ground avoided: AI tutors, quiz generators, mock interviews, study planners.
- First-time sentence: the first time the AI in a live Agora classroom is the pupil.
- Do not claim learning gains. The evidence for learning-by-teaching is mixed; what the product measures is what a child can explain.

## How it is built

- Model reads, code decides. Claude proposes claims (key point, right or wrong, a quote copied from one utterance, what the goldfish now believes). Code throws out any claim whose quote is not a continuous span of something a child said. Quiz, score, own-words measure, forgetting schedule and class board are plain code with no model call.
- Live listening: `claude-haiku-5-5`, thinking off. Before the quiz, `claude-opus-5-6` re-reads the whole transcript and its reading replaces the live one. Lesson making: `claude-opus-5-6`.
- Speech recognition is the browser's own (Web Speech API), `vi-VN` or `en-US`, with typing as the fallback. The goldfish does not talk; it blips (Web Audio).
- Live room: the teacher's tab is the authority and the only caller of the model. Between tabs of one browser it runs over BroadcastChannel (labelled as a trial). Between devices it runs over Agora (voice over RTC, messages over Signaling); see `docs/AGORA.md`.
- Lanes and file ownership: `docs/CONTRACT.md`.

## What has been checked, and how

- 26 Dec 00:00: the full loop ran in a driven Chrome against the real model: name, four typed Vietnamese sentences (one wrong: "mây là khói"), quiz, marked paper 3 of 6 with the wrong answer traced to the child's words. Driver: `npx tsx scripts/look/drive.mts teach`.
- Listening, working set (`evals/cases`, 14 cases, 84 points; labels written by a helper who had not seen the prompt): pre-quiz re-read 84 of 84; live listener 79 of 84, then 83 of 84 after one added rule. That rule was written after seeing the misses, so this set no longer measures the live listener cleanly.
- Listening, held-out set (`evals/heldout`, 16 cases, 96 points; written after the rule, by a helper who saw neither the prompt nor the first set): pre-quiz re-read 96 of 96; live listener 92 of 96. Misses: `evals/runs/`.
- Limits of those numbers: the labels are a model's careful reading, not a teacher's; the transcripts are written, not recorded from children; 30 cases.
- Unit tests: `npx vitest run` (fast, no network).

## Not checked yet

- A real microphone. Everything so far was typed. Web Speech in Vietnamese has not been heard by this app.
- Anything against Agora's servers: there are no Agora credentials yet.
- A deployed copy. Vercel login is needed first.
- A phone in a hand. Phone layouts were looked at in a 390 px wide browser window only.
- A Vietnamese speaker reading the interface text.

## Asks for Akash

1. `vercel login` (run `! vercel login` in the Claude Code prompt), so the app can go live.
2. An Agora account: App ID and App Certificate (console steps in `docs/AGORA.md`).
3. Confirm you have joined the hackathon on Devpost. You submit the form and upload the video.
4. For the film: record the voice yourself, or approve a synthetic one.
5. Whether the repository should be made public or shared with the judges.

## Money spent on the model key

About USD 1 by 26 Dec 00:10 (probes, two eval sets on both routes, driven sessions, helpers' checks). A teaching session costs roughly 10 to 15 live calls (about USD 0.0005 each) plus one re-read (about USD 0.015).

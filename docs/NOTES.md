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

Cá Vàng ("goldfish"; "não cá vàng" is the Vietnamese idiom for a forgetful head). A child teaches today's lesson out loud to an AI goldfish that knows only what the child says. The goldfish then sits the quiz with exactly that knowledge. The paper is marked with each answer traced to the child's quoted words; "I don't know, nobody taught me this" is a valid answer that scores no mark. Teachers see, for the whole class, which ideas were taught wrong and in which words. In a live room a class teaches one goldfish together and the paper names whose words taught what.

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

## What has been checked, and how (as of 26 Dec 2026, 01:00 IST)

- `npx vitest run`: 141 passed in 21 files. `npx tsc --noEmit -p .` and `npx eslint src scripts` clean. `next build` last passed on 25 Dec, before the storage change; not re-run since.
- One session in driven Chrome against the real model (26 Dec, `npx tsx scripts/look/deck-shots.mts teach`): four typed sentences, one wrong; paper 3 of 6, the wrong answer quoted, two "never taught". Same on a phone-size screen, and a three-tab live room (teacher, Minh, Lan) whose paper says "Because Lan said".
- Listening, on written transcripts labelled by a second model that had not seen the prompt:
  - Re-read before the quiz, Claude Opus 5.6: 84 of 84 (first set, 14 cases) and 96 of 96 (held-out set, 16 cases).
  - Live, Claude Haiku 5.5: 92 of 96 on the held-out set. On the first set 79 of 84, then 83 of 84 after one rule was added from its own misses, so that figure is not a clean measure.
  - Other models on the re-read, both sets: Claude Sonnet 5.6 180 of 180 at about three quarters of the cost; Claude Haiku 5.5 with thinking 179 of 180 at about a fifteenth.
  - Median time per call in those runs: live 1.8 to 2.4 s; re-read 2.6 to 3.5 s.
- Lesson maker: two paid photo calls (a blank page is refused; a rendered page gave 6 ideas, all with a source sentence, in 10.6 s) and one from pasted text during the screenshot run.
- A 400-utterance re-read was sent once: answered in 2.9 s.
- Web Speech in headless Chrome with a fake microphone returns `no-speech` (two tries). Speech cannot be filmed on this machine without a person and a microphone.
- Sources opened and read by Fable on 26 Dec for the deck's figures: VnExpress 3/9/2025 (An Phú ward, classes of 48 to 52); Thanh Niên 10/9/2026 (PISA 2025, 95.9%, 83 countries and economies); Ministry letter 5588/BGDĐT-GDPT as reproduced on hoatieu.vn (the sentence on assessment); Báo Khánh Hòa 27/8/2026 (19.08 million pupils, 1.27 million teachers); Báo Pháp Luật Việt Nam 27/8/2026 (HCMC school and pupil counts; 963,175 + 777,029 = 1,740,204); National Statistics Office press release on the 2024 living standards survey (9.5 million ₫ per learner, +36.3% on 2022, 21.4% on extra classes); agora.io/en/pricing (10,000 RTC minutes and 1 million Signaling messages free a month; Real-Time STT US$16.99 per 1,000 minutes). Prices of Monkey Junior (799,000 ₫ a year, App Store) and ELSA Premium (1,716,000 ₫ on its site, 1,749,000 ₫ on the App Store) came through a search summary, not the pages themselves.
- Goldfish asking about an idea it already holds (26 Dec, 01:50 IST): a new live-prompt wording gave 84 of 84 (first set) but 87, then 88 of 96 (held-out), so it was **reverted**; the old prompt gave 90 of 96 the same hour (92 before).
  Water lesson, k1 to k4 held and k5 taught, three tries each: both wordings asked only about k6, which was not held, 3 of 3 (mood "delighted" each time). The fault was not reproduced and is not fixed.
- The goldfish's own line (26 Dec, 02:35 IST): code (`src/lib/engine/mouth.ts`) refuses a line that uses a lesson word nobody in the session has said, asks more than one question or runs past 140 characters, and says a fixed line without lesson content instead; it compares words, so a hint in the child's own words or in a synonym still passes.
- Over the 106 goldfish lines saved before the fence, it refuses 85 (72 for an unsaid lesson word, 38 for a second question, 0 for length; a line can have two reasons): `npx tsx scripts/check-mouth.mts`, no model call. In the two new eval runs it replaced 24 of 30 lines, so most of what the goldfish now says is a fixed line.
- Live listening after this work, prompt unchanged, one run each: 82 of 84 (first set) and 91 of 96 (held-out set).
- `npm run verify` (26 Dec, no key, no network): all 744 claims kept in the 15 saved runs quote their transcript; 8,592 forged quotes refused out of 8,592; the saved totals follow from the saved claims. On the shipping live prompt the saved first-set runs are 82 and 83 of 84; the 84 of 84 was made with the reverted wording. The one-prompt rival (`claude-opus-5-6`, 90 calls, about US$0.90, protocol written first): 0 of 85 "not taught" ideas answered with content and 0 of 14 "taught wrong" ideas corrected or softened, in each of three runs; Cá Vàng's saved Opus re-read has the same counts, 0 and 0. Both tables: `evals/README.md`.

## Not checked yet

- **Nothing has run against Agora's servers.** 24 tests run with the SDKs replaced by stand-ins. Needs the App ID and certificate.
- **Nothing has run against Vercel or Vercel Blob.** `src/lib/server/store-blob.ts` is tested against an in-memory stand-in only; `scripts/check-blob.mts` is the first thing to run after connecting a store.
- No person has taught the goldfish by voice in this build. No Vietnamese speaker has read the interface text or the children's sentences.
- The hydration warning seen once in the dev overlay on the teach screen has not been reproduced or explained.
- Whether Circular 19/2026 changed the rule on extra classes for primary pupils: not confirmed, so the deck only says extra classes "have been restricted since Feb 2025".
- The film does not exist yet; its pipeline is being built (`docs/FILM.md` is the script).

## Asks for Akash (morning of 26 Dec)

1. **`! vercel login`** in this Claude Code prompt. Until then there is no live link. The plan after that is `docs/DEPLOY.md`: link the project, create a private Blob store, set the key, deploy, run the checklist. Creating the Blob store adds a storage resource to your Vercel account; say if you would rather not.
2. **Agora**: create a project in the Agora console with "Secured mode: App ID + Token", and put the two values in `~/.config/agora-sprint/agora.env` as `AGORA_APP_ID=...` and `AGORA_APP_CERTIFICATE=...` (not in chat). The contest carries Agora's name; a live room that has really run over Agora is worth more than anything else left to do.
3. **Rotate the Anthropic key** after the contest (it was pasted into a chat), and set a monthly spend limit on it in the Console now. Spend so far is about US$2.
4. **The repository** is private. Judges must be able to open it: make it public before submitting, or tell me who to invite. Its first commit (`6f35f20`, the create-next-app scaffold) carries your git identity with a gmail address; say if you want that rewritten before it goes public.
5. **Devpost**: confirm you have joined the hackathon. The form text is in `docs/SUBMISSION.md`; you send it and upload the film (YouTube, unlisted).
6. **Optional, 2 minutes, worth it**: on the live link, record your screen while you tap "Tap and teach" on the photosynthesis lesson and say two sentences. It is the one thing the film cannot show without a person: the microphone working.
7. Optional: read `docs/FILM.md`'s narration aloud into a recording, if you want a voice on the film. Captions carry it otherwise.

## Money spent on the model key

About USD 1 by 26 Dec 00:10 (probes, two eval sets on both routes, driven sessions, helpers' checks). A teaching session costs roughly 10 to 15 live calls (about USD 0.0005 each) plus one re-read (about USD 0.015).

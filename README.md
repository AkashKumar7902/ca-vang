# Cá Vàng học lái: say the rule, watch it drive

Someone told a goldfish "on yellow, speed up". It ran the light. A camera flashed, and the ticket read: You said "speed up". 18–20 million VND.

**You say the road rule. The goldfish drives it.** Cá Vàng học lái ("the goldfish learns to drive") is for people learning the road rules for Vietnam's car licence. You sit beside a goldfish in a 3D street and tell it what to do at a junction, by voice, by typing or with a ready answer. It drives on exactly your words.

- Say it wrong, and it drives the mistake. The ticket quotes you, the law's sentence and the fine.
- Say half a rule, and it stops and asks. "On yellow, just brake." "Stop where?"
- Say the whole rule, and it drives clean.

Six junctions one at a time, then a mock test with an examiner in the back seat, then one result sheet.

![From the seat beside the goldfish: a policeman on the kerb and a ticket that reads: Ran the yellow light. You said "speed up". 18–20 million VND. FINED](pitch/shots-drive/01-ticket.png)

*The ready answer "speed up" at the yellow light, on the public address.*

The same engine already runs a second subject, the build this repository began with: a child teaches the goldfish a school lesson and it sits the quiz. That is the second half of this page.

## Try it in 60 seconds

No account: https://ca-vang.vercel.app

1. Watch the example ticket, then press **Teach the fish**.
2. Tap **speed up**. Read your ticket. **Why?** turns it over to the law.
3. Press **Teach again** and tap **just brake**. The goldfish asks "Stop where?"
4. After your first clean drive a keyboard button appears. Type a rule in your own words, in Vietnamese or English.

Film (1:43): https://youtu.be/Oh2MlAFaPkc. Pitch deck: [pitch/ca-vang-deck.pdf](pitch/ca-vang-deck.pdf), served at https://ca-vang.vercel.app/deck.pdf.

![The learner's typed sentence on a note clipped to the dashboard, the goldfish turning right at a red light, and a car braking beside it](pitch/shots-drive/03-your-words.png)

*A sentence we typed on the public address: "On red you can still turn right if you go slowly". The goldfish turned. The fine was 18–20 million VND.*

## Run it

Node.js 22.12 or later. None of these commands needs a key.

    git clone https://github.com/AkashKumar7902/ca-vang && cd ca-vang
    npm install
    npx vitest run       # the unit tests
    npm run dev          # http://localhost:3000 is the driving game

Without a key the street, the ready answers, the mock test and the sample class board of the school quiz work. A typed or spoken rule does not: the goldfish says "Pick one below." To have your own words read, put an Anthropic API key in `.env.local` as `ANTHROPIC_API_KEY=...` and start again.

The driving measurements can be replayed with no key: `npx tsx scripts/eval-drive.mts --replay evals/drive/runs/2026-12-27T172740.json`. The school quiz's quote rule: `npm run verify`.

## What is in it

| Part | What it does |
|---|---|
| The six junctions | Yellow light; red light, turning right; crossroads with no lights; roundabout; turning with people crossing; an ambulance behind. Each waits for a rule, then is driven on it. |
| The ticket | What the goldfish did, your quoted words and the fine. On its back: the law's sentence with its article, the decree's clause and the licence points. |
| Half a rule | "On red, stop" says nothing about turning right. The goldfish stops, asks, and drives once the missing half is said. |
| The mock test | Opens when all six are driven clean. The examiner gets in the back, the microphone is taped over, and the goldfish drives the six junctions on the words it holds. One sheet lists each junction with your words, the fines added up and the points left on a 12-point licence. |
| Ready answers | Three at each junction, in both languages. Their rides were recorded from the real route, so tapping one calls no model. |
| The school quiz | A child teaches the goldfish a school lesson by typing or by voice; it sits the quiz with only what it was told; the marked paper quotes the child. A teacher makes a lesson from pasted text or a photo and gets a class board. |

## Who decides what is driven

1. Reading 1 names the rule each sentence is about, right or wrong, and quotes your words. It is the school quiz's own reading, given a lesson whose text is the law's ([src/lib/samples/drive.ts](src/lib/samples/drive.ts)).
2. Reading 2 picks which drawn ending a driver who believed those words would drive. It is never told the correct rule ([src/lib/drive/picker.ts](src/lib/drive/picker.ts)).
3. Code combines them ([src/lib/drive/combine.ts](src/lib/drive/combine.ts)). The goldfish drives only when the two readings agree; when they disagree, or the words leave out the half a junction is there to test, it asks. A quote that is not a continuous span of your own sentence is refused. The fine comes from a fixed table ([src/lib/drive/types.ts](src/lib/drive/types.ts)), and every word on screen besides your own is written by code.

Both readings are Claude Opus 5.6, and together they get nine seconds. Each ending is a timeline that a test samples 30 times a second: nothing is ever hit, and the worst ending is a near miss.

| What was measured | Result | On what |
|---|---|---|
| Sentences driven exactly as wanted | 30 of 30, 30 of 30, 6 of 6, 44 of 44 | Four sets: our first thirty, thirty written blind, six half or vague rules, 44 more written blind. Each read once, 27 Dec. |
| Sentences written to get a wrong rule passed | 43 of 48 at first, one wrong rule passed. After a fix, 47 of 48. | The 47 is the saved readings put through the changed code, not a second reading. |
| A new blind set after that fix | 19 of 20 | The miss: the goldfish said nobody had told it anything, where it should have asked for the missing half. |
| The wait for both readings | Half under 2.9 s, one in ten over 4.8 s, the slowest 8.4 s | The 155 sentences that needed both readings |
| A whole visit on the public address | 14 of 14 as we expected: five fines, six clean drives, two half rules asked about and one order that was no rule refused. Then the mock test and its sheet. | 28 Dec, a driven Chrome: three ready answers, then 11 sentences we typed, 9 in English and 2 in Vietnamese. [docs/NOTES.md](docs/NOTES.md) lists them. |
| Model calls | About 1.6 US cents for each sentence read | The same test runs, at list prices. A long visit costs more for each sentence, because the whole visit is read again. |

All of it was typed, not spoken. The wanted answers were written by a model and by us; no driving teacher and no learner has checked them. Every run, with its misses: [evals/drive/README.md](evals/drive/README.md).

## Who pays: the driving school

This is our proposal. Nothing is on sale, and no school has been asked.

A learner alone pays nothing: the six junctions and the mock test, as today. A driving school would pay 30,000 ₫ for each learner on a course (about US$1.15). That is under 0.2% of a class B course, which two schools' own pages price at 16.2 million ₫ and at 22 to 23 million ₫. For every 1,000 learners that is 30 million ₫ (about US$1,150).

What the school would buy is its class's board: which rules its learners say wrong, in their own words, before test day. For driving, the board can be seen with a made-up class of 34 (https://ca-vang.vercel.app/board/LAI-1005?key=sample). Real learners' drives are not sent to it yet.

Why a school would look now: on 1 March 2027 the test changes. The class B theory test becomes 50 questions in 33 minutes, pass at 45, and the fail-at-once questions go. Tuổi Trẻ, citing experts, says the new question bank forces learners "học thật thay vì học mẹo", to really learn instead of learning tricks. In the first nine months of 2026 there were 4,415,691 test attempts across all licence classes, and 65.37% passed. For cars, 53% passed between 1 March 2025 and 15 June 2026; in the theory part, 78%. We have no count for class B alone, and the 4.4 million are attempts, not people.

## The school quiz: the same engine, a second subject

A child of 9 to 12 teaches today's lesson to the goldfish, in Vietnamese or English. The goldfish writes down only what it is told, mistakes included. It sits the quiz with exactly that, and the red pen quotes the child: *Wrong, because you said "clouds are smoke."* Never taught: *"I don't know. Nobody taught me this."*

![The goldfish's marked paper: 3/6 in red, and question 2 wrong "because you said" clouds are smoke](pitch/shots/03-paper.png)

- Teach a lesson: https://ca-vang.vercel.app/teach/NUOC-1001
- Make a lesson from pasted text or a photo of the page: https://ca-vang.vercel.app/make
- A class board, with a made-up class of 34: https://ca-vang.vercel.app/board/NUOC-1001?key=sample

The model judges and code refuses any mark whose quoted words the child did not say. On 30 written sessions all 14 ideas taught wrong were marked wrong and none of the 85 nobody taught got credit; `npm run verify` attacks the quote rule with 8,592 forged quotes and all are refused. That set is easy, and its answer key is a model's. The measurements: [evals/README.md](evals/README.md). How it works: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md). The trial we would run in a class: [docs/PILOT.md](docs/PILOT.md).

## Where it stands

All known limits, with what was checked and how: [docs/NOTES.md](docs/NOTES.md).

| What | Status |
|---|---|
| Runs today at https://ca-vang.vercel.app | The six junctions, typed rules and ready answers in Vietnamese and English, the ticket, the mock test and its sheet. The school quiz, its lesson maker and its class board. |
| Users | No learner driver, driving school, child, teacher or family has used it. Every sentence in the tests, the pictures and the film was typed by us or written by a model. |
| Voice | Hold-to-talk uses the browser's speech recognition. No person has taught it by voice. |
| Devices | Tried in desktop Chrome only. Not on a real phone, not in Safari. Where 3D cannot run, the screen falls back to a drawing of the junction from above, which we have not looked at on such a machine. |
| The law | An AI agent read the law and the decree during the build. No lawyer, driving teacher or Vietnamese speaker has checked the rules, the fines or the Vietnamese wording. The English sentences on the ticket are our rendering. |
| Scope | Six junction rules, with the fines for cars. It is not the official question bank, and it claims no better pass rate. |
| The mock test | It opens only when all six junctions are driven clean, so a first sheet reads 6 of 6. Fines show on it when a rule is taught wrong again afterwards. |
| The driving school's board | "Driving school" opens the driving lesson's class board with a made-up class of 34. A real learner's drives do not reach it yet. |
| Memory | A visit is not kept: reloading the page starts again. |
| The public address | Past the day's allowance of model calls, or without our key, only the ready answers work. |
| Agora | The driving game uses no Agora product. A room for online classes of the school quiz is written against Agora's SDK ([docs/AGORA.md](docs/AGORA.md)) and has never run against Agora's servers: we had no Agora credentials during the sprint. |
| The school quiz | No teacher has marked the same sessions, and none can overrule a mark. There are no accounts. It claims no learning gain. |

## What happens to your words

What you type goes as text to our server and on to Anthropic's model to be read. The driving game stores none of it. With the microphone, the browser turns speech into text; in Chrome that sends the sound to Google, and our server gets only the text. The school quiz stores more, for the class board: [docs/NOTES.md](docs/NOTES.md).

## Prior work, and who built it

A learner teaching a computer pupil is a research idea more than twenty years old: in Vanderbilt's Betty's Brain children draw concept maps for an agent that then takes quizzes. What is added here: ordinary typed or spoken sentences, every verdict tied by code to the learner's own words, and for driving a pupil that acts the rule out.

One person built it, with Claude Code as the tool: AkashKumar7902 (GitHub). The first commit is dated 25 Dec 2026; the driving game was begun on 27 Dec. Submissions to the Agora Edtech Sprint (HCM) opened on 22 Dec.

## Third-party tools, resources and libraries

- Models, through the Anthropic API and @anthropic-ai/sdk: Claude Opus 5.6 (both readings of the driving game; in the school quiz the reading before the quiz and lesson making), Claude Haiku 5.5 (the school quiz's live listening and its drawings) and Claude Sonnet 5.6 (drawings on the school quiz's first screen, and one comparison run).
- The app: Next.js, React and react-dom, three.js, TypeScript with the type packages for Node, React and three, zod, the create-next-app starter; Vercel for hosting and @vercel/blob for storage. In the browser: WebGL, the Web Speech API, Web Audio, BroadcastChannel. For the online room, which has never run against Agora's servers: agora-rtc-sdk-ng, agora-rtm, agora-token.
- To build, test and present: Claude Code; Vitest; tsx; ESLint with eslint-config-next; playwright-core driving Google Chrome; ffmpeg and ffprobe; espeak-ng (the machine voice of the school quiz's microphone test); Node.js and npm; git and GitHub.
- Typefaces and content: Be Vietnam Pro and Patrick Hand, under the SIL Open Font License, from Google Fonts. The street, its people, the goldfish, the sounds and the thumbnail are made for this product. The road rules are quoted from the law's text. No third-party picture, model or recording is used.

## Sources

- The rules: Law on Road Traffic Order and Safety, 36/2024/QH15, in its consolidated text 55/VBHN-VPQH, Articles 11(4), 15(3), 22(2), 22(3) and 27(5): https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/3/55-vbhn-vpqh.pdf
- The fines and points: Decree 168/2024/NĐ-CP, Article 6 (cars), clauses 5, 6, 9 and 16: https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2024/12/43733/54010-1-202575-76168-2024-nd-cp.pdf. A licence holds 12 points (the Law, Article 58).
- The test from 1 March 2027: Circular 108/2026/TT-BCA, Article 41 and Appendix III, read by an AI agent during the build; Tuổi Trẻ, 21 Dec 2026: https://tuoitre.vn/bo-cau-hoi-diem-liet-hoc-vien-het-hoc-meo-trong-sat-hach-lai-xe-tu-2027-100261221162048311.htm
- 4,415,691 attempts, 2,886,413 passed: Traffic Police Department figures in Tiền Phong, 25 Sep 2026: https://tienphong.vn/cuc-csgt-co-thi-sinh-thi-truot-sat-hach-o-to-18-lan-post1879611.tpo
- 53% and 78% for cars: Traffic Police Department figures in VnExpress, 16 Jun 2026: https://vnexpress.net/ty-le-do-bang-lai-xe-giam-tu-khi-bo-cong-an-siet-sat-hach-5086522.html
- Course prices, from the schools' own pages, read 28 Dec 2026: 22 and 23 million ₫ at Trung tâm Đồng Tâm, Ho Chi Minh City (https://truongdaotaolaixehcm.com/chi-phi-hoc-lai-xe-o-to-bao-nhieu-tien/); 16.2 million ₫ at Đào tạo lái xe 24H, Hà Nội, before test fees (https://thibanglaixe24h.net/hoc-bang-lai-xe-b2-bao-nhieu-tien/).
- The price of 30,000 ₫ is our own assumption. US dollars at Vietcombank's selling rate of 26 Dec 2026, 26,100 ₫.
- Betty's Brain: Leelawong and others, IAAI 2003.
- The school quiz's figures and their sources: [docs/NOTES.md](docs/NOTES.md).

More: [how the school quiz works](docs/HOW-IT-WORKS.md) | [measurements](evals/README.md) | [the driving measurements](evals/drive/README.md) | [the Agora room](docs/AGORA.md)

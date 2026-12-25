# Product screenshots

Captured 2026-12-26, 00:22 to 00:35 IST (02 to 06 and 09 to 11 again after two layout fixes, at 1366 by 768), from the dev server at http://localhost:3457. English interface, Vietnamese lesson, 2x scale.

| File | Shows |
| --- | --- |
| `01-home.png` | Landing page, top. |
| `02-teach.png` | Teaching screen after Minh's four sentences: chalk lines, goldfish's question, four notebook lines. |
| `03-paper.png` | Marked paper, top, score 3/6. |
| `04-paper-rows.png` | Questions 2 to 6: one wrong with "The lesson says:", two "Never taught". |
| `05-teach-phone.png` | The same teaching at phone size; the notebook box shows the first lines only. |
| `06-paper-phone.png` | Marked paper at phone size, top. |
| `07-board.png` | Class board for the made-up sample class, label in frame. |
| `08-board-grid.png` | Pupils-by-ideas grid. |
| `09-room-teacher.png` | Live room, teacher's page; four ideas known, who taught what. |
| `10-room-pupil-phone.png` | Live room, Lan's screen at phone size. |
| `11-room-paper.png` | Room's marked paper naming which pupil's words taught each answer. |
| `12-make.png` | A lesson made from pasted text, with key-idea cards. |

Regenerate the whole set (dev server running with the model key; makes about 16 live listening calls, 3 quizzes and 1 paid lesson, and the goldfish's wording will differ). From the repository root (add `--base http://localhost:3000` if the dev server is on port 3000):

```sh
nice -n 15 npx tsx scripts/look/deck-shots.mts
```

Add names to redo part of the set: `home`, `teach` (02 to 04), `phone` (05, 06), `board` (07, 08), `room` (09 to 11), `make` (12).

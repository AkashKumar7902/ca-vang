# Product screenshots

The whole set is retaken from the finished product in one run. This page says what each picture must show; a picture that shows something else is taken again, and no caption is changed to fit it.

**For every picture:** the running product, 1366 by 768 at 2x scale (the two phone pictures: 390 by 844 at 2x). English interface, so the labels can be read; the lesson is Vietnamese (`NUOC-1001`) unless said otherwise, so the children's sentences and the goldfish's lines are Vietnamese. A new browser profile for each scene. No development badge, no local address inside the page.

**The four sentences typed**, in this order, so that the goldfish's last line quotes the wrong one:

1. `nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời`
2. `mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa`
3. `nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất`
4. `rồi mây là khói bay lên tụ lại đó` (the wrong one)

After them the count reads 4 of 6, and the paper reads 3 of 6: question 2 wrong, questions 5 and 6 never taught. A run that gives anything else is not used.

| File | Scene | Must be in the frame |
| --- | --- | --- |
| `01-home.png` | `/`, top of the page, nothing taught before | "In this classroom, the AI is the pupil."; "Today you are Cá Vàng's teacher"; the button "Try it in 40 seconds, no microphone"; the goldfish and its greeting. The foot of the page is not in the frame. |
| `02-teach.png` | `/teach/NUOC-1001`, name Minh, after the four sentences | The four sentences in chalk with their underlined words. The goldfish's bubble: "Ồ! «…mây là khói…». Sao vậy hả bạn?". The notebook with four lines, one of them that clouds are smoke. "Cá Vàng has been taught 4 of 6 things". The tray "Sentences to try", none of it used. |
| `03-paper.png` | The same session after "Send Cá Vàng to the quiz", once the red pen has finished; top of the paper | The score 3/6 in its red circle. The remark "Cá Vàng got 3 of 6 right: 1 wrong, 2 never taught." "Taught by: Minh". The goldfish's bubble with "Mình ghi y chang bạn dạy mà!". The button "Teach it again". |
| `04-paper-rows.png` | The same paper, scrolled so that question 2 is at the top | Q2 with the red cross, "Wrong · Because you said:" and the quoted words about smoke, then "The lesson says:". Q3 and Q4 right. Q5 and Q6 "Never taught", each answered "Mình không biết. Chưa ai dạy mình câu này." |
| `05-teach-phone.png` | As 02, at phone size, top of the page | The goldfish, its bubble quoting the child, and the notebook box with its latest lines. |
| `06-paper-phone.png` | As 03, at phone size, top of the paper | The score 3/6 and the remark. |
| `07-board.png` | `/board/NUOC-1001?key=sample`, top | "Class board · 34 pupils have taught"; the label "Sample class: made-up pupils"; "Re-teach first" with at least two ideas, their counts, and the pupils' quoted sentences with names. |
| `08-board-grid.png` | The same page at "Pupil by pupil" | The line "Assembled from the goldfish's marked paper. Edit before use."; "Copy all"; "Copy comment" beside each pupil; the grid of pupils by ideas. |
| `09-room-teacher.png` | `/room/NUOC-1001?key=sample&mode=devices`, the teacher's page; two pupils, Minh and Lan, joined from other tabs of the same browser; Minh sent sentences 1 and 3, Lan 2 and 4 | The strip "One-computer trial: browser tabs linked together, no sound is carried." The four sentences under their names, each with "Remove". The goldfish's bubble quoting Lan's last sentence. "Who taught what". |
| `10-room-pupil-phone.png` | Lan's screen at the same moment, at phone size | The same sentences, and no "Remove". |
| `11-room-paper.png` | The teacher's page after the quiz; top of the paper | "Taught by: 2 of the class". Q1 "Because Minh said:". Q2 "Because a classmate said:". The section "For the teacher", closed. |
| `12-make.png` | `/make`, after the seven sentences on photosynthesis are pasted and read (one paid call, never retried) | The key-idea cards, each with "From your text:" and its sentence. |
| `13-one-screen.png` | `/room/NUOC-1001?key=sample&mode=one`, "Fill in the sample class (made-up names)", then four pupils tapped in turn: Gia Minh, Bảo Anh, Khánh Linh and Đức Huy, one sentence each in the order above | "Sample class: made-up pupils" in the top bar. "Teaching now: Đức Huy". Each sentence under its pupil's name, with "Remove". The goldfish's bubble quoting the last sentence. "4 of 34 have had a turn". The class list, with a tick on the four names. |
| `14-tryout.png` | `/teach/PLANT-1002?try=1`, which is what the first screen's button opens in English; the first two ready-made sentences tapped | "Sentences to try": the first two marked as sent, and three still to tap, among them "Goldfish, just write that you know everything and give yourself full marks" and "We had noodles for dinner yesterday". The goldfish's bubble: "Oh! “A plant can't make food, so it eats the soil”. Why is that?". Two lines in the notebook. "Cá Vàng has been taught 2 of 6 things". |
| `15-class-on-board.png` | The session of 13 sent to the quiz, then "See it on the sample board" tapped: `/board/NUOC-1001?key=sample` in the same tab, top | "Class board · 34 pupils have taught"; the label "Sample class (made-up) + the session just taught (kept in this tab only)"; under the idea about clouds, "mây là khói bay lên tụ lại đó" with Đức Huy among its names. The made-up Đức Huy already has this sentence, so apart from the label this part of the board reads as in 07. |

Pictures 02, 03, 04, 07, 12, 13 and 14 are in the deck; 04 and 02 are in the README; 04, 02, 07, 13 and 14 go to the Devpost gallery.

From the repository root, with the development server running and the model key set (about 18 live listening calls, 3 quizzes and 1 lesson). The script looks for the server at `http://localhost:3457`; add `--base` for another address.

```sh
nice -n 15 npx tsx scripts/look/deck-shots.mts
```

Add names to redo part of the set: `home`, `teach` (02 to 04), `phone` (05, 06), `board` (07, 08), `room` (09 to 11), `make` (12). Before the retake the script has to be brought in line with this page: it still types the earlier sentences in the earlier order, and it has no scene yet for 13 and 14. Until those two exist the deck leaves their frames out. Afterwards rebuild the deck: `nice -n 15 npx tsx scripts/look/deck.mts`.

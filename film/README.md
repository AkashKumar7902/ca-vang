# The demo film

Written by `scripts/film/build.mts`; do not edit by hand. The plan and the words are in `docs/FILM.md`.

- Built: 26 December 2026
- Recorded on: http://localhost:3457
- Duration: 3:29.3 (209.3 s), 1920x1080, 30 frames a second, one silent audio track
- Agora caption: “This recording links tabs of one browser. With Agora keys, voices travel over RTC and words over Signaling.”

| Section | Starts at | Length | Recorded (UTC) |
|---|---|---|---|
| A | 0:00.0 | 99.7 s | 2026-12-25T20:04:40.255Z |
| B | 1:39.7 | 19.0 s | 2026-12-25T19:18:24.650Z |
| C | 1:58.7 | 54.6 s | 2026-12-25T19:24:00.451Z |
| D | 2:53.3 | 22.9 s | 2026-12-25T20:05:16.913Z |
| E | 3:16.3 | 6.0 s | 2026-12-25T20:04:48.596Z |
| F | 3:22.3 | 7.0 s | drawn |

Changed for the recording

- Section D: the two addresses on screen (the class link, and the private class-board link with its key) are blurred.

## Every attempt

10 attempts, 3 failed. Model calls in all of them: 29 listening, 7 quiz re-read, 2 lesson.

- Failed, 2026-12-25T19:17:54.569Z, section B, step B2: page.evaluate: ReferenceError: __name is not defined
- Failed, 2026-12-25T19:20:17.743Z, section A, step A9: the notebook did not gain a line (4 lines) for: "à không phải khói đâu hơi nước bay lên cao gặp lạnh thì thành mấy hạt nước nhỏ xíu tụ lại thành mây"; the goldfish said: Mây là khói bay lên tụ lại, rồi sao lại không phải khói nữa nhỉ?
- Failed, 2026-12-25T19:26:48.572Z, section A, step A10: no new line in the notebook (Mình biết nước ở sông, ở biển gặp trời nắng nóng thì bay hơi lên trời. / Mình biết mấy hạt nước trong mây to lên, nặng quá thì rớt xuống thành mưa. / Mình biết mưa xong thì nước chảy ra sông, ra biển và ngấm xuống đất nữa. / Mình tin hơi nước bay lên cao gặp lạnh thì thành những hạt nước nhỏ xíu tụ lại thành mây. / Mình biết bay hơi, thành mây, thành mưa cứ lặp lại mãi không dừng, gọi là vòng tuần hoàn.) for: "rồi nước lại bay hơi lại thành mây lại mưa cứ vậy hoài không dừng nên gọi là vòng tuần hoàn"; the goldfish said: Ồ, vậy nước cứ đi vòng vòng mãi à! Thế nước mưa rơi xuống rồi thì đi đâu hết nhỉ?

## Commands

```
nice -n 15 npx tsx scripts/film/record.mts --base http://localhost:3457      # everything
nice -n 15 npx tsx scripts/film/record.mts C --base http://localhost:3457    # one section (A and E always go together)
nice -n 15 npx tsx scripts/film/build.mts
```

Add `--agora` when recording over Agora. A new good take replaces the old one; a failed one is deleted and the old one stays.

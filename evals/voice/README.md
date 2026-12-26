# The microphone path, tried with a machine voice

**The voice here is a machine: `espeak-ng`. No person has spoken to the product: no child, no teacher, no adult.** This shows that the path from the microphone button to the marked paper runs, in Vietnamese. It says nothing about how well a child is heard.

Run on 26 December 2026 with headless Google Chrome 134 on Linux, against the development server. The product's own microphone button was pressed for each sentence. Chrome's speech recognition sent the sound to Google and gave back text, and the product sent that text to the goldfish as it does for anyone.

## Vietnamese, lesson NUOC-1001 (`espeak-ng -v vi -s 130`)

| Said by the machine | Recognised, word for word | The goldfish answered |
| --- | --- | --- |
| nước ở sông ở biển á trời nắng nóng thì nó bay hơi lên trời | Nếu ở đồng ở biển á trời nắng thì nó bay hơi lên trời | «nếu ở đồng ở biển á trời nắng thì nó bay hơi lên trời». Mình ghi vô vở rồi nè! Rồi sao nữa bạn? |
| mấy hạt nước trong mây nó to lên nặng quá thì rớt xuống thành mưa | mấy bạn nước Chăm Mai lúa lên nặng quá thì nó xuống thành như | Mình nghe mà chưa biết ghi gì vô vở. Bạn kể thêm về bài hôm nay nha? |
| nước mưa thì chảy ra sông ra biển á còn một ít thì thấm xuống đất | www | Câu đó mình chưa ghi được gì hết á. Bạn dạy mình về bài hôm nay đi! |
| rồi mây là khói bay lên tụ lại đó | ngồi đây là tối nay lên chùa lại có | Mình nghe mà chưa biết ghi gì vô vở. Bạn kể thêm về bài hôm nay nha? |

All four came back as text and were sent. The first kept its meaning, the other three lost it. We do not know how much of that is the robot voice and how much is the recogniser.

| Paper | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Right |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Spoken by the machine | right | never taught | right | never taught | never taught | never taught | 2 of 6 |
| The same sentences typed | right | wrong | right | right | never taught | never taught | 3 of 6 |

Question 3 on the spoken paper is marked right on the misheard words "lên nặng quá thì nó xuống" (it gets too heavy, then it goes down). While it was being taught, the goldfish had written nothing down from that sentence.

## English, lesson PLANT-1002 (`espeak-ng -v en-us -s 140`)

Nothing was recognised. Chrome reported speech for all four sentences, but no text and no error came back, so no sentence was sent and there was no quiz. That run was made before commit `a1fdcd9`. Since that commit the screen does tell the speaker: "The goldfish didn't catch that. Say it again, or type it below."

| Said by the machine | Recognised |
| --- | --- |
| Plants make their own food. | (nothing) |
| The green part of the leaf catches energy from sunlight. | (nothing) |
| The roots take in water from the soil, and it goes up the stem to the leaves. | (nothing) |
| The plant breathes out oxygen, and people breathe it in. | (nothing) |

Three other English voices of `espeak-ng` gave the same on the third sentence. In one try of that sentence with the first voice, the sound Chrome uploaded was looked at, and it was a clean copy of the sentence. As a control, the sound check recordings that come with Linux ("Front center", "Rear left", "Side right") were played through the same button: "front" was recognised and sent, and nothing after it. So English recognition answers on this path, but not to this voice.

## Attempts

29 recognition sessions in all, counting the ones that failed while the test was being set up. The two result files hold the last run in each language. An earlier Vietnamese run lost its sound after the first sentence through a fault in the test script and was replaced; its first sentence was recognised in the same words.

## Again

```sh
nice -n 15 npx tsx scripts/voice/machine-voice.mts vi
nice -n 15 npx tsx scripts/voice/machine-voice.mts en
```

Chrome's switch for using a sound file as the microphone does not reach speech recognition, which opens the computer's default input instead. The script therefore gives its own Chrome a sound input that reads the file; its first lines explain how. It opens no real microphone and changes no setting of the computer.

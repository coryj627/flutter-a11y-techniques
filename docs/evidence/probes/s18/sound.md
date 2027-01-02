# S18 probe: how like one another the sounds are

Files that Google's speech engine (voice `en-US-language`) wrote on the
Android 17 emulator on 2027-01-02, compared by `compare_wav.py.txt`. Nobody
listened to them. "Seconds" is the length without silence at either end.
"Distance" is the mean difference between the two sounds' spectra once they
are lined up in time: 0 is the same sound. The scale is read off the rows
themselves: every pair is at 0.18 or less, or at 1.80 or more, with nothing
between. Below they are called alike and different. A sound made twice
from the same text is the same to the sample.

## The engine alone

Made by `recorder/ControlActivity`. `-plain` is the text with no span,
`-plain2` the same again; `-flutter` has the span Flutter gives, a `TtsSpan`
of type verbatim with no argument; `-arg` the same with `ARG_VERBATIM`, as
Android's reference asks; `-typed` the characters with spaces between, and no
span. The others are words with no span:

| Name | Text |
| --- | --- |
| `2525-words_digits` | two five two five |
| `2525-words_numbers` | twenty five twenty five |
| `2525-words_thousand` | two thousand five hundred twenty five |
| `name?.length;-words` | n a m e question mark dot l e n g t h semicolon |
| `sentence-plain`, `-flutter` | Your code is 2525. |
| `sentence-words` | Your code is two five two five. |
| `tile-plain`, `-flutter` | Payment card, new line, Ending in 2525 |
| `tile-words` | Payment card, new line, Ending in two five two five |
| `json-plain`, `-words`, `-letters` | JSON; Jason; J S O N |
| `bass-plain`, `-base`, `-explained` | Bass workshop; Base workshop; Bass (pronounced “base”) workshop |

| First | Seconds | Second | Seconds | Same samples | Distance |
| --- | --- | --- | --- | --- | --- |
| 2525-plain | 1.84 | 2525-plain2 | 1.84 | yes | 0.00 |
| 2525-flutter | 1.14 | 2525-arg | 1.13 | no | 0.17 |
| 2525-flutter | 1.14 | 2525-typed | 1.39 | no | 2.69 |
| 2525-flutter | 1.14 | 2525-plain | 1.84 | no | 4.27 |
| GOOG-plain | 0.36 | GOOG-plain2 | 0.36 | yes | 0.00 |
| GOOG-flutter | 1.11 | GOOG-arg | 1.11 | no | 0.06 |
| GOOG-flutter | 1.11 | GOOG-typed | 1.11 | no | 0.08 |
| GOOG-flutter | 1.11 | GOOG-plain | 0.36 | no | 5.12 |
| SEA-plain | 0.39 | SEA-plain2 | 0.39 | yes | 0.00 |
| SEA-flutter | 0.76 | SEA-arg | 0.76 | no | 0.03 |
| SEA-flutter | 0.76 | SEA-typed | 0.76 | no | 0.05 |
| SEA-flutter | 0.76 | SEA-plain | 0.39 | no | 5.09 |
| KX7Q-plain | 1.11 | KX7Q-plain2 | 1.11 | yes | 0.00 |
| KX7Q-flutter | 1.19 | KX7Q-arg | 1.19 | no | 0.07 |
| KX7Q-flutter | 1.19 | KX7Q-typed | 1.19 | no | 0.07 |
| KX7Q-flutter | 1.19 | KX7Q-plain | 1.11 | no | 1.80 |
| 0001-plain | 1.52 | 0001-plain2 | 1.52 | yes | 0.00 |
| 0001-flutter | 1.52 | 0001-arg | 1.52 | no | 0.10 |
| 0001-flutter | 1.52 | 0001-typed | 1.29 | no | 5.46 |
| 0001-flutter | 1.52 | 0001-plain | 1.52 | no | 0.09 |
| name?.length;-plain | 1.03 | name?.length;-plain2 | 1.03 | yes | 0.00 |
| name?.length;-flutter | 3.27 | name?.length;-arg | 3.27 | no | 0.05 |
| name?.length;-flutter | 3.27 | name?.length;-typed | 2.31 | no | 5.38 |
| name?.length;-flutter | 3.27 | name?.length;-plain | 1.03 | no | 6.25 |
| 2525-flutter | 1.14 | 2525-words_digits | 1.13 | no | 0.18 |
| 2525-flutter | 1.14 | 2525-words_numbers | 1.31 | no | 3.42 |
| 2525-plain | 1.84 | 2525-words_numbers | 1.31 | no | 3.54 |
| 2525-plain | 1.84 | 2525-words_thousand | 1.84 | no | 0.06 |
| name?.length;-flutter | 3.27 | name?.length;-words | 3.27 | no | 0.07 |
| name?.length;-plain | 1.03 | name?.length;-words | 3.27 | no | 6.25 |
| sentence-plain | 2.39 | sentence-flutter | 1.70 | no | 3.51 |
| sentence-flutter | 1.70 | sentence-words | 1.70 | no | 0.08 |
| sentence-plain | 2.39 | sentence-words | 1.70 | no | 3.51 |
| tile-plain | 3.24 | tile-plain2 | 3.24 | yes | 0.00 |
| tile-plain | 3.24 | tile-flutter | 2.56 | no | 2.60 |
| tile-flutter | 2.56 | tile-words | 2.56 | no | 0.07 |
| tile-plain | 3.24 | tile-words | 2.56 | no | 2.60 |
| json-plain | 0.53 | json-words | 0.53 | no | 0.10 |
| json-plain | 0.53 | json-letters | 1.05 | no | 3.18 |
| bass-plain | 0.92 | bass-base | 0.92 | no | 0.09 |
| bass-plain | 0.92 | bass-explained | 2.22 | no | 6.55 |
| GOOG-flutter | 1.11 | SEA-flutter | 0.76 | no | 6.36 |
| GOOG-flutter | 1.11 | 2525-flutter | 1.14 | no | 7.08 |

## What TalkBack sent

`utt-` files are what the engine made of the text and spans TalkBack gave it,
by the recorder's log (`android-talkback-log.txt`): `utt-0007` is p01, the
marked sentence; `0012` p02, the unmarked one; `0017` p03, GOOG marked; `0022`
p04, unmarked; `0061` p11, the mark lost in `Text`'s `semanticsLabel`; `0108`
p18, the live region; `0117` p19, the announcement; `0183` and `0188` p31 and
p32, code without and with the mark.

| First | Seconds | Second | Seconds | Same samples | Distance |
| --- | --- | --- | --- | --- | --- |
| utt-0007 | 1.70 | utt-0012 | 2.38 | no | 3.51 |
| utt-0007 | 1.70 | ctl-sentence-flutter | 1.70 | no | 0.05 |
| utt-0007 | 1.70 | ctl-sentence-words | 1.70 | no | 0.07 |
| utt-0012 | 2.38 | ctl-sentence-plain | 2.39 | no | 0.03 |
| utt-0017 | 1.11 | utt-0022 | 0.36 | no | 5.10 |
| utt-0017 | 1.11 | ctl-GOOG-flutter | 1.11 | no | 0.11 |
| utt-0022 | 0.36 | ctl-GOOG-plain | 0.36 | no | 0.18 |
| utt-0108 | 1.70 | utt-0007 | 1.70 | no | 0.04 |
| utt-0117 | 2.38 | utt-0012 | 2.38 | no | 0.08 |
| utt-0108 | 1.70 | utt-0117 | 2.38 | no | 3.51 |
| utt-0061 | 2.38 | utt-0012 | 2.38 | yes | 0.00 |
| utt-0183 | 1.19 | utt-0188 | 3.43 | no | 5.78 |

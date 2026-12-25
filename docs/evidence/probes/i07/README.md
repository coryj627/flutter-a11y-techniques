# I07 Adjustable: probe (Flutter 3.47.5, 2026-12-24)

What Flutter's adjustable widgets do with one step, and what a screen reader
says after it, before the examples were written.

The probe app (`probe.dart.txt`, run as `lib/probe.dart`) has eleven
fixtures, each a control with the identifier "pNN-control" between a "Before
pNN" and an "After pNN" button, with its value and its count of changes as
text. All but p11 are named "Text size" and hold one of Small, Medium, Large
and Extra large, starting at Medium.

| Fixture | What it is |
| --- | --- |
| p01 | `CupertinoSlider`, `max: 3`, `divisions: 3`, merged with its text; `Semantics(value:, increasedValue:, decreasedValue:)` round it; buttons "Smaller" and "Larger". Became `good-cupertino` |
| p02 | The control for p01: the same slider without the words |
| p03 | p01 with `value:` alone. Became `bad-next-value` |
| p04 | Material `Slider`, `divisions: 3`, `semanticFormatterCallback`. Became `good-material` |
| p05 | p04 without `divisions`; `onChanged` rounds, and so does the formatter. Became `bad-stuck-step` |
| p06 | p05 with a formatter that does not round: "1.00" |
| p07 | The slider of p01 under `Semantics(label:, value:, excludeSemantics: true)`. Became `bad-no-adjust` |
| p08 | p04 starting at Extra large |
| p09 | `CupertinoPicker` starting at its last item |
| p10 | p01 starting at Extra large |
| p11 | A slider with the numbers and the wording of Flutter's sample for `semanticFormatterCallback`: 20 to 330, whole dollars, no `divisions`. Its `onChanged` keeps the exact value, where the sample rounds it |

On the web the probe spec added a plain HTML control: h01, an `<input
type="range">` whose listener puts its value back, and one at its maximum.

## Files

| File | What |
| --- | --- |
| `widget-test.txt` | `probe_test.dart.txt`: semantics, steps and keys in widget tests, as Android and as iOS |
| `web.txt` | `i07_probe.spec.js.txt` with `i07probe.config.js.txt`, Chromium: elements, steps through the input's change event, keys |
| `android-tree.txt` | `ProbeI07Test.kt.txt`, run by `probe_android.py.txt`: each node, every different description in the time after each scroll action, keys, and the step buttons at an end |
| `android-talkback.md`, `android-talkback-markers.txt` | The same class: TalkBack on each control (`-control`), and after the scroll forward (`-up`) and backward (`-down`) actions with its focus kept there |
| `ios.txt` | `ProbeI07UITests.swift.txt`, run by `ios_probe.sh.txt`: elements, keys, and VoiceOver on each control and after `swipeUp()` and `swipeDown()` |
| `voiceover-ios-tap-fail.md.txt` | Not the probe app: a failed run of I07's own `testVoiceOverSpeech` (2026-12-24), which then put VoiceOver's cursor on the setting by a tap. `good-material` was read as Large on arriving: the tap had changed it. The test has moved the cursor there without a tap since; why the tap got through is not known |
| `web-voiceover-first-recording.md` | Not the probe app: the first recording of I07's own web VoiceOver walk (2026-12-25), which failed: "Large" alone, after the key in `good-cupertino`, was not yet an allowed form |
| `web-voiceover-second-recording.md` | The second (2026-12-25), which also failed: at the start of four attempts only VoiceOver's hint was heard, not the slider's words |

The recording that passed, `docs/evidence/I07/voiceover-web.md`, was made
after the walk was changed to wait for VoiceOver's hint for the stop before,
or a limit, before each command (`web_tests/vo/speech_end.js`): a probe of
that start had lost the words when the next command came early, and not when
it waited; why is not known.

## Results

| Question | Widget tests | Web (Chromium) | Android | iOS |
| --- | --- | --- | --- | --- |
| 1. Do words merged onto a `CupertinoSlider` replace its percentages (p01, control p02)? | Yes: "Medium", next "Large" and "Small", with the slider flag and both actions; p02 "33%", "67%", "0%" | Yes: `aria-valuetext` "Medium", "Large"; p02 "33%", "67%" | Yes: `SeekBar` "Medium, Text size", then "Large, …"; TalkBack "Medium" and "Large", p02 "33%" and "67%" | Yes: value "Medium"; VoiceOver "Text size Medium adjustable", then "Large" and "Medium"; p02 "33%", "67%" |
| 2. Is a next value left as a percentage spoken (p03, control p01)? | Next values "67%" and "0%" | Never in the page | "67%" is in the tree about 30 ms, then "Large"; TalkBack said "67%" three times of three, and "33%" on the way down three of three | No: VoiceOver said "Large" and "Medium", the real values, three of three each way |
| 3. Does a slider with no `divisions` move (p05, p06, control p04)? | No change by the actions or the arrow keys, 0.15 (Android) or 0.3 (iOS) rounded back | No change by a step or the arrow keys | No change; TalkBack "Medium" again (p05), "1.15" and "0.85" while the value stayed 1.00 (p06) | No change by the adjust gestures or the Right arrow; VoiceOver "Medium" again (p05), "1.00" (p06) |
| 4. What is the slider under `excludeSemantics` (p07, control p01)? | No slider flag, no actions | A `<span>`, no input | `android.view.View`, both actions refused; TalkBack "Medium, Text size", then nothing | Static text; VoiceOver "Text size Medium", no "adjustable"; the swipes change nothing (they move by character or read again) |
| 5. After an increase the app does not answer, is the web's input out of step (p10, h01)? | — | The input moves to the stand-in maximum, `aria-valuenow` and `aria-valuetext` stay; further ups send no event; the next step down works. A plain input at its maximum sends no event either | — | — |
| 6. An increase at the last value (p08, p10, p09) | Sliders keep the action and repeat the value; the picker removes it | The picker's input has its maximum at its value | Sliders take the action, TalkBack "Extra large"; the picker refuses it, TalkBack nothing | VoiceOver says "Extra large" again on all three |
| 7. A step from 20 on p11 | 35.50 as Android, 51 as iOS | 51 (Chromium on a Mac), "51 dollars" | 35.50, TalkBack "36 dollars" | 51, VoiceOver "51 dollars" |

Keys: Tab goes past the `CupertinoSlider` (p01) and reaches the `Slider`
(p04) and nothing in p07. On p01 the arrow keys on a step button move focus,
not the size. Where a step button disables itself at an end, focus goes to
the control focused before it (FL-633): from Smaller at Small, to "Before".

What was chosen: all five planned examples (p01, p03, p04, p05, p07). p06 is
why `bad-stuck-step`'s formatter rounds. Question 2 makes `bad-next-value` a
defect on Android only (FL-038). Question 5 showed no harm, so there
is no limitation entry for it. p11 is FL-800.

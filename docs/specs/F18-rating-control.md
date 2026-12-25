# Spec: F18 Rating control

Status: Draft 3 (2026-12-19). Flutter pin: 3.47.5.

A rating that can be set. A rating that is only shown is
[S10 Content group replacement](../techniques/S10.md); a slider in general
is [F10](F10-slider.md), a radio group in general
[F08](F08-radio-group.md), a range slider F11, a stepper F12, a segmented
control F17. None of them is rebuilt here.

## 1. Rule

A star rating has a name, says it is a control that can be set, and says
its value in stars, never as a percentage. A screen reader's own gestures
and the keyboard can change it, and the new value is reported.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Flutter has no rating widget ([FL-690](../flutter-limitations.md#fl-690)).
On Android and iOS the slider (`good-slider`) meets every requirement. On
the web it has no name ([FL-028](../flutter-limitations.md#fl-028)), as in
F10; there the radio group (`good-radio`) meets every requirement. Each
requirement is driven on each platform by a device test (section 7).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | A rating is a user interface component: its name and role must be determinable, its value settable, and changes to it available to assistive technology. |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | The rating must be settable from a keyboard. |

## 4. Source requirements

The Android View source says to use the platform's `RatingBar`, with
`numStars`, `stepSize` and `rating` set, so that the control "announce[s]
their name, role, and value". It has no bad example and says nothing on
the keyboard. The APG's rating radio group gives the web's form and its
keys.

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The rating has a name, the visible text "Rating" | [Android View: RatingBar Controls](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/RatingBarControls.md) (name, role and value, 4.1.2), [APG Rating Radio Group example](https://www.w3.org/WAI/ARIA/apg/patterns/radio/examples/radio-rating/) (`radiogroup` with `aria-labelledby` its heading) |
| R2 | Its role says it can be set: an adjustable control (a slider, as Android's `RatingBar` is a seek bar), or a radio group of star counts | Android View: RatingBar Controls (the stock `RatingBar`), APG Rating Radio Group (roles `radiogroup` and `radio`) |
| R3 | Its value is said in stars, out of the number of stars, not as a percentage | Android View: RatingBar Controls (`numStars`, `stepSize`, `rating`; its sample reads "Rating is %1$.2f out of %2$d stars"), APG Rating Radio Group (each radio named by its star count, `aria-checked` on the chosen one) |
| R4 | A screen reader's own actions change it, and the new value is reported | Android View: RatingBar Controls ("work well with assistive technologies"), APG Rating Radio Group |
| R5 | The keyboard reaches it and changes it: Tab to the control, the arrow keys a star at a time | APG Rating Radio Group (keyboard: Tab to the checked radio, the arrows move and check), [APG Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) (the arrows a step) |

Home and End, which the APG slider pattern has, are not required here:
neither source asks for them, and `Slider` has none
([FL-122](../flutter-limitations.md#fl-122)); F10 adds them with
`CallbackShortcuts`, which the project's audit counts as custom.

Flutter references for the mechanisms used:

- [`Slider`](https://api.flutter.dev/flutter/material/Slider-class.html), [`Slider.divisions`](https://api.flutter.dev/flutter/material/Slider/divisions.html) and [`Slider.semanticFormatterCallback`](https://api.flutter.dev/flutter/material/Slider/semanticFormatterCallback.html)
- [`RadioGroup`](https://api.flutter.dev/flutter/widgets/RadioGroup-class.html) and [`RadioListTile`](https://api.flutter.dev/flutter/material/RadioListTile-class.html)
- [`MergeSemantics`](https://api.flutter.dev/flutter/widgets/MergeSemantics-class.html) (through `TestId`) and [`ExcludeSemantics`](https://api.flutter.dev/flutter/widgets/ExcludeSemantics-class.html)

Comparison bar: HTML `<input type="range">` with a `<label>` and
`aria-valuetext`, and the APG's rating radio group (both probed as plain
HTML, `docs/evidence/probes/f18/`).

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-slider` | Material | A slider from 0 to 5 stars, one star a step, its value "3 of 5 stars" | `Slider(divisions: 5, semanticFormatterCallback:)`, merged with the text "Rating" by `TestId`; the visible value in `ExcludeSemantics` | R1 to R5 (R1 not on the web, FL-028) |
| `good-radio` | Material | Five radio buttons, "1 star" to "5 stars", in a group named "Rating" | `RadioGroup` round the text "Rating" and five `RadioListTile`s | R1 to R5 |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-percent` | The screen says "3 of 5 stars" and a screen reader says "60%" | R3 | 4.1.2 |
| `bad-unlabelled` | The slider has no name: a screen reader says "3 of 5 stars" and "slider", and nothing says what is rated | R1 | 4.1.2 |
| `bad-no-value` | The slider of `good-slider` with `semanticFormatterCallback` returning the empty string: only the drawn stars show the rating, and a screen reader is given no value | R3 | 4.1.2 |

Each bad example is `good-slider` with one thing changed, and keeps every
other requirement: the tests assert, on each layer, its name (but
`bad-unlabelled`'s), its slider role, its increase and decrease actions,
and Tab and the arrow keys moving it a star, with the count of changes as
the positive control.

On the web the slider's input has no name in any example
([FL-028](../flutter-limitations.md#fl-028)), so there `bad-percent` and
`bad-no-value` carry a second gap, the missing name, which is the widget's
and cannot be separated from it; their single-defect claim holds on
Android and iOS. `bad-no-value` on the web also has a stand-in range of 1
to 1, so the browser reads the stand-in number "1" as its value and its
End and Home keys do nothing
([FL-125](../flutter-limitations.md#fl-125)); its arrow keys still reach
Flutter and move it. The defect texts say this.

The first `bad-no-value` (round 1) was a row of star `IconButton`s. Codex
found it carried three defects (no group name, arrows that moved focus
without changing the rating, probe r07, and no state); a row of buttons
cannot take the radio group's keys without a hand-built shortcut, so the
example became the slider with no value, framework widgets only.

No Cupertino example: `CupertinoSlider` has no parameter to word its value
([FL-691](../flutter-limitations.md#fl-691), which now has a workaround, I07), and takes
no keyboard focus ([FL-120](../flutter-limitations.md#fl-120)); a
Cupertino radio row needs the labelled row F08 assembled by hand
(borderline there). No widgets-layer example: a drawn rating with
hand-written semantics would be a custom solution, and nothing needs one
here. `SegmentedButton` (F17's) and `IconButton(isSelected:)` stars were
probed only.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The example list and that none is a custom solution; the guidelines in light and dark, and at 200% text on a 320 by 640 screen, for the good examples. Each of the four sliders: its flags, label, value, increased and decreased values, its increase and decrease actions, Tab to it and the arrow keys a star at a time with focus staying (Home and End do nothing, FL-122), a tap at the track's end and a drag, each checked against the rating drawn (the value line, or `bad-no-value`'s filled stars). `good-slider`'s visible value is not a node. `good-radio`: a radio group named "Rating", five options named and one checked, a tap, Tab to the checked option, the arrows with focus following, Tab out of the group. Each bad example's defect, with a positive control: `bad-no-value` has its name and an empty value before and after the increase action, while its filled stars go from 3 to 4. |
| L3 web | Each slider is one `<input type="range">` with no accessible name (FL-028), `aria-valuetext`, stand-in numbers (FL-125), changed by an input event and by the arrow keys after Tab; End and Home move one star (FL-122, FL-125), except on `bad-no-value`, whose stand-in range is 1 to 1. `good-radio`: a `radiogroup` named "Rating", five radios, `aria-checked`, a click, Tab to the checked radio, the arrows; Tab from the group goes on to the next radio in the document (FL-421). `bad-no-value`: the browser's accessible value is the stand-in "1" before and after an arrow key that the count shows arrived, its `aria-valuetext` empty, its wrapper named "Rating". |
| L3 Android | Each slider a `SeekBar` with its description, no RangeInfo, changed by the scroll actions (the actions TalkBack's swipes send). Keys sent with `input keyevent`: Tab reaches each slider (the one node reporting focus) and the arrow keys move it a star, focus staying; Tab reaches `good-radio`'s checked button and the arrows move the rating with focus following; the count is each key's positive control. `good-radio`: a `RadioGroup` named "Rating" holding five `RadioButton`s, one checked, ACTION_CLICK checks another. `bad-no-value`: its description "Rating" and no state description before and after a scroll action that the count shows arrived. |
| L3 iOS | Each slider an element of type Other with its label and value; a tap from its own frame sets it. Keys sent with `app.typeKey`: Tab n times and the Right arrow, for n from 1, until the count changes, shows Tab's reach; then the arrow keys move the rating a star (the value, and on `good-radio` the selected button). `good-radio`: five buttons, one selected; a tap selects another. `bad-no-value`: label "Rating" and no value before and after a tap that the count shows arrived. |
| L4 TalkBack | Whole utterances ("=="): each slider on arriving, then, with TalkBack's focus kept on it, after the adjust action TalkBack's swipe sends, up and back (focus checked to be still there); `bad-unlabelled`'s text apart; `good-radio`'s checked and unchecked options and, with focus kept, after ACTION_CLICK (what its double-tap sends); the count after the changes. |
| L4 VoiceOver iOS | The cursor put on the control by a tap; on a slider `app.swipeUp()` and then `app.swipeDown()`, VoiceOver's adjust gestures with its cursor on an adjustable element, with what it says after each; on a radio button, a move to the next and a double tap; then the control read again. |
| L4 VoiceOver web | Chromium. The control given DOM focus; where focus is read before the key (on `good-radio` it must not have moved; on a slider, lost focus is FL-127, recorded, and focus given again); the Right arrow; the "Changes:" line and the control's value read in one call; one move back; on `good-radio`, VO-Space on "3 stars", VoiceOver's own activation, with the state read again; then VO-Right moves. Every phrase judged whole against the forms the committed recording heard there; every observation held before the next await. Fault-injection tests in `tool/test_voiceover_web_f18.py`, an every-await sweep of the real walk among them. |

## 7. What the build found (Flutter 3.47.5)

Probe: `docs/evidence/probes/f18/` (README there). Transcripts:
`docs/evidence/F18/`.

### Requirement by platform

Each cell names the example and the test that drove it.

| Req | Android (`good-slider`) | iOS (`good-slider`) | Web (`good-radio`) |
| --- | --- | --- | --- |
| R1 name | `SeekBar` described "3 of 5 stars, Rating" (`everySliderIsASeekBar…`); TalkBack "… / Rating / Slider" (`talkBackWalk`) | label "Rating" (`testEverySliderHasItsLabelAndValue…`); VoiceOver "Rating 3 of 5 stars adjustable" | `radiogroup` named "Rating" (web spec); VoiceOver "… Rating radio group" (web walk, start) |
| R2 role | `SeekBar`; TalkBack "Slider" | adjustable; VoiceOver "adjustable" | `radiogroup` and `radio`; VoiceOver "radio button, 3 of 5" |
| R3 value in stars | "3 of 5 stars", no percentage; TalkBack the same | value "3 of 5 stars"; VoiceOver the same | each radio named "N stars", `aria-checked`; VoiceOver "3 stars selected" |
| R4 a screen reader changes it, the new value reported | the adjust action TalkBack's swipe sends, on the focused slider, focus kept: TalkBack "4 of 5 stars, / / Rating / Slider", then "3 of 5 stars, …" (`talkBackWalk`, `-up`, `-down`) | `swipeUp()` then `swipeDown()`, VoiceOver's adjust gestures, cursor kept: "4 of 5 stars", "3 of 5 stars" (`testVoiceOverSpeech`) | VO-Space on "3 stars": VoiceOver "selected", the count 2 and "3 stars" checked (web walk, activate) |
| R5 Tab and arrow keys | `input keyevent`: two Tabs, then Right, Left, Up, Down each move it a star (`tabReachesEachSliderAndTheArrowKeysMoveItAStar`) | `typeKey`: two Tabs, then the arrows each move it a star (`testTabReachesEachSlider…`) | Tab to "3 stars", the arrows move and check (web spec); Right with VoiceOver on: "4 stars selected radio button, 4 of 5" (web walk, change) |

`good-radio` on Android and iOS: Tab reaches the checked button and the
arrows move the rating on both (the keyboard tests); TalkBack says
"checked" after the click its double-tap sends, with focus kept. It is not
what the statuses rest on: TalkBack says no state for an unchecked radio
button (FL-045), and iOS reads radio buttons as buttons (FL-047).

### Findings

- No rating widget in the SDK (FL-690). `Slider` with `divisions` and
  `semanticFormatterCallback` gives a rating its value in stars on all
  three platforms; `RadioGroup` with `RadioListTile` gives a named group of
  star counts. Both are used as the framework documents them; neither is a
  custom solution.
- Android: TalkBack announces the focused slider's change, the new value
  and then the name and role, with its focus kept on it. On the keyboard,
  the slider's focus is not reported to the accessibility tree: Back stays
  the focused node while the arrows move the slider (FL-692). The test
  shows Tab's reach by the key path and asserts the stale focus, so it
  fails when Flutter changes it.
- iOS: VoiceOver says the new value after each adjust gesture. XCUITest
  cannot see Flutter's keyboard focus; two Tabs and then an arrow key
  change the rating. Taps through an element's own coordinate did not
  reach Flutter in the first run; the tests tap through the app's
  coordinates at the control's own frame.
- Web: the slider's input has no name (FL-028), stand-in numbers (FL-125),
  and Home and End move it one star (FL-122). Under VoiceOver its input
  had lost DOM focus before the key in every slider walk (FL-127); the walk
  reads that, records it and gives focus again on sliders only. On the
  radio group focus stayed, as required. VO-Space on a radio button is
  answered "selected". Tab from the group, as the screen's last control,
  goes on to the next radio button (FL-421).
- `bad-no-value` (round 2, the slider with an empty value): TalkBack
  "Rating / Rating / Slider", then "Rating / Slider" after each change;
  VoiceOver on iOS "Rating adjustable …", then an empty utterance after
  each adjust gesture; VoiceOver on the web "1 slider Rating group" and "1
  slider", the stand-in number (FL-125).
- `CupertinoSlider` is read "60%" with no parameter to word it (FL-691) and takes
  no focus (FL-120): no Cupertino example. `CupertinoRadio` in the probe
  did not change on VoiceOver's double tap on iOS (one observation, r05);
  not built, not pursued.
- Dropped: none of the planned examples. Rebuilt: `bad-no-value` (section
  5). Not built: a Cupertino and a widgets-layer example.
- Limitation statuses: none. Every requirement is met and driven on each
  platform by the example named above.

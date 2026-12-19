# Spec: F18 Rating control

Status: Draft 2 (2026-12-19). Flutter pin: 3.47.5.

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
F10; there the radio group (`good-radio`) meets every requirement.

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

No Cupertino example: `CupertinoSlider` cannot word its value, which is
always a percentage ([FL-691](../flutter-limitations.md#fl-691)), and takes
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

- No rating widget in the SDK (FL-690). `Slider` with `divisions` and
  `semanticFormatterCallback` gives a rating its value in stars on all
  three platforms; `RadioGroup` with `RadioListTile` gives a named group of
  star counts. Both are used as the framework documents them; neither is a
  custom solution.
- Android: each slider a `SeekBar` with "3 of 5 stars, Rating", no
  RangeInfo; TalkBack read it and the new value after the scroll action.
  The radio group is a `RadioGroup` named "Rating"; TalkBack says
  "checked." for the chosen star and no state for the others (FL-045).
  `bad-no-value`'s stars are `Button`s with no state.
- iOS: each slider adjustable, label "Rating", value "3 of 5 stars";
  VoiceOver's adjust gesture (`swipeUp()`) moved it and VoiceOver said
  "4 of 5 stars". The radio buttons are buttons, "selected 3 stars
  Button" and "4 stars Button Not selected" (FL-047); iOS rests on the
  slider. Taps through an element's own coordinate took five seconds to
  send and did not reach Flutter in the first run; the tests tap through
  the app's coordinates at the control's own frame.
- Web: the slider's input has no name (FL-028), stand-in numbers (FL-125),
  and Home and End move it one star (FL-122). Under VoiceOver its input
  lost DOM focus before the key every time (FL-127); the walk gives focus
  again and records that it did. The radio group meets every requirement;
  Tab from it, as the screen's last control, goes on to the next radio
  button (FL-421).
- `CupertinoSlider` is read "60%" with no way to word it (FL-691) and takes
  no focus (FL-120): no Cupertino example. `CupertinoRadio` in the probe
  did not change on VoiceOver's double tap on iOS (one observation, r05);
  not built, not pursued.
- `IconButton(isSelected:)` on stars 1 to the rating (probe r06) says
  "selected" on three buttons, which is not a value: not built.
- Dropped: none of the planned examples. Not built: a Cupertino and a
  widgets-layer example (section 5).
- Limitation statuses: none. Android and iOS apply through `good-slider`,
  the web through `good-radio`.

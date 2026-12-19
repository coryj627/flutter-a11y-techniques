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
| `bad-no-value` | Only the filled stars show the rating: a screen reader hears five buttons, "1 star" to "5 stars", and no button says it is the one chosen | R3 (and R2: buttons, not a control that holds a value; one defect, the missing state, seen from two sides) | 4.1.2 |

`bad-no-value`'s buttons are each a Tab stop that Enter presses, so the
keyboard can set the rating (R5 holds), and each has a name. Its text
"Rating" is beside the buttons, as in the many apps that draw a row of
stars; the row has no group to carry a name. The defect judged is the
missing state.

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
| L1 widget tests | The example list and that none is a custom solution; the guidelines in light and dark, and at 200% text on a 320 by 640 screen, for the good examples. Each slider: its flags, label, value, increased and decreased values, its increase and decrease actions, the arrow keys a star at a time with focus staying (Home and End do nothing, FL-122), a tap at the track's end and a drag. `good-slider`'s visible value is not a node. `good-radio`: a radio group named "Rating", five options named and one checked, a tap, Tab to the checked option, the arrows with focus following, Tab out of the group. Each bad example's defect, with a positive control: `bad-no-value` has no state before or after a tap, while its filled star icons go from 3 to 4. |
| L3 web | Each slider is one `<input type="range">` with no accessible name (FL-028), `aria-valuetext`, stand-in numbers (FL-125), changed by an input event and by the arrow keys; End and Home move one star (FL-122, FL-125). `good-radio`: a `radiogroup` named "Rating", five radios, `aria-checked`, a click, Tab to the checked radio, the arrows; Tab from the group goes on to the next radio in the document (FL-421). `bad-no-value`: five buttons with no checked, pressed, current, selected or value attribute before and after a click that the count shows arrived. |
| L3 Android | Each slider a `SeekBar` with its description, no RangeInfo, changed by the scroll actions (the actions TalkBack's swipes send). `good-radio`: a `RadioGroup` named "Rating" holding five `RadioButton`s, one checked, ACTION_CLICK checks another. `bad-no-value`: five `Button`s, not checkable, checked or selected, no state description, before and after a click. |
| L3 iOS | Each slider an element of type Other with its label and value; a tap from its own frame sets it. `good-radio`: five buttons, one selected; a tap selects another. `bad-no-value`: five buttons, none selected, no value, before and after a tap. |
| L4 TalkBack | Whole utterances ("=="): each slider on arriving and after the adjust action TalkBack's swipe sends; `bad-unlabelled`'s text and slider apart; `good-radio`'s checked and unchecked options and an option after ACTION_CLICK; `bad-no-value`'s stars before and after ACTION_CLICK. |
| L4 VoiceOver iOS | The cursor put on the control by a tap; on a slider `app.swipeUp()`, VoiceOver's adjust gesture with its cursor on an adjustable element; on a radio button or star, a move to the next and a double tap; then the control read again. |
| L4 VoiceOver web | Chromium. The control given DOM focus, one key (Right arrow, or Enter on the star; focus given again first if it has left the control, FL-127, and the record says which), one move back, then VO-Right moves, each with the phrase Guidepup logged for it taken as heard first; every phrase of every capture judged whole against the forms the committed recording heard there, held before the next await; the move back is the change's liveness and must read the page as measured. Fault-injection tests in `tool/test_voiceover_web_f18.py`. |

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

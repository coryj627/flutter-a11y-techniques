# Spec: F11 Multi-thumb (range) slider

Status: Draft 1 (2026-12-18), written with the build. Wave 6, remaining
forms. Flutter pin: 3.47.5.

A range slider sets a range with two thumbs on one track: here a price
from $200 to $600, on a track from $0 to $1,000 in steps of $50. Left to
others:

| Left out | Owner |
| --- | --- |
| A slider with one thumb | [F10 Slider](F10-slider.md) |
| Names of controls in general | [S01 Accessible names](S01-accessible-names.md) |
| Value text in general | [S14 Values and state descriptions](S14-values-and-state-descriptions.md) |
| Right-to-left layout | [S17 Text direction and RTL layout](S17-text-direction-rtl.md); FL-622 is recorded here |

## 1. Rule

Each thumb of a range slider is a slider of its own, with a name that
tells it from the other and contains the visible label, a value in the
words the screen uses, and limits set by the other thumb. Each thumb can
be reached with Tab and moved with the arrow keys, Home and End, and can
be set with a single tap or click as well as a drag.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation ([FL-620](../flutter-limitations.md#fl-620), [FL-621](../flutter-limitations.md#fl-621)) | Limitation ([FL-620](../flutter-limitations.md#fl-620), [FL-621](../flutter-limitations.md#fl-621)) | Limitation ([FL-620](../flutter-limitations.md#fl-620), [FL-621](../flutter-limitations.md#fl-621), [FL-125](../flutter-limitations.md#fl-125)) |

The statuses follow the owner's rule that a requirement with no
documented parameter that meets it is a limitation. They wait for the
owner's confirmation, through the principal, before merge.

- **All platforms.** Flutter's widget for the pattern is the Material
  `RangeSlider`. Each of its thumbs is a slider of its own with its value,
  in words from `semanticFormatterCallback`, and its own increase and
  decrease actions, which TalkBack and VoiceOver use; a tap on the track
  moves the nearer thumb there (R6). It gives a thumb no name, and has no
  parameter for one (R2, [FL-620](../flutter-limitations.md#fl-620)): a
  screen reader hears two sliders that differ only by their values. Tab
  reaches each thumb in a fixed order, and no key moves a thumb (R5,
  [FL-621](../flutter-limitations.md#fl-621)). No workaround exists in
  the SDK for either.
- **Android**: no limits for a thumb ([FL-623](../flutter-limitations.md#fl-623)):
  the `SeekBar` has no `RangeInfo`. The Compose source asks for no limits,
  so this is recorded and does not decide the status.
- **Web**: a thumb's limits are the engine's stand-ins, not the other
  thumb's value (R4, [FL-125](../flutter-limitations.md#fl-125)); Home and
  End move a thumb one step, the browser's own handling of the input, and
  the arrow keys do nothing (FL-621). A `RangeSlider` also puts an empty
  element over the page that every hit test finds first
  ([FL-029](../flutter-limitations.md#fl-029)); mouse clicks, keys and a
  screen reader's press still work.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web. Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium.

There is no Cupertino range slider: Cupertino has `CupertinoSlider`, with
one thumb, and nothing with two. So there is no Cupertino variant
(section 5).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | Each thumb is a control with a role, a name, and a value. No `RangeSlider` thumb has a name (FL-620); `bad-merged` loses the end thumb altogether; `bad-percent-value`'s value is not what the screen says |
| [2.5.7 Dragging Movements](https://www.w3.org/TR/WCAG22/#dragging-movements) | A thumb that can be dragged can also be set with a single pointer, with no drag: a tap on the track |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Each thumb can be set from the keyboard. Off the web no key moves a `RangeSlider` thumb (FL-621); on the web Home and End move one step at a time |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Each thumb is a slider of its own (role `slider`), in the Tab sequence, in an order that does not change with the values | [APG: Slider (Multi-Thumb)](https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/) ("each element serving as a focusable thumb has role slider"; "the tab order remains constant regardless of thumb value") |
| R2 | Each thumb has a name: `aria-labelledby` a visible label, or `aria-label`, that tells the thumbs apart ("Minimum price", "Maximum price"); the name of the whole control contains its visible label | APG: Slider (Multi-Thumb) and its [Horizontal Multi-Thumb Slider example](https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/examples/slider-multithumb/); [Android Compose: Slider and RangeSlider Controls](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/SliderAndRangeSliderControls.md) (a visible label, and a content description of the control that contains it) |
| R3 | Each thumb has its value, in words where the number alone is not what the user reads (`aria-valuetext`) | APG: Slider (Multi-Thumb); Compose: Slider and RangeSlider Controls (a state description of the range) |
| R4 | Each thumb's limits are set by the other: the minimum thumb's maximum is the maximum thumb's value, and the other way round (`aria-valuemin`, `aria-valuemax`) | APG: Slider (Multi-Thumb) |
| R5 | On a thumb, Right and Up move it one step up, Left and Down one step down, Home to its minimum, End to its maximum; Page Up and Page Down a larger step (optional) | APG: Slider (Multi-Thumb), keyboard interaction (by reference to the [Slider pattern](https://www.w3.org/WAI/ARIA/apg/patterns/slider/)) |
| R6 | A thumb can be set with a single pointer, without dragging: a tap or click on the track moves a thumb there | WCAG 2.5.7, [G216 Providing single point activation for a control slider](https://www.w3.org/WAI/WCAG22/Techniques/general/G216) |

The APG pattern also warns that touch screen readers may not be able to
operate a multi-thumb slider; that was measured here (section 7): each
thumb moves by the actions TalkBack's swipe up and down send (TalkBack's
gesture itself was not sent), and by VoiceOver's swipe up and down on iOS,
each without the other. The Compose source records
Compose's `RangeSlider` as only partly accessible: no announcement without
a state description, and a keyboard that is "not remediable". Its
remedies are a content description and a state description, "x to y", on
the whole control, and a polite live region.

Flutter references for the mechanisms used:

- [`RangeSlider`](https://api.flutter.dev/flutter/material/RangeSlider-class.html) (`values`, `max`, `divisions`, `labels`, `semanticFormatterCallback`, `onChanged`), [`RangeLabels`](https://api.flutter.dev/flutter/material/RangeLabels-class.html), [`RangeSlider.semanticFormatterCallback`](https://api.flutter.dev/flutter/material/RangeSlider/semanticFormatterCallback.html)
- `Semantics(identifier:, container: true)`, which keeps the label and the slider in one node that does not merge

## 5. Examples

Every example is the same control: the label "Price" with the chosen
range beside it ("$200 to $600", shown, and left out of the semantics:
the thumbs carry the values), a `RangeSlider` from $0 to $1,000 in 20
steps, at $200 to $600, with `RangeLabels` showing each thumb's price
while it moves, and a line "Changes: N" that counts every change, so that
a test can tell that an action, a key or a tap reached the slider.

The tests find the slider by a `Semantics(identifier:, container: true)`
round it and its label, and not by `TestId`, the guide's locator:
`TestId` is a `MergeSemantics`, which folds the two thumbs into one node
([FL-126](../flutter-limitations.md#fl-126)); that is `bad-merged`'s
defect. The identifier is on the node round the thumbs, not inside the
slider (FL-007).

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | The range slider under its label, its values in dollars | `Semantics(identifier:, container: true)` round the label and a `RangeSlider` with `divisions`, `labels` and `semanticFormatterCallback`. The container is the node round the thumbs, named "Price" from the label | R1, R3, R6; R2 for the whole control (the thumbs: limitation, FL-620); R4 (limitation: FL-125, FL-623); R5 (limitation: FL-621) |

`good-material` is not a custom solution: a `RangeSlider` through its
documented parameters, and `Semantics(identifier:, container: true)` round
it and its label; nothing is built, and what it lacks is left as
limitations (FL-620, FL-621, FL-125, FL-623). Its row is in the register,
[custom-solutions.md](../custom-solutions.md).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-merged` | `good-material` with the label and the slider in `MergeSemantics` (through `TestId`), as a one-thumb slider is joined to its text in F10. The thumbs are merged into one slider named "Price" with the start thumb's value and actions: a screen reader reads and moves the minimum only, and cannot reach the maximum ([FL-126](../flutter-limitations.md#fl-126)) | R1, R3 | 4.1.2 |
| `bad-percent-value` | `good-material` with no `semanticFormatterCallback`. The screen says "$200 to $600"; a screen reader says "20%" and "60%" | R3 | 4.1.2 |

Not built, and why:

- **A Cupertino range slider.** Cupertino has none: `CupertinoSlider` has
  one thumb. Two `CupertinoSlider`s are two sliders, not a range slider
  (one does not limit the other), and F10 covers `CupertinoSlider`.
- **A widgets-layer range slider.** Two thumbs drawn by hand, each a
  `Semantics(slider: true, label:, ...)` with its own focus and keys,
  would fill FL-620 and FL-621, and would be a mechanism Flutter does not
  have: not built, by the owner's rule (framework widget first). F10's
  hand-built good examples were made before that rule.
- **A good example that names the thumbs.** No parameter does, and no
  `Semantics` round the slider reaches a thumb's node (FL-620).
- **A summary value on the whole control** (`Semantics(value: '$200 to
  $600')` round it, as the Compose source's state description): a
  documented property, but each thumb already carries its value, and on
  the web a value is appended to the group's name
  ([FL-037](../flutter-limitations.md#fl-037)). Not built; nothing in the
  sources asks for it beside the per-thumb values.
- **A drag-only bad example.** A `RangeSlider` always takes a tap on its
  track; making it ignore taps would take a hand-built gesture layer.
- **A bad example whose indicator labels are read.** A one-thumb `Slider`
  puts its `label` in its name (FL-123); a `RangeSlider`'s `RangeLabels`
  are painted only, so they can cause no such defect.
- **A keyboard bad example.** `good-material` already has no keys that
  move a thumb (FL-621); a bad example would show nothing more.
- **A disabled range slider.** It is no slider: its thumbs lose their
  role, and on the web they have no element at all
  ([FL-124](../flutter-limitations.md#fl-124)). Recorded from the probe;
  not an example.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark and 200% text at 320 by 640 for `good-material`; `RangeLabels` in no name; in the two-thumb examples the label's node "Price", with no role and no value, holding two slider nodes with no label, tooltip or hint (FL-620), each with its value, next and previous values, increase and decrease; each thumb moved a step by its own actions, the other staying; the start thumb stopping at the end thumb ($600 and $600); a tap near each end of the track moving the nearer thumb there, with no drag; a drag; Tab reaching the start thumb, then the end thumb, and Shift+Tab back; on each thumb, Home, End, Page Up, Page Down and the arrow keys changing nothing, with Tab after them still moving on, and Left and Up moving focus to Back (FL-621); `bad-merged` one slider named "Price" with the start value only, its actions moving the start thumb, a tap still moving the end thumb, whose value no node has (FL-126); `bad-percent-value` read in percentages while the screen shows dollars; FL-622 in right to left. Run as Android and as iOS where the platform matters |
| L3 web | The group "Price" holding two sliders with no name, their value texts, and stand-in limits (FL-620, FL-125); a change through each input moving its thumb only; Tab and Shift+Tab between the thumbs; on each thumb the arrow keys and Page Up and Down changing nothing and leaving focus there, then End and Home moving it one step (FL-621); a click near each end of the track moving the nearer thumb; the inputs disabled straight after a pointer event, a change then lost, and accepted once they are enabled again (FL-127); the empty element over the page on every example, found by a hit test at Back, and none on the technique page (FL-029); `bad-merged`'s one slider and no $600 or $1000 anywhere after its end thumb moves; `bad-percent-value`'s percentages; the shown range not in the page; and the VoiceOver judges on made-up phrases |
| L3 Android | In the two-thumb examples two `SeekBar`s inside the label's node "Price", each described by its value alone (FL-620), with no `RangeInfo` (FL-623), enabled and focusable; each thumb moved by its own scroll actions; a tap near each end of the track; `bad-merged` one `SeekBar` "$200, Price", its action moving the start thumb, a tap moving the end thumb, which no node reads; `bad-percent-value`'s percentages |
| L3 iOS | The label's element "Price"; two elements with no label and the thumbs' values, each a 48-point square; no `XCUIElementTypeSlider`; a tap near each end of the track; with a hardware keyboard, no key moving either thumb, and Up then Space on each thumb pressing Back as the positive control; `bad-merged` one element "Price" with $200, a tap moving the end thumb, which no element reads; `bad-percent-value`'s percentages |
| L4 TalkBack | "Price" on the label's node, then each thumb read as its value, twice, "Slider" and the usage hint, with no name; the count, focused while each thumb is increased with its scroll action, saying its new value; each thumb then read with its new value; all as whole utterances. `bad-merged` "$200, / $200, / Price / Slider" as one slider, and after an increase "$250," the same way |
| L4 VoiceOver iOS | From the "Example" heading to the count: "Price", then each thumb as its value and "adjustable" with no name; `bad-merged` "Price $200 adjustable" and then the count. Then on each thumb of `good-material`, with VoiceOver's cursor on it, a swipe up and a swipe down: that thumb a step up and back, the other unchanged, the count 1 and 2 |
| L4 VoiceOver web | The start thumb given focus, VoiceOver's moves from it to the count, and Tab to the end thumb, each phrase judged whole (`web_tests/vo/f11_vo_walks.js`), with plain HTML controls in the same shape, unnamed and named |

## 7. What the build found (Flutter 3.47.5)

### The probe

The probe (`docs/evidence/probes/f11/`, 2026-12-18) measured twelve
fixtures on all three platforms and in widget tests, before any example
was written: a `RangeSlider` under plain text, in a labelled container,
merged, in dollars, with `RangeLabels`, disabled, one step apart, with an
identifier, with no divisions, right to left, and a one-thumb `Slider` as
a control for the keys. Its README has the tables.

### Names, values and limits

- Each thumb is a slider node of its own, with its value, its next and
  previous values, and increase and decrease, on every platform: an
  Android `SeekBar` described by the value alone, an iOS adjustable
  element with an empty label, a web `<input type="range">` with an empty
  accessible name. No thumb has a name (FL-620). `semanticFormatterCallback`
  is one function for both thumbs, given only the value; `RangeLabels`
  are painted and are in no node.
- A visible label in a `Semantics(container: true)` with the slider names
  the node round the thumbs: an Android view described "Price", an iOS
  element "Price" read before the thumbs, a web group named "Price". The
  thumbs stay unnamed. This meets the Compose source's request for a name
  of the whole control that contains its visible label, and not APG's
  name per thumb.
- Merged with its label, the slider is one node with the start thumb's
  value and actions; the end thumb is in no node (FL-126).
- The start thumb stops at the end thumb's value, and the thumbs can
  meet. No platform is told a thumb's limits (FL-623, FL-125).

### The keyboard

Tab reaches the start thumb, then the end thumb, on every platform, and
Shift+Tab goes back; the order is the same in right to left. No key
moves a thumb off the web: the arrow keys go to the app's directional
focus (Up to Back, the control above), Home, End, Page Up and Page Down do nothing.
On the web the arrow keys and Page Up and Down do nothing, and Home and
End move a thumb one step (FL-621). A one-thumb `Slider` in the same app
moves with the arrow keys (the probe's control).

### The pointer

A tap or click on the track moves the nearer thumb there, on every
platform (R6, 2.5.7), and gives that thumb Flutter's focus (the probe's
focus line). A drag moves a thumb too.

### The screen readers

- TalkBack reads "Price" on the label's node, then each thumb as its
  value and "Slider", with its usage hint; it reads `bad-merged` as one
  slider, "$200, Price". See the transcript for the whole utterances.
  Each thumb's scroll forward and backward actions, the ones TalkBack's
  swipe up and down send, move that thumb a step and not the other (UI
  Automator), and TalkBack then reads the new value; TalkBack's gesture
  itself was not sent.
- VoiceOver on iOS reads "Price", then "$200 adjustable" and "$600
  adjustable", with nothing that tells them apart; `bad-merged` "Price
  $200 adjustable", then the count. With VoiceOver's cursor on a thumb,
  a one-finger swipe up and down, VoiceOver's adjust gesture, which
  XCUITest sends as a swipe while VoiceOver is on, moves that thumb a step
  up and back and not the other (`testVoiceOverSpeech`; the probe,
  `docs/evidence/probes/f11/ios-adjust.txt`).
- VoiceOver on macOS in Chromium reads the start thumb "$200 slider
  Price group" when it takes focus, then on its moves "$600 slider", "end
  of Price group" and the count; Tab from the start thumb reads "$600
  slider". `bad-merged` has no second thumb: from "$200 slider Price
  group" the next move is "end of Price group". Plain HTML in the same
  shape is read the same way, and with an `aria-label` on each input
  "$200 Minimum price slider Price group" and "$600 Maximum price slider",
  so the missing names are Flutter's (`docs/evidence/F11/voiceover-web.md`).
  No thumb was read "dimmed" (FL-127) in this recording.

### Found on the way

- Right to left, each thumb's semantics rectangle is the other thumb's
  (FL-622, source read and measured in widget tests and on iOS).
- A disabled range slider is no slider, and on the web has no element at
  all (FL-124, extended from the probe).
- The empty element over the page on the web comes from `RangeSlider` too
  (FL-029, corrected: the F10 probe had recorded none).

## 8. What is handed on

- The thumbs' names wait for Flutter (FL-620), as do their keys (FL-621)
  and their limits (FL-623, FL-125); the right-to-left rectangles too
  (FL-622).
- The platform statuses, all three "limitation", wait for the owner's
  confirmation.

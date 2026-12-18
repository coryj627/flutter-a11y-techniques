# F12 probe: what Flutter gives for a control that sets a number by stepping it

Run on 2026-12-18, Flutter 3.47.5, before any F12 example was written. The
fixture is `probe.dart.txt`, a second entry point and not part of the app.

## What the SDK ships for the pattern (source read)

- **No stepper or spin button widget** in Material, Cupertino or the
  widgets layer. Material's `Stepper` (`material/stepper.dart`) is a
  multi-step wizard, not a number control. Cupertino has no counterpart of
  UIKit's `UIStepper` or SwiftUI's `Stepper`; `CupertinoPicker` is a wheel
  of choices. The only framework controls with increase and decrease
  actions are the sliders, `CupertinoPicker`, and the hour and minute
  controls inside the Material time picker, which are private classes
  (`time_picker.dart`, `_HourControl` and `_MinuteControl`).
- **`SemanticsRole.spinButton` exists and is not implemented.** In the
  framework, `_DebugSemanticsRoleChecks` maps it to `_unimplemented`, which
  returns `FlutterError('Missing checks for role …')`, thrown in
  `SemanticsNode._addToUpdate` in a debug build (`semantics.dart` lines 196
  and 4092): measured, the widget test's last line. The web engine falls
  back to the node's flags (`semantics.dart`, "TODO(chunhtai): implement
  these roles", flutter/flutter#159741). Android's bridge has `SPIN_BUTTON`
  in its role list and gives it the generic configurator
  (`RoleConfiguratorFactory.java`, `default`). The iOS embedder has no
  mention of the role.
- **`minValue` and `maxValue` are read only for the progress bar role**:
  the web's `progress_bar.dart` (`aria-valuemin`, `aria-valuemax`) and
  Android's `ProgressBarRoleConfigurator.java`. No iOS file reads them.
  A text field and a button take neither.
- **A node with increase and decrease actions is a slider**: on the web
  an `<input type="range">` (`EngineSemanticsRole.incrementable`), on
  Android a `SeekBar`, on iOS an adjustable element. That is F10's ground.
- **On the web `TextInputType.number` is `<input type="text">`** with
  `inputmode="numeric"` on mobile browsers only (`input_type.dart`); see
  FL-162. The semantics text field (`semantics/text_field.dart`) never
  writes the node's value into the input: the text editing strategy does,
  while the field is being edited.

## Fixtures

Quantity runs from 1 to 5 and starts at 2. Each fixture is a `Scaffold`
with a button "Before nNN", the control, a button "After nNN", then two
lines: "nNN value: …" and "nNN focus: …" (what has Flutter's keyboard
focus, from each focus node's `debugLabel`). A step button is disabled
(`onPressed: null`) at its limit unless the fixture says otherwise.

| # | Fixture |
| --- | --- |
| n01 | Material: `TextField(keyboardType: TextInputType.number, inputFormatters: [FilteringTextInputFormatter.digitsOnly], decoration: InputDecoration(labelText:))` between two `IconButton`s with `tooltip` |
| n02 | Cupertino: `CupertinoTextField` with the same keyboard and formatter, named with `Semantics(label:)` (FL-016), between two `CupertinoButton`s whose `Icon` has a `semanticLabel` |
| n03 | A value text, "Tickets: 2", between two `IconButton`s (the look of SwiftUI's `Stepper`, no field) |
| n04 | n03 with the value text in `Semantics(liveRegion: true)` |
| n05 | n03 inside `Semantics(label:, value:, increasedValue:, decreasedValue:, onIncrease:, onDecrease:)` with the row excluded: a hand-built adjustable node, measured, not a candidate |
| n06 | n01 with the step buttons left enabled at the limits, where they do nothing |
| n07 | n01 with no `tooltip` on the step buttons (icons only) |

How each platform was looked at, and the raw output:

- Widget tests, as Android and as iOS: `probe_test.dart.txt`
  (`flutter_test.txt`): every node of the control; the Tab order; from
  focus in the field, Up, Down, Home, End, Page Up and Page Down, with the
  value, the field's text and caret after each; typing "4" and "4a9";
  from focus on Increase, the same keys, then Enter five times; the
  semantic increase action where a node has one; and a node with
  `SemanticsRole.spinButton`.
- Web: Chromium, Playwright, `f12_probe.spec.js.txt` with
  `f12probe.config.js.txt`, against `flutter build web -t
  lib/probe.dart` (`web.txt`): every attribute of the control's
  elements and Chromium's accessibility tree for them; the Tab order; the
  keys as in the widget tests, with DOM focus after each; what is written
  to Flutter's live region elements after Enter on Increase; and the
  comparison bar, a plain `<label>` and `<input type="number" min="1"
  max="5">`. Round 2: the field's value in the page after pointer clicks
  on Increase, with focus never in the field, then focused, then blurred.
- Android: Pixel emulator, Android 17, 1080 by 2424 at 420 dpi.
  `ProbeF12Test.kt.txt`, run by `probe_android.py.txt` with `am
  instrument` (`android-tree.txt`): `tree()`, every node of the control,
  after the click action on Increase and at the maximum, and the
  adjustable node's scroll-forward action; `keys()`, Tab to Increase with
  `input keyevent`, Up, then Enter four times. `talkBack()`, with TalkBack
  on through the project's `tool/talkback.py`: TalkBack focus on Decrease,
  the field or value, and Increase; the click action on Increase with
  TalkBack's focus left there, once and then twice more to the maximum;
  the field or value again (`android-talkback.md`, markers in
  `android-talkback-markers.txt`).
- iOS: iPhone 17 simulator, iOS 27. `ProbeF12UITests.swift.txt`, run by
  `ios_probe.sh.txt` (`ios.txt`): `testTree`, the elements, after a tap on
  Increase and at the maximum; `testKeys`, Tab to Increase, Up and Home,
  then Return four times; `testVoiceOver`, VoiceOver's cursor from "Before
  nNN" forward over the control, a double tap at Increase and what
  VoiceOver says for five seconds, two more to the maximum, then back over
  the control.

## Results, per requirement

"✓" meets the requirement, "✗" does not. Widget means the widget tests,
Android and iOS alike unless marked.

### The field and the buttons (n01 Material, n02 Cupertino)

| Requirement | n01 `TextField` + `IconButton`s | n02 `CupertinoTextField` + `CupertinoButton`s |
| --- | --- | --- |
| R1 One control, named by its visible label | ✗ three stops on every platform: Decrease, the field, Increase. The field is named: web `textbox "n01 Quantity"`; iOS text field "n01 Quantity", VoiceOver "n01 Quantity 2 Text field"; Android an `EditText` with the label as its hint only, and TalkBack said "2 / Edit box" with no name (FL-015). The buttons are named by their tooltips | ✗ the same three stops; the field named by `Semantics(label:)` (FL-016); TalkBack "2 / Edit box" (FL-015) |
| R2 Value, minimum and maximum | Value: Android `text="2"`, iOS value 2, widget value "2"; web: none, see "Web value" below. Minimum and maximum: none on any platform (no parameter; `minValue` is read only for a progress bar) | Same |
| R3 Spin button role or adjustable | ✗ a text field and two buttons everywhere (Android `EditText` and `Button`s; iOS text field and buttons; web `textbox` and `button`s) | ✗ same |
| R4 A changed value is announced or readable without moving | ✗ after the click action on Increase TalkBack said nothing; after VoiceOver's double tap it said nothing new for five seconds; on the web nothing is written to the live region elements. The field shows the new value to TalkBack and VoiceOver when they move back to it (Android `text="5"`, VoiceOver "n02 Quantity 5 Text field") | ✗ same |
| R5 Up, Down, Home, End, Page Up, Page Down | ✗ in the field each only moves the caret (widget: Up to 0, Down to 1, Home and End on Android; on iOS Home and End do nothing), and the value stays 2; on the web the browser's text input, the value stays 2. On a step button Up and Down move focus to the next control up or down (widget, Android `input keyevent`, iOS); on the web they do nothing | ✗ same |
| R6 Typing a value | ✓ typing "4" sets 4 on every platform; "4a9" becomes "49" with `digitsOnly`, beyond the maximum, and nothing marks it out of range | ✓ same |
| R7 Disabled at a limit | ✓ in part: the button at its limit is disabled (Android `enabled=false`, iOS `enabled=false`, web `aria-disabled="true"`, widget `enabled=isFalse`); see "Focus at a limit" below | ✗ a disabled `CupertinoButton` reports no disabled state (FL-001): Android `enabled=true` with its click action, iOS `enabled=true`, web no `aria-disabled` |

### A value between two buttons (n03, n04)

n03's value, "Tickets: 2", is plain text between the buttons: three
stops, no role, no range, no keys (R1, R2, R3, R5 ✗ as n01). After the
click action on Increase TalkBack said nothing, VoiceOver said nothing
new, and the web wrote nothing (R4 ✗).

n04 is n03 with the value text in `Semantics(liveRegion: true)`. Each
change was announced: TalkBack "n04 Tickets: 3", then "n04 Tickets: 4 /
n04 Tickets: 5"; VoiceOver "n04 Tickets: 3", then "n04 Tickets: 4 / n04
Tickets: 5"; on the web Flutter wrote "n04 Tickets: 3" to
`flt-announcement-polite`. R4 ✓ on all three, with the screen reader left
on the button.

### Focus at a limit

When the step button that has keyboard focus is disabled at its limit,
Flutter moves keyboard focus to another control:

- n01 and n02: to the field (widget, Android `input keyevent`), on the web
  to the field's `<input>`; the next Enter is then the field's, which
  takes focus away from every control (Android, web: DOM focus on
  `flutter-view`; FL-461).
- n03 and n04: to Decrease. The next Enter presses Decrease: the value
  went 3, 4, 5, then back to 4 and 3 (widget as Android and as iOS,
  Android `input keyevent`, web).
- n06, whose buttons stay enabled at the limits and do nothing there,
  keeps focus on Increase (widget, Android, web).

The iOS simulator's `testKeys` sent Return with `XCUIKeyboardKey.return`,
which pressed nothing on the four fixtures (the value stayed 2), so the
keyboard at a limit was not measured on iOS outside the widget tests.

Screen readers at a limit: TalkBack's focus stayed on the disabled
Increase, and it said nothing. VoiceOver's cursor did not: after the
double tap that disabled `IconButton` Increase (n01, n03, n04) it went to
the screen's Back button ("n01 Increase quantity Button / Back Button"),
and moving back from there stayed on Back. With n02's `CupertinoButton`,
which is not disabled in the tree (FL-001), the cursor stayed.

### Web value (n01, n02, round 2)

On the web a Flutter text field's `<input>` has no value until the field
is first focused: `input.value=""` and Chromium's `textbox` with no value
while the screen shows 2. After two pointer clicks on Increase it was
still empty with 4 shown. Focused, it took "4"; blurred, it kept "4" after
one more click showed 5. A plain `<input type="number">` whose value a
script sets is at once `spinbutton "Quantity" value=3 valuemin=1
valuemax=5`. Flutter's semantics text field never writes the node's value
into the input (source, above).

### A hand-built adjustable node (n05, measured only)

`Semantics(label:, value:, increasedValue:, decreasedValue:, onIncrease:,
onDecrease:)` over n03, with the row excluded, is one node: on iOS an
adjustable element, VoiceOver "n05 Tickets 2 adjustable Swipe up or down
with one finger to adjust the value."; on Android a `SeekBar`, TalkBack
"2, n05 Tickets, Slider", and its scroll-forward action set 3 ("3, n05
Tickets, Slider"); on the web an unnamed `<input type="range"
role="slider">` with the stand-in range 0 to 2 (FL-028, FL-125). It is a
slider on Android and the web, not a spin button, and it is hand-built.
Its excluded buttons kept keyboard focus with no node (FL-350): the Tab
order went Before, Decrease, Increase, After on every platform.

### Unnamed step buttons (n07)

`IconButton`s with an icon and no `tooltip`: Android `Button` with no
description, TalkBack "Button" (and "Detected: Text, "+"" for Increase,
from TalkBack's own text recognition); iOS buttons with an empty label,
VoiceOver "Button"; web `button ""`.

### The comparison bar

A plain `<label>` and `<input type="number" min="1" max="5" value="2">` in
Chromium: `spinbutton "Quantity" value=2 valuemin=1 valuemax=5
valuetext="2"`. ArrowUp made 3 and ArrowDown 2; Home, End, Page Up and
Page Down did nothing; ArrowUp at 5 stayed 5. Chromium's own number input
does not give Home and End either.

### `SemanticsRole.spinButton`

A `Semantics(role: SemanticsRole.spinButton, …)` in a widget test throws
`FlutterError: Missing checks for role SemanticsRole.spinButton` (last
line of `flutter_test.txt`).

## Round 2: control checks for focus at a limit

Asked for at the checkpoint: is the hand-off of focus at a limit one
widget's, and what does a control that is not Flutter's do? Fixture n08 is
n03 with `TextButton`s ("n08 Decrease tickets", "n08 Increase tickets") in
place of the `IconButton`s.

- Widget tests, as Android and as iOS (`probe_round2_test.dart.txt`,
  `flutter_test_round2.txt`), n02 (`CupertinoButton`), n03 (`IconButton`)
  and n08 (`TextButton`): Increase reached by Tab, then Enter five times;
  and reached by Shift+Tab from "After nNN", then Enter five times. In
  every case, at the maximum focus went to the control that had it before
  Increase: by Tab, the field (n02) or Decrease (n03, n08), whose next
  Enters stepped down (n03, n08: 5, 4, 3); by Shift+Tab, "After nNN". The
  semantics node id of Increase changed when it was disabled, for all
  three widgets (n03 and n08 #12 to #9, n02 #10 to #7). The framework's
  `FocusNode.canRequestFocus` setter, given false while the node has
  focus, calls `unfocus(disposition:
  UnfocusDisposition.previouslyFocusedChild)` (`focus_manager.dart`).
- Web, Chromium (`web.txt`, "round2" lines): n03 and n08 alike, by Tab
  to Decrease and then down, by Shift+Tab to "After nNN".
- Plain HTML, Chromium (`web.txt`, "html round2"): a `<button>` that sets
  `disabled` on itself at the maximum, with focus on it. DOM focus went to
  `body`; the next two Enters pressed nothing (the value stayed 5); the
  next Tab went to the button after it, `#after`.
- VoiceOver on iOS (`ios_round2.txt`), n03, n08 and n02: the cursor on
  Increase, three double taps to the maximum. With the `IconButton` (n03)
  VoiceOver then said "Back Button" and stayed on Back; with the
  `TextButton` (n08) and the `CupertinoButton` (n02) the cursor stayed on
  Increase, and moving back from it reached the value or the field. So the
  jump to Back (FL-634) is the `IconButton`'s, not every disabled
  button's. Keyboard focus, in the same runs, was on no control the probe
  names (`_ModalScopeState` focus scope) for all three: VoiceOver's double
  tap does not give the button keyboard focus.

## The first evidence run (2026-12-18), kept as measurements

`python3 tool/evidence.py F12` failed on its first run; what it measured
changed the tests, and the failed transcripts are kept here:
`talkback-android-round1-fail.md.txt`, `voiceover-ios-round1-fail.md.txt`,
`voiceover-web-round1-fail.md.txt`, and the iOS tree test's failures in
`ios-round1-fail.txt`.

- TalkBack: every row right but `bad-unnamed-buttons`' Increase, read
  "Button / Detected: Text, "+"." with TalkBack's own text recognition of
  the icon, as C01's and S22's unlabelled "X". The row allows both.
- Android tree: the first Tab was used up leaving touch mode, as in C03 to
  C14; the Tab order test now Tabs to Back first.
- iOS tree: `good-live-value`'s value text is "other", not static text,
  in `Semantics(liveRegion:)`; XCUITest will not `tap()` a disabled
  button (a coordinate tap is used); after the hand-off to the field,
  Delete did not remove the 5, and the digit typed went after it ("52").
- VoiceOver on iOS: in `good-material` the cursor stayed on Increase,
  where the probe's bare `IconButton` (n01, n03) sent it to Back (FL-634).
  The examples' buttons are in `TestId`'s `MergeSemantics`, and their
  semantics node keeps its id when they are disabled (a widget test run
  for this: 12 to 12, 11 to 11, ..., for all five examples), where the
  probe's changed (12 to 9).
- VoiceOver on the web: after VoiceOver's activation DOM focus was on
  Decrease in every example, the field ones too, since the walk gives
  Decrease DOM focus just before Increase (FL-633: the control focused
  before); after `good-live-value`'s value VoiceOver said only "Decrease
  tickets", the tooltip Flutter announces as an `IconButton` gets focus;
  and a field's value read from its `<input>` was empty, FL-632 itself.

## The second evidence run (2026-12-18)

Android, TalkBack, the iOS tree and the web tree passed. Kept:
`voiceover-ios-round2-fail.md.txt`.

- VoiceOver on iOS: `good-live-value`'s cursor went to Back after its
  value ("Tickets: 5 / Back Button"), though its button's node keeps its
  id; `good-material`'s and `good-cupertino`'s stayed. FL-634 is back in
  F12's iOS status, and the test lets a last "Back Button" pass.
- VoiceOver on the web: every row right on its last attempt, but the
  first attempt of `good-material` and `good-cupertino` heard "Decrease
  quantity button group": VoiceOver naming the unnamed `role="group"`
  around every example's Decrease (checked in Chromium's DOM) as its
  cursor enters it. Decrease's judge allows it.

## The third evidence run (2026-12-18)

Every layer passed (`docs/evidence/F12/`). VoiceOver on iOS went to Back
after the step in `good-live-value` and `bad-silent-value`, the two
examples with a value text, and stayed on Increase in the three with a
field.

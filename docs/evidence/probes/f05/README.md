# F05 probe: values the app fills in, and how each platform exposes them

Run on 2026-12-19, Flutter 3.47.5, before the F05 tests were written. The
fixture is `probe.dart.txt` (a second entry point, not part of the app):
one screen with every way F05 might fill a field, and a pushed second
step. Every label starts with its fixture's number ("01 Prefilled
order"), and each fixture carries the identifier `pNN` on a plain
`Semantics` round it. The controls that are typed into, ticked or pressed
come first, so the keyboard covers none of them on a phone.

| Fixture | What it is |
| --- | --- |
| p03 | A `TextFormField` (Material, `labelText`) the probe types "ORD-7" into |
| p06 | A `CheckboxListTile` whose `onChanged` copies p03's text into p07 |
| p10 | A `CupertinoSwitch` in a merged `CupertinoListTile` that copies p03's text into p11. The tile has no `onTap` here, so a tap on its middle misses the switch (the iOS tree run below); the example's tile has one |
| p08 | A `FilledButton` that pushes a `MaterialPageRoute` with p03's text: the second step |
| p07 | A `TextFormField` filled by p06's copy |
| p11 | A `CupertinoTextField` (`Semantics(label:)`) filled by p10's copy |
| p01 | A `TextFormField` with `initialValue: 'ORD-0042'`, never focused |
| p02 | A `TextFormField` whose controller's text is "ORD-0042" before the first frame |
| p04 | An empty `TextFormField` |
| p05 | A `CupertinoTextField` with a controller holding "ORD-0042" |
| p09 | On the second step: a `TextFormField` whose `initialValue` is p03's text |
| p13 | On the second step: an empty `TextFormField` |

How each platform was looked at, and the raw output:

- Web: a throwaway Playwright test (`probe_web.js.txt` with
  `probe_web.config.js.txt`), Chromium and WebKit, against
  `flutter build web -t lib/probe.dart`. At each stage (at the start,
  after typing into p03, after a click on p06 and on p10, on the second
  step opened by a click, after Back, on the second step opened by Enter
  and reached by Tab) it prints each fixture's role, name, checked state,
  its `<input>`'s value, and what has DOM focus, and in Chromium the
  accessibility tree with each node's value. A second test focuses p01's
  `<input>` and reads its value at 0, 50, 100, 200, 500 and 1000 ms, then
  after focus moves on, and a copied field before and after focus. A
  plain HTML page is the control: `<input value="ORD-0042">`, one set by
  script, and an empty one. Output: `web.txt`.
- iOS: iPhone 17 simulator, iOS 27.0. A throwaway XCUITest
  (`ProbeF05UITests.swift.txt`) prints each fixture's element type, label
  and value at each stage (taps at the centre of each control's frame,
  typing with `typeText`), then walks the screen with
  `XCUIVoiceOverService`: once before anything was typed, once after
  typing and the taps, and once on the second step. Output: `ios.txt`.
- Android: Pixel 10a emulator, Android 17, TalkBack 17.0, under the
  device lock. A throwaway instrumented test (`ProbeF05Test.kt.txt`, run
  by `android_probe.py.txt` against `flutter build apk --debug -t
  lib/probe.dart`) logs each fixture's node at each stage (typing by
  click and keys, the box, the switch and the button pressed with their
  click action, Back with the key); then, with TalkBack on, puts
  TalkBack's focus on each fixture after a marker. Output: `android.txt`,
  the tree lines and the speech as `tool/talkback.py` parses it.

## What it found

Web (`web.txt`):

- **A value the app set is not in the page until the field is focused.**
  Every filled fixture, p01, p02, p05, p07 after the copy, p11 after the
  switch, and p09 on the second step, has an `<input>` whose value is "",
  and a `textbox` whose value is "" in Chromium's accessibility tree, in
  both browsers. Only the typed p03 has its value, and after Back from the
  second step p03 reads "" too: its element was made again. Focusing p01
  wrote "ORD-0042" at once in Chromium, and within 50 ms in WebKit; the
  value stayed after focus moved to p02, and p02's appeared when it was
  focused. p07 read "" after the copy and "ORD-9" once focused. The plain
  HTML control has its value in both browsers, focused or not. Engine
  source read: the semantics text field never writes its value, only the
  text editing strategy does, while the field is edited. Recorded as
  FL-632 (recorded in F12).
- The checkbox is a `checkbox` and the switch a `switch`, each with its
  name and `aria-checked`, "false" then "true" after a click.
- Opening the second step put DOM focus on its Back button; Back returned
  it to p08 (as S06 measured).

iOS (`ios.txt`):

- Every filled field's value is its element's value, before and after
  any focus: p01, p02 and p05 "ORD-0042"; p07 "ORD-7" after the copy; p09
  "ORD-7" on the second step.
- VoiceOver reads the label, then the value, then the role: "01
  Prefilled order ORD-0042 Text field Double tap to edit."; on the second
  step "09 Carried order ORD-7 Text field Double tap to edit.", and the
  empty p13 "13 Not carried order Text field Double tap to edit.".
- The checkbox is a switch, "06 Copy typed order Switch button off"
  ([FL-035](../../../flutter-limitations.md#fl-035)), as is the
  Cupertino switch.
- The second walk, after typing, read the keyboard ("q Quebec"...): a tap
  outside a Flutter field does not end editing (FL-163). The tests put
  the keyboard away with Return before a walk.

Android (`android.txt`):

- Every filled field's text is its node's text, focused or not: p01, p02
  and p05 "ORD-0042"; p07 and p11 "ORD-7" after the copy; p09 "ORD-7" on
  the second step. The label is in the node's hint text, also once it has
  a value.
- **TalkBack reads a filled field without its label**: "ORD-0042", "Edit
  box" for p01, p02 and p05, "ORD-7", "Edit box" for the copied p07 and
  p11 and the carried p09; the empty p04 and p13 are read with theirs
  ("04 Empty order", "Edit box"). This is
  [FL-015](../../../flutter-limitations.md#fl-015), found in F01, now for a
  value the app filled in.
- The checkbox is a `CheckBox`, named by its content description, and
  read "06 Copy typed order", "Check box" with no state while unchecked
  ([FL-045](../../../flutter-limitations.md#fl-045)); the switch "off.",
  "10 Cupertino copy", "Switch". Pressing either with TalkBack's focus on
  it said "checked".
- On "ORD-7" TalkBack added "Proofreading is available. 1 misspelled
  words." to its hint.
- On the second step TalkBack said the screen's title ("Step two") when
  its focus first went into it, before the field.

Web VoiceOver as the second step opens (`voiceover-web-opening.md`):

- Not from the probe: records copied from a recording of the F05 web walk,
  kept because they are the only ones of the speech VoiceOver gave in
  Chromium while the step was being built ("group", "empty group", "Back
  Back"), which the walk allows on the `opened` rows where it was heard.

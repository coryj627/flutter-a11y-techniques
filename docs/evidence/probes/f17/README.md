# F17 Segmented control: probe

Flutter 3.47.5, 2026-12-18. What each of Flutter's segmented controls gives
to the accessibility tree and the keyboard, before any example was
written. The throwaway app was `lib/probe.dart` (kept here as
`probe.dart.txt`), one route per fixture, each page a "Before" button, the
fixture, an "After" button and a "Value: ..." line.

| Fixture | What |
| --- | --- |
| p01 | `SegmentedButton<String>` single choice (Day, Week, Month; Week chosen), its label "View" a `Text` above it |
| p02 | p01 in `Semantics(container: true, label: 'View')`, the label text excluded |
| p03 | p01 with the label `Text` and the control in `Semantics(container: true)` |
| p04 | `SegmentedButton` with `multiSelectionEnabled` (Bold, Italic, Underline; Italic chosen), label "Style" above |
| p05 | Icon-only `SegmentedButton`, each `ButtonSegment` named by `tooltip` (Align left, centre, right) |
| p06 | As p05, named by `Icon(semanticLabel:)` |
| p07 | As p05, no name |
| p08 | p01 with Month `enabled: false` |
| p09 | `CupertinoSegmentedControl`, label above |
| p10 | p09 in `Semantics(container: true, label: 'View')` |
| p11 | p09 with Month in `disabledChildren` |
| p12 | `CupertinoSlidingSegmentedControl`, label above |
| p13 | p12 with Month in `disabledChildren` |
| p14 | p12 with icon segments, `Icon(semanticLabel:)` |
| p15 | `ToggleButtons`, one at a time (Day, Week, Month) |
| p16 | `ToggleButtons`, several (Bold, Italic, Underline) |
| p17 | p01 with `emptySelectionAllowed` and nothing chosen |
| p18 | p12 in `Semantics(container: true)` with its label text |
| p19 | p01 with `Semantics(checked:)` inside each segment's label (a hand-built state, tried and not used) |
| p20 | p01 plain, for the keyboard |

Files:

| File | What it holds |
| --- | --- |
| `probe.dart.txt` | The probe app |
| `probe_test.dart.txt`, `flutter_test.txt` | Widget-test dump of every fixture's semantics tree (as Android and as iOS) and the focus after Tab, Right, Right, Left, Down, Up, Space, Tab, Space, Enter, Tab, Tab |
| `probe_id_test.dart.txt`, `flutter_test_identifier.txt` | Where a `Semantics(identifier:)` inside a segment lands |
| `f17_probe.spec.js.txt`, `f17probe.config.js.txt`, `web.txt` | Chromium: each fixture's elements (role, `aria-*`, tabindex) and the keyboard |
| `android_probe.sh.txt`, `android-tree.txt` | `uiautomator dump` of each fixture on the API 35 emulator |
| `F17ProbeUITests.swift.txt`, `SceneDelegate.swift.txt`, `ios.txt` | iOS 27 simulator: each fixture's XCUITest elements, a VoiceOver walk and a double tap on a segment; and a native `UISegmentedControl` (the probe's scene delegate) walked the same way |
| `talkback-first-run.md.txt` | The first TalkBack run of the F17 tests, whose rows were placeholders; its walk stopped at `good-cupertino`'s first segment, which the test then looked for wrongly. The TalkBack rows were written from it |
| `voiceover-ios-first-run.md.txt` | The first VoiceOver run on iOS, recorded before the test judged it; the judgements were written from it |
| `voiceover-web-first-run.md.txt` | The first web VoiceOver recording, judged against guessed forms: the moves were one off (a segment given focus again was read again by the first VO-Right), `good-multi`'s tooltip segments were read "Bold Bold", "Bold", and the change was silent. The walk and the judge were changed to what it measured |

## What was seen

### The segments' role and state (FL-680, FL-201)

- Every segment of every Flutter segmented control but `ToggleButtons` is
  a button that is selected or not. `SegmentedButton`: each segment is
  `MergeSemantics(Semantics(selected:, inMutuallyExclusiveGroup: true
  only when one at a time))` round a `TextButton`; never a checked state.
  `CupertinoSegmentedControl` and `CupertinoSlidingSegmentedControl`:
  `Semantics(button: true, inMutuallyExclusiveGroup: true, selected:)`.
- Android (`android-tree.txt`): `android.widget.Button`, `selected` true on
  the chosen one, not checkable, in every fixture but p15, p16 (CheckBox)
  and p19 (RadioButton). A mutually exclusive group without a checked state
  does not make a `RadioButton`.
- Web (`web.txt`): `role="button"` with `aria-current="true"` or
  `"false"`, the engine's `Selectable` writing `selected` that way on any
  role but row and tab. `ToggleButtons`: `role="checkbox"` with
  `aria-checked`. p19: `role="radio"` with `aria-checked`.
- iOS (`ios.txt`): each segment a button, the chosen one selected;
  VoiceOver reads "Day Button", "selected Week Button", "Month Button" for
  every `SegmentedButton` and Cupertino fixture. A native
  `UISegmentedControl` in the same app reads "Day Button 1 of 3",
  "selected Week Button 2 of 3", "Month dimmed Button 3 of 3": the
  position is the platform's, and Flutter gives none. `ToggleButtons`:
  "Day Switch button off" (FL-035).
- Nothing in any fixture gives a position ("2 of 3") or says that only one
  can be chosen, on Android or the web.

### The group and its name (FL-046)

- `SegmentedButton` has no group node and no label parameter. The label
  `Text` above it is a node of its own, before the segments, naming
  nothing (p01, p04).
- The Cupertino controls build a `RadioGroup` inside (role `radioGroup`),
  with no label: an unnamed `android.widget.RadioGroup` and an unnamed
  `role="radiogroup"` (p09, p12). A label above it names nothing.
- `Semantics(container: true)` round the label `Text` and the control
  makes one node named by the label, with the segments as its children
  (p03, p18): a `View` named "View" on Android, `role="group"
  aria-label="View"` on the web. An explicit `label:` with the text
  excluded gives the same (p02, p10). Round a Cupertino control the result
  is a named group round the unnamed radio group, as FL-046 found for
  `RadioGroup`.

### Names of icon segments

- `ButtonSegment.tooltip` names an icon segment on every platform (p05):
  Android content description, web `aria-label` (from the tooltip), iOS
  label. `Icon(semanticLabel:)` does too (p06, p14). p07 has no name.
- A `Semantics(identifier:)` inside a `SegmentedButton` segment's label or
  icon joins the segment's node and keeps its name; inside a Cupertino
  segment it splits onto a child node and the segment's label is empty
  (`flutter_test_identifier.txt`, FL-007). The examples identify only the
  `SegmentedButton` segments.

### A disabled segment (FL-682)

- `SegmentedButton`, `ButtonSegment(enabled: false)` (p08): the segment is
  disabled everywhere (`hasEnabledState` without `isEnabled`; Android
  `enabled=false`; web `aria-disabled="true"`), not focusable, skipped by
  Tab and the arrow keys.
- Cupertino, `disabledChildren` (p11, p13): the segment cannot take focus
  and a tap does nothing, but it has no enabled state at all, so nothing
  reports it disabled: Android `enabled`, `clickable` and `focusable`; web
  no `aria-disabled` (and no tabindex); iOS enabled, read "Month Button"
  where the `SegmentedButton`'s is "Month dimmed Button" and the native
  control's "Month dimmed Button 3 of 3"; the widget tree keeps its tap
  action.

### The keyboard (FL-681)

- `SegmentedButton`, one at a time or several (p01, p04, p20): each
  enabled segment is a Tab stop of its own. On Android and iOS the arrow
  keys move focus between them (the default `DirectionalFocusIntent`)
  without choosing, Right at the last staying and Down leaving; on the web
  they do nothing. Space and Enter choose the segment with focus; in single
  choice Enter on the chosen one changes nothing, and with
  `emptySelectionAllowed` it clears it (p17).
- Cupertino (p09, p12): one Tab stop, on the chosen segment; all four
  arrow keys choose the next or previous segment and go round, skipping a
  disabled one; Space and Enter on the chosen one do nothing. This is
  `RadioGroup`'s keyboard, the APG radio group's.
- `ToggleButtons` (p15, p16): each segment a Tab stop; arrows move focus
  (Android, iOS); Space chooses.
- On the web, Tab past the last control goes to the document (FL-421).

### A change, with VoiceOver's cursor on the segment (iOS)

- XCUITest's `doubleTap()` on a segment with VoiceOver's cursor on it
  chose it in every fixture ("Value: day" after), and VoiceOver's current
  speech stayed what it had said on the segment before ("Day Button"),
  for Flutter's controls and for the native `UISegmentedControl` alike
  ("Day Button 1 of 3"). XCUITest's double tap is a tap at the element,
  not VoiceOver's own gesture (C05), so this does not show what
  VoiceOver's double tap announces.

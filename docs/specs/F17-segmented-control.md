# Spec: F17 Segmented control

Status: Draft 1 (2026-12-18), written with the build. Wave 6, remaining
forms. Flutter pin: 3.47.5.

A segmented control is a row of segments that sets a value in place: a
calendar's view (Day, Week, Month, Year), a text's style (Bold, Italic,
Underline). Choosing a segment changes a value; nothing else on the screen
is swapped for it. Left to others:

| Left out | Owner |
| --- | --- |
| Tabs: a row of segments each of which shows its own panel (`TabBar`, `CupertinoTabBar`). The boundary: a segment that only sets a value is F17; one that switches the content below it to a panel of its own is tabs, with the tab role and `aria-controls` | A later technique (tabs) |
| A single toggle button, and toggle buttons in general | [C02 Toggle button](C02-toggle-button.md) |
| Radio buttons with labels beside them | [F08 Radio group](F08-radio-group.md) |
| A toolbar's row of actions | [C16 Toolbar](C16-toolbar.md) |
| Target size and text scaling in general | V13, [V05 Text scaling](V05-text-scaling.md) |

## 1. Rule

The segments are one group, named by its visible label. Each segment has a
name, including an icon-only one, a role, and its chosen state, and says
whether one or several can be chosen; a disabled segment is reported as
disabled. The keyboard reaches and operates the control as its model asks:
a radio group for one choice, toggle buttons for several. A change is
perceivable without moving focus.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation ([FL-680](../flutter-limitations.md#fl-680), [FL-682](../flutter-limitations.md#fl-682)) | Limitation ([FL-680](../flutter-limitations.md#fl-680), [FL-682](../flutter-limitations.md#fl-682)) | Limitation ([FL-680](../flutter-limitations.md#fl-680), [FL-681](../flutter-limitations.md#fl-681), [FL-682](../flutter-limitations.md#fl-682), [FL-046](../flutter-limitations.md#fl-046)) |

The statuses follow the owner's standing rule: a requirement that no
documented parameter meets makes the platform a limitation. They are for
the principal to confirm with the owner before merge.

- **Every platform**: a segment chosen one at a time is a button that is
  selected, never a radio button: nothing says that only one can be
  chosen, and no position is given (R2, R3;
  [FL-680](../flutter-limitations.md#fl-680)). A Cupertino segment in
  `disabledChildren` is not reported disabled (R6;
  [FL-682](../flutter-limitations.md#fl-682)). `ButtonSegment(enabled:
  false)` is reported disabled, so `good-material` meets R6.
- **Web**: the chosen state is written as `aria-current`, read as
  "current item" and not announced when it changes (R5;
  [FL-680](../flutter-limitations.md#fl-680),
  [FL-201](../flutter-limitations.md#fl-201)); a Cupertino control's own
  radio group has no name ([FL-046](../flutter-limitations.md#fl-046));
  and a one-choice `SegmentedButton` has a Tab stop per segment with arrow
  keys that do nothing ([FL-681](../flutter-limitations.md#fl-681)).
- **Android and iOS**: the same `SegmentedButton` keyboard, with arrow
  keys that move focus without choosing
  ([FL-681](../flutter-limitations.md#fl-681)); APG's keyboard model is
  a web document, so on these platforms it is recorded, not counted in the
  status.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web. Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | Each segment is a user interface component: its name and role can be programmatically determined, its chosen state can be set and is notified when it changes. `bad-icons-unnamed`'s segments have no name; `bad-toggle-buttons`' have the role of a choice of several |

The inventory maps 4.1.2 only. The group's name (`bad-group-unnamed`) is a
relationship shown visually, which the iOS document files under 1.3.1; it
is asserted here as R1 and listed under 4.1.2 in the catalog, as F08 does
for its group.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The segments are one group, and the group has a name, its visible label, which VoiceOver reads on first entering it | [iOS SwiftUI: Segmented Controls](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SegmentedControls.md) (a `Picker` with `.pickerStyle(.segmented)`, given `.accessibilityElement(children: .contain)` and `.accessibilityLabel` of the visible heading), [APG Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) (`radiogroup` with a visible label by `aria-labelledby`, or `aria-label`) |
| R2 | Each segment has a name, an icon-only segment included, and a role | iOS SwiftUI: Segmented Controls (each segment's text or `accessibilityLabel`), APG Radio Group (role `radio`), [APG Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/) (toggle buttons) |
| R3 | Each segment exposes whether it is chosen; one choice is a radio group (`aria-checked`), several are toggle buttons (`aria-pressed`), so that which applies is conveyed; a position ("2 of 4") where the platform gives one | APG Radio Group, APG Button (toggle button), iOS SwiftUI: Segmented Controls (VoiceOver's "selected" and position for a native segmented picker) |
| R4 | One choice, by the radio group's keyboard: Tab into the group lands on the chosen segment; the arrow keys move the choice and go round; Space chooses the focused segment; Tab leaves. Several: each segment a Tab stop, Space and Enter toggle | APG Radio Group (keyboard interaction), APG Button (keyboard interaction) |
| R5 | A change is perceivable without moving focus: the chosen state is announced on the segment that was activated | APG Radio Group (`aria-checked` updated), iOS SwiftUI: Segmented Controls |
| R6 | A disabled segment is reported as disabled | APG Radio Group and APG Button (`aria-disabled`), 4.1.2 (state) |

Which model each Flutter widget follows:

| Widget | Choices | Model it follows | Measured |
| --- | --- | --- | --- |
| `SegmentedButton` | One (default) | Radio group by its behaviour (choosing one clears the others), but exposed as selected buttons with a Tab stop each | R3 and R4 unmet (FL-680, FL-681) |
| `SegmentedButton(multiSelectionEnabled: true)` | Several | Toggle buttons: a Tab stop per segment, Space and Enter toggle; state as selected, not pressed (FL-201) | R4 met; R3 as FL-201 |
| `CupertinoSegmentedControl`, `CupertinoSlidingSegmentedControl` | One | Radio group: built on `RadioGroup`, one Tab stop, arrow keys choose and go round; segments exposed as selected buttons | R4 met; R3 unmet (FL-680); R6 unmet (FL-682) |
| `ToggleButtons` | One or several, by the app | Toggle buttons exposed as checkboxes (FL-200), a Tab stop each | Wrong role for one choice (`bad-toggle-buttons`) |

Flutter references for the mechanisms used:

- [`SegmentedButton`](https://api.flutter.dev/flutter/material/SegmentedButton-class.html) (`segments`, `selected`, `onSelectionChanged`, `multiSelectionEnabled`, `emptySelectionAllowed`, `showSelectedIcon`), [`ButtonSegment`](https://api.flutter.dev/flutter/material/ButtonSegment-class.html) (`label`, `icon`, `tooltip`, `enabled`)
- [`CupertinoSlidingSegmentedControl`](https://api.flutter.dev/flutter/cupertino/CupertinoSlidingSegmentedControl-class.html) (`groupValue`, `onValueChanged`, `children`, `disabledChildren`), [`CupertinoSegmentedControl`](https://api.flutter.dev/flutter/cupertino/CupertinoSegmentedControl-class.html)
- [`ToggleButtons`](https://api.flutter.dev/flutter/material/ToggleButtons-class.html)
- [`Semantics.container`](https://api.flutter.dev/flutter/widgets/Semantics/container.html), for the group named by its visible label

Radix comparison bar: Radix's Toggle Group (`type="single"`: radio-like,
roving focus; `type="multiple"`: toggle buttons) and Radio Group.

## 5. Examples

Every example is a visible label above a control, and a line under it that
says what is chosen ("Chosen: Week"), so that people and tests can see what
a tap or a key chose. The views are Day, Week, Month and Year, Week chosen;
the styles are Bold, Italic and Underline, Italic chosen. In the good
examples the label and the control are in one `Semantics(container: true)`,
which the label's text names.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | One view at a time, Year disabled | `SegmentedButton<String>` of four `ButtonSegment`s with text labels, Year `enabled: false`, in `Semantics(container: true)` with its label | R1, R2, R6 (R3, R4, and R5 on the web: limitation) |
| `good-multi` | Material | Several styles at once, icon segments named by tooltip | `SegmentedButton<String>(multiSelectionEnabled: true, emptySelectionAllowed: true)`, each `ButtonSegment` an `icon` with a `tooltip` | R1, R2, R4 (R3 as FL-201; R5 on the web: limitation) |
| `good-cupertino` | Cupertino | One view at a time, by the radio group's keyboard, Year disabled | `CupertinoSlidingSegmentedControl<String>` with `disabledChildren: {'year'}`, each child padded to a 48-point target, in `Semantics(container: true)` with its label | R1 (a group round its unnamed radio group), R2, R4 (R3, R6, and R5 on the web: limitation) |

No example is a custom solution: each is Flutter's widget through its
documented parameters, with Flutter's own `Semantics(container: true)`
round the label and the control. The register of custom solutions,
[custom-solutions.md](../custom-solutions.md#f17-segmented-control),
lists each as not custom, with what it leaves as a limitation.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-icons-unnamed` | `good-multi` with no `tooltip`: each segment is an icon with no name, and a screen reader says only "button" | R2 | 4.1.2 |
| `bad-group-unnamed` | `good-material` with no container: "Calendar view" is a text of its own before the segments, which are in no group, and nothing names them | R1 | 4.1.2 (1.3.1) |
| `bad-toggle-buttons` | `ToggleButtons` used for one view at a time: each segment is a checkbox (a switch on iOS), which says several can be chosen | R3 | 4.1.2 |

Not built, and why:

- **A widgets-layer example.** The widgets layer has no segmented
  control; one would be a row of buttons with a role, state and keyboard
  put together by hand, a custom solution, which the owner's rule leaves
  out by default (framework widget first). The radio group the widgets
  layer does have is [F08](F08-radio-group.md).
- **`CupertinoSegmentedControl`.** Its tree, keyboard and disabled segment
  are the same as `CupertinoSlidingSegmentedControl`'s in every fixture
  of the probe (p09 to p11 against p12, p13); the sliding control is the
  current iOS look. Measured, not built.
- **A one-choice `SegmentedButton` with `emptySelectionAllowed`.** It
  differs only in Enter on the chosen segment clearing it (probe, p17).
- **A radio-group `SegmentedButton`.** A `Semantics(checked:)` inside
  each segment makes it a radio button on Android and the web (probe,
  p19), but it is a hand-built state beside the widget's own selected
  state; framework widget first, so not built (FL-680).
- **A bad example with a Tab stop per segment.** That is
  `good-material`'s limitation (FL-681), not a defect an app adds.
- **A bad disabled segment.** `good-cupertino` already shows the
  Cupertino control's unreported disabled segment, as a limitation
  (FL-682).

## 6. Assertions by layer

The tests find a `SegmentedButton`'s segments by a `Semantics(identifier:)`
put inside each segment's label or icon, the one place an app can reach a
segment the widget builds. That is an identifier inside a control, which
the checklist asks to avoid because it splits a button's name (FL-007);
here each segment is a `MergeSemantics` of its own, so the identifier joins
the segment's node and its name is kept, as the probe measured
(`flutter_test_identifier.txt`) and every layer's name assertions confirm.
The Cupertino and `ToggleButtons` segments, where an identifier would split
the name, have none and are found by their names.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark and 200% text at 320 by 640 for the good examples; a tap and the semantics tap choose; the group one node named by its label holding the segments (with the unnamed radio group in `good-cupertino`, FL-046); `bad-group-unnamed`'s label a node of its own beside the segments; each one-choice segment a named button, selected or not, in an exclusive group, with no checked state (FL-680); each multi segment a button selected or not in no exclusive group (FL-201), named by its tooltip; `bad-icons-unnamed`'s segments with no label, tooltip, value or hint; `bad-toggle-buttons`' checkboxes; `good-material`'s Year disabled; `good-cupertino`'s Year with no enabled state and a tap that does nothing, with Month as the positive control (FL-682); the keyboard: a Tab stop per `SegmentedButton` segment and arrow keys that move without choosing (FL-681), Space and Enter; `good-cupertino` one stop with arrow keys that choose and go round past Year; `bad-toggle-buttons`' Tab stops. Run as Android and as iOS |
| L3 web | The named group and what it holds (with the unnamed `radiogroup` in `good-cupertino`); `bad-group-unnamed` with no named group and its label naming nothing; each segment `role="button"` with `aria-current` and no `aria-checked`, `aria-pressed` or `aria-selected`, and no radio anywhere (FL-680); `bad-icons-unnamed` unnamed; `bad-toggle-buttons` checkboxes; a click on each example; Year `aria-disabled` in `good-material` and not in `good-cupertino`, where a click does nothing (FL-682); the keyboard as in L1, the arrow keys doing nothing in the `SegmentedButton`s (FL-681); and the VoiceOver judge on made-up phrases |
| L3 Android | The group a node named by its label, no button, holding the segments (and an unnamed `RadioGroup` in `good-cupertino`); `bad-group-unnamed`'s label holding nothing; each segment a `Button`, selected or not, not checkable (FL-680, FL-201), `bad-icons-unnamed` unnamed; `bad-toggle-buttons` `CheckBox`es; a click; Year not enabled in `good-material`, enabled and clickable in `good-cupertino` with a click that does nothing (FL-682); the keyboard as in L1 |
| L3 iOS | Each segment's type, label, selected state and value (`bad-toggle-buttons` switches); the group an element named by its label, `bad-group-unnamed`'s a static text; a tap; Year not enabled in `good-material` and enabled in `good-cupertino` with a tap that does nothing; the keyboard, each stop named by what Space chooses |
| L4 TalkBack | The group, each segment, and the first segment chosen with TalkBack's focus on it, whole utterances |
| L4 VoiceOver iOS | The first segment, the move back to the group, each move forward, and the first segment chosen by a double tap with the cursor on it |
| L4 VoiceOver web | The first segment given focus, the move back, each move forward, and the first segment chosen with VO-Space, each phrase judged whole (`web_tests/vo/f17_vo_walks.js`), with a move after the change, judged to read the group as the move back did, as the proof the capture was live; the first segment given focus again before the change is not captured, as no recording has its speech |

## 7. What the build found (Flutter 3.47.5)

### The probe

Before any example, a probe (`docs/evidence/probes/f17/`, its README
lists the twenty fixtures) put each of Flutter's segmented controls on a
page of its own and read it in widget tests (as Android and as iOS), in
Chromium, on the Android emulator and in the iOS simulator, with a native
`UISegmentedControl` beside them on iOS. It found every finding below
before the examples were written: segments that are selected buttons on
every platform (FL-680), the `SegmentedButton`'s keyboard (FL-681), the
Cupertino disabled segment (FL-682), and that `Semantics(container: true)`
round the label and the control names the group, round an unnamed radio
group in the Cupertino controls (FL-046). Good examples existed on every
platform (each meets R1 and R2, and either R4 or R6), so the build went
ahead with all three platforms as limitations, to be confirmed with the
owner.

### The group, the names, the roles and the states

Every layer agreed. The group is one node named by its visible label
holding the segments: `group "Calendar view"` on the web, a node with that
name on Android, an element with that label on iOS; in `good-cupertino`
the control's own radio group is inside it with no name.
`bad-group-unnamed`'s label is a text of its own beside the segments. A
one-choice segment is a button that is selected or not, never a radio
button: `role="button"` with `aria-current`, a `Button` that is selected,
a button with the selected trait. A multi-choice segment is the same, in
no exclusive group. `ButtonSegment.tooltip` names `good-multi`'s icon
segments everywhere; `bad-icons-unnamed`'s have no name. `ToggleButtons`'
segments are checkboxes, switches on iOS. `good-material`'s Year is
disabled on every platform; `good-cupertino`'s is not reported disabled
on any.

### The keyboard

As the probe found, at every layer: a `SegmentedButton` is a Tab stop per
enabled segment; its arrow keys move focus without choosing on Android and
iOS and do nothing on the web (FL-681); Space and Enter choose.
`good-cupertino` is one Tab stop on the chosen segment, its arrow keys
move the choice and go round past Year, and Space and Enter on the chosen
segment do nothing: the APG radio group's keyboard.

### The screen readers

VoiceOver on iOS (`docs/evidence/F17/voiceover-ios.md`): "Day Button",
"selected Week Button", "Month Button", and "Year dimmed Button" in the
`SegmentedButton`s, "Year Button" in `good-cupertino` (FL-682); never a
position, which a native `UISegmentedControl` gives ("Day Button 1 of 3",
probe `ios.txt`; FL-680). `good-multi`'s segments are read by their
tooltips, `bad-icons-unnamed`'s as "Button" and "selected Button", and
`bad-toggle-buttons`' as "Day Switch button off". The move back from the
first segment reads the label, "Calendar view", in every example: in
`bad-group-unnamed` that is a text of its own, which VoiceOver reads the
same, so on iOS that defect is in the tree, not in the speech. After
XCUITest's double tap VoiceOver said nothing new, for the native control
too; that tap is not VoiceOver's own gesture, so the change on iOS is
recorded, not judged.

VoiceOver on the web (`docs/evidence/F17/voiceover-web.md`): the first
segment given focus is read with the group VoiceOver enters, "Day button
Calendar view group"; the move back reads "Calendar view group" (in
`bad-group-unnamed`, "Calendar view" alone, a selectable text); the chosen
segment is "Week current item button" (FL-680, FL-201). `good-multi`'s
segments, named by their tooltips, were read on each VO-Right move as the
name twice and then the name alone ("Bold Bold", "Bold"), with no role and
no state; given focus, "Bold button Text style group" then "Bold". Choosing
a segment with VO-Space was not announced in any `SegmentedButton` or
Cupertino example, and "checked" was in `bad-toggle-buttons`, the
positive control in the same walk (FL-680). Year was "Year dimmed button"
in the `SegmentedButton`s and "Year button" in `good-cupertino` (FL-682).
The first recording
(`docs/evidence/probes/f17/voiceover-web-first-run.md.txt`) had the moves
one off, since a segment given focus again was read again by the first
VO-Right; the walk was changed to go from the move back's place, and the
judge to the measured forms. The second failed only on VoiceOver's own
hint after a disabled button ("This item is dimmed."), which the judge now
accepts only after "Year dimmed button" in the two `SegmentedButton`
examples with a disabled Year, and rejects anywhere else; the third only
on `good-multi`'s first segment given focus, read with "Bold Bold" between
its announcement and "Bold" on two attempts, as on the first recording's
second attempt, which the judge now accepts there and nowhere else, and
only after "Bold button Text style group", which it requires: a phrase
allowed besides an announcement (the tooltip's "Bold", the name twice,
the dimmed hint) never stands in for it. Every
capture is judged and held as each phrase arrives, and the "Chosen:" line
as soon as it is read, before anything else is awaited, so wrong speech
in an attempt that stops fails the run even when a retry passes
(`tool/test_voiceover_web_f17.py` runs the walk with stand-ins that fail
at each of the calls it awaits in turn). The move after the change counts
as proof the capture was live only when it reads the group, as the move
back did; a notification or VoiceOver's hint alone leaves the row
incomplete. Why VoiceOver reads a
tooltip-named segment's name twice and no role on a move was not found;
it was not compared with plain HTML.

TalkBack (`docs/evidence/F17/talkback-android.md`, whole utterances; the
expectations were written from the first run,
`docs/evidence/probes/f17/talkback-first-run.md.txt`, whose walk had
failed only to find the Cupertino segments): the group is its label
alone, "Calendar view", with no role, and `bad-group-unnamed`'s text node
is read the same, so on Android that defect is in the tree, not in the
speech. A text segment is "Day / Button", the chosen one "selected. /
Week / Button", never a radio button (FL-680); Year is "Year / Button.
disabled" in the `SegmentedButton`s and "Year / Button" in
`good-cupertino` (FL-682). `good-multi`'s segments are "Bold. Button" and
"selected. Italic. Button", one utterance each, from the tooltip.
`bad-icons-unnamed`'s are "Button", to which TalkBack's own text detection
added a guess at the drawing ("Detected: Text, "B"."); no name of the
app's. `bad-toggle-buttons`' are "Day / Check box". Choosing the first
segment with TalkBack's focus on it was announced: "Day / selected" in the
one-choice `SegmentedButton`s, "selected" in the multi-choice ones, "Day"
alone in `good-cupertino`, and "checked" for the check box.

### Not built, and the open question

The change is not announced on the web (R5). A `Semantics(liveRegion:
true)` on the "Chosen:" line, which the owner's brief allows, would
announce it; it was not added, since it is a second announcement beside
the control's own on platforms that may already give one, and the
principal is asked to decide (hand-off).

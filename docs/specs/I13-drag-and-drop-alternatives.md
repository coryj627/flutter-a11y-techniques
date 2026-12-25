# Spec: I13 Drag and drop alternatives

Status: Draft 1 (2026-12-24), written with the build. Wave 8, navigation and
complex components. Flutter pin: 3.47.5.

Someone who cannot drag, or who uses a keyboard, a switch, or a screen
reader, makes the same moves with ordinary controls.

| Left out | Owner |
| --- | --- |
| Swiping an item away (`Dismissible`) | I05 Custom actions and gesture alternatives (not built yet) |
| A value picked by dragging along a track | [F10 Slider](F10-slider.md) |
| A change that is not announced at all | [F12](F12-stepper-spinbutton.md) `bad-silent-value` and [I12](I12-announcements.md) `bad-silent-update` show it; no example repeats it here |
| Where focus goes in general | [I03 Focus management](I03-focus-management.md) |

## 1. Rule

Every move that can be made by dragging can be made with single taps or
clicks on visible, named controls, and from the keyboard. The user is told
that the items can be moved, the new place is announced, and focus stays
where the next move can be made.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies. Limitations the good examples meet: a move button that is disabled at the end of the list hands keyboard focus to the control focused before it, which can be the button that moves the trail back ([FL-633](../flutter-limitations.md#fl-633)); a disabled `CupertinoButton` is reported enabled ([FL-001](../flutter-limitations.md#fl-001)); and after one of a list's own Move actions TalkBack's focus goes to the top of the screen ([FL-814](../flutter-limitations.md#fl-814)) | Applies. Limitations: FL-633, FL-001. Where VoiceOver's cursor goes after a list's own action was not measured | Applies. The same limitations: FL-633, FL-001; and Enter does not press a `CupertinoButton`, Space does ([FL-002](../flutter-limitations.md#fl-002)); the lists' own Move up and Move down actions do not reach the page ([FL-022](../flutter-limitations.md#fl-022)), and the buttons do their work |

Flutter's own lists and `Draggable` meet none of R1, R2 and R4 as they come
([FL-810](../flutter-limitations.md#fl-810),
[FL-812](../flutter-limitations.md#fl-812)). It applies all the same, because
what they lack is made with ordinary buttons, radio buttons and a live region,
each used as documented.

R5 has only an iOS source, so it is asked of iOS alone. `good-material` and
`good-cupertino` meet it, with the actions the list gives each row; Android
gets them too. **`good-widgets` has none on any platform**, since `Draggable`
gives none: its visible button is the only alternative, and no action is added
by hand. VoiceOver on iOS says "Actions available" on each such trail. Not
verified: that it performs them, as `XCUIVoiceOverService` has no call for it.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.5.7 Dragging Movements](https://www.w3.org/TR/WCAG22/#dragging-movements) | A move made by dragging needs a way with a single pointer and no dragging. A key or a screen reader's action does not count: `bad-actions-only` fails, and `bad-drag-only`. |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | The move has to work from a keyboard as well. The same two fail. |
| [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order) | After a move focus has to be where the user can go on. `bad-focus-lost` fails. |
| [4.1.3 Status Messages](https://www.w3.org/TR/WCAG22/#status-messages) | The line that says the new place must reach a screen reader without focus moving to it. |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Every move made by dragging can be made by a single pointer without dragging, and not by a swipe or a flick | [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), [G219](https://www.w3.org/WAI/WCAG22/Techniques/general/G219) |
| R2 | The same moves work from the keyboard. Judged apart from R1: keys alone do not meet 2.5.7 | [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) |
| R3 | The alternative is visible and named: Move up, Move down | [iOS: Drag and Drop](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DragDrop.md) |
| R4 | The user is told that the items can be moved, and how | iOS: Drag and Drop (a hint; here a visible instruction, which everyone gets) |
| R5 | iOS only: each item has the actions Move Up and Move Down | iOS: Drag and Drop |
| R6 | The new place is announced, and focus stays with the item or the control | [APG: Listbox with rearrangeable options](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/) |

Not a requirement: a "draggable" state. `aria-grabbed` is deprecated, and MDN's
[`draggable`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/draggable)
gives assistive technology nothing.

Flutter references for the mechanisms used:

- [`ReorderableListView`](https://api.flutter.dev/flutter/material/ReorderableListView-class.html), [`ReorderableList`](https://api.flutter.dev/flutter/widgets/ReorderableList-class.html), [`ReorderableDragStartListener`](https://api.flutter.dev/flutter/widgets/ReorderableDragStartListener-class.html)
- [`Draggable`](https://api.flutter.dev/flutter/widgets/Draggable-class.html), [`DragTarget`](https://api.flutter.dev/flutter/widgets/DragTarget-class.html)
- [`RadioGroup`](https://api.flutter.dev/flutter/widgets/RadioGroup-class.html), [`RadioListTile`](https://api.flutter.dev/flutter/material/RadioListTile-class.html), [`CupertinoRadio`](https://api.flutter.dev/flutter/cupertino/CupertinoRadio-class.html)
- [`SemanticsProperties.liveRegion`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html)

Radix comparison bar: Radix has no drag and drop primitive. The nearest is
APG's rearrangeable listbox: choose an option, then press Up or Down in a
toolbar beside the list, which is the shape of the good examples.

## 5. Examples

Four trails, a visible instruction, and one status line, a live region that
says the new place: "Lake loop is now 2 of 4".

**Why the buttons are not in the rows.** That is the obvious design, and it
was measured first. A button in a row moves with the row. In a browser an
element that is moved in the page loses focus, whatever made it (plain HTML
does the same), so after each move a keyboard user is on no control. Off the
web it depends on the list and on the row's key
([FL-813](../flutter-limitations.md#fl-813)). Asking for focus again after the
move does not bring the browser's focus back
([FL-815](../flutter-limitations.md#fl-815)). Buttons below the list never
move, and keep focus on every platform.

**Why the rows are not `RadioListTile`s** in the two reorderable lists: that
tile makes a node of its own and leaves the list's Move actions on another,
with no name ([FL-811](../flutter-limitations.md#fl-811)). A row of a radio
button, a text and a handle is one node: name, role, state and actions. A tap
on the name is a `GestureDetector` that adds nothing to the tree.

**R6 is met by the buttons, not by the lists' own actions.** After Move down
in TalkBack's actions menu the new place is announced, but the row's node is
a new one and TalkBack's focus goes to the screen's first control (FL-814).
The buttons are there for a TalkBack user too, and after them focus stays.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | One list. A trail is chosen with a radio button and moved with "Move Lake loop up" and "Move Lake loop down", or dragged by its handle | `ReorderableListView` with `buildDefaultDragHandles: false`; `RadioGroup` and `Radio`; `TextButton`s with `onPressed: null` at the ends | R1, R2, R3, R4, R5, R6 |
| `good-cupertino` | Cupertino | The same with Cupertino widgets | `ReorderableList`, as Cupertino has no reorderable list; `CupertinoListTile` with a `CupertinoRadio` and its `inactiveColor` ([FL-817](../flutter-limitations.md#fl-817)); a `GlobalKey` on each row; `CupertinoButton`s | R1, R2 (on the web Space, not Enter, FL-002), R3, R4, R5, R6 |
| `good-widgets` | Widgets layer | Two lists. A trail is moved with "Move Lake loop to Saturday", or dragged to the other list by its handle | `Draggable`, `DragTarget`; `RadioListTile`; one `TextButton`, never disabled | R1, R2, R3, R4, R6; not R5: no actions on any platform, its button is the only alternative |

**The hazard in the first two** (FL-633): where the trail is first or last,
its button is disabled, Flutter's documented way to say a button does nothing,
and keyboard focus goes to the control focused before. Coming with Tab that is
the trail's radio button, where the next press moves nothing. Coming back with
Shift+Tab from "Move Lake loop down" to "Move Lake loop up", it is "Move Lake
loop down": pressing once more at the start moves the trail back. It is always
the same trail that moves, never another.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-actions-only` | A `ReorderableListView` as it comes. Someone who cannot drag finds no button and no key. On Android and iOS a screen reader is given the list's own actions; on the web nothing is | R1, R2, R3 | 2.5.7, 2.1.1 |
| `bad-drag-only` | `good-widgets` with nothing but the drag: no button, no key, nothing for a screen reader | R1, R2, R3 | 2.5.7, 2.1.1 |
| `bad-focus-lost` | Buttons in the rows of a `ReorderableList`. After one move focus is on the control used before, often another trail's button: pressing Enter again moves the wrong trail | R6 | 2.4.3 |

On the web the first two are the same: the list's actions do not reach the
page (FL-022). They differ on Android and iOS only.

## 6. Assertions by layer

A move is read from where the trails are on the screen, and from the status
line. A keyboard stop is named: by the node whose semantics say it has focus
(widget tests, Android), by `document.activeElement` (web), or by which trail
Space moves there, and which way (iOS).

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | As Android and as iOS. Guidelines in light and dark; 200% text at 320 by 640, choosing and moving. Each trail is one node with its name, radio button, state and only the actions that apply to it; `good-widgets` has no such action, and its two lists a heading each; the group is named "Trail to move". A tap on a name chooses it. Buttons and the list's own actions take a trail to both ends and back; the buttons are disabled there (`CupertinoButton`: no state, FL-001). The drag from the handle moves, from the name does not. Tab order; Enter and Space keep focus on the button until the end, then FL-633, both ways. `bad-actions-only` and `bad-drag-only`: no button and no stop but Back. `bad-focus-lost`: focus on "Move Lake loop down", which the next Enter presses. FL-811, FL-814 and FL-816, each with a control |
| L3 web | The radio group, its named radio buttons and the headings; none of the list's actions in the page (FL-022); moves by click, each written to the live region, whose first text is "Nothing moved yet" (FL-010); `aria-disabled` at the ends (FL-001); the drag by mouse, with its control; Tab order, arrow keys, and where the browser's focus is after each move; FL-633 both ways; Enter and Space on `good-cupertino` (FL-002). Every key is shown to have arrived. The web VoiceOver judge, on made-up phrases |
| L3 Android | One node a trail: `RadioButton`, checked, clickable, and the list's actions; the actions performed, to both ends; the buttons clicked, to both ends; a tap on a name; the drag, with its control; Tab order and the whole round in the examples with no control; Enter, FL-633 both ways, FL-813 |
| L3 iOS | One element a trail, a selected button when chosen (FL-047); the buttons, to both ends; a tap on a name; the drag, with its control; Space, FL-633 both ways, FL-813; no key moves a trail in the examples with no control, with Space on Back as the proof that keys arrive |
| L4 TalkBack | `talkBackWalk`: TalkBack's focus is put on the chosen trail (name, role, state, "Actions available" where the list gives them) and on a move button; its click action is performed, and the new place is said with TalkBack's focus still there, but in `bad-focus-lost` it is on Back; then the list's own Move down on another trail, after which it is on Back (FL-814). Each row whole, in order |
| L4 VoiceOver iOS | `testVoiceOverSpeech`: the chosen trail and a move button read; after a double tap, the new place said by itself, and the cursor still on the button, shown by one move back and one forward; in `bad-focus-lost` it has gone to Back. The two examples with no control walked from the first trail to the status line. Every phrase whole |
| L4 VoiceOver web | Judged in `web_tests/vo/i13_vo_walks.js`, each phrase whole: the chosen radio button and a move button given DOM focus; after VoiceOver's own activation, the new place said and DOM focus on the same button, or, in `bad-focus-lost`, on another trail's; a walk over the two examples with no control, which reads the trails and no control |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/i13](../evidence/probes/i13/README.md), with its fixtures and
the output of each platform.

1. **Buttons in the rows do not work on the web**, whichever list and key: the
   browser takes focus off an element that is moved. Hence the buttons below.
2. **Off the web they fail in a `ReorderableList` with a `ValueKey`**
   (FL-813), for the keyboard and for the screen reader: TalkBack's focus and
   VoiceOver's cursor go to the first control on the screen, Back.
   `bad-focus-lost` is that list.
3. **The obvious rows split the list's actions from the name** (FL-811): with
   `RadioListTile`s VoiceOver stops twice on each trail, first on "Actions
   available" with no name.
4. **The lists' own actions lose TalkBack's place** (FL-814).
5. **`good-cupertino`'s rows need a `GlobalKey`.** With a `ValueKey` the
   trail's radio button was a new one after a move, so at the end FL-633 sent
   focus to the screen's Back rather than to the radio button.
6. **`bad-drag-only`'s rows were `Row`s at first**, and all four trails were
   read as one text with the instruction, a second defect. They are
   `ListTile`s now.

**Not done yet.** Android before 17; a real hardware keyboard on Android and
iOS; Switch Access and Switch Control; VoiceOver's actions on iOS; VoiceOver
on the web, whose walk is written and tested but not recorded; a horizontal
list; right-to-left.

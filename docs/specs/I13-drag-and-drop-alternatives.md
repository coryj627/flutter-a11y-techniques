# Spec: I13 Drag and drop alternatives

Status: Draft 1 (2026-12-24), written with the build. Wave 8, navigation and
complex components. Flutter pin: 3.47.5.

Someone who cannot drag, or who uses a keyboard, a switch, or a screen
reader, makes the same moves with ordinary controls.

| Left out | Owner |
| --- | --- |
| Swiping an item away (`Dismissible`) | [I05 Custom accessibility actions](I05-custom-accessibility-actions.md) |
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
| Applies. Limitations the good examples meet: a move button that is disabled hands keyboard focus to the control focused before it ([FL-633](../flutter-limitations.md#fl-633)): at the end of the list, with plain Tab, for any trail that was not first, that is Move up, so one press too many moves the trail back; a disabled `CupertinoButton` is reported enabled ([FL-001](../flutter-limitations.md#fl-001)); TalkBack says no state for a radio button that is not chosen ([FL-045](../flutter-limitations.md#fl-045)), and does not say the radio group's name with a trail ([FL-320](../flutter-limitations.md#fl-320)); and after one of a list's own Move actions TalkBack's focus goes to the top of the screen ([FL-814](../flutter-limitations.md#fl-814)). After a move button it stays on the button | Applies. Limitations: FL-633 and FL-001, as on Android; and a radio button is a button to VoiceOver ([FL-047](../flutter-limitations.md#fl-047)), which does not say the radio group's name with a trail (FL-320). Not verified: the names of the lists' own actions as VoiceOver gives them, that it performs them, and where its cursor goes afterwards; the row's node is a new one on iOS too (FL-814) | Applies. Limitations: FL-633 and FL-001, as on Android; Enter does not press a `CupertinoButton`, Space does ([FL-002](../flutter-limitations.md#fl-002)); the status line's first text is announced as the screen opens ([FL-010](../flutter-limitations.md#fl-010)); and the lists' own Move up and Move down actions do not reach the page ([FL-022](../flutter-limitations.md#fl-022)), where the buttons do their work |

R6 is met in full where the button is never disabled (`good-widgets`).
Disabling a button at the end of its list is this project's choice, so what
FL-633 does there is no reason for a limitation status. FL-320 is met on the
way and not a requirement: no source here asks for the group's name.

Flutter's own lists and `Draggable` meet none of R1, R2 and R4 as they come
([FL-810](../flutter-limitations.md#fl-810),
[FL-812](../flutter-limitations.md#fl-812)). It applies all the same, because
what they lack is made with ordinary buttons, radio buttons and a live region,
each used as documented.

R5 has only an iOS source, so it is asked of iOS alone. `good-material` and
`good-cupertino` meet it, with the actions the list gives each row; Android
gets them too. What is proved, and where: their names and effect in the widget
tests, run as iOS, and the engine passes the names to UIKit
(`accessibility_bridge.mm`, source read); on the simulator VoiceOver says
"Actions available" on the chosen trail of those two. Not verified: the names
heard there, performing them, as `XCUIVoiceOverService` has no call for it, and
where the cursor goes afterwards. **`good-widgets` has none on any platform**,
since `Draggable` gives none: its visible button is the only alternative, and
no action is added by hand.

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
| R6 | The new place is announced, and focus stays with the moved item, or on the button that moved it | [APG: Listbox with rearrangeable options](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/) for the moved item. The button is this project's reading: APG says nothing of focus after its toolbar's buttons, and from there the next move can be made |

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
move, and keep focus on every platform until one is disabled at an end
(FL-633).

**Why the rows are not `RadioListTile`s** in the two reorderable lists: that
tile makes a node of its own and leaves the list's Move actions on another,
with no name ([FL-811](../flutter-limitations.md#fl-811)). A row of a radio
button, a text and a handle is one node: name, role, state and actions. A tap
on the name is a `GestureDetector` that adds nothing to the tree.

**The radio buttons have no `TestId`.** A `TestId` is a `MergeSemantics`,
which in a reorderable list makes a node of its own and leaves the list's
actions on one with no name (FL-811); round the radio button alone it would
be an identifier inside the row's one control (FL-007). In `good-widgets`,
which has no reorderable list, neither applies; the tests find the radio
buttons of all three examples by role and name.

**R6 is met by the buttons, not by the lists' own actions.** After the list's
Move down action, which TalkBack's actions menu offers, is performed on the
trail with TalkBack's focus, the new place is announced, but the row's node is
a new one and TalkBack's focus goes to the screen's first control (FL-814).
The buttons are there for a TalkBack user too, and after them focus stays.

**Why `good-cupertino`'s radio buttons have three colours set**
([FL-817](../flutter-limitations.md#fl-817)): by default one that is not chosen
is under 3:1 in light and in dark. `inactiveColor` repairs it on a light page
only, since on a dark one that colour is painted at 14% to 29%; a light
`CupertinoTheme` round the radio button alone keeps it opaque. `focusColor`, on
the radio buttons and the move buttons, makes the focus ring 3:1 on a light
page ([FL-431](../flutter-limitations.md#fl-431)). The tests judge what is
painted.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | One list. A trail is chosen with a radio button and moved with "Move Lake loop up" and "Move Lake loop down", or dragged by its handle | `ReorderableListView` with `buildDefaultDragHandles: false`; `RadioGroup` and `Radio`; `TextButton`s with `onPressed: null` at the ends | R1, R2, R3, R4, R5; R6, except at the ends (FL-633) and after the list's own action (FL-814) |
| `good-cupertino` | Cupertino | The same with Cupertino widgets | `ReorderableList`, as Cupertino has no reorderable list; `CupertinoListTile` with a `CupertinoRadio`, its colours set (FL-817); a `GlobalKey` on each row; `CupertinoButton`s | R1, R2 (on the web Space, not Enter, FL-002), R3, R4, R5; R6, except at the ends (FL-633) and after the list's own action (FL-814) |
| `good-widgets` | Widgets layer | Two lists. A trail is moved with "Move Lake loop to Saturday", or dragged to the other list by its handle | `Draggable`, `DragTarget`; `RadioListTile`; one `TextButton`, never disabled | R1, R2, R3, R4, R6; not R5: no actions on any platform, its button is the only alternative |

**The hazard in the first two** (FL-633): where the trail is first or last,
its button is disabled, Flutter's documented way to say a button does nothing,
and keyboard focus goes to the control focused before. For any trail that was
not first when the user tabbed, plain Tab goes Move up, then Move down: at the
end focus goes to Move up, and one more press moves the trail back. Coming back
with Shift+Tab from Move down to Move up it is the same at the start. Only for
the trail that was first, whose Move up was disabled and skipped, is it at the
end the radio button, where the next press moves nothing. A trail moved up to
the start with plain Tab, which has not reached Move down, hands focus to its
radio button too, and the next press moves nothing. It is always the same trail
that moves, never another.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-actions-only` | A `ReorderableListView` as it comes. Someone who cannot drag finds no button and no key. On Android and iOS a screen reader is offered the list's own actions (performed in the Android tests only); on the web nothing is | R1, R2, R3 | 2.5.7, 2.1.1 |
| `bad-drag-only` | `good-widgets` with nothing but the drag: no button, no key, nothing for a screen reader | R1, R2, R3 | 2.5.7, 2.1.1 |
| `bad-focus-lost` | Buttons in the rows of a `ReorderableList`. After one move focus is on the last control used outside the two rows that changed places, often another trail's button: pressing Enter again moves the wrong trail | R6 | 2.4.3 |

On the web the first two are the same: the list's actions do not reach the
page (FL-022). They differ on Android and iOS only.

## 6. Assertions by layer

A move is read from where the trails are on the screen, and from the status
line. A keyboard stop is named: by the node whose semantics say it has focus
(widget tests, Android), by `document.activeElement` (web), or by which trail
Space moves there, and which way (iOS).

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | As Android and as iOS. Guidelines in light and dark; 200% text at 320 by 640, choosing and moving. `good-cupertino`'s radio buttons and focus rings, by the painted pixels, in light and dark (FL-817, FL-431). Each trail is one node with its name, radio button, state and only the actions that apply to it; `good-widgets` has no such action, and its two lists a heading each; the group is named "Trail to move". A tap on a name chooses it. Buttons and the list's own actions take a trail to both ends and back; the buttons are disabled there (`CupertinoButton`: no state, FL-001). The drag from the handle moves, from the name does not. Tab order; Enter and Space keep focus on the button until the end, then FL-633: Mill path, chosen and moved with keys alone, comes back with one press more; Lake loop, both ways; and Mill path moved up to the start with plain Tab, where one press more moves nothing. `bad-actions-only` and `bad-drag-only`: no button and no stop but Back. `bad-focus-lost`: focus on "Move Lake loop down", which the next Enter presses. FL-811, FL-814 and FL-816, each with a control |
| L3 web | The radio group, its named radio buttons, with nothing that has a role between, and the headings; the groups in the page; none of the list's actions in the page (FL-022); moves by click, each written to the live region, whose first text is "Nothing moved yet" (FL-010); `aria-disabled` at the ends (FL-001); the drag by mouse, with its control; Tab order, arrow keys, and where the browser's focus is after each move, and in between (`bad-focus-lost`: on `flutter-view`; the good examples: never off the button); FL-633, Mill path with keys alone and Lake loop both ways; Enter and Space on `good-cupertino` (FL-002). In `bad-focus-lost`, what is announced with the pointer on the button and at the page's corner. Every key is shown to have arrived. The web VoiceOver judge, on made-up phrases |
| L3 Android | One node a trail: `RadioButton`, checked, clickable, and the list's actions; the actions performed, to both ends; the buttons tapped, to both ends; a tap on a name; the drag, with its control; Tab order and the whole round in the examples with no control; Enter, FL-633, Mill path with keys alone and Lake loop both ways, FL-813 |
| L3 iOS | One element a trail, a selected button when chosen (FL-047); the buttons, to both ends; a tap on a name; the drag, with its control; Space, FL-633, Mill path with keys alone and Lake loop both ways, FL-813; no key, the arrow keys, Tab and Space, moves a trail in the examples with no control, where Space on Back leaves the example, the proof that keys arrive |
| L4 TalkBack | `talkBackWalk`: TalkBack's focus is put on the chosen trail (name, role, state, "Actions available" where the list gives them) and on a move button; its click action is performed, and the new place is said with TalkBack's focus still there, but in `bad-focus-lost` it is on Back; then the list's own Move down on another trail, after which it is on Back (FL-814). The status line and the trails' order after each move. Each row whole, in order |
| L4 VoiceOver iOS | `testVoiceOverSpeech`: the chosen trail and a move button read; after a double tap, the new place said by itself, and the cursor still on the button, shown by one move back and one forward; in `bad-focus-lost` it has gone to Back; and the trails' order. The two examples with no control walked from the first trail to the status line. Every phrase whole |
| L4 VoiceOver web | Judged in `web_tests/vo/i13_vo_walks.js`, each phrase whole: the chosen radio button and a move button given DOM focus; after VoiceOver's own activation, the new place said, and in the page the status line, the trails' order, and DOM focus on the same button; in `bad-focus-lost` DOM focus on another trail's button, the new place said, and VoiceOver ending there or at the top of the page; a walk from Back over the two examples with no control, which reads the trails and no control. `web_tests/vo/listener.js` hears VoiceOver from the first action to the end |

### VoiceOver on the web: what a row requires, and what it allows

I13's [transcript](../evidence/I13/voiceover-web.md) (2026-12-25, Chromium) is its
fourth recording, and passed with no attempt repeated. Its
[first](../evidence/probes/i13/web-voiceover-first-recording.md),
[second](../evidence/probes/i13/web-voiceover-second-recording.md) and
[third](../evidence/probes/i13/web-voiceover-third-recording.md) (the same day)
failed: on forms that this table did not have yet
(the hint on the chosen radio button; "Back", a lone "group" and "Back and 1
more item and 1 more item group" after the move in `bad-focus-lost`), and in the
second and third on words that were lost. In the third, the first with the wait
before each command, only `bad-focus-lost` failed.
"Heard" below means heard in all four, in every attempt whose words were not lost,
unless a number is given. A form that was not heard there is one that a
recording of the nearest kind of stop holds, and says which. Everything else is wrong, and each
form has a test that rejects it outside its row.

Before each command the walk waits for VoiceOver's hint on the stop before, or
for a limit made from the length of what it said
(`web_tests/vo/speech_end.js`), and so once more after the last; what is said
meanwhile is the row's before. A walk on which nothing was heard on three moves
in a row ends there, incomplete, and so does one whose end was not heard in 18
moves and the wait after them.

VoiceOver's hints ("You are currently on a button") are no speech of a row, and
a row on which only a hint was heard, late or not, is incomplete: VoiceOver's
words can be lost before it, as in the second recording. A row on which nothing
was heard at all is wrong, but incomplete if VoiceOver's last phrase before was
a hint that this stop gives too: the listener cannot tell the same hint from no
speech. A step in a good example gives none. After the row's own words a hint,
late or not, must name a role the row has: on the chosen radio button "selected
radio button" (heard, "You are currently on a selected radio button, 1 of 4."), "radio button",
"radio group" or "group"; on a button and after a step "button" or "group"; in a
walk "selectable text", "text element" or a heading level the walk has. Any
other is wrong, and so is another word in a sentence on how to act ("To click this link"), but for
the web area and the group round the element. Before the row's own words it may
be the hint of the row before. Only the role is judged: not the place ("1 of 4")
that a hint gives, nor what it says the element is inside of.

In `bad-focus-lost`'s `before` and `button` the button's tooltip, its name alone,
is said after its own words. An attempt in which only the tooltip was heard, and
after it a hint that names a button, is incomplete: VoiceOver was on the button,
and its words were lost on the way to the recording (`before`, one attempt in the
second recording and one in the third). This does not loosen the row. The
button's own words are still required, and without them it is never right. A
button that lost its role is wrong as before, by its hint, and so is a name with
no hint once the wait is over; one that VoiceOver never reads in full is
incomplete in all three attempts, and the run fails.

A required phrase that a later one has passed over is wrong at once, whether the
row has ended or not. One that is missing at the end is wrong when the row has
ended. A notification excuses either only if it was heard since the last phrase
met, and before the one that passed over. In a walk a move on which no words
were heard excuses one likewise, if its stop's hint was heard, or would be the
same as the hint before.

Before VO-Space the pointer is moved to the corner of the page. A tooltip is
announced when the pointer shows it, and the recordings of F12 and C16 suggest
that the pointer follows VoiceOver's cursor: in `bad-focus-lost` the move would
bring another trail's button under it, whose name goes into the same live
element as the status line. The web tests show both, without VoiceOver. In the
recordings no other trail's tooltip was heard.

| Example | Row | Required | Allowed too, and where it was recorded |
| --- | --- | --- | --- |
| `good-material`, `good-cupertino`, `good-widgets` | `radio` | "Lake loop selected radio button" | ", 1 of 4" and "Trail to move radio group" in the same phrase: heard, as in [F18](../evidence/F18/voiceover-web.md). Not heard: the group's name before it, or as a phrase of its own, as F18 has it with VO-Right |
| the same | `button` | the button, by its whole name | " group" after it: heard in nine of eighteen attempts, as in [F12](../evidence/F12/voiceover-web.md), whose buttons are also directly inside the page's own unnamed group. Not heard: "end of Trail to move radio group", as F18 has it with VO-Right |
| the same | `step` | the status line's new text: heard; in the page that text, the trails' new order, and focus on the button | In `good-widgets`, whose button gets a new name, that name alone: heard, before the status line. Not heard: the button read again with its role, as [C13](../evidence/C13/voiceover-web.md) has it |
| `bad-actions-only`, `bad-drag-only` | `walk` | the four trails in order, then "Nothing moved yet": heard | first the title, the "Bad example for" line, the "Defect:" line, "heading level 2 Example" and the instruction, and in `bad-drag-only` "heading level 3 Ideas" and "Saturday": all heard |
| `bad-focus-lost` | `before`, `button` | the button, by its whole name | its own trail's group in the same phrase, "button Lake loop group", and then its tooltip, the name alone: both heard. Not heard: the group's name before the button, by itself, and in `button` "end of Lake loop group", as F18 has both with VO-Right |
| `bad-focus-lost` | `step` | in the page the status line's new text, the new order, and focus on "Move Lake loop down"; "Fern walk is now 2 of 4", heard in five of nine attempts; and that VoiceOver ends on that button, or at the top of the page (without either of these two, the row is incomplete) | in any order, each once: "Move Lake loop down button Lake loop group" (six of the nine attempts), "Move Lake loop down" (eight), "Back" (four), "Back Move buttons in the rows that move" (one), "Back and 1 more item and 1 more item group" (two: the top of the page, Back and what is round it, read as one stop; in no other words), and, before the button or its group is read, a lone "group" (two). Not heard: "Back button", as [F05](../evidence/F05/voiceover-web.md) has it; "Back Back" and the title, as [C16](../evidence/C16/voiceover-web.md) has it; "end of Fern walk group", and "Lake loop group" by itself |

**Why VoiceOver can end at the top in `bad-focus-lost`.** The move takes the
pressed button's element out of the page. Just before, Flutter's engine gives
DOM focus to `flutter-view`, the element round the whole page, and a few
milliseconds later it goes to "Move Lake loop down" (FL-813). VoiceOver may read
that element, as "group". In six of the nine attempts it was heard at the top
of the page, on Back. In four of these the status line was not heard, and in one
of the four VoiceOver ended there. So the new place is announced in the page,
and a VoiceOver user may not hear it. An attempt without the new place is incomplete. It is not wrong, since
the page did what the example shows; it is not right either, since words lost on
the way to the recording look the same. So a recording passes only if some
attempt heard the new place, and keeps those that did not. The row is wrong if
focus stays on the button that was pressed, if that button or another trail's is
read, or if nothing is. In the good examples focus does not leave the button,
"Back", in any of these forms, and a lone "group" are wrong, and the status line
was heard in every attempt.

No bare " group" is allowed on a radio button or on a trail. The probe's lists
(d19 and d21 in `web_rows.txt`) had an unnamed group between the radio group and
its radio buttons, because they had Flutter's default scroll physics. The
examples' lists have `NeverScrollableScrollPhysics` and no such group. The
probe is not the page here: the web tests hold the page to it.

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
iOS; TalkBack's own actions menu and gestures; Switch Access and Switch
Control; VoiceOver's actions on iOS; VoiceOver in WebKit; a horizontal list;
right-to-left.

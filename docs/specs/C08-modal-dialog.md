# Spec: C08 Modal dialog

Status: Draft 1 (2026-12-09), written with the build. Built in wave 7,
dialogs and overlays ([plan](../plan.md)). Flutter pin: 3.47.5.

This spec covers what makes a dialog a modal dialog to its users: its role
and its name, its title as a heading, keyboard focus going into it and
staying in it, the screen behind it out of reach while it is open, for the
keyboard and for screen readers, and focus going back to the control that
opened it when it closes. Left to others:

| Left out | Owner |
| --- | --- |
| Escape, Back, and the screen readers' dismiss commands, and a barrier that cannot be dismissed ([FL-480](../flutter-limitations.md#fl-480)) | [I08 Dismiss and escape](I08-dismiss-and-escape.md); asserted here for the examples, not derived again |
| Where focus goes in general when something opens or closes, and `requestFocus: false` as a focus defect | [I03 Focus management](I03-focus-management.md) |
| Alert and confirmation dialogs: the `alertdialog` role, which button has focus first, `CupertinoAlertDialog` ([FL-440](../flutter-limitations.md#fl-440)) | C09 Alert and confirmation dialog |
| Bottom sheets, popovers, menus, tooltips, snack bars | C10 to C14 |
| Headings in general | [S05 Headings](S05-headings.md) (R5 there, dialog titles, is met here) |
| Screen titles and route names in general | [S06 Screen and page titles](S06-screen-titles.md) |

## 1. Rule

A dialog that keeps the user in it until it is closed is exposed as a
dialog, named by its title, with the title as a heading. When it opens,
keyboard focus moves into it; while it is open, Tab and Shift+Tab stay in
it and the screen behind it cannot be reached, by the keyboard or by a
screen reader; Escape and the platform's way back close it; when it
closes, focus goes back to the control that opened it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Limitation ([FL-484](../flutter-limitations.md#fl-484)) |

The good example uses `showDialog` with a Material `Dialog`, and gives the
dialog its title as its name with `Semantics(namesRoute: true, label:)` on
the dialog: no parameter of a Material dialog names it on the web
([FL-700](../flutter-limitations.md#fl-700)), and `namesRoute` is the
documented property for a route's name, which S06 uses the same way. Its
title is made a heading and its message kept a node of its own with
`Semantics(headingLevel:)` and `Semantics(container:)`
([FL-701](../flutter-limitations.md#fl-701)). None of this is built: it is
documented properties, filled where the widget falls short, as S05 and S06
do (section 5, custom solutions).

On the web C08 is a limitation, as I08 is, because of
[FL-484](../flutter-limitations.md#fl-484): R6 needs Escape to close the
dialog, and while a tooltip still counts as open Flutter takes Escape for
the tooltip before the app's default Escape shortcut reaches the dialog.
Measured for C08 in a probe (`docs/evidence/probes/c08/web_hover.txt`,
`good-material`, Flutter seeing Linux, 10 runs each): with the mouse
resting on the example screen's Back for a second, the dialog opened from
the keyboard and Escape sent as soon as it was shown (75 to 97 ms after
Enter), the first Escape left the dialog open in 20 of 20; with the mouse
at the bottom of the page it closed it in 10 of 10. The keyboard is not
trapped: a second Escape about two seconds later closed it in 10 of 10,
and Tab to Cancel and Enter closed it in 10 of 10, so no failure of 2.1.2
is claimed. No workaround is built into the example (a local `Shortcuts`
round the dialog would be a custom solution, as FL-484 says). The tests
move the mouse off the app bar before they open a dialog, as I08's do, so
that this does not decide them (section 6).

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web; on iOS Escape is sent as Command+period, on iOS 27 and later (I08).
Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in Chromium
(its spec is written; the recording is the principal's).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The dialog is a component with a role and a name: on the web the `dialog` role and its accessible name; on Android its pane title, which TalkBack reads when it opens; on iOS the dialog's element. `bad-unnamed` has the role and no name; `bad-overlay` has neither |
| [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order) | Focus moves into the dialog when it opens, stays in it, and goes back to Share trip when it closes. `bad-focus-left-behind` and `bad-overlay` leave keyboard focus behind the dialog, and Tab reaches Edit trip, which the dialog covers (F85) |
| [2.1.2 No Keyboard Trap](https://www.w3.org/TR/WCAG22/#no-keyboard-trap) | Tab stays in the dialog, so a key must close it: Escape (I08) |

Not failed by the examples: 1.3.1 for the title as a heading is S05's
(R5 there), and every example has its title as a heading.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The dialog has the dialog role, and is modal (`aria-modal="true"` on the web) | [APG: Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) (role `dialog`, `aria-modal`), [MDN: dialog role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/dialog_role), [HTML: the dialog element](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) |
| R2 | The dialog has an accessible name, its visible title | APG: Dialog (Modal) (`aria-labelledby` the title, or `aria-label`), MDN: dialog role ("must be labeled") |
| R3 | The dialog's title is a heading | [S05](S05-headings.md) R5 (Android Compose and View: titles of dialogs are headings) |
| R4 | When the dialog opens, focus moves to an element in it | APG: Dialog (Modal) (keyboard interaction), MDN: dialog role (focus management) |
| R5 | While it is open, Tab and Shift+Tab stay in it, and the content behind it cannot be reached, by the keyboard or by assistive technology | APG: Dialog (Modal) ("users cannot interact with content outside an active dialog window"; Tab wraps), [iOS: `accessibilityViewIsModal`](https://developer.apple.com/documentation/objectivec/nsobject-swift.class/accessibilityviewismodal), HTML: the dialog element (`showModal()` makes the rest of the document inert) |
| R6 | Escape closes it | APG: Dialog (Modal); I08 R1 |
| R7 | When it closes, focus goes back to the element that opened it | APG: Dialog (Modal) (keyboard interaction, "When a dialog closes"), HTML: the dialog element (focus is restored on close) |

The reference repositories have no document for a modal dialog; the iOS
reference's escape action is I08's source.

Flutter references for the mechanisms used:

- [`showDialog`](https://api.flutter.dev/flutter/material/showDialog.html) (`DialogRoute`, `traversalEdgeBehavior`, `requestFocus`, `barrierDismissible`), [`Dialog`](https://api.flutter.dev/flutter/material/Dialog-class.html) (`semanticsRole`, default `SemanticsRole.dialog`)
- [`SemanticsProperties.namesRoute`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html), `Semantics.headingLevel`, `Semantics.container`
- [`OverlayEntry`](https://api.flutter.dev/flutter/widgets/OverlayEntry-class.html) and [`ModalBarrier`](https://api.flutter.dev/flutter/widgets/ModalBarrier-class.html), for `bad-overlay`

## 5. Examples

Every example is the same screen: a trip, Ridge loop, with a button,
Share trip, that opens a dialog over the screen; a second button, Edit
trip, that stands for the rest of the screen behind the dialog; a count of
the times the dialog has been closed ("Closed: 0"); and a line that lists
the buttons pressed ("Pressed: none"), so that a test can tell which
button a key reached, Edit trip behind the dialog included. The dialog's
title, "Share Ridge loop", is a level-2 heading, its message ("Anyone with
the link can see the route and the campsites.") a node of its own, which
scrolls when large text makes the dialog taller than the screen, and it
has two buttons, Cancel and Copy link, that close it. The examples differ
only in what makes the dialog a modal dialog.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A Material dialog named by its title | `showDialog` with a `Dialog`: the route takes the screen behind it out of the semantics tree (its barrier), puts keyboard focus in the dialog and keeps Tab there (`TraversalEdgeBehavior.closedLoop`), closes on Escape (its barrier can be dismissed) and on Back, and gives focus back to Share trip when it closes; `Dialog` gives its node the dialog role; `Semantics(namesRoute: true, label:)` on the dialog names it by its title | R1 to R7 |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unnamed` | `good-material` without the name: the dialog's node has the dialog role and no name. On the web Chromium's tree has a `dialog` with an empty name, and nothing describes it; on Android the route has no pane title; on iOS no element is the dialog's, and VoiceOver goes to the title as it does in `good-material`: iOS has no dialog role to name, so the defect is not heard there | R2 | 4.1.2 (web, Android) |
| `bad-focus-left-behind` | `good-material` shown with `requestFocus: false`. Keyboard focus stays on Share trip, behind the dialog: on Android and iOS the first Tab goes to Edit trip, behind the dialog, and Space presses it; Escape does nothing. On the web the engine puts DOM focus on the dialog's title, but Flutter's focus stays behind: Escape does nothing, and the first Tab moves Flutter's focus to Edit trip, which has no element, so DOM focus does not move. I03 has the same example for where focus goes; here it shows the screen behind reachable | R4, R5 | 2.4.3 (F85) |
| `bad-overlay` | The same dialog drawn in an `OverlayEntry` over a `ModalBarrier` that cannot be dismissed (one that could would pop the screen under it on a tap, with no route of its own to pop), no route. The barrier takes the screen behind out of the semantics tree, but nothing else a route does is there: keyboard focus stays on Share trip, Tab goes to Edit trip behind the dialog and Space presses it, Escape does nothing, and there is no dialog role and no name. When Cancel closes it, nothing sends TalkBack back to Share trip (its focus went to the app bar's Back). On the web DOM focus is on no element when it opens, and Tab leaves the dialog's buttons for the controls behind it, which have no element | R1, R2, R4, R5, R6 | 2.4.3 (F85), 4.1.2 |

Not built:

- **A Cupertino dialog.** Cupertino's only dialog is an alert:
  `showCupertinoDialog` with a `CupertinoAlertDialog`, whose node has the
  `alertDialog` role and is named "Alert" on every platform, whose actions
  take no keyboard focus ([FL-440](../flutter-limitations.md#fl-440)), and
  whose barrier cannot be dismissed by default
  ([FL-480](../flutter-limitations.md#fl-480)). Measured here (section 7)
  and handed to C09.
- **A widgets-layer dialog.** `showGeneralDialog` has no
  `traversalEdgeBehavior` parameter, and on the web Tab leaves its dialog
  for the browser ([FL-703](../flutter-limitations.md#fl-703));
  `RawDialogRoute` has the parameter and kept Tab in. Content shown in one
  has no dialog role unless the app gives it one. Material's `showDialog`
  is that route with the parameter set; `bad-overlay` is the widgets-layer
  example of what a route gives.
- **`AlertDialog` and `SimpleDialog`.** Their title is no heading, and on
  the web neither is named by its documented parameters: `semanticLabel`
  names an element inside the dialog, not the dialog (FL-700). They are
  alert and choice dialogs, C09's; measured in the probe (section 7).
- **`Dialog.fullscreen`.** In the probe Escape did not close it in the
  widget test (fixture `d14`); not investigated.

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or by
what Space does there (iOS, where XCUITest cannot see focus; and on Android
for a control behind the dialog, which has no node while the dialog is
open): the line "Pressed: ..." says which button Space pressed. Each check
that a key does nothing sends it alone, reads the dialog and the stop again
a second later, and closes the dialog in the same launch with Cancel. The
dialog is identified by its two buttons, the example's screen by its count.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, with and without the dialog shown. Every example: 200% text at 320 by 640 with the dialog shown; Share trip and Edit trip are buttons, the count is 0; the dialog's buttons, message, and its title, a level-2 heading (as Android and as iOS); while it is shown, no part of the screen behind is in the semantics tree, and all of it is back once it closes. Role and name, as Android and as iOS: in `good-material` one node has the dialog role, named by the title, which names the route; in `bad-unnamed` the dialog's node has no name and nothing names the route; in `bad-overlay` no node has a dialog role or names a route. Keyboard, as Android and as iOS: in `good-material` and `bad-unnamed` Enter on Share trip leaves focus on the dialog's route, Tab and Shift+Tab go round Cancel and Copy link, Escape closes it with focus back on Share trip, and so does Enter on Cancel; in `bad-focus-left-behind` and `bad-overlay` focus stays on the screen's route, Tab goes to Edit trip, Escape is not handled and a second later the dialog is still shown and focus on Edit trip, Space presses Edit trip, and a tap on Cancel closes it. `handlePopRoute`, as Back and VoiceOver's escape gesture send it: closes the dialog in the three route examples; in `bad-overlay` the screen leaves. The SDK on its own: a `Dialog` with plain text has it merged into its node (FL-701); `AlertDialog` names its route on a node inside the dialog's, "Alert" or its `semanticLabel`, and `Dialog` names none (FL-700) |
| L3 web | With `navigator.platform` as a Mac and as Linux: Chromium's tree has one `dialog`, modal, named "Share Ridge loop" with no description, in `good-material` and `bad-focus-left-behind`; one with an empty name in `bad-unnamed`; none in `bad-overlay`; in every example the level-2 heading, the message, Cancel and Copy link, and neither Share trip nor Edit trip, which come back when the dialog closes. Keyboard: in `good-material` and `bad-unnamed` Enter puts DOM focus on the title, Tab and Shift+Tab go round Cancel and Copy link, Escape closes the dialog with DOM focus on Share trip, and so do Enter on Cancel and a click on it; in `bad-focus-left-behind` and `bad-overlay` Escape at once leaves the dialog shown a second later, and the first stop and the Tabs after it are asserted as section 5 says |
| L3 Android | Share trip, Edit trip, Cancel and Copy link by class and name; the title a heading, the message; nothing of the screen behind in the read that holds the dialog; the pane title of the app's root view in that read: "Share Ridge loop" in `good-material` and `bad-focus-left-behind`, blank in `bad-unnamed`, and in `bad-overlay` the screen's own, as before the dialog opened. Keyboard as in the widget tests, with stops behind the dialog named by Space and the line; Back and the global Back action close the three route dialogs |
| L3 iOS | The same parts by type and label, and nothing of the screen behind while the dialog is shown; the dialog's own element and its label (section 7); stops named by Space: in `good-material` and `bad-unnamed` Enter leaves focus where Space presses nothing, and Tab and Shift+Tab go round Cancel and Copy link; in the two bad examples the first Tab reaches Edit trip. Escape (Command+period, iOS 27 and later) closes the dialog in `good-material` and `bad-unnamed`, with Space then opening it again from Share trip; in the other two it does nothing at once, and Tab and Space then press Edit trip |
| L4 TalkBack | Each row as whole utterances, in order (`==` in `tool/talkback.py`), so that the pane title, the route's name, is told apart from the title read as a heading: Share trip; what TalkBack says as the dialog opens, the pane title "Share Ridge loop" alone and then the message in `good-material` and `bad-focus-left-behind`, a pane title of one space and then "Share Ridge loop, Heading" in `bad-unnamed`, and only "Share Ridge loop, Heading" in `bad-overlay`; the title (with "Heading"), the message, Cancel and Copy link; TalkBack's Back gesture closes the route dialogs and TalkBack's focus is on Share trip for the last two seconds of the window; `bad-overlay`, closed with Cancel, leaves TalkBack's focus steady somewhere else |
| L4 VoiceOver iOS | VoiceOver's cursor on Share trip, a double tap, what VoiceOver says, then each element forward until a repeat: Cancel and Copy link, and never Share trip or Edit trip |
| L4 VoiceOver web | VoiceOver's own activation on Share trip opens the dialog and VoiceOver speaks. Judged phrase by phrase in `web_tests/vo/c08_vo_walks.js`, tested on made-up phrases in the web spec: the dialog's announcement, the phrases said as it opens before any move, has at least one phrase from inside the dialog, and, with the title's heading reading taken out, a phrase naming the dialog in `good-material` and `bad-focus-left-behind`, and every name read, everything before "dialog", equal to the title; a dialog announced and named, by any name, in no phrase in `bad-unnamed`; and no dialog announced in `bad-overlay`. VoiceOver's two forms, Observed in the first recording (Chromium, 2026-12-09; not checked against a plain HTML `dialog`, which needs VoiceOver): a named dialog is "<name> dialog with <n> items" (`good-material` and `bad-focus-left-behind`: "Share Ridge loop dialog with 4 items heading level 2 Share Ridge loop"), and a dialog with no name is a summary of its contents, "<first item> and <n> more items dialog" (`bad-unnamed`: "Share Ridge loop and 3 more items dialog heading level 2 Share Ridge loop", where "Share Ridge loop" is the first item, not a name); `bad-overlay` opened with a group of the dialog's texts, "Share Ridge loop Cancel Copy link", then VoiceOver's hint "You are currently on a group, inside of web content", so a phrase made of the dialog's own texts alone counts as coming from inside it. VoiceOver's own hints, read after a pause ("You are currently on ...", "To ... press Control-Option-..."), are not the element's speech and are left out of the name judgement and of what comes from inside the dialog. Observed in the second recording (Chromium, 2026-12-09), not judged: the hint said "inside of a dialog" in `good-material` and `bad-focus-left-behind`, and "inside of web content" in `bad-unnamed`, whose dialog has no name. `bad-overlay` has no dialog role, and VoiceOver offers its contents as a group, which VO-Right passed over whole ("Share Ridge loop and 3 more items group"), so the message was never reached; its hint says to interact with the group to reach its items, and the walk does that (VO-Shift-Down) before its moves, as a VoiceOver user told so would. A group where a dialog should be is part of its defect (no dialog role); interacting lets the walk still require every part of it and nothing behind it, which a check of the group's summary alone would not; the six moves forward say something, and with the opening read the title as a heading, the message, Cancel and Copy link; nothing of the screen behind (its Back button, its title, the good or bad line, the defect, the "Example" heading, and the example's own texts, Share trip and Edit trip among them; `SCREEN` in the judge, checked against the screen's tree in the web spec) is read in any example, `bad-focus-left-behind` included, since the screen is out of the page's tree there too and its defect is Flutter's keyboard focus, not VoiceOver's cursor; Escape closes `good-material` and `bad-unnamed` with DOM focus on Share trip, and leaves the other two shown, where VoiceOver's activation on Cancel then closes them |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c08](../evidence/probes/c08/README.md), with the raw
output of each platform: 25 dialogs (`d1` to `d25`) built every way the
SDK offers, measured in widget tests as Android and as iOS, in Chromium
with `navigator.platform` as a Mac and as Linux, on the Android emulator
with and without TalkBack, and on the iOS simulator with and without
VoiceOver.

### The name, and the role

- **The web names no Material dialog**
  ([FL-700](../flutter-limitations.md#fl-700)). `Dialog` gives its node the
  dialog role and nothing names it: Chromium's tree had `dialog ""` for
  every `Dialog` built from its parameters (`d3`, `d4`, `d14`, `d17`).
  `AlertDialog` and `SimpleDialog` name their route on a node of their
  own inside the dialog's ("Alert" or "Dialog" on Android, Fuchsia, Linux
  and Windows, their `semanticLabel` when it is given), and the web
  engine gives that node's label to an element with no role inside the
  dialog: `alertdialog ""` or `dialog ""` every time, with the title as
  the description where the route was not named (`d1`, `d2`, `d5`, `d6`,
  `d16`, `d18`, `d19`, `d22`). `CupertinoAlertDialog` is named "Alert"
  (`d11`, `d12`, `d15`).
- **What names it.** `Semantics(namesRoute: true, label:)` straight round
  the dialog: the dialog's own node then names the route, and Chromium
  had `dialog "Title"` (`d20`, `d21`, `d23`, `d24`). The title with
  `namesRoute` instead (`d25`) names the route on Android and iOS, but on
  the web becomes the dialog's description, with no name.
- **One `Semantics`, not two.** In the build, the identifier the tests
  find the dialog by was first put in a `Semantics` of its own between
  the naming `Semantics` and the `Dialog`. The widget test then found two
  nodes, the name on one and the dialog role on the other, and the
  dialog unnamed: two explicit `Semantics` above a node with a role are
  not merged (`SemanticsConfiguration.isCompatibleWith`). The example
  puts the identifier, `namesRoute` and the label in one `Semantics`.
- **The text** ([FL-701](../flutter-limitations.md#fl-701)). A `Dialog`
  whose title and message are plain `Text` has them merged into its own
  node: one element "Title Message" on iOS (`d3`, `ios.txt`), and on the
  web no element at all, since the dialog element takes no label from
  its own node. With a name given round such a dialog, the name and the
  text become one label (`d8`). `Semantics(container: true)` round each
  piece keeps them apart, and `headingLevel: 2` makes the title a heading
  (S05 R5); neither `AlertDialog`'s nor `SimpleDialog`'s title is a
  heading by default.
- **iOS has no dialog role.** VoiceOver said nothing like "dialog" for
  any fixture (`ios.txt`, `testVoiceOver`). When a dialog opened from a
  double tap, VoiceOver went to its first element by itself and read it:
  the title, or, where the dialog's own node has a label, that label.
  With the name given round the dialog that is the title twice, "d20
  Title" as the dialog's element, then "d20 Title, Heading" one move on
  (`d20`, `d21`, `d23`, `d24`); with the title naming the route, once
  (`d25`). `good-material` names the dialog round it, for the web, and
  so is read twice on iOS (FL-700). What iOS asks of a modal view,
  `accessibilityViewIsModal`, is that the elements behind it are out of
  reach, which they are (below).
- **Android has no dialog role either; it has the pane title.** Flutter
  gives the name of the route on top to the app's root view as its pane
  title (`android-tree.txt`), and TalkBack reads a new pane title when
  the window changes: as a dialog opened from a double tap it said the
  route's name first, "Alert" for `AlertDialog`, "Dialog" for
  `SimpleDialog`, the label where one was given, and then the dialog's
  first element (`android-talkback.md`). A route with no name has a
  pane title of a single space, and TalkBack said nothing for it before
  the content (`d3`, `d9`); the overlay (`d13`) left the screen's own
  pane title. With the name given round the dialog, the dialog's node is,
  as on iOS, a node of its own with the title as its description,
  covering the dialog, which TalkBack can move to as well as to the
  heading (`d20`, `d23`).

### The screen behind

Every dialog route's barrier took the screen behind out of the semantics
tree, on every platform: the probe's "Behind" button was in no tree while
a route was open (`flutter_test.txt`, `web.txt`, `ios.txt`,
`android-tree.txt`). So did the `ModalBarrier` in the `OverlayEntry`
(`d13`), which is why `bad-overlay`'s defects are the keyboard and the
role, not what a screen reader can reach.

### Focus and Tab

- `showDialog` put keyboard focus on the dialog's route and Tab went round
  its controls, on every platform (`d1` to `d8`, `d14` to `d25`, except
  the Cupertino alerts, whose actions take no focus); so did
  `RawDialogRoute` with `traversalEdgeBehavior: closedLoop` (`d10`).
  `showGeneralDialog` (`d9`) did on Android and iOS, and on the web let
  Tab out to the browser ([FL-703](../flutter-limitations.md#fl-703)).
- With `requestFocus: false` (`d18`) and in the overlay (`d13`), keyboard
  focus stayed on the screen behind, and Tab went on through the controls
  behind the dialog, which have no node while it is open: on the iOS
  simulator six Tabs went to "Behind", then the probe's own buttons.
- On the web the engine also moves the browser's focus when a route
  opens: to the first node in the route that can take it as a route's
  default, a heading or text. With the dialog's title and message both
  in a `SingleChildScrollView`, DOM focus stayed on `flutter-view`
  ([FL-702](../flutter-limitations.md#fl-702),
  `web_default_focus.txt`); with only the message in it, as `AlertDialog`
  lays it out, DOM focus went to the title. `good-material` scrolls only
  the message: with no scroll view at all its dialog overflowed by 352
  pixels at 200% text on a 320 by 640 screen. The same engine step put
  DOM focus on the title in `bad-focus-left-behind`, while Flutter's
  focus stayed behind; the web tests show both.
- Focus came back to the button that opened the dialog when it closed by
  Escape, by Enter on Cancel, and by a click on Cancel (`web.txt`, and
  the examples' tests on every layer).
- On the iOS simulator Return typed from XCUITest as `\r` did not press
  the focused button (`ios.txt`, every "Return" row); the tests send
  `\n`, as I08's do.

### Escape

As I08 measured: every dialog route whose barrier can be dismissed closed
on Escape, on the iOS simulator as Command+period too; `barrierDismissible:
false` (`d16`) did not, nor `showCupertinoDialog`'s defaults (`d11`, and
`d15` on iOS), and neither did the overlay (`d13`) or a route that never
had focus (`d18`). `Dialog.fullscreen` (`d14`) did not close on Escape in
the widget test or on the iOS simulator, with focus in it; not
investigated, and handed to I08.

### Cupertino

`CupertinoAlertDialog` is an alert: role `alertDialog`, named "Alert" on
every platform. Its actions took no keyboard focus anywhere, and on the
iOS simulator with `showCupertinoDialog`'s defaults no key closed it
(`d11`; and `d15`, `showAdaptiveDialog` on iOS): the keyboard trap that
[FL-440](../flutter-limitations.md#fl-440) described from the source, now
measured. Not built here; handed to C09.

## 8. What is handed on

- **C09 Alert and confirmation dialog**: `AlertDialog` (role
  `alertDialog`; named "Alert" on Android, Fuchsia, Linux and Windows
  unless `semanticLabel` is given, and on the web by neither; its title no
  heading) and `CupertinoAlertDialog` (named "Alert" everywhere; actions
  out of the keyboard's reach, FL-440), measured in the probe (fixtures
  `d1`, `d5`, `d6`, `d11`, `d12`, `d15`, `d16`, `d22` to `d24`); which
  control has focus first.
- **I08 Dismiss and escape**: `Dialog.fullscreen`, which Escape did not
  close in the widget test (`d14`); not investigated.
- **The owner**: whether to adopt the local `Shortcuts` FL-484 measured
  in I08, which would make the web status applies; C08's web status
  follows I08's until then (section 2).

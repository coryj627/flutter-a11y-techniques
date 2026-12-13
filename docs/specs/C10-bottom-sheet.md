# Spec: C10 Bottom sheet

Status: Draft 1 (2026-12-09), written with the build. Built in wave 7,
dialogs and overlays ([plan](../plan.md)). Flutter pin: 3.47.5.

This spec covers a modal sheet drawn up from the bottom of the screen:
its role and its name, its title as a heading, focus going into it and
staying in it, the screen behind it out of reach while it is open, for
the keyboard and for screen readers, the ways to close it (Escape, Back,
the scrim, the drag handle, a screen reader's dismiss action), and focus
going back to the control that opened it. Left to others:

| Left out | Owner |
| --- | --- |
| Escape, Back and the screen readers' dismiss commands in general, and a barrier that cannot be dismissed ([FL-480](../flutter-limitations.md#fl-480)) | [I08 Dismiss and escape](I08-dismiss-and-escape.md); asserted here for the examples, not derived again |
| Where focus goes in general when something opens or closes | [I03 Focus management](I03-focus-management.md) |
| A modal dialog in the middle of the screen | [C08 Modal dialog](C08-modal-dialog.md), whose test design C10 copies |
| An action sheet as a confirmation, `CupertinoActionSheet` | C09 Alert and confirmation dialog |
| Headings in general | [S05 Headings](S05-headings.md) (R5 there, dialog titles, is met here) |

## 1. Rule

A modal bottom sheet is exposed as a dialog, named by its title, with the
title as a heading. When it opens, focus moves into it; while it is open
the screen behind it cannot be reached, by the keyboard or by a screen
reader, and Tab and Shift+Tab stay in it; Escape, the platform's way back,
a tap on the scrim and a screen reader's dismiss action close it; its drag
handle, where it has one, is a button that closes it; when it closes,
focus goes back to the control that opened it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: no bottom sheet gives itself a dialog role or a name from its title; `showModalBottomSheet`'s route is named "Dialog", which TalkBack says as the pane title, and `showCupertinoModalPopup` scopes no route ([FL-740](../flutter-limitations.md#fl-740)) | Limitation: no bottom sheet gives itself a dialog role or a name from its title; the Material sheet's route has no name, and the Cupertino popup scopes no route ([FL-740](../flutter-limitations.md#fl-740)); iOS has no dialog role | Limitation: no bottom sheet is a dialog or is named by its title ([FL-740](../flutter-limitations.md#fl-740)); the browser's focus is not moved into it ([FL-741](../flutter-limitations.md#fl-741)); a tooltip still counted as open can take Escape first ([FL-484](../flutter-limitations.md#fl-484)) |

The good examples use `showModalBottomSheet` with its drag handle and
`showCupertinoModalPopup`. Through their own documented parameters the
sheets' routes make them modal: they take the screen behind out of the
semantics tree, put keyboard focus in the sheet and keep Tab in it, close
on Escape, Back and a tap on the barrier, and give focus back to the
control that opened them (R4 for the keyboard, R5, R6, R7). What they
leave unmet, on every platform, is the sheet's role and name (R1, R2),
and on the web the move of the browser's focus into it (R4 for a screen
reader). Both examples fill that by hand, with one `Semantics` round the
sheet's content: `role: SemanticsRole.dialog`, `scopesRoute`,
`explicitChildNodes`, `namesRoute` and the title as its `label`, after
the `Semantics` that `AlertDialog` puts round its own content, with the
role added. So both good examples are custom solutions (section 5), and
a hand-built fill does not make a platform apply. Each platform is a
limitation:

- R1 and R2, on every platform: no sheet gives itself a dialog role or a
  name from its title (FL-740). `showModalBottomSheet`'s route is named
  with the localized "Dialog" on Android, Fuchsia, Linux and Windows, and
  with nothing on iOS and macOS; `showCupertinoModalPopup` adds no route
  node at all. With the fill, the route's name is the title on Android,
  which TalkBack says as the sheet opens (measured in the widget tests,
  the Android test, and TalkBack on Android 17); on iOS the route is
  named by the title in the widget tests and XCUITest sees an element
  labelled by it (iOS 27.2 simulator), but iOS has no dialog role and
  VoiceOver reads no name as the sheet opens: it goes to the sheet's
  first element, the drag handle or the title, with or without the fill;
  on the web Chromium's tree has a modal `dialog` named by the title
  (measured in Chromium, as a Mac and as Linux).
- R4, on the web: the browser's focus, which a screen reader follows,
  stays on `flutter-view` when a sheet opens (FL-741). With the fill it
  went to the title (measured in Chromium). On Android and iOS TalkBack
  and VoiceOver go into the sheet by themselves.
- R6, on the web: while a tooltip still counts as open, Flutter takes
  Escape for the tooltip before the app's default Escape shortcut reaches
  the sheet ([FL-484](../flutter-limitations.md#fl-484)), as in C08 and
  I08. Not measured again here; C08 measured it for its dialog, which is
  closed by the same shortcut (the first Escape after opening from the
  keyboard, with the mouse resting on the example screen's Back, left the
  dialog open in 20 of 20 runs). The keyboard is not trapped: a second
  Escape, or Tab to a button of the sheet and Enter, closes it. No
  workaround is built into the examples; the tests move the mouse off the
  app bar before they open a sheet from the keyboard, so that this does
  not decide them.

`good-cupertino` also has an `Actions` round each `CupertinoButton`, so
that Enter presses it on the web
([FL-002](../flutter-limitations.md#fl-002)).

Also on the web, Tab leaves the sheet for the browser between rounds of
its buttons ([FL-703](../flutter-limitations.md#fl-703), measured again
here): the screen behind is never reached, and a plain HTML `dialog`
opened with `showModal()` let Tab out to the browser the same way in
Chromium, so this is not counted as a failure of R5; Flutter adds one
stop on `flutter-view`, an element with no role and no name.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web; on iOS Escape is sent as Command+period, on iOS 27 and later (I08).
Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium (its spec is written; the recording is the principal's).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The sheet is a component with a role and a name: on the web the `dialog` role, modal, and its title as its name; on Android its title as the pane title, which TalkBack reads as it opens. `bad-unnamed` has neither (FL-740); `bad-persistent` has neither and is not modal |
| [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order) | Focus moves into the sheet when it opens, stays in it, and goes back to Change order when it closes. `bad-unnamed` leaves the browser's focus outside the sheet on the web (FL-741); `bad-persistent` leaves keyboard focus on the screen, and Tab reaches Filter beside the sheet |
| [2.1.2 No Keyboard Trap](https://www.w3.org/TR/WCAG22/#no-keyboard-trap) | Tab stays in a modal sheet, so a standard key must close it: Escape (I08). `bad-not-dismissible` does not close on Escape; its buttons, which Tab reaches, still close it, so it is not a trap, and no example fails 2.1.2 |

Not failed by the examples: 1.3.1 for the title as a heading is S05's
(R5 there), and every example has its title as a heading. The drag
handle's size (2.5.8) is met in every Material example: 48 by 48.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | A modal sheet has the dialog role, and is modal (`aria-modal="true"` on the web) | [APG: Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [HTML: the dialog element](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) |
| R2 | It has an accessible name, its visible title; on Android, a pane title equal to the visible title | APG: Dialog (Modal); [Android Compose: ModalBottomSheet layouts](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/ModalBottomSheetLayouts.md) (a semantic pane title equal to the visible title) |
| R3 | Its title is a heading | [iOS: Sheets](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Sheets.md); Android Compose: ModalBottomSheet layouts; [S05](S05-headings.md) R5 |
| R4 | When it opens, focus moves into it: the screen reader's and the keyboard's | iOS: Sheets (VoiceOver focus moves to the sheet); Android Compose: ModalBottomSheet layouts (keyboard focus onto the sheet's contents); APG: Dialog (Modal) |
| R5 | While it is open, the content behind it cannot be reached, by the keyboard or by assistive technology, and Tab stays in it | APG: Dialog (Modal); HTML: the dialog element (`showModal()` makes the rest of the document inert) |
| R6 | Escape closes it, and so do the platform's way back and a screen reader's dismiss action | Android Compose: ModalBottomSheet layouts (Esc closes the sheet); APG: Dialog (Modal); I08 R1 |
| R7 | When it closes, focus goes back to the control that opened it | iOS: Sheets (VoiceOver focus back to the trigger); APG: Dialog (Modal) |
| R8 | A drag handle is a button named for what it does, and at least 24 by 24 | Android Compose: ModalBottomSheet layouts (the drag handle's content description); WCAG 2.5.8 Target Size (Minimum) |

Flutter references for the mechanisms used:

- [`showModalBottomSheet`](https://api.flutter.dev/flutter/material/showModalBottomSheet.html) (`showDragHandle`, `isDismissible`, `barrierLabel`, `requestFocus`), [`showBottomSheet`](https://api.flutter.dev/flutter/material/showBottomSheet.html), for `bad-persistent`
- [`showCupertinoModalPopup`](https://api.flutter.dev/flutter/cupertino/showCupertinoModalPopup.html), `CupertinoPopupSurface`
- [`SemanticsProperties.scopesRoute`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/scopesRoute.html), `namesRoute`, `role` (`SemanticsRole.dialog`), `headingLevel`

## 5. Examples

Every example is the same screen: a list of trails, "Ridge camp trails",
sorted by distance or by length, with a line that says the order
("Sorted by distance"); a button, Change order, that opens a sheet where
the order is chosen; a second button, Filter, that stands for the rest of
the screen behind the sheet; a count of the times the sheet has been
closed ("Closed: 0"); and a line that lists the buttons pressed
("Pressed: none"), so that a test can tell which button a key reached,
Filter behind the sheet included. The sheet's title, "Sort trails", is a
level-2 heading; its two buttons, By distance and By length, sort the
trails, which the line on the screen then says, and close the sheet. They
scroll when large text makes the sheet taller than its room; the title
stays outside the scroll view (FL-702). The examples differ only in what
makes the sheet a modal dialog.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A Material bottom sheet named by its title | `showModalBottomSheet(showDragHandle: true)`: the route takes the screen behind it out of the semantics tree (its barrier), puts keyboard focus in the sheet, closes on Escape, Back, a tap on the scrim and the scrim's dismiss action, and gives focus back to Change order; the drag handle is a button, "Dismiss", 48 by 48, whose tap closes the sheet. One `Semantics(role: SemanticsRole.dialog, scopesRoute: true, explicitChildNodes: true, namesRoute: true, label:)` round the content gives it the dialog role and its title as its name, and moves the browser's focus into it on the web | R1 to R8 |
| `good-cupertino` | Cupertino | A Cupertino popup named by its title | `showCupertinoModalPopup` with a `CupertinoPopupSurface`: the route makes it modal, as the Material sheet's does, and closes it on Escape, Back and a tap on its barrier; the same `Semantics` round its content. Its buttons are `CupertinoButton`s with an `Actions` for Enter on the web ([FL-002](../flutter-limitations.md#fl-002)) and a focus colour that meets 3:1 ([FL-431](../flutter-limitations.md#fl-431)). It has no drag handle | R1 to R7 |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unnamed` | `good-material` without the `Semantics` round its content: the sheet as `showModalBottomSheet` gives it. On the web Chromium's tree has no dialog, and the browser's focus stays on `flutter-view` as it opens; on Android the pane title, which TalkBack reads as it opens, is "Dialog"; on iOS no element is the sheet's, and VoiceOver goes to the drag handle as it does in `good-material`: iOS has no dialog role, so the defect is not heard there | R1, R2, R4 | 4.1.2 (web, Android), 2.4.3 (web) |
| `bad-not-dismissible` | `good-material` shown with `isDismissible: false`. Escape does nothing, a tap on the scrim does nothing, and no node has a dismiss action. The drag handle, Back, and the two buttons still close it | R6 | none: the buttons close it (2.1.2 is met) |
| `bad-persistent` | The same choice in a persistent sheet, `showBottomSheet`, which is not modal: no barrier, no route of its own, no focus. Keyboard focus stays on Change order and Tab goes on to Filter; the screen behind stays in the semantics tree beside the sheet; Escape does nothing (Back does: the sheet is a local history entry of the screen); no dialog role and no name | R1, R2, R4, R5, R6 | 4.1.2, 2.4.3 |

Not built:

- **`showCupertinoSheet`.** Its route, `CupertinoSheetRoute`, cannot be
  dismissed by its barrier, so Escape did nothing in the widget test and
  on the iOS simulator (fixture `s14`; FL-480); its `showDragHandle`
  parameter is not passed on to the route unless `useNestedNavigation`
  is set (framework source read), and its drag handle, where there is
  one, is drawn with no semantics. It has no route semantics, as the
  popup (FL-740). Its keyboard exit would be a button of the app's own.
- **`CupertinoActionSheet`.** An action sheet is a choice that confirms
  or cancels, C09's; and its actions answer Enter on the web only with
  an `Actions` (FL-002, as I03 found). The Cupertino content sheet here
  is `showCupertinoModalPopup` with a `CupertinoPopupSurface`.
- **`requestFocus: false`.** Focus stays behind the sheet (fixture `s9`):
  the same defect as C08's dialog that leaves focus behind it, which
  shows it.

### Custom solutions

**Custom solution: not vetted by a real-world example.** `good-material`
and `good-cupertino` are custom solutions. They are tested here in
isolation, with screen-reader transcripts, but have not been built into a
real app and tested in a user journey. Do not treat them as vetted
techniques.

The table is this technique's part of the register of custom solutions,
[custom-solutions.md](../custom-solutions.md).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | One `Semantics` round the sheet's content, `role: SemanticsRole.dialog` with `scopesRoute`, `explicitChildNodes`, `namesRoute` and the title as its `label`, after the `Semantics` that `AlertDialog` puts round its own content, with the role added | `showModalBottomSheet` | The sheet has no dialog role and is named "Dialog" or nothing, not by its title ([FL-740](../flutter-limitations.md#fl-740)), and on the web the browser's focus is not moved into it ([FL-741](../flutter-limitations.md#fl-741)) | R1, R2, R3, R4: APG Dialog (Modal), HTML `dialog`, iOS Sheets, Android Compose ModalBottomSheet layouts, 4.1.2, 2.4.3 | custom |
| `good-cupertino` | The `Semantics` of `good-material` round the popup's content, and an `Actions` for `ButtonActivateIntent` round each `CupertinoButton`, so that Enter works on the web | `showCupertinoModalPopup` | The popup scopes no route, has no dialog role and no name ([FL-740](../flutter-limitations.md#fl-740)), and on the web the browser's focus is not moved into it ([FL-741](../flutter-limitations.md#fl-741)); Enter on the web ([FL-002](../flutter-limitations.md#fl-002)) | R1, R2, R3, R4: APG Dialog (Modal), HTML `dialog`, iOS Sheets, APG Button, 4.1.2, 2.4.3 | custom |

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or by
what Space does there (iOS, where XCUITest cannot see focus; and on
Android for a control behind a modal sheet, which has no node while it is
open): the line "Pressed: ..." says which button Space pressed. Each check
that a key does nothing sends it alone, reads the sheet and the stop again
a second later, and closes the sheet in the same test. The sheet is
identified by its two buttons, the example's screen by its count.

Every platform is a limitation (section 2), and the layers assert both
sides of it: the gap, in `bad-unnamed` (the sheet as `showModalBottomSheet`
gives it) and in the widget tests' "SDK on its own" cases, each written to
fail if Flutter starts naming the sheet by its title or giving it a dialog
role; and what the project's fill does in the good examples, which is
what the custom solutions are tested for, not something the SDK gives.
The fill is verified on these layers only: the role and the name in the
widget tests (as Android and as iOS), the web tree and the Android tree;
the pane title spoken by TalkBack; the element labelled by the title on
iOS by XCUITest (VoiceOver on iOS reads no name for any sheet); the
browser's focus on the title in Chromium. The web VoiceOver layer, which
would hear the named dialog, is not recorded yet.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, with and without the sheet shown. Every example: 200% text at 320 by 640 with the sheet shown, and its last button reached and pressed; Change order and Filter are buttons, the count is 0, the order "Sorted by distance"; the sheet's buttons; a choice sorts the trails ("Sorted by length"), closes the sheet and counts it; the title a level-2 heading (as Android and as iOS). The four modal examples: while the sheet is shown no part of the screen behind is in the semantics tree, and all of it is back once it closes; in `bad-persistent` it stays. Role and name, as Android and as iOS: in the named examples one node has the dialog role, named by the title, which scopes and names the route on top; in `bad-unnamed` no node has the role, the route's name is "Dialog" as Android and none as iOS, and nothing names it by the title; in `bad-persistent` no node has the role and the route on top is the screen's. The drag handle: one button "Dismiss", at least 48 by 48, whose tap action closes the sheet, in the four Material examples; none in `good-cupertino`. The dismiss action: on the scrim ("Scrim") of `good-material` and `bad-unnamed` and on `bad-persistent`'s sheet, closing it; in `bad-not-dismissible` no node has it and a tap on the scrim does nothing. A tap on the scrim closes `good-material`. Keyboard, as Android and as iOS: in the modal examples Enter on Change order puts focus on the sheet's route, Tab and Shift+Tab go round By distance and By length, Enter on By length closes the sheet with focus back on Change order; Escape closes `good-material`, `good-cupertino` and `bad-unnamed` with focus back on Change order; in `bad-not-dismissible` Escape is not handled and a second later the sheet is shown with focus where it was, then Enter on a button closes it; in `bad-persistent` focus stays on Change order, Tab goes to Filter, Space presses it with the sheet shown, Escape is not handled, and a tap on By distance closes it. `handlePopRoute`, as Back and VoiceOver's escape gesture send it, closes every example's sheet. The SDK on its own (FL-740): a modal bottom sheet's route is named "Dialog" as Android and nothing as iOS, with no dialog role; a Cupertino modal popup scopes no route and has no dialog role |
| L3 web | With `navigator.platform` as a Mac and as Linux: Chromium's tree has one `dialog`, modal, named "Sort trails" with no description, in the three named examples, and none in `bad-unnamed` and `bad-persistent`; the Material modal sheets' own element with no role, named "Dialog" as Linux and empty as a Mac (FL-740); in every example the level-2 heading and the two buttons; the drag handle "Dismiss" in the four Material examples; the scrim "Scrim" as a Mac in `good-material` and `bad-unnamed` only; in the modal examples neither Change order nor Filter, which come back when the sheet closes; in `bad-persistent` both, with the sheet. Keyboard: in the named examples Enter puts DOM focus on the title, Tab goes By distance, By length, out to the browser twice (the body, `flutter-view`), and round again, and Shift+Tab By length, By distance, the body, and round (FL-703); in `bad-unnamed` DOM focus stays outside the sheet after Enter (FL-741), and the first Tab reaches By distance; Escape closes `good-material`, `good-cupertino` and `bad-unnamed` with DOM focus on Change order; Enter on By length closes each modal sheet with focus back on Change order and the order changed; in `bad-not-dismissible` Escape and a click outside the sheet leave it shown a second later; in `bad-persistent` DOM focus stays on Change order, Tab reaches Filter and Space presses it, and Escape leaves the sheet shown; a click on the drag handle closes `good-material`. The VoiceOver judge's texts of the screen behind are each on the screen before the sheet opens, and none while it is open |
| L3 Android | Change order, Filter, By distance and By length by class and name; the title a heading; nothing of the screen behind in the read that holds a modal sheet, and all of it in `bad-persistent`'s; the pane title of the app's root view in that read: "Sort trails" in the named examples, "Dialog" in `bad-unnamed`, and in `bad-persistent` the screen's own, as before the sheet opened. The drag handle: one button "Dismiss", at least 48 by 48 dp, whose click action closes the sheet, in the Material examples, none in `good-cupertino`. The dismiss action: on the scrim, "Scrim", in `good-material` and `bad-unnamed`, closing the sheet; on no node in `bad-not-dismissible`. Keyboard as in the widget tests; Back and the global Back action close every example's sheet |
| L3 iOS | The same parts by type and label; nothing of the screen behind while a modal sheet is shown, and all of it in `bad-persistent`; in the named examples an element with the sheet's identifier, labelled by the title (two elements have the title as their label), none in the others; the drag handle, a button "Dismiss" at least 48 by 48 points, in the Material examples, where a touch on it leaves the sheet shown a second later (its tap is a semantics action, section 7); an element "Scrim" in `good-material` and `bad-unnamed`. Stops named by Space: in the modal examples Enter leaves focus where Space presses nothing, and Tab and Shift+Tab go round By distance and By length; in `bad-persistent` the first Tab reaches Filter. Escape (Command+period, iOS 27 and later) closes `good-material`, `good-cupertino` and `bad-unnamed`, with Space then opening it again from Change order; in `bad-not-dismissible` and `bad-persistent` it does nothing, and Tab and Space then press By distance and Filter |
| L4 TalkBack | Each row as whole utterances, in order (`==` in `tool/talkback.py`), so that the pane title is told apart from the title read as a heading: Change order; what TalkBack says as the sheet opens: the title alone, the pane title, then the drag handle "Dismiss Button" (`good-material`, `bad-not-dismissible`) or By distance (`good-cupertino`); "Dialog", then the drag handle, in `bad-unnamed`, its defect; nothing in `bad-persistent`; By length, By distance, the drag handle and the title (with "Heading"); TalkBack's Back gesture closes the sheet, and TalkBack's focus is on Change order for the last two seconds of the window, or in `bad-persistent`, which gives no focus back, on the screen's Back button |
| L4 VoiceOver iOS | VoiceOver's cursor on Change order, a double tap, what VoiceOver says, then each element forward until a repeat: in the Material modal sheets VoiceOver goes to the drag handle, "Dismiss Button", and in `good-cupertino` to the title, "Sort trails Heading"; the title as a heading, By distance and By length are read, and never Change order or Filter. In `bad-persistent` VoiceOver stays on Change order, and its moves reach Filter |
| L4 VoiceOver web | VoiceOver's own activation on Change order opens the sheet and VoiceOver speaks. Judged phrase by phrase in `web_tests/vo/c10_vo_walks.js`, tested on made-up phrases in the web spec, on the forms VoiceOver gave C08's dialogs (not recorded for a sheet yet): the announcement, the phrases said as it opens before any move, has a phrase from inside the sheet, nothing of the screen behind, and, with the title's heading reading taken out, a phrase naming the dialog by the title and none naming it otherwise, in the three named examples; in `bad-unnamed` no phrase announces a dialog, named or not, and nothing of the screen behind is read (VoiceOver may say nothing: the browser's focus is not moved, FL-741); in `bad-persistent` no phrase announces a dialog. VoiceOver's own hints ("You are currently on ...", "To ... press Control-Option-...") are left out. Where VoiceOver says it is on a group whose items VO-Right passes over whole, the walk interacts with it once (VO-Shift-Down), as C08's `bad-overlay` walk does. VoiceOver's last phrase is read every 50 ms, and after the opening and every move the item VoiceOver's cursor is on (its item text) is recorded beside the speech. Over the opening and eight moves forward, the moves say something and every part of the sheet is read: the title as a heading, By distance and By length, and the drag handle "Dismiss" in the Material examples; nothing of the screen behind (`SCREEN` in the judge, checked against the screen's tree in the web spec) in the modal examples; and in `bad-persistent` the screen behind is read, its defect. In `bad-unnamed` VoiceOver trapped on the scrim is right too ([FL-743](../flutter-limitations.md#fl-743)): every move says the sheet's summary ("Dismiss and 2 more items and 1 more item group"), the cursor's item is "Scrim group" after every move, and nothing of the screen behind is read. Each attempt's records carry its attempt and its verdict (`web_tests/vo/vo_attempts.js`), and a complete capture judged wrong fails the run. Escape closes `good-material`, `good-cupertino` and `bad-unnamed` with DOM focus on Change order, and leaves the other two shown, where VoiceOver's activation on By distance then closes them |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c10](../evidence/probes/c10/README.md), with the raw
output of each platform: 17 sheets (`s1` to `s17`) built every way the
SDK offers, measured in widget tests as Android and as iOS, in Chromium
with `navigator.platform` as a Mac and as Linux, on the Android emulator
with and without TalkBack, and on the iOS simulator with and without
VoiceOver.

### The role and the name

- **No sheet is a dialog** ([FL-740](../flutter-limitations.md#fl-740)).
  `showModalBottomSheet` wraps the sheet in a node that scopes and names
  its route with the localized "Dialog" on Android, Fuchsia, Linux and
  Windows, and with nothing on iOS and macOS, and gives it no role. On
  the web that node is an element with no role, `aria-label="Dialog"`
  when Flutter sees Linux and `""` when it sees a Mac, and Chromium's
  tree has no dialog (`s1`, `s2`, `s4`). `showCupertinoModalPopup` and
  `showCupertinoSheet` add no route node at all (`s12`, `s13`, `s14`).
- **What names it.** `Semantics(role: SemanticsRole.dialog, namesRoute:
  true, label:)` round the content, without `scopesRoute` (`s3`, `s15`),
  gave Chromium `dialog "s3 Title"`, modal, and DOM focus on the title;
  but on Android the sheet's own "Dialog" still named the route, being
  the first node under it that names one. With `scopesRoute` and
  `explicitChildNodes` added (`s6`, `s16`), the content scopes a route of
  its own, which it names: the route's name was the title as Android and
  as iOS (`s6` in `flutter_test.txt`; the popup in `good-cupertino`'s
  widget tests), and Chromium had the same dialog. Without
  the role (`s5`) Chromium had a generic element named by the title, no
  dialog. The examples use `s6`'s `Semantics`, which is `AlertDialog`'s
  own (`material/dialog.dart`) with the role added.
- **What TalkBack says.** As a sheet opened, TalkBack said the pane
  title, then went to the sheet's first element: "Dialog" for every
  Material sheet whose own route node names it (`s1`, `s2`, `s3`, `s8`),
  the title where the content scopes the route (`s5`, `s6`, `s16`); then
  the drag handle, "Dismiss Button", in the Material sheets, and in the
  Cupertino popup the title as a heading, or with `s16`'s naming the
  next element after it (`android-talkback.md`). The persistent sheet
  (`s11`) made TalkBack say nothing.
- **iOS has no dialog role.** In the probe, VoiceOver said nothing like
  "dialog" for any sheet; when a Material sheet opened from a double tap
  VoiceOver went to its first element, the drag handle, "Dismiss Button",
  named or not (`s2`, `s3`, `s5`, `s6`), and the Cupertino popup's title
  (`s12` to `s14`, `s16`); with the role and no `scopesRoute` (`s15`)
  it went to the named element, "s15 Title", then the heading. XCUITest
  saw two elements labelled with the title in `s3` and `s6`, and
  VoiceOver read only the heading in `s6`.
- **The scrim** is a node named "Scrim", with the hint "Close Bottom
  Sheet" and the dismiss and tap actions, where the barrier can be
  dismissed and the platform is one where `ModalBarrier` gives a barrier
  semantics (Android, iOS and macOS; not Linux, `modal_barrier.dart`).
  VoiceOver on iOS reads it as "Scrim", after the sheet's buttons. Its
  name is the SDK's default (`barrierLabel`); not judged here. The
  Cupertino popup's barrier has no node unless `semanticsDismissible` is
  set (`s13`: a node "Dismiss" over the whole screen, with the dismiss
  action); `good-cupertino` leaves it unset, and Back, TalkBack's Back
  gesture and VoiceOver's escape gesture still close the popup.

### The screen behind

Every modal sheet's barrier took the screen behind out of the semantics
tree, on every platform: the probe's "Behind" button was in no tree while
one was open (`flutter_test.txt`, `web.txt`, `ios.txt`,
`android-tree.txt`), the Cupertino popup and sheet included. The
persistent sheet (`s11`) left it there.

### Focus and Tab

- Every modal sheet put Flutter's keyboard focus on its route, and Tab
  went round its two buttons, on every platform; on the web out to the
  browser between rounds ([FL-703](../flutter-limitations.md#fl-703)),
  as a plain HTML `dialog` did (`web.txt`, "CONTROL"). The drag handle
  takes no keyboard focus.
- On the web the browser's focus stayed on `flutter-view` when a sheet
  with no node of its own named by the title opened (`s1`, `s2`, `s4`,
  `s8`, `s12` to `s14`, `s17`, with and without animation;
  [FL-741](../flutter-limitations.md#fl-741)); with a dialog node, or a
  node that scopes a route and is named by the title, it went to the
  title (`s3`, `s5`, `s6`, `s7`, `s15`, `s16`), or to the control with
  `autofocus` (`s10`).
- `requestFocus: false` (`s9`) left focus behind the sheet; the
  persistent sheet (`s11`) took none, and Tab went on through the screen.
- Focus came back to the button that opened the sheet when it closed by
  Escape and by a choice, on every platform; after a tap outside, to the
  screen.

### Escape and the ways to close

As I08 measured: every modal sheet whose barrier can be dismissed closed
on Escape, on the iOS simulator as Command+period too; `isDismissible:
false` (`s8`) did not, nor `showCupertinoSheet` (`s14`), nor the
persistent sheet (`s11`). `popRoute`, which Back and VoiceOver's escape
gesture send, closed every one in the widget tests. On the Android
emulator, Back with the persistent sheet open on the probe's screen, the
app's only route, closed the app instead
([FL-742](../flutter-limitations.md#fl-742), Observed); the examples'
screens are pushed routes, where Back closed `bad-persistent`'s sheet. Material's drag handle is a button named
"Dismiss" (the localized `modalBarrierDismissLabel`), 48 by 48, whose tap
action closes the sheet, also where the sheet is not dismissible (`s8`);
it is not a keyboard stop, which the sheet's own buttons make up for. The
tap is a semantics action only (`_DragHandle` in
`material/bottom_sheet.dart`): a screen reader's activation and a click
on the web send it, but a touch on the iOS simulator did not close the
sheet; touch users drag the handle down.

### VoiceOver's walk on the web

A second probe, of the app's own examples with VoiceOver in Chromium
([evidence/probes/c10/voiceover-web-walk.md](../evidence/probes/c10/voiceover-web-walk.md)),
looked into two failures of the web VoiceOver recordings of 2026-12-11.

- **VoiceOver trapped on the scrim**
  ([FL-743](../flutter-limitations.md#fl-743), Observed). As
  `bad-unnamed`'s sheet opened, VoiceOver's cursor went to the scrim's
  group, "Scrim group", the browser's focus being left outside the sheet
  (FL-741). In 25 of 35 walks VoiceOver then offered to interact with the
  group, and every VO-Right said the sheet's summary, "Dismiss and 2 more
  items and 1 more item group", with the cursor still on "Scrim group":
  no move reached the sheet. An interact changed nothing, stopping it took
  the cursor out of the web content, and taking away the route element's
  empty `aria-label` changed nothing. In the other 10 VO-Right went
  through the sheet. What decides it was not found. This was the
  "interact that did not take" of the 2026-12-11 recordings. The good
  examples, whose dialog takes the browser's focus to the title, start
  VoiceOver inside the sheet. The web VoiceOver judge takes the trap as a
  right capture of `bad-unnamed`'s defect, shown by both the speech and
  VoiceOver's cursor (section 6).
- **"By length" was not skipped.** In the 25 probe walks that reached
  the sheet, VO-Right from By distance went to By length every time, by
  the speech and by the cursor's item. The 2026-12-11 recordings, which
  read every 200 ms and did not record the cursor, heard "By distance
  button" and then the element after By length in 2 walks; whether the
  cursor passed over the button or the reads missed its speech cannot be
  told from them. The spec now reads every 50 ms and records the cursor's
  item after every move, so a skip in a recording shows which it was, and
  fails the run.

## 8. What is handed on

- **The owner**: whether to adopt the local `Shortcuts` FL-484 measured in
  I08. It would not change C10's web status, which FL-740 and FL-741
  keep a limitation (section 2).
- **C09 Alert and confirmation dialog**: `CupertinoActionSheet`, which
  this spec leaves to it (section 5).
- **I08 Dismiss and escape**: `showCupertinoSheet`, which Escape does not
  close and whose drag handle cannot be shown without nested navigation
  (section 5); the scrim's name, "Scrim", read by VoiceOver on iOS.

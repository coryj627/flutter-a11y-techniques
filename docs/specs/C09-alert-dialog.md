# Spec: C09 Alert and confirmation dialog

Status: Draft 1 (2026-12-09), written with the build. Built in wave 7,
dialogs and overlays ([plan](../plan.md)). Flutter pin: 3.47.5.

This spec covers what makes an alert that asks before something is lost
an alert dialog to its users: its role, its name, its message, its title
as a heading, which choice keyboard focus is put on when it opens, the
keyboard reaching and making every choice, and Escape and the platform's
way back answering it as Cancel. What makes it modal (the screen behind
out of reach, Tab staying in it, focus going back when it closes) is
C08's, and is asserted here for the examples, not derived again. Left to
others:

| Left out | Owner |
| --- | --- |
| The modal dialog itself: the dialog role, the screen behind, Tab staying in, focus going back | [C08 Modal dialog](C08-modal-dialog.md) |
| Escape, Back, and the screen readers' dismiss commands in general, and what `barrierDismissible` does ([FL-480](../flutter-limitations.md#fl-480)) | [I08 Dismiss and escape](I08-dismiss-and-escape.md); asserted here for the examples |
| Where focus goes in general when something opens or closes | [I03 Focus management](I03-focus-management.md); section 8 there, which control gets focus first in an alert, is answered here |
| Bottom sheets and action sheets as menus, popovers, menus, snack bars | C10 to C14 |
| Headings in general | [S05 Headings](S05-headings.md) (R5 there, dialog titles, is met here) |

## 1. Rule

An alert that asks the user to confirm or cancel an action that loses
something is exposed as an alert dialog, named by its title, with the
title as a heading and the message in it. When it opens, keyboard focus
goes to the choice that loses nothing (Cancel); every choice can be
reached with Tab and made with Enter or Space; Escape and the platform's
way back answer it as Cancel does; when it closes, focus goes back to the
control that opened it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Limitation ([FL-721](../flutter-limitations.md#fl-721), [FL-720](../flutter-limitations.md#fl-720), [FL-484](../flutter-limitations.md#fl-484)) |

The good example is Material's `AlertDialog`, shown with `showDialog`,
with two documented properties set: its own `semanticLabel`, the title,
which names the alert's route (Android's pane title, and what VoiceOver on
iOS reads as it opens); and `autofocus: true` on Cancel, which puts
keyboard focus on Cancel when it opens. Its title is made a level-2
heading with `Semantics(headingLevel:)`, and its test identifier is in a
`Semantics` that adds no node. None of this is built (section 5, custom
solutions). The owner decided this on 2026-12-09 ("1 a"): the framework
widget's own parameters, and no `Semantics(namesRoute:, label:)` round it.

On the web C09 is a limitation for three reasons:

- [FL-721](../flutter-limitations.md#fl-721): `AlertDialog`'s `semanticLabel` names a node inside the alert,
  not the alert. Chromium has `alertdialog ""` with `generic "Delete 3
  photos?"` inside it: the alert has no accessible name, so a screen
  reader that goes by the accessible name alone gets none. VoiceOver on
  macOS names it from its content, "Delete 3 photos? alert dialog", and
  then reads the inner node again as a group named by the title; for
  VoiceOver users the gap left is only that redundant group (R1, R2;
  section 7).
  The workaround there, `Dialog(semanticsRole: SemanticsRole.alertDialog)`
  named round, is a custom solution not vetted by a real-world example,
  and not built.

- [FL-720](../flutter-limitations.md#fl-720): an alert dialog cannot have
  both a name and a description there. The engine makes a node inside the
  alert the alert's description only when the alert does not name itself
  (section 7), so an alert named by its title has no description, and
  `good-material`'s, named inside, has none either; its message, which an
  alert dialog's description should be (R3), is read only when the user
  moves to it. No workaround in the SDK. The owner decided (2026-12-09)
  that the message is not announced as its description but can be
  reached in the alert, a text of its own between the title and Cancel
  (section 7).
- [FL-484](../flutter-limitations.md#fl-484), as for C08: R7 needs Escape
  to answer the alert, and while a tooltip still counts as open Flutter
  takes Escape for the tooltip. Measured for C09 in a probe
  (`docs/evidence/probes/c09/web_hover.txt`): with the mouse resting on
  the example screen's Back for a second, the alert opened from the
  keyboard and Escape sent as soon as it was shown (75 to 97 ms after
  Enter), the first Escape left the alert open in 20 of 20; a second
  Escape closed it in 10 of 10, and Enter, on Cancel, closed it as Cancel
  in 10 of 10; with the mouse at the bottom of the page the first Escape
  closed it in 10 of 10. No workaround is built in. The web tests move the
  mouse off the app bar before they open an alert.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web; on iOS Escape is sent as Command+period, on iOS 27 and later (I08).
Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in Chromium
(its spec is written; the recording is the principal's).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The alert is a component with a role and a name: on the web the `alertdialog` role and its accessible name; on Android its pane title, which TalkBack reads when it opens; on iOS the alert's element. `bad-unnamed` and `bad-cupertino` are named "Alert" or not at all, not by their title; `bad-dialog-role` has the dialog role, not the alert dialog role, on the web |
| [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order) | Focus moves into the alert when it opens, to Cancel, stays in it, and goes back to Delete photos when it closes |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Every choice can be made from the keyboard. `bad-cupertino`'s buttons take no keyboard focus ([FL-440](../flutter-limitations.md#fl-440)) |
| [2.1.2 No Keyboard Trap](https://www.w3.org/TR/WCAG22/#no-keyboard-trap) | Focus stays in the alert, so a key must close it: Escape, as Cancel. `bad-cupertino` cannot be left from the keyboard on iOS and the web ([FL-440](../flutter-limitations.md#fl-440), [FL-480](../flutter-limitations.md#fl-480)) |

Not failed as written: `bad-focus-on-delete` puts focus on Delete, which
APG's alert dialog pattern and its modal dialog pattern say not to do for
an action that cannot be undone (R5), and which no success criterion
names; the defect is a lost confirmation, not an unreachable control (as
C02 and C03 log such defects, "Fails: none as written").

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The alert has the alert dialog role, and is modal (`aria-modal="true"` on the web) | [APG: Alert and Message Dialogs](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/) (role `alertdialog`), [MDN: alertdialog role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/alertdialog_role), [HTML: the dialog element](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element) (`showModal()`) |
| R2 | The alert has an accessible name, its visible title | APG: Alert and Message Dialogs (`aria-labelledby` the title, or `aria-label`), MDN: alertdialog role |
| R3 | The alert's message is its accessible description | APG: Alert and Message Dialogs (`aria-describedby` the message), MDN: alertdialog role ("must have an accessible description") |
| R4 | The alert's title is a heading | [S05](S05-headings.md) R5 |
| R5 | When it opens, focus moves to a control in it: for an action that cannot be undone, the least destructive one | APG: Alert and Message Dialogs and [APG: Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) (keyboard interaction: "the least destructive action"), MDN: alertdialog role (focus must move to a control in it), iOS reference: [Alerts](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Alerts.md) and [Confirmation Dialogs](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ConfirmationDialogs.md) (VoiceOver's focus moves to the alert when it appears), [I03](I03-focus-management.md) section 8 |
| R6 | Every choice can be reached with Tab and made with Enter or Space; Tab stays in the alert | APG: Dialog (Modal) (keyboard interaction, which the alert dialog pattern takes), 2.1.1 |
| R7 | Escape closes it, as Cancel | APG: Dialog (Modal); [I08](I08-dismiss-and-escape.md) R1 |
| R8 | When it closes, focus goes back to the element that opened it | APG: Dialog (Modal); the iOS reference's Alerts (VoiceOver's focus goes back to the button that showed the alert); C08 R7 |

Flutter references for the mechanisms used:

- [`showDialog`](https://api.flutter.dev/flutter/material/showDialog.html) (`barrierDismissible`), [`AlertDialog`](https://api.flutter.dev/flutter/material/AlertDialog-class.html) (`semanticLabel`; role `SemanticsRole.alertDialog`), [`Dialog`](https://api.flutter.dev/flutter/material/Dialog-class.html) (`semanticsRole`, for `bad-dialog-role`)
- [`SemanticsProperties.namesRoute`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html), `Semantics.headingLevel`
- `TextButton.autofocus`
- [`showCupertinoDialog`](https://api.flutter.dev/flutter/cupertino/showCupertinoDialog.html) and [`CupertinoAlertDialog`](https://api.flutter.dev/flutter/cupertino/CupertinoAlertDialog-class.html), for `bad-cupertino`

## 5. Examples

Every example is the same screen: an album, "Ridge loop photos", with "3
photos selected." and a button, Delete photos, that opens an alert, and
two counts, "Cancelled: 0" and "Deleted: 0", so that a test can tell how
the alert was answered. The alert's title, "Delete 3 photos?", is a
level-2 heading; its message is "They will be removed from Ridge loop and
cannot be restored."; and it has two buttons, Cancel and Delete. Delete
adds one to "Deleted"; Cancel, Escape, Back and a tap on the barrier add
one to "Cancelled". The examples differ only in what makes the alert an
alert.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A Material alert named by its title, with focus on Cancel | `showDialog` with an `AlertDialog`, as C08's `showDialog` route (screen behind out of the tree, Tab kept in, Escape and Back, focus back to Delete photos); `AlertDialog` gives its node the alert dialog role; `semanticLabel` set to the title names its route on Android and iOS, and on the web a node inside the alert, not the alert (FL-721); its identifier in a `Semantics` that adds no node; the title is `Semantics(headingLevel: 2)`; `TextButton(autofocus: true)` on Cancel; the barrier left dismissible, so that Escape answers it as Cancel | R1, R2, R4 to R8 |

R3, the message as the alert's description, is not met on the web
([FL-720](../flutter-limitations.md#fl-720)); Android and iOS have no
description to give (section 7).

Not built:

- **A good Cupertino alert.** `CupertinoAlertDialog`'s buttons take no
  keyboard focus, and `showCupertinoDialog`'s barrier cannot be dismissed
  by default, so no key answers it or closes it
  ([FL-440](../flutter-limitations.md#fl-440),
  [FL-480](../flutter-limitations.md#fl-480)); it is `bad-cupertino`.
  FL-440's workaround, a `CupertinoActionSheet` shown with
  `showCupertinoModalPopup`, which I03 uses for a confirmation, is not an
  alert: its node has the dialog role, named "Alert" by the sheet itself
  (FL-700); on the web Tab leaves it for the browser
  ([FL-703](../flutter-limitations.md#fl-703)) and DOM focus is on no
  element of it when it opens (probe, `a10`). `AlertDialog.adaptive`
  shown with `showAdaptiveDialog` is a `CupertinoAlertDialog` on iOS and
  macOS (`a11`), with the same trap.
- **A widgets-layer alert.** The widgets layer has no alert; C08 explains
  why its dialog is `showDialog`.
- **`barrierDismissible: false`.** Asked of C09 by FL-480. For this alert
  it is not right: Escape is the keyboard's way out of an alert dialog as
  of any modal dialog (R7), the route treats Escape, Back and a tap on
  the barrier as Cancel, and Cancel loses nothing, so the stray tap the
  flag guards against costs nothing. With the flag (probe, `a12`) Escape
  did nothing on every platform, while Back still closed it on Android.
  An alert whose every answer loses something would be another matter;
  none is built.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unnamed` | `good-material` without the name: `AlertDialog`'s defaults name its route "Alert" on Android and nothing on iOS, and on the web the alert has no name (FL-700); with `navigator.platform` as a Mac the title is its description. The positive control in every layer: the title is there, as the heading it is in every example | R2 | 4.1.2 |
| `bad-focus-on-delete` | `good-material` with `autofocus` on Delete, not Cancel: the first Enter or Space deletes the photos | R5 | none as written |
| `bad-dialog-role` | The same alert built on `Dialog`, which gives its node the dialog role: named by its title, with focus on Cancel, but a dialog, not an alert dialog, on the web. Android and iOS have no role to tell the two apart (section 7), so the defect is the web's | R1 | 4.1.2 (web) |
| `bad-cupertino` | `showCupertinoDialog` with a `CupertinoAlertDialog`, as they come: named "Alert" on every platform (FL-700); keyboard focus on the alert's route, and Tab finds no button; Enter, Space and Escape do nothing ([FL-440](../flutter-limitations.md#fl-440), [FL-480](../flutter-limitations.md#fl-480)). On iOS and the web the keyboard cannot leave it; on Android the keyboard's Back can, which nothing says | R2, R5, R6, R7 | 2.1.1, 2.1.2, 4.1.2 |

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by what Space does there (iOS, where XCUITest cannot see focus): Space on
Cancel adds one to "Cancelled", on Delete one to "Deleted". The counts are
behind the alert, out of the tree while it is shown, and are read once it
is closed. Each check that a key does nothing sends it alone, reads the
alert and the stop again a second later, and answers the alert in the
same test with a tap on Cancel. The alert is identified by its two
buttons, the example's screen by its count.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, with and without the alert shown. Every example: 200% text at 320 by 640 with the alert shown; Delete photos a button, the counts at 0; the alert's buttons and message, and its title, a level-2 heading (as Android and as iOS); Delete deletes and Cancel cancels; while it is shown no part of the screen behind is in the semantics tree, and all of it is back once it closes. Role and name, as Android and as iOS: in `good-material` and `bad-focus-on-delete` one node has the alert dialog role, with no name, and one node, AlertDialog's own inside it with no role, names the route by the title; in `bad-unnamed` the alert's node has no name and the route is "Alert" as Android and unnamed as iOS; in `bad-dialog-role` the dialog role, named by the title, and no alert dialog; in `bad-cupertino` the alert dialog role named "Alert". Keyboard, as Android and as iOS: in `good-material`, `bad-unnamed` and `bad-dialog-role` Enter on Delete photos puts focus on Cancel, Tab and Shift+Tab go round Cancel and Delete, and Space at once cancels; in `bad-focus-on-delete` focus is on Delete and Enter at once deletes, then Shift+Tab reaches Cancel; Escape closes the four Material alerts as Cancel with focus back on Delete photos; in `bad-cupertino` focus is on the alert's route, Tab and Shift+Tab stay there, Enter, Space and Escape do nothing a second later and Escape is not handled, and a tap on Cancel answers it. `handlePopRoute`, as Back and VoiceOver's escape gesture send it: closes every alert as Cancel. The SDK on its own: a hint on the node that names the alert, and a message that names the route, are in the tree (FL-720); `AlertDialog(semanticLabel:)` with the documented `Semantics` round it has two nodes that name the route, and FL-721's workaround one (FL-721) |
| L3 web | With `navigator.platform` as a Mac and as Linux: Chromium's tree has one modal alert element: `alertdialog ""` with no description in `good-material` and `bad-focus-on-delete`, and one named element with no role, `generic "Delete 3 photos?"`, AlertDialog's own (written to fail when the alert takes the name, FL-721, or the message becomes its description, FL-720); `alertdialog ""` in `bad-unnamed`, with the title as its description as a Mac and none as Linux, where `generic "Alert"` is inside it; `dialog "Delete 3 photos?"` in `bad-dialog-role`; `alertdialog "Alert"` in `bad-cupertino`; in every example the level-2 heading, the message, Cancel and Delete, and nothing of the screen behind, which comes back when it closes. Keyboard: as in the widget tests, by DOM focus; in `bad-cupertino` DOM focus is on no element of the alert after Enter and after each of four Tabs. A click on Delete deletes and on Cancel cancels, with DOM focus back on Delete photos. The texts the VoiceOver judge counts as the screen behind are the screen's own, and gone while the alert is open. The VoiceOver judge's unit tests (below) |
| L3 Android | Delete photos, Cancel and Delete by class and name; the title a heading, the message; nothing of the screen behind in the read that holds the alert; the pane title of the app's root view: "Delete 3 photos?" in the named examples, "Alert" in `bad-unnamed` and `bad-cupertino`. Keyboard as in the widget tests, with stops named by the node that has focus; Back and the global Back action close every alert as Cancel |
| L3 iOS | The same parts by type and label, and nothing of the screen behind; the alert's own element and its label: the title in `bad-dialog-role`, none in `good-material`, `bad-focus-on-delete` and `bad-unnamed`, where two elements have the title as their label in the first two, AlertDialog's own node and the title, and one in the others (section 7); stops named by Space: Cancel first and Tab going round in `good-material`, `bad-unnamed` and `bad-dialog-role`, Delete first in `bad-focus-on-delete`, and nothing in `bad-cupertino`. Escape (Command+period, iOS 27 and later) closes the Material alerts as Cancel with Space then opening it again from Delete photos; in `bad-cupertino` it does nothing, and a tap on Cancel closes it |
| L4 TalkBack | Each row as whole utterances, in order (`==` in `tool/talkback.py`): Delete photos; what TalkBack says as the alert opens (section 7); the title (with "Heading"), the message, Cancel and Delete; TalkBack's Back gesture closes every alert and TalkBack's focus is on Delete photos for the last two seconds of the window |
| L4 VoiceOver iOS | VoiceOver's cursor on Delete photos, a double tap, what VoiceOver says (section 7), then each element forward until a repeat: the title as a heading, the message, Cancel and Delete, and never Delete photos or the album's title |
| L4 VoiceOver web | VoiceOver's own activation on Delete photos opens the alert and VoiceOver speaks. Judged phrase by phrase in `web_tests/vo/c09_vo_walks.js`, tested on made-up phrases in the web spec, from C08's judge: as it opens, at least one phrase from inside the alert and nothing of the screen behind; in `good-material` and `bad-focus-on-delete` the measured opening and nothing else, "Delete 3 photos? alert dialog Cancel button Delete 3 photos? group" ("Delete button" in `bad-focus-on-delete`), the unnamed alert named by VoiceOver from its content and then AlertDialog's own node read as a group, written to fail on any other opening (FL-721); in `bad-cupertino` "empty group" alone is taken as its defect, DOM focus on `flutter-view` (FL-440), and neither button may be read; the role, every phrase that announces a dialog announcing an alert dialog, and in `bad-dialog-role` a dialog and no alert dialog; the name, the title in `bad-dialog-role` and every name read equal to it, none in `bad-unnamed`, not the title in `bad-cupertino`; and the focused button read with its role, Cancel and not Delete (Delete and not Cancel in `bad-focus-on-delete`). How VoiceOver says the alert dialog role in Chromium has not been recorded: "alert dialog", "web alert dialog" and "alert" are each taken as it, and the first recording will say which. The walk, back to the title (two moves, three in `bad-focus-on-delete`) and six forward: something said, the title as a heading, the message, Cancel and Delete all read, and nothing of the screen behind. Escape closes the Material alerts as Cancel with DOM focus on Delete photos, and leaves `bad-cupertino` shown, where VoiceOver's activation on Cancel then closes it. VoiceOver's own hints are left out, and each transcript row is a record of its own |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c09](../evidence/probes/c09/README.md), with the raw
output of each platform: 14 alerts (`a1` to `a14`) built the ways the SDK
offers, measured in widget tests as Android and as iOS, in Chromium with
`navigator.platform` as a Mac and as Linux, on the Android emulator with
and without TalkBack, and on the iOS simulator with and without
VoiceOver.

### The role

- **`AlertDialog` gives its node the alert dialog role**
  (`Dialog(semanticsRole: SemanticsRole.alertDialog)` inside it), and
  Chromium had `alertdialog`, modal, for every one (`a1` to `a7`, `a12`
  to `a14`). `Dialog`'s default role is the dialog role: Chromium had
  `dialog` (`a8`). `CupertinoAlertDialog` has the alert dialog role;
  `CupertinoActionSheet` the dialog role (`a9`, `a10`).
- **Android and iOS have no alert role.** On Android every node of the
  alert was a `View`, a `Button` or the root `FrameLayout`, with no class
  or role description that says alert or dialog
  (`android-tree.txt`); what TalkBack reads as an alert opens is the pane
  title, the route's name. On iOS no trait says alert or dialog
  (`ios.txt`). So on Android and iOS `bad-dialog-role` is the same as
  `good-material`, and its defect is the web's.

### The name, and the description

- **`AlertDialog` names its route, not itself**
  ([FL-700](../flutter-limitations.md#fl-700), as C08 measured): "Alert"
  on Android, Fuchsia, Linux and Windows, `semanticLabel` when it is
  given, nothing on iOS and macOS, on a node of its own inside the alert's
  node. On Android that is the pane title (`a1`: "Alert"; `a2` to `a5`,
  `a7`, `a12` to `a14`: the title). On the web the alert's element takes
  no name from it: `alertdialog ""` (`a1`, `a13`).
- **What names it on the web** is C08's mechanism:
  `Semantics(namesRoute: true, label:)` straight round the `AlertDialog`
  (`a2` to `a5`, `a7`, `a12`, `a14`), and Chromium had
  `alertdialog "a2 Title"`. With `semanticLabel` set to the title as well,
  the route is named by the title on Android too, where the outer name
  alone left "Alert" (C08's `d24`).
- **But `AlertDialog`'s own node stays**
  ([FL-721](../flutter-limitations.md#fl-721)). With `semanticLabel`,
  round it or not (`a2` to `a5`, `a7`, `a12`, `a13`), `AlertDialog` keeps
  its node that names the route inside the alert, and on the web that
  node is a named element with no role, `generic "a3 Title"`, round
  everything in the alert. With `semanticLabel` alone the alert itself
  has no name (`alertdialog ""`; `a13`, and the app,
  `docs/evidence/probes/c09/web_tree.txt`), and Chromium's computed name
  for it is empty, with the generic its only child (`web_name.txt`). In
  the second web VoiceOver recording of C09, built so, VoiceOver said
  "Delete 3 photos? alert dialog Cancel button Delete 3 photos? group" as
  the alert opened: it named the alert from its content, as it named
  `bad-unnamed`'s, four children, "Delete 3 photos? and 3 more items
  alert dialog", and then read the inner node as a group. In the first,
  built with the outer name too, it said only "Cancel button Delete 3
  photos? group". A named
  `Dialog(semanticsRole: SemanticsRole.alertDialog)` (`a14`) has one node
  that names the route, and on every platform read as the other named
  alerts; it is FL-721's workaround, a custom solution, not built. The
  owner decided (2026-12-09, "1 a") that `good-material` uses
  `AlertDialog`'s own `semanticLabel` and nothing round it.
- **No description with a name**
  ([FL-720](../flutter-limitations.md#fl-720)). Named by its title, the
  alert had no description in Chromium, whatever was tried: the message
  given `namesRoute` (`a5`), a `hint` with the message on the naming node
  (`a7`). The engine makes a node inside the alert that names the route
  the alert's description (`aria-describedby`) only when the alert does
  not name itself: with no outer name, the message given `namesRoute`
  became the description of an alert with no name (`a6`), and as a Mac
  the title of `AlertDialog`'s defaults did (`a1`). So on the web an alert
  can have its name or its description, not both. The message is read
  in the alert as the next thing after the title.
- **Android and iOS have no description to give.** What TalkBack reads
  as the alert opens, and what VoiceOver goes to, are in the next part.

### Focus, and what is read as it opens

- **Focus.** `showDialog` puts keyboard focus on the alert's route, on no
  control (`a1`, `a2`); the title is not focusable. With `autofocus: true`
  on a button, focus was on that button when the alert opened, from a tap
  or from Enter, on every platform (`a3` to `a8`, `a12` to `a14`;
  `flutter_test.txt`, `web.txt`, `android-tree.txt`, `ios.txt`), and on
  the web DOM focus with it. Without it, on the web the engine put DOM
  focus on the title (C08's finding, FL-702), and Flutter's focus stayed
  on the route.
- **What the screen readers read as it opens.** Keyboard focus is not
  theirs: on neither platform did `autofocus` on Cancel move the screen
  reader to Cancel. TalkBack said the pane title, the route's name, and
  went to the message by itself where the alert is named by its title
  ("a3 Title / a3 body"; `a2` to `a5`, `a8`, `a12` to `a14`), or said
  "Alert" and went to the title where it is not (`a1`, `a9` to `a11`)
  (`android-talkback.md`). So on Android the alert is announced with its
  name and its message. VoiceOver on iOS went to the alert's own element
  and read its name, "a3 Title"; one move on, the title, "a3 Title,
  Heading", then the message, Cancel and Delete (`ios.txt`,
  `testVoiceOver`); where nothing names the alert's own node, it went to
  the title, read as the heading it is (`a1`, `a6`, `a9` to `a11`, `a13`).
  C09 `good-material`, `AlertDialog` with its `semanticLabel` and nothing
  round it, is `a13`'s shape: VoiceOver went to the title, "Delete 3
  photos?, Heading", as it opened, then the message, Cancel and Delete
  (`docs/evidence/C09/voiceover-ios.md`). So on iOS the alert is announced
  by its title, as the iOS reference asks of an alert (VoiceOver's focus
  moves to it), and the message is the next element. In Chromium DOM focus
  is on Cancel, which VoiceOver on macOS follows; it said "Delete 3
  photos? alert dialog Cancel button Delete 3 photos? group" (FL-721).
- **I03's question, which control gets focus first.** APG says the least
  destructive action, for an action that cannot be undone; I03's
  `good-widgets` put it on Cancel. C09 does the same with `autofocus`, the
  button's own parameter.

### The keyboard, Escape and Back

- In every Material alert Tab and Shift+Tab went round its two buttons,
  Enter and Space pressed the focused one, Escape closed it as Cancel
  (popped with no value), and focus went back to the button that opened
  it, on every platform.
- **`barrierDismissible: false`** (`a12`, FL-480): Escape did nothing in
  the widget test, in Chromium, on the Android emulator, and on the iOS
  simulator; Back closed it on Android. Section 5 says why C09 does not
  use it.
- **`CupertinoAlertDialog`** (`a9`, FL-440): keyboard focus on the route;
  Tab, Enter, Space and Escape did nothing on every platform; Back closed
  it on Android. `showAdaptiveDialog` with `AlertDialog.adaptive` (`a11`)
  was the same on iOS and, in Chromium, as a Mac; as Linux it was a
  Material alert with no name.
- **`CupertinoActionSheet`** (`a10`): its actions took focus and Escape
  closed it, but focus was on the route when it opened, and on the web Tab
  left it for the browser (FL-703) and DOM focus was on `flutter-view`.

## 8. What is handed on

- **The owner** decided FL-720 on 2026-12-09: no workaround in the SDK,
  and the message reached in the alert, not announced as its description;
  then ("1 a") `good-material` as `AlertDialog` with its own
  `semanticLabel`, and FL-721 recorded with its workaround unbuilt. C09's
  web status is a limitation for FL-721, FL-720 and FL-484.
- **C10 Bottom sheet**: `CupertinoActionSheet` and
  `showCupertinoModalPopup` (`a10`): the dialog role named "Alert", and on
  the web Tab leaving it (FL-703).

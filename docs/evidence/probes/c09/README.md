# C09 probe: alert and confirmation dialogs

Run on 2026-12-09, Flutter 3.47.5, before the C09 examples were decided.
The fixture is a second entry point and not part of the app
(`probe.dart.txt`, the source as it ran last), made from C08's. A status
bar at the bottom of the screen, outside the Navigator so that no barrier
hides it, shows:

- `KF:` the node with Flutter's keyboard focus, named by the first text
  under it (`scope:...` for a scope with no focused child).
- `Log:` what happened: `a1 opened`, `a1 closed: cancel`, `a1 closed:
  null` (closed with no answer: Escape, Back, the barrier).

Above the buttons is "Behind", a button that stands for the screen behind
the alert. Each fixture is a button, `open aN`, that opens it; each alert
has a title "aN Title", a message "aN body", and two buttons, "aN Cancel"
and "aN Delete", which close it with `cancel` and `delete`.

## Fixtures

"Named" is `Semantics(namesRoute: true, label: title)` round an
`AlertDialog(semanticLabel: title)` with its title `Semantics(headingLevel:
2)`, C08's mechanism.

| # | Fixture |
| --- | --- |
| a1 | `showDialog`, an `AlertDialog` with its defaults |
| a2 | named, no `autofocus` |
| a3 | `a2` with `autofocus` on Cancel: the mechanism of C09 `good-material` |
| a4 | `a2` with `autofocus` on Delete |
| a5 | `a3`, the message `Semantics(namesRoute: true)` |
| a6 | `Dialog(semanticsRole: SemanticsRole.alertDialog)`, not named, the message `namesRoute`, `autofocus` on Cancel |
| a7 | `a3`, with `hint:` the message on the naming node |
| a8 | a named `Dialog` (the dialog role), the title a heading, `autofocus` on Cancel |
| a9 | `showCupertinoDialog`, a `CupertinoAlertDialog` |
| a10 | `showCupertinoModalPopup`, a `CupertinoActionSheet` |
| a11 | `showAdaptiveDialog`, `AlertDialog.adaptive` with adaptive actions |
| a12 | `a3` with `barrierDismissible: false` |
| a13 | `AlertDialog(semanticLabel: title)`, no outer name, `autofocus` on Cancel |
| a14 | a named `Dialog(semanticsRole: SemanticsRole.alertDialog)`, the title a heading, `autofocus` on Cancel |

## Files

| File | What |
| --- | --- |
| `flutter_test.txt` | Widget tests as Android and as iOS (`probe_test.dart.txt`): the semantics tree with the alert open, the route's name, whether "Behind" is in the tree, eight Tabs, Escape, and the same opened from the keyboard and closed with Escape |
| `web.txt` | Chromium with `navigator.platform` as a Mac and as Linux (`probe_web.spec.js.txt`, `p09c.config.js.txt`): the alert element's role, `aria-modal`, `aria-label`, `aria-describedby` and `aria-description`; Chromium's tree (role, name, description, modal, headings); DOM focus; eight Tabs; Escape; Enter, then Space; and a click on Cancel; with `AXDUMP`s of Chromium's whole tree for some |
| `web_hover.txt` | FL-484 in C09, on the release build (`probe_web_hover.spec.js.txt`, C08's probe on C09 `good-material`), as Linux, 10 runs each. With the mouse resting on Back for a second, Tab to Delete photos, Enter, and Escape as soon as Cancel is on the page (75 to 97 ms after Enter): the first Escape left the alert open in 20 of 20; a second Escape closed it in 10 of 10, and Enter, on Cancel, closed it as Cancel in 10 of 10. The control, the mouse at the bottom of the page: the first Escape closed it in 10 of 10 (104 to 118 ms) |
| `android-tree.txt` | The Android 17 emulator (`ProbeC09Test.kt.txt`, `android_probe.py.txt`): the app's window with the alert open, every node with its class, description, pane title, heading, focus and actions; then the keys: six Tabs, Escape, Back where Escape did not close it, and the same opened from the keyboard |
| `android-talkback.md`, `android-talkback-markers.txt` | The same emulator with TalkBack: what TalkBack said when the alert opened from a double tap (the click action), on its title, and after Back, by marker; where TalkBack's focus was after each |
| `web_tree.txt` | Added after the first web VoiceOver recording (2026-12-09), for FL-721: Chromium's whole tree and Playwright's aria snapshot for the app's alerts, as a Mac and as Linux (`probe_web_tree.spec.js.txt`, `p09d.config.js.txt`): `good-material` as first recorded (`Semantics(namesRoute:, label:)` round `AlertDialog(semanticLabel:)`); every example as now built, `good-material` and `bad-focus-on-delete` with `semanticLabel` alone; and FL-721's workaround, a named `Dialog(semanticsRole:)`, as `good-material` was built for a while (commit d8ddd60) |
| `web_name.txt` | Added after the second web VoiceOver recording (2026-12-09), for FL-721: Chromium's computed name for the app's alert element and the name sources it reports through CDP, with its children, for `good-material`, `bad-focus-on-delete` and `bad-unnamed` as a Mac (`probe_web_name.spec.js.txt`): the alert's name is empty, with no `aria-labelledby`, `aria-label` or `title`, and its only child in the first two is the generic named by `aria-label` |
| `ios.txt` | The iOS 27.2 simulator, iPhone 17 (`ProbeC09UITests.swift.txt`, `ios_probe.sh.txt`): `testTree`, the elements with the alert open and whether "Behind" is there; `testKeys`, six Tabs, Command+period, and the same opened from the keyboard; `testVoiceOver`, what VoiceOver says when the alert opens from a double tap, then moves forward and back |

## What it showed

The findings are in the [C09 spec](../../../specs/C09-alert-dialog.md),
section 7, and the limitations they led to are FL-720 and FL-721, with additions to
FL-440, FL-480, FL-484, FL-700 and FL-703, in the
[limitations log](../../../flutter-limitations.md). In short:

- `AlertDialog` gives its node the alert dialog role; on the web it is
  `alertdialog`, modal. Android and iOS have no alert role.
- Named by its title (`a2` to `a5`, `a7`, `a12`, `a14`), the alert has no
  description on the web, whatever is tried; the message is the
  description only of an alert that does not name itself (`a6`): FL-720.
- `autofocus` on a button put keyboard focus there as the alert opened,
  on every platform, and DOM focus with it on the web (`a3` to `a8`,
  `a12` to `a14`).
- On Android the pane title is the route's name: "Alert" for
  `AlertDialog`'s defaults and the Cupertino alerts, the title where
  `semanticLabel` or an outer name gives it. TalkBack said the pane title
  and then went to the message, in the named alerts (`a2` to `a5`, `a8`,
  `a12` to `a14`), or to the title (`a1`, `a6`, `a9` to `a11`). Keyboard
  focus on Cancel did not move TalkBack's focus there.
- VoiceOver on iOS went to the alert's own element as it opened and read
  its name ("a3 Title"), then, moving forward, the title as a heading, the
  message, Cancel and Delete; keyboard focus on Cancel did not move it
  there either. Three elements had the title as their label in the named
  `AlertDialog` fixtures (`a2` to `a5`, `a7`, `a12`), two in `a8`, `a13`
  and `a14`.
- On the web every `AlertDialog` named by its title, round it or with
  `semanticLabel` alone, kept its own route-naming node inside the alert
  as a named element with no role (`generic "a3 Title"`; `a2` to `a5`,
  `a7`, `a12`, `a13`). With `semanticLabel` alone, as C09 builds it, the
  alert had no accessible name (`web_name.txt`); VoiceOver on macOS, in
  the second C09 recording, named it from its content, "Delete 3 photos?
  alert dialog", and then read the inner node as a group as well. In the
  first, with the outer name too, it announced only the group. The named
  `Dialog(semanticsRole: SemanticsRole.alertDialog)` (`a14`) had no such
  node: FL-721's workaround, not built (`web_tree.txt`; FL-721).
- `barrierDismissible: false` (`a12`) and `showCupertinoDialog` (`a9`):
  Escape did nothing; Back closed them on Android. The Cupertino alert's
  buttons took no focus anywhere.
- `CupertinoActionSheet` (`a10`): the dialog role, named "Alert"; on the
  web Tab left it for the browser and DOM focus was on `flutter-view`.

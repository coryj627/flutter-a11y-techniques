# C08 probe: modal dialogs

Run on 2026-12-09, Flutter 3.47.5, before the C08 examples were decided.
The fixture is a second entry point and not part of the app
(`probe.dart.txt`, the source as it ran last). A status bar at the bottom
of the screen, outside the Navigator so that no barrier hides it, shows:

- `KF:` the node with Flutter's keyboard focus, named by the first text
  under it (`scope:...` for a scope with no focused child).
- `Log:` what happened: `d1 opened`, `d1 closed`.

Above the buttons is "Behind", a button that stands for the screen behind
the dialog, and after them "After". Each fixture is a button, `open dN`,
that opens it; each dialog has a title "dN Title", a message "dN body",
and two buttons, "dN Cancel" and "dN OK", that close it.

## Fixtures

| # | Fixture |
| --- | --- |
| d1 | `showDialog`, an `AlertDialog` |
| d2 | `showDialog`, a `SimpleDialog` |
| d3 | `showDialog`, a `Dialog` with plain `Text` |
| d4 | the same, the title `Semantics(headingLevel: 2)` |
| d5 | `AlertDialog` with `semanticLabel` |
| d6 | `AlertDialog`, the title `headingLevel: 2` |
| d7 | `Dialog`, the title `Semantics(namesRoute: true, headingLevel: 2)` |
| d8 | `Semantics(namesRoute: true, label: "d8 Name")` round a `Dialog` with plain `Text` |
| d9 | `showGeneralDialog`, dismissible, a `Dialog` in it |
| d10 | `Navigator.push` of a `RawDialogRoute` with `traversalEdgeBehavior: closedLoop`, dismissible, a `Dialog` in it |
| d11 | `showCupertinoDialog`, a `CupertinoAlertDialog` |
| d12 | the same, `barrierDismissible: true` |
| d13 | an `OverlayEntry` with a `ModalBarrier` and a card, no route |
| d14 | `showDialog`, `Dialog.fullscreen` |
| d15 | `showAdaptiveDialog`, `AlertDialog.adaptive` |
| d16 | `showDialog`, `AlertDialog`, `barrierDismissible: false` |
| d17 | `Dialog`, the title `Semantics(header: true)` only |
| d18 | `showDialog` with `requestFocus: false`, an `AlertDialog` |
| d19 | `SimpleDialog` with `semanticLabel`, the title `headingLevel: 2` |
| d20 | `Semantics(namesRoute: true, label:)` round a `Dialog`, the title `Semantics(container: true, headingLevel: 2)`, the message `Semantics(container: true)`: the mechanism of C08 `good-material` |
| d21 | `Semantics(namesRoute: true, label:)` round a `SimpleDialog` with `semanticLabel`, the title a heading |
| d22 | `AlertDialog` with `semanticLabel`, the title `headingLevel: 2` |
| d23 | `Semantics(namesRoute: true, label:)` round an `AlertDialog` with `semanticLabel`, the title a heading |
| d24 | `Semantics(namesRoute: true, label:)` round an `AlertDialog`, the title a heading |
| d25 | `Dialog`, the title `Semantics(container: true, namesRoute: true, headingLevel: 2)`, the message a container |

## Files

| File | What |
| --- | --- |
| `flutter_test.txt` | Widget tests as Android and as iOS (`probe_test.dart.txt`): the semantics tree with the dialog open, the route's name, whether "Behind" is in the tree, eight Tabs, Escape, and the same opened from the keyboard and closed with Escape |
| `web.txt` | Chromium with `navigator.platform` as a Mac and as Linux (`probe_web.spec.js.txt`, `p08c.config.js.txt`): the dialog element's role, `aria-modal`, `aria-label` and `aria-describedby`; Chromium's tree (role, name, description, modal, headings); DOM focus; eight Tabs; Escape; Enter; and a click on Cancel. `d1` to `d18` in a first run, `d19` to `d25` in a second (both in the file) |
| `web_axdump.txt` | Chromium's whole tree with `d1`, `d3`, `d14` and `d19` to `d25` open |
| `web_default_focus.txt` | The C08 example's dialog three ways, measured for where DOM focus goes when it opens (`web_default_focus.spec.js.txt`): FL-702 |
| `web_hover.txt` | FL-484 in C08, on the release build (`probe_web_hover.spec.js.txt`): `good-material` as Linux, 10 runs each. With the mouse resting on the example screen's Back for a second, Tab to Share trip, Enter, and Escape as soon as Cancel is on the page (75 to 97 ms after Enter): the first Escape left the dialog open in 20 of 20 (both sets of 10); a second Escape about two seconds later closed it in 10 of 10, and Tab to Cancel and Enter closed it in 10 of 10. The control, the mouse at the bottom of the page: the first Escape closed it in 10 of 10 (98 to 135 ms) |
| `ios.txt` | The iOS 27.2 simulator, iPhone 17 (`ProbeC08UITests.swift.txt`, `ios_probe.sh.txt`): `testTree`, the elements with the dialog open and whether "Behind" is there; `testKeys`, six Tabs, Command+period, and the same opened from the keyboard; `testVoiceOver`, for 15 fixtures, what VoiceOver says when the dialog opens from a double tap, then seven moves forward and nine back |
| `android-tree.txt` | The Android 17 emulator (`ProbeC08Test.kt.txt`, `android_probe.py.txt`): the app's window with the dialog open, every node with its class, description, pane title, heading, focus and actions; then the keys: six Tabs, Escape, Back where Escape did not close it, and the same opened from the keyboard |
| `android-talkback.md`, `android-talkback-markers.txt` | The same emulator with TalkBack: what TalkBack said when the dialog opened from a double tap (the click action), and on each part of it, by marker |

## What it showed

The findings are in the [C08 spec](../../../specs/C08-modal-dialog.md),
section 7, and the limitations they led to are FL-700 to FL-703, and
additions to FL-440 and FL-480, in the
[limitations log](../../../flutter-limitations.md). In short:

- No Material dialog is named on the web by its own parameters
  (FL-700); `Semantics(namesRoute: true, label:)` round it names it
  (`d20`, `d21`, `d23`, `d24`).
- A `Dialog`'s plain text is merged into its node, and on the web lost
  (FL-701, `d3`, `d7`, `d8`).
- Every route's barrier, and the `ModalBarrier` in the overlay, took the
  screen behind out of every tree.
- `showDialog` kept Tab in the dialog everywhere; `showGeneralDialog` let
  it out on the web (FL-703, `d9`); `requestFocus: false` (`d18`) and the
  overlay (`d13`) left focus behind.
- On Android the route's name is the pane title of the app's root view:
  "Alert" or "Dialog" for `AlertDialog` and `SimpleDialog`, the label
  where one is given, a single space for a route with no name, and the
  screen's own for the overlay.
- On iOS VoiceOver has no dialog role; it reads the dialog's first
  element when the dialog opens, which with `d20`'s naming is the title
  twice, as the dialog and as the heading.
- `CupertinoAlertDialog`: named "Alert" everywhere; its actions take no
  keyboard focus; with `showCupertinoDialog`'s defaults no key closed it
  on the iOS simulator (FL-440).

# C10 probe: bottom sheets

Run on 2026-12-09, Flutter 3.47.5, before the C10 examples were decided.
The fixture is a second entry point and not part of the app
(`probe.dart.txt`, the source as it ran last). A status bar at the bottom
of the screen, outside the Navigator so that no barrier hides it, shows:

- `KF:` the node with Flutter's keyboard focus, named by the first text
  under it (`scope:...` for a scope with no focused child).
- `Log:` what happened: `s1 opened`, `s1 closed`.

Above the buttons is "Behind", a button that stands for the screen behind
the sheet, and after them "After". Each fixture is a button, `open sN`,
that opens it; each sheet has a title "sN Title" (a level-2 heading,
except in `s1`), a message "sN body", and two buttons, "sN Cancel" and
"sN OK", that close it.

## Fixtures

| # | Fixture |
| --- | --- |
| s1 | `showModalBottomSheet`, its defaults, plain `Text` |
| s2 | `showModalBottomSheet(showDragHandle: true)`, the title a heading, the message a container |
| s3 | `s2` with `Semantics(container: true, role: SemanticsRole.dialog, namesRoute: true, label:)` round the content |
| s4 | `s2` with `Semantics(container: true, namesRoute: true, label:)` round it, no role |
| s5 | `s2` with `Semantics(container: true, scopesRoute: true, explicitChildNodes: true, namesRoute: true, label:)` round it, no role |
| s6 | `s3` with `scopesRoute` and `explicitChildNodes`: the mechanism of C10 `good-material` |
| s7 | `s3` with `sheetAnimationStyle: AnimationStyle.noAnimation` |
| s8 | `s2` with `isDismissible: false`: C10 `bad-not-dismissible` |
| s9 | `s2` with `requestFocus: false` |
| s10 | `s3` with `autofocus` on Cancel |
| s11 | `showBottomSheet(showDragHandle: true)`, a persistent sheet: C10 `bad-persistent` |
| s12 | `showCupertinoModalPopup`, a `CupertinoPopupSurface` |
| s13 | `s12` with `semanticsDismissible: true` |
| s14 | `showCupertinoSheet(showDragHandle: true)` |
| s15 | `s12` with `s3`'s `Semantics` round it |
| s16 | `s12` with `s6`'s `Semantics` round it: the mechanism of C10 `good-cupertino` |
| s17 | `s2` with `sheetAnimationStyle: AnimationStyle.noAnimation` |

## Files

| File | What |
| --- | --- |
| `flutter_test.txt` | Widget tests as Android and as iOS (`probe_test.dart.txt`), `s1` to `s15`: the semantics tree with the sheet open, the route's name, whether "Behind" is in the tree, six Tabs, Escape, and the same opened from the keyboard and closed with Escape |
| `web.txt` | Chromium with `navigator.platform` as a Mac and as Linux (`probe_web.spec.js.txt`, `p10.config.js.txt`): the route and dialog elements' role, `aria-modal`, `aria-label` and `aria-describedby`; the drag handle's size; Chromium's tree (role, name, modal, headings) and whether "Behind" is in it; DOM focus; eight Tabs; Escape; and the same opened from the keyboard. `s1` to `s15` in a first run, with the `AXDUMP` lines of Chromium's whole tree for some, and `CONTROL`, a plain HTML `dialog` opened with `showModal()`, for Tab; `s15` to `s17` in a second (both in the file) |
| `ios.txt` | The iOS 27.2 simulator, iPhone 17 (`ProbeC10UITests.swift.txt`, `ios_probe.sh.txt`): `testTree`, the elements with the sheet open and whether "Behind" is there; `testKeys`, six Tabs, Command+period, and the same opened from the keyboard; `testVoiceOver`, for 12 fixtures, what VoiceOver says when the sheet opens from a double tap, then seven moves forward and nine back |
| `android-tree.txt` | The Android 17 emulator (`ProbeC10Test.kt.txt`, `android_probe.py.txt`): the app's window with the sheet open, every node with its class, description, pane title, heading, focus and actions; then the keys: six Tabs, Escape, Back where Escape did not close it, and the same opened from the keyboard |
| `android-talkback.md`, `android-talkback-markers.txt` | The same emulator with TalkBack: what TalkBack said when the sheet opened from a double tap (the click action), and on each part of it, by marker |

## What it showed

The findings are in the [C10 spec](../../../specs/C10-bottom-sheet.md),
section 7, and the limitations they led to are FL-740 and FL-741, and
additions to FL-480, FL-484 and FL-703, in the
[limitations log](../../../flutter-limitations.md). In short:

- No sheet is a dialog. `showModalBottomSheet`'s route is named "Dialog"
  on Android and nothing on iOS, and on the web is an element with no
  role, `aria-label="Dialog"` as Linux and `""` as a Mac;
  `showCupertinoModalPopup` and `showCupertinoSheet` have no route node
  at all (FL-740).
- `Semantics(role: SemanticsRole.dialog, namesRoute: true, label:)` round
  the content gave Chromium a modal dialog named by the title (`s3`,
  `s15`), but on Android the sheet's own "Dialog" still named the route;
  with `scopesRoute` and `explicitChildNodes` too (`s6`, `s16`) the pane
  title was the title on Android, and the dialog the same on the web.
- On the web the browser's focus stayed on `flutter-view` when a sheet
  with no node of its own named by the title opened (FL-741); with one it
  went to the title.
- Every modal sheet's barrier took the screen behind out of every tree;
  the persistent sheet (`s11`) left it, took no focus, and did not close
  on Escape.
- Tab stayed in every modal sheet on Android and iOS; on the web it went
  out to the browser between rounds (FL-703), as it did from the plain
  HTML `dialog`.
- On Android TalkBack said the pane title as a sheet opened, then went
  to its first element: "Dialog" for every Material sheet whose own
  route node names it (`s1`, `s2`, `s3`, `s8`), the title where the
  content scopes the route (`s5`, `s6`, `s16`); then the drag handle,
  "Dismiss Button", in the Material sheets, the title as a heading in the
  Cupertino popup and sheet (`s12` to `s14`, whose pane title did not
  change), and in `s16` the body, past the title it had just said. The
  persistent sheet (`s11`) made TalkBack say nothing.
- On Android, Back with the persistent sheet (`s11`) open closed the app:
  the probe's screen was the app's only route, and the sheet a local
  history entry of it. The C10 examples' screens are pushed routes; Back
  is measured there by `C10BottomSheetTest`.
- On iOS VoiceOver has no dialog role: a Material sheet opened on its
  drag handle, "Dismiss Button", named or not; a Cupertino popup on its
  title, "Title Heading"; `s3`'s and `s15`'s named element was read on
  its own, `s6`'s and `s16`'s was not.
- Escape and Command+period closed every modal sheet whose barrier can be
  dismissed; not `s8`, `s14` or `s11` (FL-480).
- The Material drag handle is a button "Dismiss", 48 by 48, with no
  keyboard focus. The scrim is a node "Scrim" with the dismiss action on
  Android, iOS and a Mac. The Cupertino popup's barrier has no node unless
  `semanticsDismissible` is set (`s13`: a node "Dismiss" with the dismiss
  action).

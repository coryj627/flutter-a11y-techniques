# I13 probe: what happens to focus, and to a row's node, when a row moves

Run on 2026-12-24, Flutter 3.47.5, before the I13 examples were settled. The
fixtures are `probe.dart.txt`, a second entry point and not part of the app.

## Fixtures

Four trails. Each fixture has a button "Before dNN", the control, a button
"After dNN", and lines the tests read: the order, what has Flutter's keyboard
focus, every press, and the status line.

| # | Fixture |
| --- | --- |
| d01, d02, d14 | `ReorderableListView` of `ListTile`s with Move up and Move down `IconButton`s in each row; d02 disables them at the ends; d14 has each tile in a `Card` |
| d03, d15 | `ReorderableList` with a `ValueKey` on each row, and `CupertinoButton`s; d15 with `IconButton`s |
| d04, d05 | d03 with a `GlobalKey` on each row; d05 disables the buttons at the ends |
| d06 | Control: a plain `Column` of the same rows, no reorderable list |
| d07, d19, d20, d21 | Buttons below the list, for the trail chosen with a radio button. d07 and d19: `RadioListTile`s, d19 disabled at the ends. d20: `ListTile(leading: Radio())`. d21: `CupertinoListTile` with a `CupertinoRadio` |
| d08, d09, d16, d22 | Two lists, `Draggable` and `DragTarget`. d08, d09: a button in each card; d16: no button; d22: one button below that never moves |
| d10, d11 | `ReorderableListView` as it comes; d11 with a trailing button |
| d12, d13 | `Dismissible` rows, I05's ground: fixtures only, used for nothing here |
| d17, d18 | d01 with `requestFocus()` on the button pressed, after the frame (d17) or at once (d18): measured, never a candidate |
| e01 to e06 | The six examples as they were first written. e02 still had a `ValueKey` on its rows and the default unchosen radio button |

## How to read the files

| File | What |
| --- | --- |
| `web_focus_round1.txt`, `web_focus_round2.txt` | `i13_probe.spec.js.txt`: after each key, `document.activeElement` and Flutter's focus, in one read. The lines "html" are the control: a plain HTML list whose rows are moved with `insertBefore` |
| `web-voiceover-first-recording.md` | Not the probe app: the first recording of I13's own web VoiceOver walk (2026-12-25), which failed. Two things were not yet allowed: the hint "You are currently on a selected radio button", and "Back" after the move in `bad-focus-lost` |
| `web-voiceover-second-recording.md` | The second recording of that walk (the same day), which failed too: words lost in two rows, and a lone "group", not yet allowed, after the move in `bad-focus-lost` |
| `web-voiceover-third-recording.md` | The third (the same day), the first with the wait before each command: five examples passed, and `bad-focus-lost` failed. Not yet allowed: "Back and 1 more item and 1 more item group" after the move. Lost: the button's own words in one row, of which only its tooltip and hint were heard. One attempt of `bad-drag-only` stopped because the walk did not find Back while its tooltip was shown. The fourth passed: `docs/evidence/I13/voiceover-web.md` |
| `web_rows.txt` | The rows' ARIA tree and Tab stops, d10, d19 to d22. The unnamed group between the radio group and its radio buttons in d19 and d21 comes from these lists' default scroll physics; the examples' lists have `NeverScrollableScrollPhysics` and no such group (2026-12-25) |
| `flutter_test.txt` | `i13_probe_test.dart.txt`: the same presses, as Android and as iOS. Its four failures are d08 and d09, whose rows are too wide for the test font (a layout overflow, nothing about focus). `i13_shape_test.dart.txt` dumps the rows' semantics |
| `android-tree.txt` | `ProbeI13Test.kt.txt`, run by `probe_android.py.txt` on the Android 17 emulator: the trees, the list's own actions performed, the keys, the Tab stops |
| `android-talkback.md`, `android-talkback-markers.txt` | TalkBack's speech per marker, and where its focus was |
| `ios.txt` | `ProbeI13UITests.swift.txt`, run by `ios_probe.sh.txt` in the iPhone 17 simulator, iOS 27 |

## Findings

1. **Web: a button in a row that moves loses the browser's focus.** In d01,
   d02, d04, d05, d08, d14 and d06, a plain column, `document.activeElement`
   is `body` after the first press, and the next Enter does nothing. Plain
   HTML does the same, so this part is the browser's. A row whose neighbour
   is moved instead keeps focus, in HTML and in d06. Calling `focus()` after
   the move repairs it in HTML.
2. **Web: with a `ValueKey` in a `ReorderableList` (d03, d15) focus goes to
   the last control used outside the two rows that changed places**, often
   another trail's button.
3. **Web: `requestFocus()` after the frame (d17) gives back Flutter's focus
   and not the browser's**; at once (d18) it repairs nothing.
4. **Web: buttons below the list (d07, d19 to d22) keep focus** on every
   press until one is disabled at the end, where focus goes to the control
   before it, the trail's radio button (FL-633).
5. **Off the web** d01 and d04 keep focus in the button; d03 loses it as on
   the web (finding 2).
6. **A `RadioListTile` in a reorderable list (d07, d19) is two nodes**, the
   list's actions on the outer one, which has no name. With
   `ListTile(leading: Radio())` (d20) the radio button has none.

7. **Android and iOS, the keyboard** agree with the widget tests: d01 and the
   good examples (e01 to e03) keep focus; e06 loses it, and the second press
   moves Lake loop, not Fern walk; d02 hands it to another trail's button at
   the start of the list.
8. **After the list's own Move down (Android)** TalkBack says the status line,
   and its focus goes to the first control on the screen (e01, e02, e04). The
   control, the same node's click action, leaves it where it was.
9. **After a move button** TalkBack's focus and VoiceOver's cursor stay on it
   in e01 to e03, also where it is disabled at the end. In e06 both go to the
   first control.
10. **iOS, d19:** VoiceOver stops on the unnamed node, "Actions available",
    before each trail. In e01, e02 and e04 a trail is one stop.
11. **e05 as first written** read all four trails and the instruction as one
    text on Android and iOS; its rows are `ListTile`s now.

Not usable: TalkBack's next-item steps (`altright`, `swipe` in
`android-talkback.md`) moved nothing, so they show nothing about the unnamed
node. Two tests in `ios.txt` stopped early, so their last rows are
missing, and nothing here or in the entries rests on them: the drag test at
e05 (finding 11), its last fixture, and the VoiceOver test at the second of
d01's two presses, its last row, where XCUITest found the button not hittable.
The VoiceOver test had no `defer` round its `enable()` and left VoiceOver on;
the copy here has one, and has not been run since.

# iOS probe: an app whose tree empties, and a tap that is lost, on CI's simulator

Run on 2026-12-24 (UTC) on GitHub's `macos-latest` image with an iPhone 17
simulator on iOS 26.5, from the throwaway branch `probe-ios-f15-c14` (run
51469060600). Flutter 3.47.5.

Two iOS tests failed now and then on CI and never on the local iOS 27.2
simulator (30 of 30 repeats passed):

- F15's tests that send keys: "No matches found" for the text field, just
  after a key (`testDownAndEnterChoose`, `testEscapeClosesTheList`).
- C14's `testEveryExampleExposesItsButtonAndItems`: the Cupertino menu
  still shown ten seconds after a tap on Date.

## What CI's recordings show

From the result files of run 51143428069, attempt 1 (screen recordings,
steps and accessibility trees):

- **F15 (`bad-no-label`):** the field was on the screen throughout, with
  the right text, "lo", and its list. The key "o" made the on-screen
  keyboard go away and come back. The field could still be read for about a
  second; then, as the keyboard came back, the whole app was gone from the
  accessibility tree. In the tree saved at the failure the app's window
  holds one empty element with no size, and the keyboard is there as usual.
- **C14 (`good-cupertino`):** the tap was sent 1.5 seconds after the tap on
  Sort, at the middle of Date, with the menu open and still. Date is drawn
  pressed, then not pressed, and "Sorted by: Name" does not change: the tap
  was cancelled between its press and its release.

## How it was measured

Each test ran for 25 minutes in two jobs at once (`probe_ci.yml.txt`).

- `probe_tree.swift.txt`: opens `bad-no-label` or `good-dropdown-menu`,
  types "l", then sends six keys with `typeKey`, "o" and Delete in turn,
  and reads the tree for three seconds after each. When the field is gone
  it waits 45 seconds, then tries a key, a tap, and Home and back.
- `probe_tap.swift.txt`: opens `good-cupertino` or `good-anchor`, and four
  times opens the menu and taps Date. A tap after which the menu is still
  shown four seconds later is counted as lost, and Date is tapped again.

## What was found

| | Tried | Failed | After it |
| --- | --- | --- | --- |
| Keys (`ci_ios_26_5_tree.txt`) | 308 | 1, on `bad-no-label` | the tree did not come back in 45 seconds, nor after a key, a tap, or Home and back; the next launch had it |
| Taps on Date, `CupertinoMenuAnchor` (`ci_ios_26_5_tap.txt`) | 300 | 1, "Sorted by: Name" unchanged | a second tap closed the menu |
| Taps on Date, `MenuAnchor` (same file) | 300 | 0 | |

## What the tests do about it

- F15 sets aside a launch in which nothing of the app can be read, and
  opens the example again, up to three launches. Each prints an `F15TREE`
  line.
- C14 taps Date once more when the first tap changed nothing. Each second
  tap prints a `C14TAP` line.

Both were run once with the fault put in by hand: the app dropping its
semantics after a key, and the first tap left out. Each test recovered.

## Not known

- **Why the tree empties,** and whether Flutter, iOS or the test tool does
  it. The probe reads the tree through XCUITest only, so it does not show
  whether VoiceOver would lose the app as well. It has been seen only on
  the simulator, on iOS 26.5. Until that is known it is not in
  `docs/flutter-limitations.md`.
- **What cancels the tap.** One loss in 300 against none in 300 does not
  show that the Cupertino menu is at fault. In a widget test of
  `CupertinoMenuAnchor`, 192 combinations of when the tap starts and how
  long it is held lost only the 16 that began on the menu's first frame,
  before it had grown.

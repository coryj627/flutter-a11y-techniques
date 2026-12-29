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
  holds one empty element with no size, and the keyboard is there as usual
  (`ci_ios_26_5_lost_tree.txt`, without the keyboard's keys).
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

`LOST` in the tree probe means that the field and the status line were
both gone; it does not say that the rest was. That the whole tree goes is
from the tree CI saved at the failure.

## What was found

| | Tried | Failed | After it |
| --- | --- | --- | --- |
| Keys (`ci_ios_26_5_tree.txt`) | 308 | 1, on `bad-no-label` | the tree did not come back in 45 seconds, nor after a key, a tap, or Home and back; the next launch had it |
| Taps on Date, `CupertinoMenuAnchor` (`ci_ios_26_5_tap.txt`) | 300 | 1, "Sorted by: Name" unchanged | a second tap closed the menu |
| Taps on Date, `MenuAnchor` (same file) | 300 | 0 | |

## Why the tree empties

Found on 2026-12-25, on Flutter 3.47.5, with a second probe that records
what the framework sends and what the app itself holds. Two faults of
Flutter's follow one another:

1. The field leaves the semantics tree for one update and comes back while
   its suggestions are open. The framework then names the suggestions'
   node, which the engine has dropped, and does not send it
   ([FL-048](../../../flutter-limitations.md#fl-048)).
2. The iOS engine makes an empty node for the missing one, with the root's
   id, which can overwrite the root
   ([FL-049](../../../flutter-limitations.md#fl-049)).

The results are in `cause_results.txt`, in this order:

- The app's own state at a loss (run 51713314033): the root has no size and
  no children, while Flutter's tree has 21 nodes. So the app has lost the
  tree, not the test tool.
- What the framework sent (run 51721999149): the 3 launches of 226 that
  lost the tree are the 3 with a faulty update.
- A faulty update sent on purpose: the tree was lost in 4 of 4 launches.
- VoiceOver on the local iOS 27.2 simulator, on a screen of Flutter's own
  widgets: first the open menu's items were lost, and in a second run the
  whole page.
- A widget test that keeps the engine's list of nodes beside what the
  framework sends.

The sources, as last run: `probe_cause_app.swift.txt` (the app delegate),
`probe_cause_main.dart.txt` (the binding that records the updates, and the
screen for VoiceOver), `probe_cause_uitest.swift.txt` and
`probe_cause_widget_test.dart.txt`. The first VoiceOver run used an earlier
form of the screen, without the lines that change in number.

## What the tests do about it

Each test may recover once in a run, and prints a line when it does. The
probe's rates make a second loss in one test unlikely, so an example that
fails every time, or often, still fails its test. A fault of the app's own
that is as rare as these would pass; the lines in CI's logs show how often
a recovery was used.

- F15 sets aside the launch and opens the example again (`F15TREE`), only
  when no element in the app's window has a label or an identifier. A
  window that has lost only some of its elements fails the test.
- C14 opens the example again and judges it from the start, where a single
  tap on Date must choose it (`C14TAP`).
- I16 opens the example again when a tap on its button left the example's own
  screen shown (`I16TAP`; the evidence is under "I16's lost tap", below).
- Since 2026-12-29 CI runs a shard's one failed test once more, whichever it is,
  and shows a warning if it then passes (D33 in `docs/requirements.md`,
  [probe](../ios-retry/README.md)).

`injected_faults.txt` has local runs of F15 and C14 with the faults put in by
hand: once, where each test recovered, and every time, where each failed. I16
has no such run yet.

## I16's lost tap

On 2026-12-28, in run 52347231973, the first tap of
`testTabStopsOnEachCrumbAndEnterAndSpaceOpenIt` did not open the shop. Seven
more taps in the same test did. The screen recording shows C14's fault again
(`ci_i16_tap.txt`): the button's ripple grew for 0.05 seconds and was gone 0.07
seconds later, and the page stayed. A Material ripple fades out in 75 ms when
the press is cancelled and in 375 ms when it is a tap (`_kCancelDuration` and
`_kFadeOutDuration` in Flutter 3.47.5's `ink_ripple.dart`). So the button got the
press and then a cancel, and its `onPressed` was not called. What cancelled the
press was not looked at.

## I15's lost tap, and C03's

On 2026-12-28 two more tests failed on a tap that did nothing
(`ci_i15_c03_taps.txt`). The recordings show different things.

- **I15 (run 52393602126) is I16's fault again.** The ripple grew for 0.06
  seconds and was gone 0.08 seconds later, and the app did not open. It was the
  82nd test of its shard, with no wait before the tap. The test's first three
  taps, on the same button of three other examples, worked.
- **C03 (run 52393593394): the cause is not known.** Its tap was the first on a
  simulator that had just started. XCUITest waited 27 seconds before it sent the
  tap, and sending it took 6 more. The link was never drawn pressed. That does
  not rule out a cancelled press: `InkWell` draws nothing for one that is
  cancelled before `onTapDown`.

C02's failure in run 51840543867 has C03's signs: the first tap of its shard,
after a wait of 33 seconds. In eight failed shards' logs, 3 of 7,584 taps and
keys waited more than 5 seconds. Each was the first of its shard, and 2 of the 3
did nothing. So the wait and the loss go together, which does not say why. A tap
thrown away before the first test might help; it has not been tried.

S11's lost tap in run 50986061307 came in the middle of its shard with no wait,
as I15's did. Its recording was not looked at.

## I04's lost key

On 2026-12-29, in run 52471146260, the f of "leafy" did not reach the note of
I04's `good-turn-off` (`ci_i04_key.txt`). The l, e and a before it and the y
after it did. The page's shortcut for f did not run either: the test's check that
the favourites were unchanged passed. Where focus was when the f was sent is not
known, as XCUITest cannot see Flutter's focus, so a moment without focus is not
ruled out. The test sends an f only once, since a second could undo what a first
had done. The shard was stopped at its time limit, so it kept no recording. The
test's own notes tell of letters that did not arrive on the local simulator
either.

## S15's two lost taps

The same day, in run 52471929363, two taps in a row changed nothing in S15's
`testButtonsKeepTheHintOutOfTheLabel`, 13 seconds apart, each about 6 seconds
after its example had been launched. The five taps before them and the one after,
in the same test, worked, and so did all eight when CI ran the test again
(`../ios-retry/ci_first_use.txt`).

The recording shows I16's fault both times (`ci_s15_taps.txt`): the button's
ripple grew for 0.03 to 0.04 seconds and was gone 0.06 seconds later. XCUITest
had recorded the two taps just as it had the one before them, which worked: a
press and, 0.05 seconds later, a lift at the same point. So the app got each
press and then a cancel.

Two in a row are not what single losses at 1 in 600 would give. Whatever cancels
the presses seems to last for some seconds, or to come back, across a new launch
of the app. What it is was not looked at.

## Not known

- **Why the page leaves the semantics tree for one update** while the
  keyboard moves. The keyboard's height in that frame was not recorded.
- **Which faulty update empties the tree,** and which loses only the
  overlay. The source says that it depends on the order of a hash map. A
  model of that loop agreed with some runs and not with others, so it is
  not kept here.
- **Android and an iPhone.** Neither was tried.
- **What cancels the tap.** One loss in 300 against none in 300 does not
  show that the Cupertino menu is at fault. In a widget test of
  `CupertinoMenuAnchor`, 192 combinations of when the tap starts and how
  long it is held lost only the 16 that began on the menu's first frame,
  before it had grown.

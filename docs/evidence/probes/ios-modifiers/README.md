# iOS probe: when a key sent with a modifier loses it on CI's simulator

Run on 2026-12-21 on GitHub's `macos-latest` image (macos-26-arm64, Xcode
26.6, an iPhone 17 simulator on iOS 26.5), in the throwaway pull request
268, and once on a local iOS 27.2 simulator (Xcode 27.2). Flutter 3.47.5.

The UI tests send Escape as Command+period (I08) and Shift+Tab with
`XCUIElement.typeKey(_:modifierFlags:)`. On CI these now and then arrived
without the modifier, as a plain "." or a Tab, and the tests that set
such a launch aside and opened the example again lost the key in each of
three launches (C10, C14 and F15 on wave 6's pull requests,
docs/waves/wave-6.md). The probe asks when the modifier is lost and what
stops it.

## How it was measured

One test, added to `C14MenuButtonUITests` on the probe branch, opens C14's
`good-anchor` with the app's key log (`?keylog=1`) and reads the log after
each key. Nothing has keyboard focus when the first key is sent, and the
menu is closed, so neither Escape nor "." does anything: the example's
status line stayed on screen in every launch. The workflow ran only this
test, in two jobs at once (`probe_ci.yml.txt`).

- `probe_ways.swift.txt`: Command+period sent four ways, five launches a
  way and six presses a launch. `E` is a press the log counted as Escape,
  `x` one it did not.
- `probe_shift_tab.swift.txt`: eight launches with no warm-up and eight
  after Command+period was sent until the log counted an Escape. In each,
  three Tabs and then three Shift+Tabs. For this run only, the key log on
  the probe branch added "+Shift" to the key's name while Shift was held.
  The same test with Shift+period after a plain letter in place of the
  Tabs gave `ci_ios_26_5_shift_period.txt`; before the log showed Shift it
  gave `ci_ios_26_5_warm_up.txt`, where only the warm-up counts can be
  read.

## What was found on iOS 26.5

**No way of sending Command+period arrived every time**
(`ci_ios_26_5_ways.txt`, two jobs, 30 presses a way in each):

| Way | Arrived as Escape |
| --- | --- |
| A `typeKey(".", modifierFlags: .command)`, as the tests send it | 24 and 26 of 30 |
| B `XCUIElement.perform(withKeyModifiers: .command)` round `typeKey(".", modifierFlags: [])` | 25 and 25 of 30 |
| C `perform(withKeyModifiers: .command)` round `typeKey(".", modifierFlags: .command)` | 0 and 0 of 30 |
| D `typeKey` of the Command key alone, then A | 26 and 26 of 30 |

**Every loss was at the start of a launch.** In ways A, B and D, 30
launches a job pair: the first press lost its modifier in 24 launches and
the second in 4 of those; none of the 122 presses after the first one
that arrived lost it. In the three later runs the warm-up's first
Command+period was lost in all 48 launches, and the first Escape arrived
on press 2 in 45, press 3 in 2 and press 4 in 1.

**Shift+Tab loses its Shift the same way**
(`ci_ios_26_5_shift_tab.txt`). With no warm-up, the
first Shift+Tab after three Tabs arrived as Tab in 6 of 16 launches; in 2
of those a later one did too. After the warm-up, all 48 Shift+Tabs in 16
launches arrived with Shift. This was first read as the warm-up keeping
Shift too; it does not (see "Each modifier has to arrive itself").

**Not explained:** Shift+period sent after a plain letter kept its Shift
in all 160 presses, with and without the warm-up
(`ci_ios_26_5_shift_period.txt`). Pressing a modifier key alone first
does not help (way D; C10's Shift alone, in its CI runs). Whether the
test tool or the simulator drops the modifier is not known.

## On iOS 27.2

`ios_27_2_ways.txt`: ways A, B and D arrived 30 of 30; way C 0 of 30, so
holding the modifier round a key that also names it sends the key without
it on both versions.

GitHub's `xcode-27` image (Xcode 27.2, iOS 27.2) was tried for the whole
suite in pull request 267's first two runs (50829628155, 50854397536). No
Command+period was lost, but the same tests took about 1.5 times as long,
three of four shards passed the two-hour limit even with the VoiceOver
tests skipped, and F03's keyboard check and I04's Command+V paste failed
in both runs. The image was not adopted.

## Each modifier has to arrive itself (2026-12-22, iOS 27.2)

After the warm-up was merged (pull request 267) and extended to more
suites, a local run on iOS 27.2 still lost Shift, after a Command+period
had arrived: C06's Shift+Enter acted as Enter in each of three launches.
Two more probes ran on the same C14 example, with the key log on the probe
branch showing each key event and the modifiers held.

**A lost Shift never reaches the app** (`ios_27_2_shift_after_command.txt`,
30 launches of ten Shift+Tabs, each after a plain Tab). A Shift+Tab that
arrived is four events, Shift down, Tab down, Tab up, Shift up; one that
lost its Shift is Tab down and Tab up only. The losses were always the
first Shift+Tabs of a launch, up to six in a row: after the first that
arrived, none lost its Shift. With no warm-up 3 of 6 launches lost at
least one, and with a Command+period seen to arrive first, 5 of 24.

**A key seen to arrive with its Shift keeps Shift for the launch**
(`ios_27_2_shift_warm_up.txt`, `probe_shift_warm_up.swift.txt`). Every
launch first waited for a Command+period to arrive, then sent up to eight
of the warm-up key, then four Shift+Tabs, each after a plain Tab:

| Shift warm-up | Launches in which it arrived | Launches after it that lost a Shift+Tab |
| --- | --- | --- |
| None, Command+period only | - | 12 of 24 |
| Shift+period | 21 of 24 | 0 of 21 |
| Shift+Enter | 20 of 24 | 0 of 20 |

In the 7 launches where eight presses did not arrive, the Shift+Tabs
after them were still lost in 4. So the state is kept per modifier, or
something that has not been identified; the probes show only that a
modifier seen to arrive goes on arriving.

## The same probe on iOS 26.5 (2026-12-22)

The Shift probe also ran on CI (`ci_ios_26_5_shift_warm_up.txt`, two jobs,
144 launches). There no Shift+Tab lost its Shift, with Command+period only
(48 launches) or with a Shift warm-up (96), and the Shift warm-up arrived
on the first press in 95 of the 96. So the loss after a Command+period was
seen on iOS 27.2 only.

It showed a fault in the first warm-up, though: in 4 of the 144 launches
none of its six Command+periods arrived, which failed the test. In those
launches Shift arrived.

## What the tests do with it

`openWarmedUp` (ios/RunnerUITests/TechniqueUITest.swift) opens an example
with the key log and, before the keys a test judges, sends Command+period
until the log counts an Escape, six at most, and then Shift+period until
the log counts a key that arrived with its Shift ("Shifted: 1"), 20 at
most. When one does not arrive the example is opened again, up to three
launches. Every UI test that sends a key with Command or Shift opens its
example with it; C11, C14, F13 and F15, whose only modifier is Command,
leave out the Shift. Control, which only I04 sends, is not warmed up: that
test runs on iOS 27 and later only.

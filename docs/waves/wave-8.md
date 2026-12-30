# Wave 8: navigation and complex components

Run from 2026-12-24 to 2026-12-29 by a principal and engineers in worktrees
of their own. It built the eight techniques of batch 9 (epic 46).

## What was built

| Technique | Pull request | Limitations added |
| --- | --- | --- |
| C07 Tabs | 276 | FL-850 to FL-855 |
| I16 Breadcrumb | 280 | FL-840 |
| C27 Charts | 275 | FL-870 to FL-873 |
| I15 Navigation structure | 279 | FL-830, FL-831 |
| I14 Scrolling regions | 283 | FL-820 to FL-827 |
| C17 Carousel | 282 | FL-860 to FL-866 |
| I07 Adjustable | 274 | FL-800 |
| I13 Drag and drop alternatives | 278 | FL-810 to FL-817 |

The rows are in the order the pull requests merged. Each technique also
added what it measured to entries that earlier techniques had opened. FL-890
came with pull request 272, below.

Eleven platform statuses are "limitation", each confirmed by the owner:

- C07 on Android and iOS: a tab has no role, and the bar and the panel have
  none (FL-850). On iOS it also counts that the group's name is a stop of its
  own, not read with the tabs (FL-320); Android does the same, but no Android
  source asks for more. On the web: the tab list has no name (FL-851), each
  tab is a Tab stop and the arrow keys do nothing (FL-852), and nothing ties a
  tab to its panel (FL-853).
- I07 on the web: an adjustable control has no name (FL-028).
- I14 on Android: a part that scrolls should be a focus stop of its own, with
  controls in it or not. No scroll view is one, and none has a parameter for it
  (FL-820). On the web, for a box of text alone: no scroll view takes focus,
  and each text widget that does either shows no focus or keeps its text out
  of the page (FL-820, FL-632, FL-245). A box with controls in it works there.
- I15 on Android: no bar gives both a list and labels that keep growing, at
  its defaults (FL-850, FL-550). On the web: no bar gives links (FL-831).
- I16 on iOS: VoiceOver reads the trail's name as a stop of its own and never
  with the first crumb, which an iOS source asks for (FL-320). Android does the
  same, but it is not counted there. On the web: no widget makes a link
  (FL-221).
- C17 on the web: nothing says "carousel" or "slide" (FL-860).

C27 and I13 apply on all three platforms. No example is a custom solution.
Four are borderline, and `docs/custom-solutions.md` says why: I13's two
reorderable lists, for how their rows are put together, and I14's
`good-controls-inside` and `good-sideways-cards`, for the callback that keeps
the focused control in view.

When all eight were built, each was checked once more against
`docs/technique-checklist.md`. No platform status changed. 286 adds
what was missing: I14's widget tests of the scroll views' semantics, the
trail's list in I16's Android test, reasons in the register, and what is so
now in FL-305, FL-800, FL-824, FL-852 and FL-855. It also has the mend for a
tap that CI's simulator lost ("Failures on CI", below).

## Changes outside the techniques

- **The scroll keys on the app's own pages** (272, decided by the owner). In
  a desktop browser Page Down did nothing when a page had just opened. The
  catalog, technique, about and not-found screens now make their scroll
  view the primary one. The example screens keep Flutter's default, because
  a primary scroll view takes the arrow keys from a `CupertinoSlider` or a
  picker that has only the browser's focus. 272 added FL-890 for this.
- **A shared listener for web VoiceOver walks.** `web_tests/vo/listener.js`
  reads VoiceOver from the first move of a walk to its end, and
  `web_tests/vo/speech_end.js` waits, before each command, until VoiceOver
  has given its hint for the stop before, which is taken as the end of its
  speech, or until a time limit set by the length of the words. A wait that
  ends at its limit is logged and fails nothing. All eight techniques use the
  listener; all but C07, which has waits of its own, use the shared wait. See
  "Test-tool findings".
- **The shared iOS VoiceOver walk names repeats** (in 275). `C03Walk` still
  counts two neighbouring stops that sound the same as one, but now also
  reports them, except at the end of the screen. C27 uses it; the results of
  the other techniques are unchanged.
- **The device lock keeps a stop signal** (281). A signal that came while a
  command was running could be lost, so that the command ran on, or could hang
  the tool. One that came while the command was being launched ended the tool
  and left the command running. A first signal during the clean-up was lost.
- **V05 Text scaling** (in 279). Its texts and FL-550 said that nothing
  lifts a navigation bar's labels past the cap. Computed font sizes do. The
  statuses are the same.
- **F18 Rating control** (in 274). Its doc, its spec and FL-691 said that a
  `CupertinoSlider` cannot word its value. It has no parameter for it, but
  I07's Cupertino example shows a workaround.
- **V14 Focus indicators** (in 283). Its spec left two questions open about the
  iOS transcript. The silent stop is the scroll view itself (FL-855). The trails
  that the walk left out are those that Flutter marks hidden (FL-823); whether a
  person's own swipe or a three-finger scroll reaches them is still not measured.
- **FL-048 and FL-049** (273): why F15's iOS tests now and then lost the
  app's whole accessibility tree on CI.

- **CI has a fourth Android shard** (271, merged on 2026-12-24, just before
  the first technique was started). Shard 1 of 3 had twice been stopped at its
  60-minute limit. The same pull request mended tests that failed on CI now
  and then, in V14, F15, C14 and V02. With this batch's classes shard 2 of 4
  was stopped too, so 286 made it five.

- **CI runs the Python tests side by side** (285). They ran one after another
  and were the longest part of the quick checks: 26 of 34 minutes on C17's
  pull request. With `tool/python_tests.py` they took 10 of 16. It passes only
  if every test was started once, or was left out by a skip in its class's or
  module's set-up.

- **CI runs a failed iOS test once more** (291, D33), if it is the only one of
  its shard that failed. If it then passes, the shard passes and the run's page
  shows a warning that names it. Its first use was in 291's own full run, on S15
  ("Failures on CI", below). Look at these warnings: a fault of the app's own
  that is as rare as a lost tap shows nowhere else.

No dependency changed.

## Decisions of the owner

- Until 2027-01-01 a pull request merges without Codoki's review, whose
  quota for the month is used up: on Codex's approval and GitHub's checks.
- After a merge of `main` that changes only the shared lists and links, a pull
  request may merge on GitHub's analysis and widget tests, Codex's approval
  and the local checks. If its own code, examples or device tests changed since
  its last fully green run, it still needs the checks those changes touch. The
  full phone and web checks run on `main` after the batch's last merge. They
  passed there with all eight techniques in (run 52347212557, aac77612).
- The Page Down fix covers the app's own pages only.
- A failed iOS test may be run once more on CI, though a rare fault of the app's
  own can then pass with only a warning (D33).
- The Tab fix (FL-826, 289) covers the example screens too. What it changes in
  three bad examples is accepted: I02's `bad-order-missing`, I03's
  `bad-opens-on-focus` and C07's `bad-panel-merged`.

## Test-tool findings

- **A capture that starts and stops round each step always has a gap.** I07
  went five review rounds on it: speech before, during and after a command,
  while the page was read, in the last wait. One listener for the whole walk
  closed it.
- **A command sent before VoiceOver has given its hint for the stop before can
  lose the next stop's words altogether.** Only the hint is then heard, and
  faster reading does not help. Why is not known. I07's start lost four of five
  with a wait for two seconds of no change, and none of five when the walk
  waited for the hint, or for 8 seconds. A phrase that does not change is not
  silence.
- **Silence counts only if the test was listening closely enough** to have
  heard any words. Otherwise the row is incomplete and is recorded again. A
  row that heard nothing now says what its verdict rests on (I15).
- **A row that is right on silence needs a row after it that must be heard.**
  Without one, a capture that has stopped looks the same as silence. C17's
  `bad-no-stop` had none; the last check found it, and 287 adds it.
- **A finished wrong row stays wrong.** Nothing heard later may weaken it.
  A row that heard only a hint or a notification is incomplete, never right.
- **While a web VoiceOver recording runs, nothing else on the Mac may open
  WebKit**, headless included: its pages reach VoiceOver. C27's first
  recording read another run's page.
- **Another program that comes to the front takes VoiceOver with it.** The walk
  then hears that program at 0, 0, 0, 0. On 2026-12-28 it was macOS's password
  dialog, and twice a background program of a mouse maker, which had also
  spoiled two recordings on 2026-12-04. The judge refused those two. The starts of
  2026-12-28 were stopped and gave no recording (`docs/evidence/probes/v06/`).
  Before a recording, look for open system dialogs.
- **After an update of Xcode, `xcrun simctl` can hang and leave a password
  dialog open.** It starts `xcodebuild -runFirstLaunch`, which wants to install
  a component, and the dialog stays when `simctl` is stopped. Open Xcode once
  and let it finish.
- **The VoiceOver settings that Guidepup needs are in `~/Library/Caches`** and
  can vanish. VoiceOver then does not start. Guidepup's own setup downloads them
  again.
- **Back's open tooltip names the button "Back" twice, in Chromium and in
  WebKit**, and a lookup for exactly "Back" then waits until the test's time is up
  (seen in Chromium). Move the pointer off Back first (I16's `focusBack`).
- **One read of an Android screen is not one moment.** The nodes are fetched
  one by one, so a read during a move can find focus on two controls (C14,
  277), and a read older than the move makes a helper press Tab once too
  often (C07, 284). After a key that must move focus, wait until focus has
  left its stop before the next key.
- **CI's iOS results hold a screen recording of a failed test.** It shows
  whether a tap reached the app: a Material button's ripple fades in 75 ms when
  the press is cancelled and in 375 ms when it is a tap (I16, 286).
- **VoiceOver can say the last tab twice, in other words.** In Chromium, a move
  on from "Profile tab, 3 of 3" once read "Profile tab, group, 3 of 3" with the
  cursor in the same place (V06, 2026-12-28). A walk that takes it for a new
  stop is judged wrong. V06's walk now records those words and does not judge
  them (288). The other walks that end in a tab were not checked for it.
- **A rule that lets something pass can hide what was dropped before it.** Given
  finished stops, V06's new rule let nothing wrong through in millions of
  made-up walks. Given phrases as VoiceOver says them, through the code that
  collects them, it let a repeat and a notification through. Test such a rule
  from what is said.
- **`openExample` on Android can scroll the example itself**, when what the test
  waits for (in C07 the change count, the example's last line) takes more than a
  second to come up. A test that depends on where a scroll
  view starts must check it and put it back. Where the page has nothing to
  scroll, the scroll goes to a view inside the example: on the local emulator
  it opened the next panel of C07's `good-material`, and moved the tab bar of
  `good-scrollable-icons`. With 289 the helper looks once more before it
  scrolls.
- **Playwright's `expect.poll` looks only once a second in the end.** It can
  miss a state that lasts less than that. Give it `intervals` (V06, 288).
- **`enable()` on the simulator's VoiceOver needs a `defer` that turns it
  off**, in probes too. One that threw left VoiceOver on, and five of the
  next technique's iOS tests failed because a tap only moved the cursor.
- **CI's browser reports Linux, and there an `AppBar`'s title names its
  route** (FL-304). A web test that compares a whole page's tree must set the
  platform before the page loads.
- **`pumpAndSettle` goes on by 100 ms a frame, and a one-step `drag` is no
  finger.** Measure what depends on a fling or an animation with 16 ms frames
  and many small moves, and again with slow frames (C17, FL-865).
- **Every merge puts all the other branches in conflict** in the shared lists
  (`docs/flutter-limitations.md`, `docs/custom-solutions.md` and the
  catalog's). Waiting for each merge before the next branch is brought up to
  date costs a round of checks and a review each time. The last branches were
  merged on this machine onto stand-ins for what `main` would be, one on top
  of the other, tested and reviewed there at once, and each was pushed when its
  turn came and `main` had exactly the stand-in's files.
- **The total in `docs/custom-solutions.md` can merge wrong with no
  conflict.** Two branches that each add two examples write the same new
  total. No test counts it yet.

## Failures on CI not caused by the pull request

- C14 on Android: `tabStaysInTheOpenMenu` (on 274). Fixed by 277.
- C07 on Android: `tabStopsAndArrowKeys` (on 280). 284 fixes the likely cause, a
  key sent before the last one's move was seen. CI's log shows no keys, so this
  is not proved. It failed again on 289, with the second panel open before any
  key that opens one. The likely cause is the scroll of the helper that opens an
  example, reproduced on the local emulator with a delay put in and not seen on
  CI (`docs/evidence/probes/c07/`, in 289). `theGroupIsNamedByTheVisibleLabel`
  failed too, twice (on `main` after 286, and on 290), with the Overview tab not
  in the group. The same scroll moves the tab bar of `good-scrollable-icons` and
  takes Overview out of the tree, on the local emulator in 6 of 6 openings, and
  in none of 6 with 289's change.
- C02 on iOS: `testBadLabelChanges…`, and C01 on iOS:
  `testBadCupertinoDisabledReportsEnabled` (on 275).
- C04 on iOS: `testGoodLinksAreFollowedOnceByATap` (on 283).
- I16 on iOS: `testTabStopsOnEachCrumbAndEnterAndSpaceOpenIt` (on 286). The
  recording in CI's results shows the button pressed and the press cancelled
  0.05 seconds later, as in C14 (`docs/evidence/probes/ios-lost-input/`). The
  test now opens the example again, once. Not yet tried with the fault put in
  by hand.
- I15 on iOS: `testTabReachesThePagesButton` (on 289). The recording shows a
  cancelled press, as I16's does.
- C03 on iOS: `testBadAppAlsoFollowsIsFollowedOnceOffTheWeb` (on 288). The
  cause is not known. It was the first tap on a simulator that had just started,
  and the link was never drawn pressed.
- I04 on iOS: `testAPageWideFActsWhereverFocusIsAndTypesInTheNote` (on 289). One
  letter of five did not reach the note, nor the page's shortcut for it
  (`docs/evidence/probes/ios-lost-input/`).
- S15 on iOS: `testButtonsKeepTheHintOutOfTheLabel` (on 291). Two taps in a row
  changed nothing, and all worked when CI ran the test again. The recording shows
  both presses cancelled, as I16's was (`docs/evidence/probes/ios-lost-input/`).
- V03 on Android: "NO_WINDOW_FOCUS", nine tests and then four after the
  script's own restart of the emulator (on 279).
- The device lock's own test,
  `test_command_that_will_not_stop_is_killed_after_the_grace_period`, ran out
  of its 15 seconds (on 279). 281 fixed faults found while looking into it and
  gives such tests 45 seconds. The log does not show whether a fault or a slow
  runner was the cause.

- Android shard 2 of 4 was stopped at the 60 minutes its tests may take, with
  no test failing (on 286). It needs 51 to 58 with this batch's classes, 75 in
  all. 286 makes it five shards; the slowest should take about 47.
- iPhone shard 1 of 4 was stopped at its job's 120 minutes twice. On 275 (run
  51840543867) C01's test above failed, the next test started, and nothing more
  came for 1 hour 40 minutes. On 289, in the run with I04's lost key, 176 of 192
  tests were done. They took 105 minutes, and 89 in the run before it, so the
  runner was slow. 291 allows 140, which helps the second kind only.

The first tap on a simulator that has just started can be lost. In eight failed
shards' logs, 3 of 7,584 taps and keys waited more than 5 seconds to be sent.
Each was the first of its shard (C02, C03 and C04), and C02's and C03's did
nothing (`docs/evidence/probes/ios-lost-input/`).

## Done after the eight techniques

Each in a pull request of its own, agreed with the owner:

- V06's sideways table has "Scroll left" and "Scroll right" buttons (288).
  Its web VoiceOver walk was recorded again on 2026-12-28 and passed.
- C17's web VoiceOver walk makes one more move after the silent turn of
  `bad-no-stop`, which must be heard (287). It was recorded again on 2026-12-28
  and passed.
- Tab scrolls the control it goes to into view, also after the page was
  scrolled away (FL-826, 289).

## Follow-ups not done

For the app:

- V14's list of trails is a scroll box of its own with buttons in it. Check that
  Tab brings them into view, as 289 does on a page.
- An unchosen `CupertinoRadio` is under 3:1 by default on a light page and on a
  dark one (FL-817). F08's `good-cupertino` uses that default. I13's has the
  workaround; F08 should take it or name the limitation.
- FL-320 on iOS is counted as a limitation by S09, C07 and I16, and not by
  F07, F08, F09, F14, F17, F18, C16, C17 and I13, which also have a named
  group. C17 and I13 say why: no iOS source of theirs asks for the group's
  name. One rule for all is for the owner to decide.
- The web app does not start until the Roboto font has come from Google's
  server, and waits without a limit. If the server refuses, the app opens with
  no text drawn. Measured in `docs/evidence/probes/web-font-start/`. It is the
  likely cause of the web examples that did not open in time (V01 on
  2026-12-04, V06 twice on 2026-12-24, a C06 test on 2026-12-27). A font of the
  app's own should mend it; not tried yet.
- A Tab pressed while a `TabBarView` slides, up to 290 ms after Enter, goes to
  a control of the panel that is leaving (a throwaway widget test). It needs a
  proper probe and an entry.
- In I14's box, 4 dp of a button's empty touch target can stay out of view
  after Tab; the drawn button is wholly in view.

For the native tests:

- About thirty older Android tests press a key again after one read of focus,
  as C07's did. Twenty (C08 to C11, C16, F12, F13, F15 to F18, I02 to I04, I08,
  S11, S17, V01, V02 and V14) fail at once when one read finds focus on two
  controls, as C14's did before 277. Some newer ones do too, among them I07's,
  V06's test of the table's buttons and parts of I13's. One helper in
  `TechniqueTest.kt` should replace them all.
- The first tap of an iPhone shard that is lost (above). A tap thrown away before
  the first test might help; not tried.
- Why CI's iPhone simulator cancels a press, or loses a tap, is not known. A full
  run makes about 1,000 taps, and in the probe 1 of 600 was lost. The second run
  (291) gets a pull request past it and does not explain it. S15's two in a row,
  in two launches of the app, say that the cause can last for some seconds or
  come back. The next step is a probe that logs in the app what cancels the
  touch. The lost taps of C01, C04 and S11 were not looked at.
- C14, F15 and I16 recover from a lost tap or tree by themselves, once. With the
  second run they may not need to. I16's has not been tried with the fault put
  in by hand.
- The second run's warning gives only a test's first failure, not how many there
  were.
- The iPhone shards' jobs take 86 to 115 minutes, and two were stopped at 120
  (above). 291 gives them 140. Look at this before the next batch adds its
  classes.
- C04, C12, C18, C26, S08, S09 and S10 use C03's iOS walk, as C03 does, and do
  not check for two neighbouring stops that sound the same. Only C27 does.

For the web VoiceOver walks:

- The older walks have fixed waits and captures of their own. Those that start
  and stop a capture round each step, F05, F11 to F18 and C16 among them, have
  the gap that the shared listener closes. Move each to the shared files when
  it is next recorded.
- In fourteen walks (S08 to S12, S16, S17, V01, V02, V03, V05, V07, V09 and
  V12) the check of the last stop calls a walk wrong when the stop before it
  was read as empty. V06's did, and now makes it incomplete (288); the others
  need the same.
- `abortReason` in F05, F12, F14, F15, C07 and I16, and in C17, which uses
  F12's, does not know an error that starts with its name, so an attempt that
  stops on one reads "stopped on an error not recorded here". No verdict
  changes.
- `ear.quiet(1, 1)`, which I07, I13 and I16 use and the comment in
  `speech_end.js` shows, makes no read if the clock moves on as it begins. The
  attempt is then lost, as incomplete, never as wrong. The other four use
  `ear.quiet(20, 20)`.
- A VoiceOver call that never returns ends only at the test's time limit.
  V06's walk has an end for every call, to be shared.
- F14's walk looks for a button named exactly "Back" and does not know
  VoiceOver's hint on a list item. Mend both when it is next recorded.
- S08's list items that hold only text could use the workaround in FL-315. It
  needs a recording.

For the tools:

- `tool/voiceover_web.py` lists a test that failed once and was never retried
  under "Retried", and keeps no raw log.
- `tool/talkback.py` has a stop handler of its own that can still lose a
  signal, for a very short time.
- A docs test should add up the rows of `docs/custom-solutions.md`.

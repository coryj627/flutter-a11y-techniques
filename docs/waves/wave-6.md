# Wave 6: the remaining forms

Run from 2026-12-18 to 2026-12-21, after wave 7, by a principal and up to
five engineers building at a time, each in a worktree of its own. It built
the ten techniques of batch 8 (epic 45). Its limitation entries are FL-600
to FL-699, ten ids for each technique.

## What was built

| Technique | Pull request | Limitations added |
| --- | --- | --- |
| F11 Multi-thumb (range) slider | 256 | FL-620 to FL-623 |
| F12 Stepper / spinbutton | 258 | FL-630 to FL-634 |
| F16 Date and time pickers | 260 | FL-670 to FL-678 |
| F18 Rating control | 263 | FL-690 to FL-692 |
| F13 Select, picker, and listbox | 257 | FL-640 to FL-647 |
| F04 Autofill and input purpose | 261 | FL-600 |
| F17 Segmented control | 259 | FL-680 to FL-682 |
| F14 Multi-selection list | 262 | FL-650, FL-651 |
| F15 Combobox and autocomplete | 264 | FL-660 to FL-669 |
| F05 Redundant entry | 265 | none |

The rows are in the order the pull requests merged. F05 opened no entry of
its own: its limitations are FL-015 and F12's FL-632.

Each technique also added what it measured to entries that earlier
techniques had opened, among them FL-002, FL-015, FL-028, FL-046, FL-125,
FL-201, FL-461, FL-481 and FL-776.

Twenty-four platform statuses are "limitation", each because a requirement
is not met and no documented parameter fills the gap. The owner confirmed
each before its merge.

- F04 on the web: the autofill hints do not reach the page (FL-161), and an
  `AutofillGroup` gives the page no form (FL-600). Android applies. iOS
  applies with a note: a probe with a temporary native hook read every
  content type, but no test in the suite can.
- F05 on Android: TalkBack reads a filled field without its label
  (FL-015). On the web: a value the app fills in is not in the page until
  the field is focused (FL-632). iOS applies.
- F11 on Android, iOS and the web: a `RangeSlider`'s thumbs have no names
  (FL-620), and the keyboard cannot set them (FL-621). On Android and iOS
  no key moves a thumb. On the web the arrow keys do nothing, and Home and
  End move a thumb one step, not to its limit.
- F12 on Android, iOS and the web: Flutter has no stepper or spin button
  widget (FL-630). The good examples are step buttons round a text field,
  which the doc says near its top is no spin button (FL-631). The step
  buttons are disabled at the limits, which moves focus to the control
  focused before (FL-633); the owner chose that over leaving them enabled.
- F13 on Android, iOS and the web: no widget has the role of a select
  (FL-640), the open list does not say which item is chosen (FL-641), and a
  `CupertinoPicker` takes no keyboard focus (FL-644). The one exception is
  a picker in a popup on the web, where Tab reaches its slider and the
  arrow keys change it.
- F14 on Android, iOS and the web: no widget or role makes a list from
  which several items can be chosen (FL-650), and no parameter makes the
  list one keyboard stop (FL-791).
- F15 on Android, iOS and the web: the field is a plain text field with no
  combo box role (FL-660), `Autocomplete` has no expanded state (FL-661),
  the suggestion the arrow keys reach is not conveyed (FL-662), and nothing
  says how many suggestions there are (FL-663).
- F16 on Android, iOS and the web: Material's calendar is no grid (FL-670),
  only the arrow keys move between days (FL-671), the time picker's dial
  takes no keys (FL-672), and Cupertino's wheels take no keyboard focus and
  have no names (FL-673). A date range picker is not built; FL-675 records
  what `showDateRangePicker` lacks. There is no good Cupertino example.
- F17 on Android, iOS and the web: a one-choice segmented control is a row
  of selected buttons, not radio buttons (FL-680), and a Cupertino segment
  in `disabledChildren` is not reported disabled (FL-682). On the web a
  `SegmentedButton`'s arrow keys also do nothing (FL-681).

F18 applies on all three platforms; on the web with a note that the
slider has no name there (FL-028), which the radio group example does not
share.

No good example of this wave is a custom solution. F13's `good-picker` is
borderline, as F08's `good-cupertino` is.

## Changes outside the techniques

- **The summary table of `docs/custom-solutions.md` was corrected** in the
  pull request that added these notes. F13 had no row, and the "All" row
  did not equal the sum of the rows, before this wave or after it. The row
  was added and "All" recounted from the technique sections: 206 good
  examples, 56 custom, 15 borderline, 135 not custom.

No dependency changed, and CI did not change.

## Review findings that recurred

- **A failed capture can hide wrong speech.** Where a web VoiceOver spec
  judged its moves only after the whole walk, wrong speech followed by a
  capture failure was recorded as aborted, and a passing retry reported
  PASS. Codex found this in F12 and again in F11, so F13, F04 and F17 were
  checked for it at hand-off, before their reviews.
- **A judge that stops at the first incomplete move checks nothing after
  it.** F11's judge returned "incomplete" as soon as it heard only
  VoiceOver's hint, so a wrong announcement later in the walk went
  unjudged.
- **A doc must not claim what was not measured.** F11's doc and spec said
  each thumb answers VoiceOver's swipe up and down on iOS, while its tests
  changed values with taps.

## Test-tool findings

- **Rerunning a run for an old head cancels the run on the new head.** Both
  are in one concurrency group. A watcher of the principal's reran a stale
  run on F04 and cancelled its current one. Later watchers rerun only when
  the pull request's head is still the run's head.
- **`gh run watch` returns at once for a run that is only queued.** Waits
  were done with `gh event listen` on the pull request's check suites.
- **A merge of `main` can interleave two new test classes.** Git merged
  F04's and F12's new classes in `tool/test_talkback.py` line by line. The
  file was rebuilt from `main`'s copy and the branch's new classes.
- **An entry edited on both sides needs both sides' notes.** Each merge
  that met one (FL-002, FL-028, FL-046, FL-125, FL-201, FL-461, FL-481,
  FL-776, FL-015, FL-632) kept both.
- **Stacking the last branches saved CI runs.** With six pull requests
  left, each branch was merged into the next in merge order, so that all
  six ran CI at once. After each squash merge, `main`'s tree equalled the
  merged head, and the next branch took `main` with a merge that left its
  files unchanged. The owner approved merging on those unchanged files
  without a fresh CI run. F16 and F18 had been merged the same way earlier.
  The cost: until the earlier ones merged, a later pull request's diff also
  showed the techniques beneath it, and GitHub reported a conflict.
- **The push that brings a branch level with `main` starts a CI run of its
  own**, seconds before the pull request merges on the files an earlier
  run passed. Those of F04, F17, F14, F15 and F05 were cancelled by hand,
  to free the iOS runners that four pull requests were queued for. F16's
  and F18's ran to the end and failed, each on C14's
  `testEscapeClosesTheMenu` in the first iOS shard.
- **`main`'s own runs were mostly cancelled.** Each merge to `main` cancels
  the run of the merge before it. Of the runs that finished, F11's passed;
  F16's failed on C10's and C14's keyboard tests in the first iOS shard,
  and in its web job, where `v09_reduced_motion.spec.js:377` found
  `bad-fast-flash` not moving enough before any Pause was pressed ("4
  different of 10, 3 changes"); neither was run again;
  F18's failed in an Android shard before any test ran, because the build
  could not download the NDK. F15's failed in an Android shard that ran in
  part: Gradle could not load C06's test results, the classes after it
  ran, and the watchdog ended the job with "no test of C06DisclosureTest
  finished (the log shows 205 finished tests in all)". Neither was run
  again.
  The run for the last merge, F05's, was still going when these notes were
  written.
- **A notification can be read into a web VoiceOver recording.** A
  transcript that caught one was deleted and recorded again. Do Not Disturb
  on the recording Mac would avoid the reruns.
- **`MergeSemantics` round a widget whose list is an overlay hides the list
  from TalkBack and VoiceOver** (FL-669). Earlier techniques were not
  checked for it.
- **CI's devices are not the local ones.** CI's emulator is a 320 by 640
  Android 15, the local one a 1080 by 2424 Android 17; CI's Xcode has no
  iOS 27 SDK, so code for it is behind `#if compiler(>=6.4)`.

## Failures on CI in tests the pull request did not change

This list is every failed job of the wave's runs on its ten pull
requests, read from CI's logs on 2026-12-21. Every pull request merged
with all checks passed on the files it merged. A pass on a re-run does not
show a change did not cause the failure.

Left out are failures of the technique under review that a later commit of
its own fixed: F15's Android tests on its first three runs, F16's iOS
build on its first run, and F05's analysis on its first run.

Failed, then passed when the failed job was run again on the same commit.
The test passed; on 257 the job or the run it was in did not always:

- C14 on iOS, `testEscapeClosesTheMenu`, "Command+period did not arrive as
  Escape in three launches": on 256, 257 and 263.
- C14 on iOS, `testEveryExampleExposesItsButtonAndItems`, a tap that left
  the menu open: on 262.
- C10 on iOS, `testFocusGoesIntoTheSheetAndTabStaysInIt`: on 263.
- C08 on iOS, `testEveryExampleHasItsButtonsAndDialog` and
  `testFocusGoesIntoTheDialogAndTabStaysInIt`: on 257.
- F09 on iOS, `testBadNoStateIsAButtonWithNoValue`: on 257.
- C16 on iOS, `testTheArrowKeysStopAtTheEndsOfTheGroupAndTabLeavesIt`, the
  pressed button was not found: on 257, 259 and 262.
- C04 on iOS, `testBadTextSpanPageIsOpenedByNoKey`: on 260.
- C05 on iOS, `testGoodHeadersOpenByATapStraightAfterTheHeader`: on 265.
- F15 on iOS, the technique under review, `testEscapeClosesTheList`,
  Command+period did not arrive as Escape in three launches: on 264. The
  principal merged on the re-run without reading this failure first; the
  review of these notes found it.
- An iOS shard whose test runner was killed while it listed the tests, so
  that none ran: on 265.
- V14 on Android, `goodNoticeBelowKeepsEveryFocusedTrailInSight`, "example
  good-notice-below did not open": on 265, 259 and 264.
- V12 on Android, six tests with NO_WINDOW_FOCUS: on 259.
- I01 on the web, `i01_focusable_controls.spec.js:114`, a timeout after 30
  seconds: on 264.

Failed, with no pass on the same commit: a later push cancelled the run,
and the test passed on a later commit whose files differed.

- C14 on iOS, `testEscapeClosesTheMenu`: on 259 and 265; and
  `testEnterAndTheArrowKeysChooseAnItem`: on 265.
- C10 on iOS, `testFocusGoesIntoTheSheetAndTabStaysInIt`: on 259 and 265.
- C02 on iOS, `testBadNoStateIsAButtonWithNoState`: on 257, in the re-run
  that the tests above passed in; and
  `testBadLabelChangesHasALabelThatChangesWithTheState`: on 261.
- One Android job on 264: four V05 tests and eight V14 tests with
  NO_WINDOW_FOCUS, and seven V09 tests with "no frame with the light page
  #FBF8FF … in ten seconds; last read #000000". They passed after a merge
  of `main` that brought F12 and F16 and changed the shards.
- On the web, on 258's first run: `c06_disclosure.spec.js:373`,
  `c08_modal_dialog.spec.js:194`, `c09_alert_dialog.spec.js:196` and
  `:275`, and `c11_popover.spec.js:118`, beside F12's own
  `f12_stepper_spinbutton.spec.js:332`.

Failed and never run again: C14's `testEscapeClosesTheMenu`, on the last
runs of 260 and 263; see "Test-tool findings".

C10 and C14 are both in the first iOS shard. One or the other failed on
seven of the ten pull requests (256, 257, 259, 260, 262, 263 and 265) and
on `main`, and F15's Escape failed the same way in another shard. C16's
test failed on three pull requests. Neither is a rare flake: see
"Follow-ups not done".

## Wave 7 follow-ups resolved

- C08's `good-material` counted "not custom": the owner said on 2026-12-11
  that it is acceptable as built. It has no label, and Android and iOS stay
  "applies".
- FL-100's missing "Upstream issue" line: added in 248.
- C06's iOS Shift+Tab checks: merged in 249.
- The attempt labels and the 50 ms readers: merged in 250 for C08, C09,
  C11, C14 and C16, without C10 by the owner's choice. C08's committed web
  VoiceOver run was its first whole run under the single interact, so no
  run was discarded. A retry of the interact by the cursor's bounds was
  tried and reverted, because the bounds stay on the whole web area.
- V03's transcript held a private notification: redacted in 251, and the
  owner approved removing it from git history on 2026-12-14. GitHub Support
  must still purge the cached views of pull requests 225 and 251; the owner
  was told.
- C10's web VoiceOver follow-up: resolved in 252. The missed interact was
  VoiceOver trapped on `bad-unnamed`'s scrim, in 25 of 35 probe walks, now
  FL-743. The owner chose that the judge accepts the trap as a correct
  capture. "By length" did not reproduce in 25 walks, and each move now
  records VoiceOver's cursor. The first run was committed: no run was
  discarded and none retried.
- `main` green and the iOS Tab-key tests: 253. The shared `heardAfter`
  reader and C14's judge: 254.
- A final "end of group" on C04, C05, C06, C13, C26, S06, S11 and S12: 255,
  as wave 7's notes describe. C04, C13 and S06's first runs failed and are
  kept as probes.

## For later waves

- Give each technique of a wave a block of limitation ids before it starts.
  No two engineers took one id.
- Check every web VoiceOver spec at hand-off for the two judge faults under
  "Review findings that recurred", before the review finds them.
- Each worktree's builds take about 3.5 GB. Clear the build output of
  merged worktrees before a wave of five engineers.
- When several pull requests are left and each merge would put the others
  in conflict, stack them in merge order and run CI once.

## Follow-ups not done

- The iOS keyboard tests of C10 and C14, and F15's
  `testEscapeClosesTheList`, lose key presses on CI often enough to hold
  merges. They need a fix, not reruns.
  Resolved after the wave: the lost modifiers in 267 and 270 (probe
  `ios-modifiers`), and F15's emptied tree and C14's lost tap on Date by
  opening the example again, once in a test (probe `ios-lost-input`).
- C16's `testTheArrowKeysStopAtTheEndsOfTheGroupAndTabLeavesIt` did not
  find its pressed button on three pull requests. It was not looked into.
- V14's `goodNoticeBelowKeepsEveryFocusedTrailInSight` failed to open its
  example on three pull requests and passed each rerun. Whether the longer
  catalog list on CI's small emulator plays a part was not looked into.
  Resolved after the wave: the shared helper scrolled past the example's
  first control and never back; it now goes both ways.
- The NO_WINDOW_FOCUS failures of V05, V12 and V14 on CI's emulator, and
  V09's black frames in the same job as V05's, were not looked into.
- C06's Android tests finished no test in one run on `main`, after
  F15's merge. It was not looked into.
- V09's web test of `bad-fast-flash` failed its motion check once on
  `main` and was not run again or looked into. Looked into after the
  wave, when it failed again: most likely chance both times, and the web
  test now takes 30 screenshots of that light (V09's spec, section 7).
- FL-669: no earlier technique was checked for an overlay hidden by
  `MergeSemantics` or `TestId`.
- F05's doc names FL-632 and FL-600 as text. It could link them now that
  F12 and F04 are merged.
- F03's doc says F04 is not built yet and F02 is not on `main`, and F02's
  spec calls error messages F04 and required fields F05.
- The shared `assertCaptureIsLive` in `vo_helpers.js`, and the retries in
  the shared readers that can mask a wrong first capture, are as they were.

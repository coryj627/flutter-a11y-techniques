# Wave 5: visual preferences

Run from 2026-11-28 to 2026-12-06 by a principal and up to two engineers
building at a time, each in a worktree of its own. It built the eight
techniques of batch 7. V12 and V01 were started while wave 3 was still
running, because they shared no files with its techniques.

## What was built

| Technique | Pull request | Limitations added |
| --- | --- | --- |
| V12 Detecting accessibility settings | 221 | FL-500 to FL-504 |
| V01 Colour contrast | 223 | FL-510 to FL-518 |
| V09 Reduced motion and animation control | 230 | FL-590, FL-591 |
| V03 Dark and light themes | 225 | FL-530, FL-531 |
| V06 Reflow and adaptive layout | 229 | FL-560 to FL-564 |
| V05 Text scaling | 228 | FL-550, FL-551 |
| V02 High contrast preference | 226 | FL-520 to FL-524 |
| V07 Device orientation | 231 | none; it added what it measured to FL-420 |

The rows are in the order the pull requests merged.

Seven platform statuses are "limitation", each because a requirement is
not met and no documented parameter fills the gap:

- V12 on the web: whether a screen reader is running cannot be told
  (FL-500), and high contrast comes from forced colours only (FL-501).
- V02 on Android: the medium contrast level is told as high (FL-520), and
  "High contrast text" sets nothing (FL-504).
- V02 on the web: `prefers-contrast: more` reaches no app (FL-501), and
  under forced colours Flutter draws its own colours (FL-521).
- V05 on Android and on iOS: Material's and Cupertino's bars cap their own
  text below 200% (FL-550). A bar's title can be given a `Text` that
  grows; `NavigationBar` and `BottomNavigationBar` labels are strings and
  cannot.
- V06 on the web: no space is drawn after paragraphs (FL-560), and letter
  and word spacing set in em are applied as the pixels of a 16-pixel font
  (FL-562).
- V09 on iOS: Reduce Motion sets only `reduceMotion` (FL-502), and Dim
  Flashing Lights reaches no Flutter app (FL-025).

V09 added what it measured to FL-025 and FL-502, which earlier techniques
had opened.

## Changes outside the techniques

- The Android CI job is three shards (pull request 232). A planning job
  splits the test classes; each shard starts its own emulator; a last job
  named `android` passes only if all three did, so the required check kept
  its name.
- The Android shards cache Gradle's downloaded dependencies (234). The key
  is the Android Gradle files, the wrapper properties, `pubspec.lock`, and
  the workflow file, which holds the Flutter version.
- V01's web test of the Cupertino field steps the page's frame clock
  before each screenshot, so the field is always captured with its cursor
  off (233). See "Test-tool findings".

No file in `lib/app/` and no dependency changed.

## Test-tool findings

- **CI's Android emulator is 320 by 640 at density 160 already.** Setting
  `wm size` and `wm density` to those values there leaves no "Override"
  line to wait for. V06 and V07 read the effective screen, the override
  if there is one and the physical size if not, and treat an unreadable
  screen as a failure and not as "no override".
- **`UiDevice.executeShellCommand` returns standard output only.** `wm`
  and `settings` report an error on standard error with status 255 and
  nothing on standard output, so a failed command read as an empty
  success. V07 runs its commands through
  `UiAutomation.executeShellCommandRwe`, reads both streams and the
  status, and gives each command five seconds.
- **A change of Android's contrast level starts the activity again**
  (FL-504). With an example open, the screenshots after it were black
  frames on CI. V02 closes the app before it changes the level and opens
  it after.
- **A test that changes a device setting needs a clean-up that cannot be
  skipped.** What the reviews of V02, V06 and V07 asked for, in the end:
  read every setting before the first write, and fail before writing if
  one cannot be read; restore each setting on its own, so one failed
  restore does not stop the others; catch `Throwable`, not
  `AssertionError`; keep the thread's interrupt for the clean-up to
  finish, then set it again. A skipped test whose clean-up failed must
  fail: JUnit drops an exception suppressed on an assumption, so the
  failure has to be thrown in its place.
  `org.junit.AssumptionViolatedException` is a subclass of
  `org.junit.internal.AssumptionViolatedException`; catching the second
  takes both.
- **The window manager writes the rotation settings late.** After a size
  or density reset on the emulator, a value written to `user_rotation` or
  `accelerometer_rotation` was overwritten a few seconds later. V07 holds
  the value for six seconds, writes it again if it changed, and gives up
  after 20.
- **A `CupertinoTextField`'s cursor fades on frame timestamps.** On a
  slow CI frame the fade skipped its "off" phase, and a screenshot taken
  for a contrast measure had the cursor in it. A mask over the cursor was
  rejected in review, since a mask can hide a real contrast failure. The
  test now wraps `requestAnimationFrame` and steps the clock 150 ms a
  frame until the cursor is off (233).
- **Web tests with many screenshots pass the default 30 seconds on CI.**
  V02's web test was split into one test for each control, with a budget
  of 90 seconds for the file.
- **A keyboard registered through `uinput` must be removed when its set-up
  fails**, not only at the end of the test (V02).
- **Gradle's downloads were refused when many jobs ran at once.** With
  three shards on each of several branches, Maven Central and the Gradle
  plugin portal answered HTTP 429, and builds failed before any test ran.
  The cache (234) is the answer; the first run after a change to a file in
  its key still downloads everything.

## Failures on CI that passed on a re-run

Each of these failed in one attempt and passed when the failed job was run
again, with no change in between. That does not show a change did not
cause them. Where a cause was looked for, it is given; the rest are
unknown.

- Android emulator "adb: device offline" at start.
- Gradle builds refused with HTTP 429, before the cache (above).
- F03 on iOS: `testEveryFieldGetsItsKeyboard`.
- V14 on iOS: `testEveryControlHasItsLabelAndType`, with "has not loaded
  accessibility" in the log.
- S11 on Android: `eachButtonIsActivatedAlone…` read two nodes with
  focus, one with an empty identifier, where one was expected.
- S08 on Android: `badLazyListIsAScrollViewOfThirtyAndNoList`.
- V13 on Android: `eachControlTakesATapInsideItsEdgeAndNotOutside`.
- F06 on Android:
  `goodFieldsShowTheirErrorInTheirHintAndAsALiveRegion`.
- C18 on Android, and I01, I04 and I08, once each. Not looked into.
- S11 on the web: a wait for a heading timed out.
- Widgetbook's `c01-button` golden.
- `tool/test_device_lock.py`: a timeout.
- V01 on the web: the cursor in the Cupertino field's screenshot. This one
  had a cause, and 233 removed it.

One failure was seen on `main` and not run again. In the run for V02's
merge (47658547361), V01's Android tests read a black page, `#000000`,
in nine tests, and a tap did not change the selection in a tenth. V02's
tests were in another shard. The same tree had passed on V02's pull
request. The cause was not looked for.

## The iOS job's time

The iOS job has no time limit of its own and runs every UI test in one
`xcodebuild` call. At the end of the wave that call took more than three
hours: 494 tests in 11,468 seconds on `main` after V06 (run 47603306881),
and the whole job 3 hours 57 minutes on V07's last commit, with V02's,
V05's and V07's tests added. Every pull request waited that long for its
last check. During the wave the wait was taken for a queue for macOS
runners; the job's log shows it was the tests. Nothing was done about it.

## The review bots

Every pull request needed an approval from the Codex review of its final
commit, green CI on that commit, and Codoki's "Safe to merge".

On V03 and V06, Codoki kept "Requires changes" for a finding that was
wrong each time: on V03, the letter case of a path to V09's evidence,
which matched the folder; on V06, the JUnit assumption class named above,
where the code already caught both. Each was answered on the pull request
as a false positive. The owner decided, once and for these two pull
requests only, to merge them on the Codex approval and green CI. On V06 a
later commit that named both classes in a comment brought Codoki to "Safe
to merge" before the merge.

V07's Android test took eleven rounds of Codex review. Every round after
the third was about one thing: what the test leaves behind on the device
when a command hangs, fails, or is interrupted. The answer that ended it
was one function that owns a shell command from start to end: it takes
the process id first, has a deadline, kills on any failure, checks the
kill, and reports a process it could not kill. A test that changes a
device should start from that function, not arrive at it.

## For later waves

- The merge pitfalls in the earlier notes held. With eight branches open,
  every merge to `main` put each other branch in conflict in the same
  shared files (the technique list, the limitation index, the TalkBack
  tool's strict list). The branches landed one at a time; a branch was
  pushed only when it was next, so CI ran once for each and not once for
  each merge ahead of it.
- After a merge of `main`, check that each limitation entry still ends
  with its "Upstream issue" line. FL-524 lost its line in a conflict and
  the count of entries and index rows did not show it.
- Run a device test at CI's screen size and density before pushing, and
  read the log for a command that printed nothing: on CI it may have
  failed.
- Do not stop a background job by matching its command line with `pkill
  -f`. The shell that runs the `pkill` matches too.

## Follow-ups not done

- The iOS job takes about four hours (above). Splitting it, as the
  Android job was split, changes CI and is the owner's to decide.
- V01's Android tests read a black page once on `main` (above).
- FL-100 has no "Upstream issue" line. Every other entry has one.
- `android/.kotlin/sessions/*.salive` is tracked. A Kotlin compile changes
  it, and it has to be restored before each commit. It should be removed
  and ignored.
- V05's colour bands for cut-off text were calibrated in light mode only.
  Its Android and iOS tests do not check that the device is in light
  mode before they run.
- The `quitVoiceOver` helpers in S17's and V12's web VoiceOver files do
  not treat `killall`'s exit status 1 as "nothing to quit", as the later
  copies (V02, V05) do.
- The web VoiceOver judges older than S08 do not have the rules the later
  reviews added (222 brought S08 to S12 up to date).
- Comments in `web_tests/vo/v02_vo_walks.js` and
  `web_tests/vo/v02_high_contrast_vo.spec.js` point at V01's files "on
  V01's branch". They are on `main`.
- Questions for the owner that the techniques raised and did not settle,
  since each changes a shared file or another technique:
  - a `color-scheme` and a background in `web/index.html` (FL-531);
  - a high-contrast theme for the app's own `MaterialApp`, which V02's
    examples have and the app does not;
  - C02's selected `ListTile` under FL-513;
  - `PageScaffold`'s title under FL-550: it is an `AppBar` title and is
    capped as every other is.

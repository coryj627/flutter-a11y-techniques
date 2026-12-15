# Wave 7: dialogs, sheets, popovers, menus and toolbars

Run from 2026-12-09 to 2026-12-10 by a principal and up to two engineers
building at a time, each in a worktree of its own. It built the six
techniques of batch 6 (epic 43).

## What was built

| Technique | Pull request | Limitations added |
| --- | --- | --- |
| C08 Modal dialog | 239 | FL-700 to FL-703 |
| C11 Popover | 240 | FL-760 |
| C09 Alert and confirmation dialog | 243 | FL-720, FL-721 |
| C16 Toolbar | 245 | FL-790 to FL-792 |
| C10 Bottom sheet | 242 | FL-740 to FL-742 |
| C14 Menu and menu button | 241 | FL-775 to FL-784 |

The rows are in the order the pull requests merged. Two more pull requests
fixed C08's tests after it merged: 244 (web) and 246 (iOS); see "Test-tool
findings".

Each technique also added what it measured to entries that earlier
techniques had opened, mostly I08's (FL-480 to FL-484) and FL-260.

Thirteen platform statuses are "limitation", each because a requirement is
not met and no documented parameter fills the gap:

- C08 on the web: while a tooltip still counts as open after a mouse
  hover, Flutter takes Escape for the tooltip, and the dialog's Escape can
  do nothing (FL-484).
- C09 on the web: `semanticLabel` names a node inside the alert, not the
  alert (FL-721); an alert cannot be both named and described (FL-720);
  and the same Escape gap as C08 (FL-484).
- C10 on Android, iOS and the web: a modal bottom sheet and a Cupertino
  modal popup are no dialog and are not named by their title (FL-740); on
  the web the browser's focus is not moved into the sheet (FL-741).
- C11 on Android, iOS and the web: Back pops the screen with the popover
  open (FL-481). On Android the expanded state reaches only Android 16 and
  later (FL-261); on iOS there is none (FL-260), and VoiceOver does not
  follow keyboard focus into the popover (FL-184).
- C14 on Android, iOS and the web: no widget says its button opens a menu
  (FL-775), the anchors give no menu roles or expanded state (FL-776), and
  Back pops the screen with the menu open (FL-481).
- C16 on iOS: no large content viewer (FL-025). On the web: no toolbar
  role (FL-790), and no parameter makes a toolbar one Tab stop (FL-791).

Five good examples are custom solutions, labelled "Custom solution: not
vetted by a real-world example" and listed in `docs/custom-solutions.md`:
two in C10, two in C11 and one in C16. Each fills a gap recorded as a
limitation; none makes its platform "applies".

## Changes outside the techniques

- **A web VoiceOver spec can keep every attempt** (245).
  `tool/voiceover_web.py` used to keep only the last attempt of a retried
  test, so a wrong first attempt that passed on retry left no trace. It
  now keeps each attempt with its verdict for a spec whose records carry
  the attempt, and `tool/test_voiceover_web_attempts.py` tests that.
  Untagged records are still replaced on retry, as before. Only C16's spec
  tags its records so far.
- **`tool/talkback.py` gained an alternatives form**,
  `== A / B || == C / D` (241, approved by the owner). A row passes if
  TalkBack said one of the whole sequences. It is used for C14's
  `good-popup` Back row. Rows without `||` are judged as before.
- **A test-only key log in `lib/app`** (241, approved by the owner). An
  example opened with `?keylog=1` shows "Last key: <key>, Escapes: <n>"
  above the Navigator, so C14's iOS test can see whether Escape arrived.
  Without the flag nothing is shown, and the semantics tree is unchanged;
  `test/app/key_log_test.dart` covers it.
- **A final "end of group" on the older web VoiceOver walks**
  (vo-end-of-group, approved by the owner). The decision of 2026-12-03
  was applied to C04, C05, C06, C13, C26, S06, S11 and S12. A
  shared opt-in walker records each stop's position and an end witness,
  one move back and one forward (`stopsToEndWitnessed`,
  `walkToEndWitnessed`, `groupEndOf`, `judgeWithGroupEnd`; the owner's
  choice A of 2026-12-15). `stopsToEnd` and `walkToEnd` are unchanged.
  The first recordings, on 2026-12-15, heard a bare "end of group" where
  no unnamed group surrounds the last element: C13's `good-action`, and
  S06's opened screens, whose tree has no group at all. So whether the
  last element is in a group does not predict it. The owner's decision of
  2026-12-15, choice A: on every walk of these eight techniques, one
  witnessed "end of group" straight after the whole expected list is
  recorded, not judged. The tree specs still measure which examples end
  inside an unnamed group, as a record, not a gate. Anything else after
  the last expected stop is still wrong.

No dependency changed, and CI did not change.

## Test-tool findings

- **XCUITest on CI's iOS 26.5 drops modifiers.** The first Shift+Tab after
  an app launch lost its Shift in 11 of 19 launches. Later Shift+Tabs in
  the same launch lost none. Command+period did not always arrive as
  Escape below iOS 27. The local iOS 27.2 simulator showed neither. Fixed
  in two steps:
  - a bounded check, asked for by the coordinator: the sheet or dialog is
    opened by a Shift+Tab whose arrival can be seen (Enter opens it only if
    the Shift arrived), up to three launches, then the test fails. Only
    the opening is retried, never a counted stop. Alone it failed on CI:
    10 of 16 launches lost the Shift, and one example lost all three.
  - a warm-up, suggested by the coordinator: one Shift press alone right
    after each launch, before any Tab, asserted to press and open nothing.
    With it, 12 of 12 checks, then 11 of 12, opened on the first launch.

  C10 and C08 (246) use both. C14's Escape uses the key log instead. Its
  check is bounded the same way and has no warm-up.
- **A web VoiceOver reader that samples every 200 ms misses short
  phrases.** These readers sample VoiceOver's last phrase, so a phrase
  replaced between two reads is lost. On C14, whose spec read every 200 ms,
  two of three attempts missed the barrier's "Dismiss menu" after Escape,
  and one missed Sort's whole phrase. In its popup examples, C14's
  spec now reads every 50 ms on Sort, as the menu opens and after Escape;
  its moves through the menu still read every 200 ms. The shared `heardAfter` in `vo_helpers.js`, which
  waits 150 ms, is unchanged.
- **A judge's verdict is only as good as its retries.** A retried web
  VoiceOver test keeps only its last attempt, unless its spec tags its
  records (245). The first
  recordings of C09, C10 and C14 each showed real speech the judges did
  not expect: an alert announced as a group, a handle the walk could not
  reach (a measured cost of C10's custom fill, FL-740), and popup speech.
  That speech is now in the limitation entries.
- **Judges that match words pass wrong speech.** Several rows matched a
  word where the screen reader said a different whole utterance: a title
  said as a heading passing for a name, or "Dialog" beside it. C08, C09,
  C10, C14 and C16 judge whole utterances, and each has tests of the false
  passes.
- **FL-776's `aria-owns` depends on frame timing.** `aria-owns` on the
  menu is written only when the menu's own node updates, and
  `PopupMenuButton` fades its items in. Locally it owned none, some or all
  of the items, depending on CPU load; on CI it owned none. The web test
  watches the attribute with a MutationObserver and fails if it grows with
  no menu update. It cannot tell a fix from the timing case in two cases,
  recorded in FL-776: when all three items appear in the first frame, and
  when a fix updates the menu node as each item appears.
- **API 35 on CI is slower than the local Android 17 emulator.** Tests that
  read focus 700 ms after a key read the old focus on CI (C10, C14).
  Positive moves now wait up to 3 seconds. Checks that a key does nothing
  still do not wait.
- **A merge of `main` can drop an entry's "Upstream issue" line.** It
  happened twice to FL-703 and once to FL-784: git took the entry's last
  line as shared text after a conflict hunk. The after-merge check caught
  each.
- **A Playwright run during an evidence run can take its port.** While
  judge tests ran in Playwright, C11's evidence run failed to start its web
  server with "Port 27552 is in use". The ports come from the checkout's
  path (`web_tests/support/ports.js`); why the two runs met on one port was
  not looked into. Run Playwright outside evidence runs.
- **`gh run watch` used up the GitHub API budget**, 5000 requests an hour
  shared by everything. Waits were then done by a script that sleeps,
  then reads the run every five minutes.

## Failures on CI that passed on a re-run

Each of these failed in one attempt and passed when the failed job was run
again, with no change in between. That does not show a change did not
cause them.

- C06 on iOS: `testBadExpansionTileIsNotAButton` (on 239).
- C02 on iOS: `testBadLabelChanges…`, and C04 on iOS:
  `testBadMergedIsOneLink` (on 245).
- C03 on iOS: `testBadTapHandlerPageIsOpenedByNoKey`, "the key acted on
  Back" (on 242).
- I04 on iOS: a dropped "f" keystroke (on 243).
- C08's web spec read the screen behind once, right after Cancel, before
  it was back (on 241). 244 made it poll, as C09's already did.
- S12 on Android: `goodVisibilityShownCopyCopiesByTheClickActionAndATap`,
  "no node with id s12-good-visibility-copy, even after scrolling" (on 241).
- Android API 35: the launcher's "Application Not Responding" dialog stayed
  over the emulator, and every class failed to open its example (on 241).

C08's iOS `testFocusGoesIntoTheDialogAndTabStaysInIt` is not on this list.
It failed on 240, 244, 245 and 242 with a lost Shift, and 246 fixed it.

## For later waves

- Run the changed technique's suites at CI's iOS version when it differs
  from the local one. iOS 26.5's dropped modifiers did not reproduce on
  27.2, and each fix waited hours for CI to measure it.
- Print a line for every launch of a bounded check, not only the failed
  ones, so CI's log gives the rate.
- Before a web VoiceOver recording, check that the spec's reader is fast
  enough for the shortest phrase it must hear.
- The merge pitfalls of earlier waves held: every merge to `main` put each
  open branch in conflict in the TalkBack tool's strict list, its test
  classes, the README and the limitation index.

## Follow-ups not done

- FL-100 has no "Upstream issue" line. Every other entry has one.
- C08's, C09's, C10's, C11's and C14's web VoiceOver specs let Playwright
  retry and reuse untagged record keys, so a retry keeps only the last
  attempt. Each should tag its records with the attempt, as C16's does.
  Older specs that walk several times under keys of their own, such as
  C02's, already keep each walk.
- C06's `testBadCupertinoExpansionTileIsOpenedByNoKeyAfterShiftTab` is
  skipped below iOS 27, since keys with a modifier were unreliable on CI
  (I02, I04 and I08 saw the same). The warm-up may let it run on CI.
- C14's web VoiceOver judge accepts only the speech recorded for each
  position.
- C08's, C09's, C10's, C11's and C16's web VoiceOver specs have readers of
  their own that wait 200 ms, as do C14's moves through its menus, and the
  shared `heardAfter` waits 150 ms. Any
  capture that must hear a short phrase may miss it as C14's did.
- C08's `good-material` names its dialog with `Semantics(namesRoute:,
  label:)`, the FL-700 workaround, and is counted "not custom". For C09 the
  owner decided that rebuilding `AlertDialog`'s naming by hand is a custom
  solution. Whether C08's example needs the same treatment is open.

# Wave 3: structure and order

Run from 2026-11-26 to 2026-12-03 by a principal and up to two engineers
building at a time, each in a worktree of its own. It built the eight
techniques of batch 4.

## What was built

| Technique | Pull request | Limitations added |
| --- | --- | --- |
| S09 Content grouping | 215 | FL-320 |
| S08 List semantics | 214 | FL-310 to FL-315 |
| S06 Screen and page titles | 213 | FL-300 to FL-305 |
| S10 Content group replacement | 218 | FL-330, FL-331 |
| S12 Hiding content from AT | 219 | FL-350, FL-351 |
| S11 Reading and traversal order | 216 | FL-340, FL-341 |
| S16 Language of page and parts | 220 | FL-360, FL-361 |
| S17 Text direction and RTL layout | 224 | FL-370, FL-371 |

S08 also extended FL-011, FL-026 and FL-262. S09 extended FL-243. S10
extended FL-022 and FL-025. S11 extended FL-420 and FL-421. S12 extended
FL-263. S16 extended FL-020. S17 extended FL-360 and FL-421.

Pull request 217 gave the spec-selection check a larger buffer, and 222
brought the web VoiceOver judges of S08 to S12 up to the rules the later
reviews forced.

## Platform statuses that are limitations

- S06: the web (FL-300, a stale document title after Back).
- S08: Android, iOS and the web (FL-310 to FL-313). A native iOS list was
  measured as a table or a collection with cells; Flutter's is an
  unlabelled container of no particular kind.
- S09: Android and iOS (FL-320, no named group off the web).
- S16: the web (FL-020, a phrase's language reaches no element).

## Decisions the owner made

- S17 may add `flutter_localizations` to `pubspec.yaml`. It is an SDK
  package, and it brings `intl` from pub.dev. Without it no framework
  call gives one screen a right-to-left locale.
- The catalog may ship S17's good example, which uses
  `Localizations.override`. S16 measured that call as setting the whole
  app's language for assistive technology until the app is restarted
  (FL-360), and shows it as a failure of 3.1.1. The example's screen says
  so. In a real app the pattern is the app's own locale.

## Decisions the principal made in review

They are recorded as the principal's in each spec and pull request, and
the owner may overrule them.

- S06: iOS applies; closing TalkBack rows are judged by the title alone,
  and focus after closing is I03's subject.
- S10: iOS applies. The iOS reference's wider subject, a drawn control
  given a native control's role, value and actions, stays in FL-025.
  `bad-merged` and `bad-not-excluded` are kept and claim no failure.
- S10: a test-only node, one pixel square, with an identifier and no
  name, role or action, shows every layer that `bad-stale`'s count
  changed. VoiceOver made no stop on it on iOS or the web. A TalkBack
  swipe was not measured.
- S11: `good-sort-keys` is not a custom solution, and there is no bad
  example for a sort key against Tab order.
- S12: all three platforms apply; FL-350 is an entry of its own.
  `bad-decoration-read` fails 1.1.1, which is outside S12's list;
  `bad-maintain` claims no failure in the list.
- S16: the web is a limitation and Android and iOS apply. `bad-override`
  stays, and its screen says the app is French until it is restarted.
- 222: VoiceOver's help text is matched in both its wordings, "You are
  currently on ..." and "You are currently in ...". An end witness may be
  that help text when its role matches the stop before the last and it
  is at exactly that stop's recorded position.
- 222: how far VoiceOver reads into S08's lazy list is recorded and not
  judged beyond the first thirteen orders.

## Findings that reach beyond one technique

- **FL-350: hidden from the screen reader, still in the keyboard's
  order.** A control under `ExcludeSemantics`, `Opacity` at 0, `Offstage`
  or `BlockSemantics` has no node, and Tab reaches it and Enter runs it,
  on Android, iOS and the web. `Visibility(visible: false)` hides it from
  both.
- **FL-360: `Localizations.override` sets the whole app's language** for
  assistive technology, and nothing restores it. Measured on the web,
  Android and iOS, also after Back.
- **FL-361: a language set inside a merging node is lost**, for example
  in a `ListTile`'s title.
- **FL-370: `Directionality` alone mirrors the layout and the Tab order,
  and the screen reader still reads left to right.** A right-to-left
  locale changes all three.
- **FL-320: off the web there is no named group.** A native named group
  is announced on Android and iOS.
- **FL-331: a change of a node's identifier alone is not sent** to the
  platform. A test that reads state from an identifier needs a new node.
- **VoiceOver's role words.** On iOS VoiceOver said the role in the
  element's language ("Français Bouton", "زر"). In Chromium and WebKit it
  said "button" and "heading level 1" on a page marked `lang="fr"` or
  `lang="ar"`. Which voice spoke was measured on no platform.
- **How far VoiceOver reads into a lazy `ListView` on the web varies.**
  S08's list has 30 orders, and the page holds 13 when it opens. Walks
  ended at Order 13, 20, 21, 22 and 30, in Chromium and in WebKit, each
  with a witnessed end. Each walk that ended early ended on an order only
  partly inside the list. The cause was not found.
- **TalkBack's own "next" can be driven from a test**: Search and Right
  on a keyboard registered through `uinput` (S11). With a keyboard
  attached TalkBack's hint is "Press select to activate".

## Test-tool findings

Most review rounds in this wave were about tests that could pass on
wrong evidence. Each of these was found by a review and reproduced.

- **A committed TalkBack transcript must be read walk by walk.** S17's
  first check kept the first copy of each row from any walk, so three
  incomplete walks, each missing a different row, passed though the
  transcript said FAIL.
- **A substring match passes on the wrong element** when one name
  contains another ("Orders" in "Open orders", "Route" in "Save route").
  `tool/talkback.py` now has whole-utterance rows: `== A / B / C` and
  `^= A` (S06). The form splits on "/", so speech that contains one
  ("3.4 / 5") cannot use it, and it treats only "Double-tap to activate"
  as an optional hint.
- **A screen-reader capture must be tied to its screen.** Content taken
  after "Example Heading" alone let one example's capture pass for
  another with the same words. iOS walks now require the example's own
  title, description and defect first (S10, S11, S12, S16, S17).
- **A collector that drops repeats hides a stop read twice**, and two
  repeated readings are not proof of the end. The end needs a witness: a
  move back that reads the stop before the last, and a move forward that
  reads the last again.
- **The web VoiceOver walk** went through these rules, each from a
  review or a recording:
  1. an empty phrase is a failed capture, walked again, and never passes;
  2. a stop past the expected end is wrong before anything else;
  3. the end is accepted only with the witness above;
  4. a reading at an unchanged position is kept as unresolved, and such a
     walk is incomplete;
  5. a wrong reading always wins: stops before the first gap must match
     exactly, and a later clean walk cannot rescue a wrong one;
  6. the phrase and position before the first move are recorded, and a
     reading with new words is a stop even where the position did not
     change;
  7. the position at each stop is recorded, so the transcript can be
     judged again by the same help rule, and a " / " inside a stop is
     escaped (222);
  8. one final "end of group" after the full expected list is recorded
     and not judged (S17): every example screen's content is one group,
     and VoiceOver announced leaving it on 0, 2 and 3 of S17's ten walks
     in three recordings, in Chromium only, on different examples;
  9. the walk runs inside a fixture that reads whether VoiceOver is
     running before and after, and the transcript's one result line must
     be a pass (S17, from wave 5's V12).

  S17 has all nine. S08 to S12 have the first seven. S16's on main has
  the first six.
- **A transcript is re-judged from its own rows.** A committed transcript
  records each walk whole, with browser, example and attempt, and a test
  that is never skipped requires every pair once. Fourteen copies of one
  row passed the first version of that test.
- **"Unchanged after the action" needs a witness** that the action took
  effect, and a control that fails when it is suppressed.
- **A sentence about a log has to be checked against the whole log.**
  S16's account of the TalkBack voice downloads was wrong twice: first
  from the log's first lines, then from the order of events without
  their timestamps.
- **A character sequence that expresses no human language is non-text
  content** in WCAG's definition. S12's first spec exempted decorative
  glyphs from 1.1.1 because they are characters.
- **A help message at an end witness.** In two of S08's recordings the
  move back from "end of list" read "You are currently in a empty
  group." in place of the last item, at the item's position. The "in"
  wording appears in no earlier recording. No recording has yet had a
  help message during the forward walk of these judges.
- **In Chromium and WebKit the capture on Back before the first move was
  an empty phrase** in every walk recorded with a start row. Why was not
  looked into.
- **`web_tests/check_spec_selection.js` read Playwright's listing through
  a 1 MiB buffer** and failed with ENOBUFS once the listing passed it
  (217).
- **The gate script printed a review only after CI finished.** Reviews
  were ready an hour or more before they were read. It now writes each
  to a file.

## Failures on CI that no change here caused

The Android job failed on its first attempt on most runs of 2026-11-27
and 2026-11-28, each time in another technique's test. A re-run passed.

- I01 `aTapActivatesEveryControlOnce`: "activation count ... expected:<1>
  but was:<0>", for `bad-no-key-action` (218) and `bad-inkwell-no-role`
  (222).
- F03 `fieldsAskForTheirKeyboardAndPurpose`: "the keyboard went away"
  (216).
- V14 `everyControlHasItsNameAndClass`: "example good-notice-below did
  not open" (216); the same example in wave 2.
- C18 `eachControlIsActivatedAloneByTheClickActionATapAndTabThenEnter`:
  "no node with id c18-good-material-saves, even after scrolling" (221).
- The tool test
  `test_stopping_the_tool_stops_the_command_and_frees_the_lock` timed
  out once on CI's Linux (216). In a plain Linux container it fails
  another way, for main as well.
- iOS: I04 `testBadNoArrowKeysRightDoesNotMove` ("muxch" is not equal
  to "mudx", 224), and a Cupertino button test
  `testBadCupertinoDisabledReportsEnabled` (221).
- An iOS job failed once on 217, whose change no iOS test runs. Which
  test was not recorded.

Seen once on the Mac under load and not again, cause not found: S12's
web test "good-decoration: ... no ornament anywhere in the page", and
S17's "a click on next adds one to its own count" (not reproduced in
about 2,000 runs).

## For later waves

- Start from the last technique's judges, not the first's. That is
  S17's: its web VoiceOver walk, transcript judge and VoiceOver-state
  fixture (`web_tests/vo/s17_vo_walks.js`, `s17_vo_state.js`), with the
  expected stops and the examples marked for "end of group" set for the
  new technique; its iOS walk with identity, an end witness and
  VoiceOver's state restored; and its whole-utterance TalkBack rows with
  a transcript check that reads walk by walk. S12's and S16's judges on
  main still accept a transcript whose result line says FAIL.
- Record the web VoiceOver transcript once the judge has stopped
  changing. S12 was recorded six times and S16 four.
- Each merge still makes every other open branch conflict in the README,
  the technique list, the limitations log, the register and `STRICT`.
  The merge dropped the last limitation entry's "Upstream issue" line
  three times, and once the register's total merged with no conflict
  and the wrong number, because both sides had the same stale figure.
  With CI at two hours a run, two approved branches cost the second one
  a merge, a review and a run more.
- Write on-screen text, comments and docs about a screen reader as what
  was measured: a marking, an order, a role word. Not "read as English".

## Follow-ups not done

- S16's web VoiceOver judge lacks the positions row, the escape and the
  help witness that 222 gave S08 to S12; S08 to S12 and S16 lack the
  "end of group" rule, the result-line check and the VoiceOver-state
  fixture. A recording of any of them that hears "end of group" fails.
- `tool/voiceover_web.py` checks nothing about VoiceOver's state before
  and after a recording; the library's fixture swallows a failed stop
  (found in wave 5, V12).
- The earlier techniques' committed TalkBack transcript checks may fill
  rows across walks as S17's first one did.
- S12's Android test `goodVisibilityHiddenHasNoPanelNodeAndTheKeyboardDoesNotReachCopy`
  read the panel before it had appeared, once on CI (226).
- Let the whole-utterance TalkBack form accept the keyboard hint and
  escape a "/".
- Keep the locale TalkBack logs with each fragment in
  `tool/talkback.py`, so a row can judge language (S16).
- Whether an example's own screen shows the platform's limitation note:
  the shared app shows it only on the technique's screen (found in S06).
- The app shell's document title after Back (FL-300).
- Whether F07 Checkbox and F09 Switch become limitations on Android and
  iOS, after S09's finding about groups.
- FL-100 has no "Upstream issue" line.
- The earlier techniques' iOS walks use the shared `C03Walk`, which has
  no identity check and drops repeats.
- The first-attempt Android failures above, and everything under
  "Follow-ups not done" in the wave 2 notes.

# How to add a technique

Written from the four techniques of the vertical slice (C01 Button, S05
Headings, F01 Text fields and labels, I12 Announcements). It describes what
worked. The [checklist](technique-checklist.md) is the short form; the
templates are in [templates/](templates/).

## Order of work

1. **Read the sources.** Fetch the reference repository docs, the APG pattern, and the MDN page
   named in the [coverage inventory](coverage-inventory.md). The inventory
   mapped them by title; the text often changes the scope.
2. **Probe before you assert.** Build rough examples, then look at what each
   platform exposes: the DOM on web, the node properties on Android, the
   element tree on iOS, and what each screen reader says. Three of the four
   slice techniques changed shape after this step.
3. **Decide the examples from the evidence.** A good example must work on
   every platform that can be checked. If a mechanism only works on one
   platform, it is a bad example with a limitation entry, not a good one.
   The one exception is a labelled web workaround in a limitation entry
   (D32, under "Examples" below): it is neither good nor bad.
4. **Write the tests at each layer**, then the spec's "what the build found"
   section, then the technique doc.
5. **Run the gates**: this technique's suites and transcripts locally with
   `python3 tool/evidence.py <ID>` (the full device and transcript run is
   scheduled, not per merge; see "The device and transcript run" below), Codex
   adversarial review until it approves, then the PR with green CI and
   Codoki's "safe to merge".

## Files for a technique

For a technique with id `X00` and name `thing`:

| What | Where |
| --- | --- |
| Examples | `lib/techniques/x00_thing/examples.dart` |
| Registration | `lib/techniques/x00_thing/x00_thing.dart`, declaring `final x00Thing = Technique(…)` |
| Spec | `docs/specs/X00-thing.md` |
| Technique doc | `docs/techniques/X00.md` |
| Widget tests | `test/techniques/x00_thing_test.dart` |
| Web tree tests | `web_tests/x00_thing.spec.js` |
| Web VoiceOver | `web_tests/vo/x00_thing_vo.spec.js`, importing `./vo_helpers.js` |
| Android | `android/app/src/androidTest/.../X00ThingTest.kt` |
| iOS | `ios/RunnerUITests/X00ThingUITests.swift` |
| Speech expectations and test names | `tool/techniques/x00_thing.py` |
| Transcripts | `docs/evidence/X00/`, written by the tools, never by hand |
| Limitations | new or updated entries in `docs/flutter-limitations.md` |

Nothing else is registered by hand; each piece is found by its name or
folder:

- `lib/techniques/all_techniques.dart` and the README's status line and
  list of techniques are generated from the folders in `lib/techniques/`.
  Run `dart run tool/technique_list.dart` after adding the folder;
  `flutter test` fails until it has been run. If two pull requests that
  add techniques conflict in these files, take either side and run it
  again.
- The web job runs every `web_tests/<id>_<name>.spec.js`
  (`web_tests/playwright.config.js`). It never runs a spec in
  `web_tests/vo/`.
- The `RunnerUITests` target builds every Swift file in
  `ios/RunnerUITests/` (a synchronised folder, which needs Xcode 16 or
  later); the Xcode project is not edited.
- The evidence tools load `tool/techniques/x00_thing.py`. Copy another
  technique's file; the names it must set are listed at the top of
  `tool/evidence_common.py`, and the tools stop with an error if one is
  wrong.
- A new limitation takes the next free id in the range of the wave it is
  found in, and goes at the end of that range in the index and in the
  entries (the ranges are at the top of `docs/flutter-limitations.md`).

The app, the Widgetbook, and the doc check pick a technique up from
`allTechniques`; nothing else needs wiring. The progress note in
`docs/plan.md` is still written by hand.

A new technique changes the Widgetbook's navigation, so rebuild the
Widgetbook (`cd widgetbook && flutter build web`) and run its tests
(`npx playwright test -c widgetbook.config.js` in `web_tests/`) before
pushing. S01 failed CI here: the tests had passed against a stale build.

## Examples

- **Slugs** start with `good-` or `bad-` and are stable; they are routes and
  test locators. A workaround (D32) is a third kind and starts with
  `workaround-`; see "Workarounds" below.
- **Good examples use SDK APIs only**, and every mechanism traces to a source
  in the spec.
- **Do not invent a mechanism or a solution.** Flutter's own widget for the
  pattern comes first; where it falls short, that is a Flutter limitation,
  recorded in [flutter-limitations.md](flutter-limitations.md), not a reason
  to build one. A control or a mechanism put together by hand that is kept
  all the same is a custom solution: give its `TechniqueExample.good` a
  `customSolution:`, one sentence on what is hand-built and why, which shows
  the label in the app and the Widgetbook, and enter it in
  [custom-solutions.md](custom-solutions.md). Its technique doc then needs a
  "Custom solutions" section near the top and the label on the example's
  row, and its spec a "Custom solutions" section with the register's table;
  call it what was built and measured, never the recommended way. Every good
  example has a row in the register, custom or not, and `flutter test`
  fails until it does.
- **A bad example has one defect**, stated as what the user experiences, and
  every layer that can see the defect asserts it. Write those assertions so
  they fail if a Flutter upgrade fixes the defect.
- **Region markers** (`// #region good-x` … `// #endregion`) surround each
  example in `examples.dart`. `dart run tool/doc_code.dart` copies each region
  into the "Example code" section of the technique doc, between the
  `example-code` markers; never edit that section by hand. Code the examples
  share goes in a region named `shared`, which the doc shows first; nothing
  but imports and comments may sit outside a region. `flutter test` fails if
  the section is out of date, if an example has no region, or if code is
  outside one.
- **Give the example something to verify.** The Button examples count
  activations; the text field tests type and re-read; the announcement
  examples have a button that changes a message.
- **If a defect cannot be demonstrated, drop the example** and say so in the
  spec. Two I12 examples went this way. This is about bad examples. A
  workaround has no defect to demonstrate; it is kept only if the tests show
  it does what it claims, and is otherwise recorded in the entry as tried
  and why it failed.

## Workarounds

A workaround is native HTML embedded with `HtmlElementView` in a limitation
entry (D32): `TechniqueExample.workaround`, with a `gap:`, one sentence on
what Flutter has not added. The app and the Widgetbook list it last, call it
neither good nor bad, and show `Workaround.label` and the gap before it.

- **Only for HTML that is read, not operated**, such as `del`, `blockquote`,
  `math` or `meter`. Tab does not reach embedded HTML in order
  ([FL-070](flutter-limitations.md#fl-070)); for a grid, a tree or a splitter
  the entry says that it was tried and why it fails. The measurements are in
  [the probe](evidence/probes/html-view/README.md).
- **No hand-written focus code.** The probe's code made operated HTML work,
  but Flutter neither offers nor documents it.
- Put `ExcludeFocus` round the view: where a Flutter control comes after the
  view, it takes away the empty Tab stop that Flutter gives the view. Where none
  does, the stop stays, and S19 left its workaround out for that reason
  ([FL-070](flutter-limitations.md#fl-070)). It does not keep the keyboard
  out of HTML that can take focus: Shift+Tab from the first Flutter button can
  still land on it, out of order. So the HTML has nothing in it that can take focus.
- Size the text in `rem` and set its colour for light and dark: the HTML
  follows neither by itself. Give the view room for 200% text.
- **Behind an open dialog the HTML stays in the accessibility tree**
  ([FL-071](flutter-limitations.md#fl-071)). That is acceptable in a
  workaround that is only read if the entry's doc names FL-071 and the
  example's page opens no dialog over the HTML.
- **It runs on the web only.** `HtmlElementView` throws on Android and iOS, so
  there the example is listed and labelled as on the web, its builder is not
  called, and its page says that there is nothing to try
  (`Workaround.notOnThisPlatform`). The same happens in a widget test, unless
  the app is pumped with `platform: AppPlatform.web`, and then the view
  throws: an L1 test covers the label and the line, and Playwright the HTML.
- `dart:js_interop`, needed to fill the element, does not compile for Android
  or `flutter test` (iOS was not tried), so it needs a conditional import.
  No example has one yet. [S19's probe](evidence/probes/s19/README.md) has an
  arrangement that built for the web and Android and still shows all the code
  in the doc.
- The technique's web status is a limitation, its doc has a "## Workarounds"
  section with the label's first sentence and exactly one row for each, no
  workaround is a row under "## Good examples" or "## Bad examples", and the
  register of custom solutions does not list it. `flutter test` checks these.
  It does not check that the doc names FL-071: a reviewer does.

## Locators

- Wrap a control in `TestId('x00-<slug>-<name>', child: …)`
  (`lib/catalog/test_id.dart`). It gives one node with role, name, and
  identifier on all three platforms.
- Never put `Semantics(identifier:)` inside a control (FL-007).
- For non-interactive text under test, such as headings, locate by text.
- Put an identifier straight on a status message with
  `Semantics(identifier:, liveRegion:)`.

## Tests by layer

**L1 widget tests.** Open the example through the real app
(`A11yTechniquesApp` with `initialRoute`): `exampleOpener` and the other
helpers in `test/support/examples.dart` do it. For good examples: the four
accessibility guidelines in light and dark, and no overflow at 200% text on a
320 by 640 screen. Then the semantics that matter. Things learned:

- `getSemanticsData()` gives the merged node; `SemanticsNode.label` does not.
- An `IconButton`'s name is in `tooltip`, not `label`.
- Skip the text contrast guideline for examples with a disabled control
  (FL-009).
- Never press Space or Enter while focus may be on the Back button.

**L3 web (Playwright, Chromium).** Use role queries and
`toHaveAccessibleName`. `byId`, `tabTo`, and `technique()`, which gives a
spec its `open` and `expectCount`, are in `web_tests/support/techniques.js`.
Things learned:

- Wait about 600 ms after load before typing; Flutter attaches text editing
  late.
- Flutter writes announcements to `flt-announcement-polite` and clears them
  after 300 ms. Record them with a `MutationObserver`; do not read once.
- For heading levels, read Chromium's accessibility tree
  (`outline()` in `web_tests/s05_headings.spec.js`).
- Give each direct-link test a fresh page.

**L3 Android (UI Automator).** The test class extends `TechniqueTest`
(`TechniqueTest.kt`), which opens an example by route (`openExample`) and
has the node, count, and TalkBack helpers. Things learned:

- Wait for the example's own title or count, not text every example has.
- With TalkBack on, look for nodes in every window and retry
  (`openExampleInAnyWindow` and `nodeInAnyWindow`, used by
  `I12AnnouncementsTest.kt`).
- Type with `sendStringSync` after a click. Setting text through the
  accessibility action leaves a field's hint in place.
- `connectedDebugAndroidTest` uninstalls the app when it finishes.
- Espresso cannot see Flutter content.
- On CI, `tool/ci_android_tests.sh` runs the test classes one at a time,
  one Gradle run each, so each class has a test process of its own.
  Every example a test opens leaves about 55 MB of graphics memory in the
  emulator until the test process ends; with every test in one process the
  runner's 16 GB ran out near test 90 and the runner froze, and with four
  classes a process it still ran low about one run in six. The script also
  stops the run and fails if no test starts or finishes for five minutes,
  the runner runs low on memory, or the emulator exits, and saves the state
  of the runner and the emulator in the `android-diagnostics-<shard>`
  artifact. It takes every file in the test folder that has a `@Test`,
  and fails if the test runner's log shows no finished test for one of
  its shard's classes. A last Gradle run asks the test runner for any test
  outside all the classes, of every shard, and fails if there is one. A
  new technique's test class needs no entry anywhere.
- Before that, `tool/ci_android_sdk.sh` installs the emulator and its system
  image, with up to three tries, because a broken download failed a shard
  before a test had run (D34). It shows a warning when it took more than one.
- The classes are split into five shards, five `android-shard` jobs
  with an emulator each, because one job no longer fitted in 90 minutes:
  with 46 classes a run with no failure took 87 (run 47450710055). Shard
  n of 5 takes every fifth class in name order, from the nth (`SHARD=n
  SHARDS=5 bash ../tool/ci_android_tests.sh --list`, from `android/`,
  prints a shard's classes). Each shard stops its tests after 60 minutes;
  run with no shards, the script allows 90. When a shard comes near its
  60 minutes, add a shard: with 67 classes one of three was stopped at the
  limit with no class failing, and with 75 one of four. The number of shards
  is set once, in the `android-plan` job. The check named `android` passes
  only when every shard passed: `tool/ci_android_gate.py` reads the run
  attempt's jobs from the API and requires each shard job there once,
  finished and passed.

**L3 iOS (XCUITest).** Open examples with the `fluttera11y` URL scheme, with
the three-attempt retry: the test class conforms to `TechniqueUITest`, or to
`CountedTechniqueUITest` when its examples end with a count
(`TechniqueUITest.swift`), and gets `open`, `element`, and `expectCount`.
XCUITest cannot read traits, so headings and live regions cannot be checked
in the tree.

**L4 TalkBack.** `python3 tool/talkback.py <ID>`. The walk (`talkBackWalk`)
moves accessibility focus with the `talkBackFocus` helper and logs a marker
per element; the tool reads TalkBack's verbose log, checks `TALKBACK_EXPECT`
in the technique's file in `tool/techniques/`, retries an element whose speech
failed, and restores the device. For announcements, leave focus alone and
press the button.

**L4 VoiceOver on iOS.** `python3 tool/voiceover_ios.py <ID>`. Swipe through
the example with `XCUIVoiceOverService` (`VoiceOverWalk.forward` goes to the
count) and assert whole utterances. With
VoiceOver on, `tap()` only moves the VoiceOver cursor; use `doubleTap()` to
activate a control, and assert that it acted. For announcements, activate
that way, poll `currentSpeech()`, and confirm the cursor is still on the
control, as `I12AnnouncementsUITests` does.

**L4 VoiceOver on web.** `python3 tool/voiceover_web.py <ID>`, and never any
other command: the run takes over the Mac, so the specs in `web_tests/vo/`
refuse to load unless the variable the tool sets is there. Use
`walkFromBack` and stop at a recognised last phrase; do not count steps. For
announcements, press with the keyboard and poll VoiceOver's last phrase
(`heardAfter`), in Chromium only, and call `assertCaptureIsLive` whenever
silence is asserted.

## Findings

- **A Flutter behaviour that hurts accessibility goes in
  [flutter-limitations.md](flutter-limitations.md)** in the same change, with
  what happens, platforms, version, how to reproduce, the workaround, and the
  status. Technique docs link to it.
- **A test-tool problem goes in [plan.md](plan.md)**, not the limitations log.
- **Say "Observed" until a test in the repo reproduces it**, then
  "Confirmed". One spike finding (FL-005) was wrong for a whole phase because
  it was a guess recorded as a cause.
- **A limitation entry says what Flutter has not added yet**, in those
  words, and shows the closest achievable example. Where native HTML embedded
  with `HtmlElementView` can fill the gap on web, show it as a labelled
  workaround: web only, a lesser option, never a good example, no plugins,
  and verified with the same tests as an example (D31, D32).
- **If a platform cannot be verified, say "not verified"** in the doc and the
  catalog (`PlatformStatus.applies(note: …)`). If a limitation has no
  workaround, mark the platform `PlatformStatus.limitation(…)`.

## Controls before conclusions

Twice in the slice a result looked like a Flutter defect and was the test
tool. Before logging a limitation from a screen reader result, run the same
check against a native control or a plain HTML page:

- Apple's Settings app showed that the iOS VoiceOver API does report
  headings, so the missing "Heading" was Flutter's.
- A plain HTML live region showed that Playwright's WebKit build announces
  nothing, so that silence was not Flutter's.

## The device and transcript run

`python3 tool/evidence.py <ID>` runs one technique's Android and iOS tree
tests, its web tree spec, and its three transcripts, and prints a result for
each. It takes about 25 minutes, and the last step, the web VoiceOver
recording, takes over the Mac's screen and speech; the tool warns first. Run
it before the technique's pull request is merged, and again after any change
to its examples or walks. `--only` and `--skip` choose layers.

`python3 tool/evidence.py --all` does the same for every technique in turn,
about 25 minutes each. That is the scheduled run and the run before a
release (D23), not a step of every merge.

The emulator, the simulator, and VoiceOver are shared by every worktree, so
these tools, and anything else that touches a device, wait for one lock.
[Working in parallel](parallel-work.md) says what needs it.

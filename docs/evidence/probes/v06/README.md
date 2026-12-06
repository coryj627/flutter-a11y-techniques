# V06 probe: reflow and text spacing

The probe that came before V06's examples (2026-12-03, Flutter 3.47.5).
Its app, `probe.dart.txt` (a throwaway `lib/probe.dart`, not committed),
shows one fixture inside the catalog app's own `PageScaffold`, under an
"Example" heading and in a padding of 16, as an example screen has it, and
1.5 seconds after the first frame, and again when the screen's metrics
change, writes one line, `V06PROBE {json}`, from the render tree under the
fixture: the screen's size and pixel ratio, the four text spacing
overrides `MediaQuery` has, the layout errors the framework reported, every
paragraph (its rectangle, whether it runs past the screen's right edge,
whether it hit its line limit, whether its box is shorter than its lines,
and the height, letter and word spacing of its style), and every
scrollable (its axis and its room to scroll).

## The fixtures

| Id | What |
| --- | --- |
| w1 | Five Material `Chip`s ("Vegan", "Gluten free", "Nut free", "Organic", "Low sugar") in a `Wrap` |
| w2 | The same in a `Row` |
| w3 | The same `Row` in a sideways `SingleChildScrollView` |
| f1 | An icon and a long line, the line in `Expanded` |
| f2 | The same in `Flexible` (widget tests only) |
| f3 | The same in a `SizedBox` 400 wide |
| f4 | The same with the line unflexed |
| o1 | Three buttons in an `OverflowBar` |
| o2 | The same in a `Row` |
| t1 | A `DataTable` of four columns and two rows in a sideways `SingleChildScrollView` |
| t2 | The same table bare |
| n1 | A `LayoutBuilder`: a `NavigationBar` of three below 600, a `NavigationRail` from 600 |
| n2 | A `NavigationRail`, `extended: true`, beside the long line, 240 high |
| n3 | A `NavigationBar` of five |
| n4 | A `NavigationRail` with labels, not extended, beside the long line |
| s1 | A paragraph with no fixed height |
| s2 | The paragraph in a `SizedBox` 60 high |
| s3 | The paragraph with `maxLines: 2` and an ellipsis |
| s4 | The paragraph with a style of its own: height 1.0, letter and word spacing 0 |
| s5 | Two one-line paragraphs in a `Column` |
| s6 | Material widgets: a `ListTile`, a `FilledButton`, two chips, a `TextField` |
| s7 | The paragraph in a vertical `SingleChildScrollView` 60 high |

## How each platform was run

- **Widget tests** (`probe_test.dart.txt`; log `widget_tests_log.txt`):
  each fixture at 320 by 640 with no text spacing ("320"), with the values
  the web engine gives for 1.4.12's style sheet (line height 1.5, letter
  1.92, word 2.56, paragraph 32; "320-spacing"), and at 1280 by 800. The
  test font draws each letter as a square, so widths are not the
  platforms'. Layout errors are counted from `tester.takeException`.
- **Web** (`probe_web.spec.js.txt`, `probe_web.config.js.txt`; log
  `web_log.txt`): Playwright's Chromium and WebKit, against `flutter build
  web -t lib/probe.dart` (release, so no layout error is reported: the
  "overflow" count is 0 there whatever the layout), in five ways: 320 by
  640 at a scale factor of 2 ("narrow"); 320 by 256 at 4 ("zoom400", the
  viewport and pixel ratio a 1280 by 1024 window at 400% gives; Playwright
  does not drive the browser's own zoom); 1280 by 800 ("wide"); and narrow
  with 1.4.12's style sheet added before the app's script ran
  ("spacing-load") and while it ran ("spacing-live"). Each fixture's
  `V06DOC` line gives the document's scroll and client widths (equal in
  every case: the document never scrolled sideways) and the text-bearing
  elements past the viewport's edge.
- **Android** (`android_probe.sh.txt`, under the device lock; log
  `android_log.txt`): the Android 17 emulator, a debug build, at its own
  size (1080 by 2424 at 420 dpi, 411 dp wide) and at 320 by 640 pixels at
  160 dpi (320 by 640 dp, CI's), each fixture opened by its route, the
  probe's line read from its file, and a UI Automator dump of the app's
  nodes with text or a name, those reaching the right edge marked. The
  size, density, font scale, the three animation scales, night mode and
  the accessibility services were read before and after: the same
  (`== state before`, `== state after`). A first run was stopped part way
  by the session's interruption at its native size, before it changed the
  size (`android_log_interrupted.txt`, its probe lines not read: the file
  path was wrong then); the device state was read under the lock
  afterwards and was as before.
- **iOS** (`ios_probe.sh.txt`, under the device lock; log `ios_log.txt`):
  the shared iPhone 17 simulator (402 points, iOS 27.2), and an iPhone SE
  (3rd generation) simulator (375 points, the narrowest iPhone this Xcode
  has for iOS 27.2) made for the probe, booted, and shut down and deleted
  after; a debug build, each fixture's id written to `v06probe_id.txt` in
  the app's temporary folder before it was launched, and its line read
  from the same folder. A first run (`ios_log_first_run.txt`) passed the
  id only as the environment variable `PROBE_ID`
  (`SIMCTL_CHILD_PROBE_ID`): it did not reach the app, and every launch
  showed w1, so its lines are not used. The probe and the script were
  changed to the file and run again (`ios_log.txt`); the shared
  simulator's devices were listed before and after, the same, and the SE
  was gone after both runs.
- **V06's own Android tests at CI's settings** (`android_runs.sh.txt`,
  under the device lock; logs `android_runs_log*.txt`, the tests' "V06"
  lines `android_tests_320x640_animations_off*.txt`, the edge measure's
  screenshots `android_320x640_animations_off_*.png`): the class
  `V06ReflowAdaptiveLayoutTest` run once with the screen at 320 by 640
  pixels at 160 dpi and the three animation scales at 0, as CI's runner
  sets them; the size, density, night mode and scales read before, put
  back after and read again: the same ("restored: same as before"). In
  the first run (`_run1`) the edge measure found ink at the right edge of
  the good examples too: the screenshots show a green frame two pixels
  wide round the whole screen, drawn over the app, not by it. The measure
  now finds that frame in a band of rows where only the page is drawn and
  measures the two columns inside it; in the last run the good examples
  had no ink there (0 pixels) and `bad-fixed-width` 16, and every test
  passed. A second run in between, with the frame looked for as one
  colour down the whole screen, found no frame (its shade varies) and is
  not kept. The kept run is of 2026-12-05 (17 tests, 1 skipped: the
  TalkBack walk, which the evidence tool runs): each test reads the
  screen back as 320 by 640 pixels and dp at 160 ("android screen set"),
  and the edge measure reads a settled screenshot of 320 by 640 whose
  page is #FBF8FF. The screen is read by `wm`'s effective size and
  density, the override or else the physical value: CI's emulator,
  already 320x640 at 160, keeps no override when asked for those
  (Android keeps none for the screen's own values; measured on this
  emulator, 1080x2424 at 420, with `wm size 1080x2424` and `wm density
  420`), and the earlier wait, which read only the override lines, timed
  out there. The control "theScreenWaitSeesTheScreensOwnSizeWithNoOverrideKept"
  makes that case on any emulator ("android screen at its own
  1080x2424, 420": no override kept, the wait passed, the overrides put
  back as found). The first reading must be readable, a "Physical" line,
  before anything changes; "theScreenIsLeftAsItIsWhenWmCannotBeReadFirst"
  gives an empty and an error reply for the size and for the density
  through the test's shell seam: each stopped with only the reads run (no
  write, no reset), and a reply of "Physical" lines only set the screen
  and reset it. The size and the density are put back each on its own;
  "theScreenIsPutBackPartByPartAndTheTestsFailureKept" throws on `wm size
  reset`, and on `wm density reset`, with the test failed, passed, and
  skipped by an assumption: the other was still put back and read back,
  the test's own failure was what was thrown with the clean-up's
  suppressed in it, the clean-up's was thrown where the test passed, and
  thrown as a failure, the assumption suppressed in it, where it was
  skipped.
- **Chip on the web** (`chip_web.spec.js.txt`; log `chip_web_log.txt`):
  w1's chips' roles in Chromium and WebKit, and Chromium's accessibility
  tree (FL-561).
- **The first web VoiceOver recording** (2026-12-04, made by the
  principal at de4c351 with `python3 tool/voiceover_web.py V06`; kept as
  `voiceover-web-2026-12-04-fail.md.txt`): FAIL, 6 failed and 12 passed,
  the same three walks in Chromium and WebKit, each on speech the judge
  had predicted, not measured; the six other examples' walks were
  complete. What it read:
  - `good-navigation-by-width`: the bar's tabs with their place, "Home
    selected tab, 1 of 3", "Search tab, 2 of 3", "Profile tab, 3 of 3",
    where the judge expected "Home selected tab", "Search tab", "Profile
    tab".
  - `bad-extended-rail`: the selected destination "Home Tab 1 of 3
    current item button" (the engine writes its selected state as
    `aria-current`), the others "Search Tab 2 of 3 button" and "Profile
    Tab 3 of 3 button"; the judge expected "Home Tab 1 of 3 button".
  - `good-scrolling-table`: the table, "table 4 columns, 3 rows", then
    each header with its column ("Item column 1 of 4"), each cell with
    its header and column, the first of a row with its row's place ("row
    2 of 3 Item Apples column 1 of 4"), and "end of table" at the table's
    bounds. The end witness's move back from there read the last cell
    with its row's place and without its header, "row 3 of 3 1.50 column
    4 of 4", at exactly the last cell's recorded position; the judge took
    only the cell's own reading, "Total 1.50 column 4 of 4", and failed
    the walk there (its stops, cell texts alone, were predictions too).

  The judge (`web_tests/vo/v06_vo_walks.js`) now expects that speech
  exactly, and accepts that move back only at the table's end, at the
  last cell's recorded position, in exactly those words (`TABLE_END`).
  The web tree spec replays this recording through the fixed judge
  (every walk complete in both browsers) and fails each neighbouring
  state: Home not selected or with no place, Search selected, the rail's
  Home without "current item", another cell's value, and the move back
  reading another cell, another row's place, or the right words at
  another position.

`analyse.py.txt` turns a log into one row per probe line
(`widget_tests_analysis.txt`, `web_analysis.txt`, `android_analysis.txt`,
`ios_analysis.txt`); `table.py.txt` turns those into the tables below. A
cell is "clean", or lists: "overflow" (a layout error reported; debug
builds and widget tests only), "past N" (N paragraphs past the screen's
right edge, inside a scroll view or not), "sideways M" (a horizontal
scrollable with M pixels of room), "cut" (a paragraph shorter than its
lines or at its line limit); "(spacing on)" where the app had the text
spacing overrides.


## What was seen

### Web

| Fixture | web chromium/narrow | web chromium/zoom400 | web chromium/wide | web chromium/spacing-load | web chromium/spacing-live | web webkit/narrow | web webkit/zoom400 | web webkit/wide | web webkit/spacing-load | web webkit/spacing-live |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w1 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| w2 | past 2 | past 2 | clean | past 3 (spacing on) | past 3 (spacing on) | past 2 | past 2 | clean | past 3 (spacing on) | past 3 (spacing on) |
| w3 | past 2, sideways 188.2 | past 2, sideways 188.2 | clean | past 3, sideways 268.7 (spacing on) | past 3, sideways 268.7 (spacing on) | past 2, sideways 188.2 | past 2, sideways 188.2 | clean | past 3, sideways 268.7 (spacing on) | past 3, sideways 268.7 (spacing on) |
| f1 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| f3 | past 1 | past 1 | clean | past 1 (spacing on) | past 1 (spacing on) | past 1 | past 1 | clean | past 1 (spacing on) | past 1 (spacing on) |
| f4 | past 1 | past 1 | clean | past 1 (spacing on) | past 1 (spacing on) | past 1 | past 1 | clean | past 1 (spacing on) | past 1 (spacing on) |
| o1 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| o2 | clean | clean | clean | past 1 (spacing on) | past 1 (spacing on) | clean | clean | clean | past 1 (spacing on) | past 1 (spacing on) |
| t1 | past 3, sideways 57.5 | past 3, sideways 57.5 | clean | past 3, sideways 91.1 (spacing on) | past 3, sideways 91.1 (spacing on) | past 3, sideways 57.5 | past 3, sideways 57.5 | clean | past 3, sideways 91.1 (spacing on) | past 3, sideways 91.1 (spacing on) |
| t2 | past 3 | past 3 | clean | past 3 (spacing on) | past 3 (spacing on) | past 3 | past 3 | clean | past 3 (spacing on) | past 3 (spacing on) |
| n1 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| n2 | cut | cut | clean | cut (spacing on) | cut (spacing on) | cut | cut | clean | cut (spacing on) | cut (spacing on) |
| n3 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| n4 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| s1 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| s2 | clean | clean | clean | cut (spacing on) | cut (spacing on) | clean | clean | clean | cut (spacing on) | cut (spacing on) |
| s3 | cut | cut | clean | cut (spacing on) | cut (spacing on) | cut | cut | clean | cut (spacing on) | cut (spacing on) |
| s4 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| s5 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| s6 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |
| s7 | clean | clean | clean | clean (spacing on) | clean (spacing on) | clean | clean | clean | clean (spacing on) | clean (spacing on) |

### Widget tests, Android, iOS

| Fixture | wt 320 | wt 320-spacing | wt 1280 | android android/native | android android/320x640 | ios ios/iphone17 | ios ios/se |
| --- | --- | --- | --- | --- | --- | --- | --- |
| w1 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| w2 | overflow, past 3 | overflow, past 4 (spacing on) | overflow | overflow, past 1 | overflow, past 2 | overflow, past 1 | overflow, past 2 |
| w3 | past 3, sideways 478 | past 4, sideways 558.5 (spacing on) | sideways 78 | past 1, sideways 99.2 | past 2, sideways 190.6 | past 1, sideways 129.9 | past 2, sideways 156.9 |
| f1 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| f2 | clean | clean (spacing on) | clean |  |  |  |  |
| f3 | overflow, past 1 | overflow, past 1 (spacing on) | clean | overflow, past 1 | overflow, past 1 | overflow, past 1 | overflow, past 1 |
| f4 | overflow, past 1 | overflow, past 1 (spacing on) | overflow, past 1 | overflow, past 1 | overflow, past 1 | overflow, past 1 | overflow, past 1 |
| o1 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| o2 | overflow, past 2 | overflow, past 2 (spacing on) | clean | clean | overflow | clean | clean |
| t1 | past 6, sideways 196.8 | past 6, sideways 230.5 (spacing on) | clean | clean | past 3, sideways 58.4 | clean | sideways 12.6 |
| t2 | past 6 | past 6 (spacing on) | clean | clean | past 3 | clean | clean |
| n1 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| n2 | cut | cut (spacing on) | clean | clean | cut | clean | clean |
| n3 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| n4 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| s1 | clean | clean (spacing on) | clean | clean | clean | clean | clean |
| s2 | cut | cut (spacing on) | clean | clean | clean | clean | clean |
| s3 | cut | cut (spacing on) | cut |  |  |  |  |
| s4 | clean | clean (spacing on) | clean |  |  |  |  |
| s5 | clean | clean (spacing on) | clean |  |  |  |  |
| s6 | clean | clean (spacing on) | clean |  |  |  |  |
| s7 | clean | clean (spacing on) | clean | clean | clean | clean | clean |

A blank cell: the fixture was not run there (f2 and s3 to s6 ran in the
widget tests and on the web only).

## What it says

- `Wrap` (w1), `Expanded` (f1), `OverflowBar` (o1), a `LayoutBuilder`
  choosing a `NavigationBar` below 600 (n1), a `NavigationBar` of five
  (n3), a rail with labels that is not extended (n4), and a paragraph with
  no fixed height (s1, s7) were clean everywhere: every part on the
  screen, nothing cut, nothing overflowing, also with the text spacing on.
- A `Row` of tags (w2), a line in a `SizedBox` 400 wide (f3) and a line
  unflexed in a `Row` (f4) ran past the right edge on every platform at
  its narrow width; in a sideways `SingleChildScrollView` (w3) the tags
  past the edge are there to scroll to.
- The table (t1, t2) is wider than 320: in a sideways scroll view it
  scrolls (57.5 pixels of room on the web at 320, 58.4 on Android at 320
  dp, 12.6 on the SE at 375, none at 402); bare, its last columns run
  past the edge at 320.
- The extended rail beside the line (n2) cut the line at 320 (widget
  tests, web, Android at 320 by 640 dp) and not at 375, 402 or 411: a
  defect that needs a screen narrower than any iPhone this Xcode offers.
- A paragraph in a box 60 high (s2) was whole at the platform's spacing
  and cut with 1.4.12's spacing (widget tests and web): only the web sets
  the spacing (the four overrides were null on Android and iOS).
- On the web the document never scrolled sideways: the app's scroll views
  clip their content, and text past the window's edge is the "past"
  count, not a scroll of the page.

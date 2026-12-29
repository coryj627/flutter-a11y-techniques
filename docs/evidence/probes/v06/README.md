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
  That was the judge until 2026-12-24. The table now has two buttons
  after it, so no walk ends at the table: `TABLE_END` and the move-back
  cases are gone, the case of another cell's value is tested on the
  expected list and not in the replay, and in the replay the table's
  walk, which has no buttons, judges wrong in both browsers; every other
  walk is complete. The committed recording, of
  2026-12-28 (`docs/evidence/V06/voiceover-web.md`), read "Scroll left
  button" and "Scroll right button" after "end of table" in both browsers.
- **The first web recording of the presses** (2026-12-25, 11:00 to 11:08,
  made by the principal at cfa5678c; kept as
  `web-voiceover-buttons-first-recording.md`): FAIL, 1 failed and 17
  passed. In both browsers, at the first try, VoiceOver's own activation
  of "Scroll right" took the table from its left end to its right, and
  that of "Scroll left" took it back, one click each, on that button;
  VoiceOver said nothing after either. What failed is
  `good-navigation-by-width` in WebKit: its three walks read stop 1, stop
  5 and stop 6 as an empty phrase, one each. The first two were
  incomplete. In the third the empty stop was the last but one, and the
  end witness's move back read "Search tab, 2 of 3" there, in its place;
  compared with the empty phrase of the walk, that was judged wrong for
  good. The page is right. The judge now calls such a walk incomplete
  (`witnessBackHolds`). Judged again by it, the third walk is incomplete
  too, and the run still fails: no walk of that example was complete.
  Eight walks of the run read a stop as an empty phrase, all in WebKit; one
  had in the recording of that morning. Why is not known.
- **The web recording of 2026-12-25, 13:20**: no transcript. Its walks
  waited for VoiceOver's help too. On `good-scrolling-table` in Chromium
  one read of VoiceOver's last phrase failed, and closing the browser then
  hung until the run was given up. Every call has had an end of its own
  since (`web_tests/vo/v06_vo_session.js`).
- **The web recording of 2026-12-25, 16:30 to 16:48** (made by the
  principal at 4a545475; kept as
  `voiceover-web-2026-12-25-fail.md.txt`): FAIL, 3 failed and 15 passed.
  It is the first complete recording whose walks wait for VoiceOver's help,
  or for a limit.
  - `good-scrolling-table`, both browsers: after "table 4 columns, 3
    rows" VoiceOver said, as a phrase of its own, "To navigate the cells
    within this table press @VOModifier(), and then Up Arrow, Down Arrow,
    Left Arrow, or Right Arrow." It is VoiceOver's help for a table, the
    placeholder as it was said, and no text of the page. The judge took it
    for the page's words, so the walk was wrong and no press was made.
    That sentence is now shown as help, there only (`TABLE_HELP`).
  - `bad-scroll-row`, Chromium: every stop was read in its place, then "end
    of group", and nothing new on two more moves. The move back read Back,
    where the walk had started, and the move forward the title. The walk
    was judged wrong. The next two commits called such a walk incomplete
    (`lostCursor`), and since the trial below `closesAtStart` closes it. In
    WebKit, and in Chromium in the
    recording of that morning, no "end of group" was read there and the
    move back read "Low salt".
- **Which nodes the scrolled row replaces** (`web_scroll_nodes.mjs.txt`;
  log `web_scroll_nodes.txt`): none, in headless Chromium and WebKit. Each
  tag of `bad-scroll-row` brought into view in the page, as far as its
  scroll view goes, and the row scrolled with the wheel: only styles
  changed. The one text that was replaced is Back's, as Back takes focus,
  and DOM focus, read once after the last step, was on Back. This was
  without VoiceOver: neither the nodes nor the focus were watched during a
  walk. Nothing seen here points to a rebuilt row; why VoiceOver's cursor
  went back to Back is not known.
- **The trial of 2026-12-25, 17:55 to 18:02** (`bad-scroll-row` and
  `good-scrolling-table` only; made by the principal at 3e38dcec; kept as
  `voiceover-web-2026-12-25-trial.md.txt`): FAIL, 1 failed and 3 passed.
  - `bad-scroll-row`, Chromium: its three walks each read every stop in
    its place, then "end of group", and the move back read Back, where the
    walk had started. In the first walk, as at 16:30, two silent moves
    came between; in the other two the walk turned straight from "end of
    group" (that commit did so after a lost cursor). With the walk of
    16:30 that is all four Chromium walks of these two recordings.
    In the two Chromium walks recorded before them, and in the WebKit walks
    of all these recordings, it was not read and the move back read "Low salt". In none of the other
    examples did a move back go to the start. "End of group" was read at the
    page's own bounds, not the row's. Why is not known. Making the walk
    again does not help, so in Chromium on this example alone there is a
    new rule (`closesAtStart`, from 5c3201a9 on): such a walk is complete
    where VoiceOver was live, which "end of group" at a new place and then
    Back and the title at theirs show, and where the page's whole snapshot
    is the expected one before the walk and after it, with nothing after
    the row. These four walks had no snapshot read. The turned walk is
    gone.
  - `good-scrolling-table`: complete at the first walk in both browsers,
    and each press right: the button read as a button, and the table at
    its other end some five seconds after the press, with nothing new
    heard.
- **The web recording of 2026-12-28, 13:58 to 14:15** (all nine examples
  in both browsers; kept as `voiceover-web-2026-12-28-fail.md.txt`): FAIL,
  1 failed and 17 passed. Each of the 17 was complete at its first walk,
  and every press on the table's buttons was right in both browsers.
  - `good-navigation-by-width`, Chromium: every stop was read in its place,
    the last as "Profile tab, 3 of 3" at 230, 383, 326, 463. One more move
    on read "Profile tab, group, 3 of 3" at the same place, and the two
    moves after it nothing new. The move back then read "Search tab, 2 of
    3" and the move forward "Profile tab, 3 of 3", each in its place. So
    the cursor had not left the last tab. The judge took the words for one
    stop more, and the walk was wrong. Why VoiceOver says them is not
    known. In WebKit the walk ended at "Profile tab, 3 of 3". In the
    Chromium walks of this example recorded before, this wording was not
    heard: they ended at the last tab, or with "end of group" after it.
  - What changed in the judge (`tabAgain`): such a last stop is taken off
    before the walk is judged. It stays in the rows as heard, and the
    walk's reason says "then the last tab said again as "Profile tab,
    group, 3 of 3", recorded, not judged". This holds only straight after
    the example's last expected stop, where that is a tab, in that
    wording, at the same place, with no other words on its move and
    nothing after it, and with the end witness above. Where all of that
    holds but a capture was lost (no words heard on a side of the end
    witness, in its place; a read lost before those words; a stop read as
    an empty phrase), or a notification was read, the walk is now
    incomplete, and is walked again. Before, those words alone made it
    wrong. Any other walk is judged as before. So is one where VoiceOver
    joins those words and a notification in one phrase: the phrase is
    withheld whole, and the walk is incomplete. (Notifications that only
    the help tells of are two points down.) Judged again from its rows,
    the walk of this recording is complete.
  - The recording made after that change, at 16:20 the same day, is the
    committed transcript (`docs/evidence/V06/voiceover-web.md`): PASS, 18
    passed. These words were not heard in it. In Chromium this example's
    walk ended with "end of group", in WebKit at "Profile tab, 3 of 3".
  - The words count each time they are heard. The recording has them once,
    and no words on the two moves after them. (Its rows do not show whether
    help came alone on those moves.) Heard again on a later move, they are
    one more stop in the rows, and the walk is wrong. It is wrong too where
    they are heard twice on one move, where the tab's plain words come on
    that move too, before them or after, or where they come again on the
    move back. A phrase that only still stands is not heard again. Nor are
    the words that VoiceOver's help follows on the same move, alone or
    joined to them: the walk is complete. Three cases cannot be told apart
    from words said again, and the walk is wrong for them too: on one move
    they are read a second time in a phrase with help (only the words
    alone, and then the same with help after them, are taken as heard
    once); the words still stand from the move before and now have help
    with them; or a later move brings new help and no words. The last is a
    lost read in the rows.
  - What changed for notifications, at every stop of every example:
    VoiceOver's help can be the only thing that tells of one ("To open the
    notifications menu, press Control-Option-N."). Where such help came
    alone, with words of the page, or with a notification's own words that
    stood from before the first move, the walk dropped it: no stop had
    anything of it, and the walk could be complete. (On the two moves of
    the end witness, help that came with no words was in the end row before
    too, and left the walk incomplete.) Now the fixed words stand in the
    row, after the page's own words, and a walk that would be complete is
    incomplete. Where the move went nowhere they are with the stop before
    it, or, before the first stop, an unresolved read. They make no wrong
    walk better: two such moves in a row are still the end. Rows recorded
    before this change cannot show whether such help was heard.
  - The starts before it that day, from 11:02 to 12:48, gave no recording:
    at the first VoiceOver did not start, and the others were stopped
    because VoiceOver's cursor was in another program.
- **What the three failed transcripts of 2026-12-25 say of retries**: the
  two above and `web-voiceover-buttons-first-recording.md` all end with
  "Retried, with only the last attempt kept". That is the shared tool's
  sentence for every test that failed. Playwright retried nothing (V06's
  spec sets `retries: 0`), and every walk that was made is in the tables.
- **What the snapshot is while a page loads** (`web_loading.mjs.txt`; log
  `web_loading.txt`): empty, then `- button "Enable accessibility"`, the
  engine's own, then the example's page. Headless Chromium and WebKit, a
  first load and a reload, as they are and with each request held back
  400 ms. A walk whose page is still one of the first two is
  made again; any other page ends the test (`openedPage`).
- **What Back's tooltip does to the snapshot** (`web_tooltip.mjs.txt`; log
  `web_tooltip.txt`): with the pointer on Back the button is
  `- button "Back Back"`, and while the tooltip opens there is a line
  `- text: Back` as well; with the pointer moved to 0, 0 the page is the
  expected one again some 200 ms later. Headless Chromium and WebKit. In
  recordings on this Mac VoiceOver took the pointer along to Back, so the
  pointer is moved away and the tooltip waited for before each snapshot
  (`pageReads`).
- **What a page's snapshot shows** (`web_pages.mjs.txt`; log
  `web_pages.txt`): Playwright's `ariaSnapshot()` of each of the nine
  pages at 320 by 640, headless Chromium and WebKit. It is the same in
  both, read twice, after two reloads, with Back focused, and with
  everything scrolled into view. A node more is seen (buttons that repeat
  the last two, an empty group, a text, a frame, a labelled canvas, a
  labelled group or region around the content). Not seen: an element with
  an `aria-label` and no role, alone or around the content (a text in it
  is), and one that can only take focus. The web tree spec therefore
  looks for such elements too, and there is none on these pages.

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

## The table and a keyboard (2026-12-24)

`web_table_keys.txt`: `good-scrolling-table` and `bad-scroll-row` in the
app's web build at 320 by 640, in Playwright's Chromium and WebKit, before
`good-scrolling-table` had its two buttons and with them. Tab (in WebKit
also Alt+Tab) pressed four times; after each, what has focus, then the
Right arrow four times, with the left edge of the table's "Qty" (or the
row's fourth tag) before and after each.

- Before the buttons, Chromium itself put focus on the scroll view's
  element after Back, and the arrows moved it to its end (57.5 pixels).
  In WebKit no Tab stop was the scroll view and no arrow moved it.
- With the buttons, Tab goes from Back to Scroll left and Scroll right in
  both browsers, and Chromium no longer stops on the scroll view.
- A press (the lines "a press", the last in the file): in both browsers
  Enter on Scroll right moved the table to its end, 57.5 pixels, Space on
  Scroll left moved it back, and a second press of each at the end moved
  nothing and left focus on the button.
- `bad-scroll-row`, which has no buttons, is as the table was: Chromium's
  own stop moves it, and nothing does in WebKit.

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

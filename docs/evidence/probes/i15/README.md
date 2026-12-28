# I15 probe: what Flutter's navigation widgets give assistive technology

Run on 2026-12-24, Flutter 3.47.5, before the I15 examples were final. The
fixture is `probe.dart.txt`, a second entry point and not part of the app:
twenty-six fixtures, `p01` to `p26`, one per route. Each is a screen of an
app with three destinations, Home, Orders and Account. Choosing one changes
the screen's title, its text ("Orders screen text."), its button and the
document's title. "Presses" and "Focus" on the screen report the button's
count and the keyboard focus. Unless the table says otherwise the title is
a level 1 heading, the bar is under the page, and the page changes in
place, inside one route.

| # | The navigation |
| --- | --- |
| p01 | `NavigationBar`, no landmark |
| p02 | p01 in a navigation landmark with no label |
| p03 | p01 in a navigation landmark labelled "Main" |
| p04 | `NavigationRail` beside the page |
| p05 | p04 with `Semantics(button: true)` round each label, a measurement only |
| p06, p07 | p04 in a landmark with no label; labelled "Main" |
| p08, p09, p10 | p05 with `labelType` none; with `labelType` selected; extended |
| p11 | `NavigationDrawer` beside the page |
| p12 | p11 with `Semantics(button: true)` round each label |
| p13, p14 | `BottomNavigationBar`; the same in a landmark with no label |
| p15 | Three `TextButton`s in a `BottomAppBar`; only the icon shows the current one |
| p16 | `NavigationBar` before the page, no landmark, no heading |
| p17 | p16 with the heading only |
| p18 | p16 with the landmark only |
| p19 | p01 with each destination a route of its own (`pushReplacement`) |
| p20 | p01 with the current destination moved to the front |
| p21, p22 | p01 with a page that scrolls; the same with a `FocusTraversalGroup` round the page |
| p23, p24 | p04 with a page that scrolls; the same with a group round the rail and one round the page |
| p25 | p04 with no heading |
| p26 | p13 with each destination a route of its own |

Two plain HTML pages were read beside it: `nav_control.html`, a `nav` of
links, and `tabs_control.html`, APG's tabs with panels.

How each platform was looked at, and the raw output:

- **Widget tests**: `probe_test.dart.txt` under `flutter test`, as Android
  and as iOS (`flutter_test.txt`): the semantics tree, and where Tab goes.
- **Web**: Chromium on macOS, the probe's release build, with a throwaway
  Playwright spec (`i15_probe.spec.js.txt`, `i15probe.config.js.txt`):
  the elements with their roles and `aria-` attributes, Chromium's
  accessibility tree, and the keys, each with the element that has DOM
  focus after it. Output: `web.txt`.
- **Android**: Pixel_10a emulator, Android 17, a throwaway instrumented test
  (`ProbeI15Test.kt.txt`, run by `probe_android.py.txt` under the device
  lock). Without TalkBack: the nodes, pane titles and keys
  (`android-tree.txt`). With TalkBack: a click on Orders, and TalkBack's
  "next" from Home (`android-talkback.md`; `android-talkback-markers.txt`
  has where its focus was).
- **iOS**: iPhone 17 simulator, a throwaway XCUITest
  (`ProbeI15UITests.swift.txt`, run by `ios_probe.sh.txt`): the elements,
  the keys, and VoiceOver's speech. Output: `ios.txt`.

- **Android, the committed tests**: `talkback_first_run.md` is the first run
  of I15's TalkBack walk, kept because it corrected an expectation. The row
  `i15-bad-order-changes-orders-opened` was expected to say "Home Tab 2 of
  3" and said nothing in three walks out of three. `android_320x640.txt` is
  the Android tree and keyboard tests at 320 by 640
  (`android_320x640.sh.txt`, under the device lock).

- **iOS, the way back to the new title**: three throwaway XCUITests run
  under the device lock, after the first run of the speech test
  (`voiceover-ios_first_run.md`) had missed the title of the Orders screen.
  - `ProbeI15BackUITests.swift.txt`, output `ios_back_tap.txt`: Orders
    touched before it is opened. The title is reached.
  - `ProbeI15BackUITests2.swift.txt`, run by `ios_back_probe.sh.txt`, output
    `ios_back_swipe.txt` (its moves are `XCUIVoiceOverService`'s; no swipe
    was made): the speech test's own path, one thing changed at a time. The
    title was missed in the eight openings to which the cursor had come by
    the service's moves alone, and reached in the three in which Orders was
    touched first. After a walk forward the next way back reached it.
  - `ProbeI15BackUITests3.swift.txt`, run by `ios_change_probe.sh.txt`,
    output `ios_change.txt`: moves by the service and by swipes sent through
    SpringBoard, on Flutter (`probe_change.dart.txt`, fixtures a to e) and
    on plain UIKit (`Native.swift.txt`, built by `build_native_ios.sh.txt`).
    Runs 1 and 2 open nothing and show that both kinds of move work. UIKit
    misses the title too. A comment in the file says that reading the tree
    clears the fault: that was the guess when it was written, and is not
    shown, since the first run of the speech test read the tree before its
    moves and missed the title.

## Second round (2026-12-25)

Two more throwaway apps, after the review of the branch.

- **A link flag given by hand, on the web** (`probe_link.dart.txt`,
  `i15_link_probe.spec.js.txt`, `i15linkprobe.config.js.txt`; output
  `web_link.txt`, Chromium on macOS): `Semantics(link: true, linkUrl:)`
  round a `NavigationRail`'s label (l01), a `NavigationDrawer`'s label
  (l02), a `BottomNavigationBarItem`'s icon (l03) and a
  `NavigationDestination`'s icon (l04); l05 to l07 are l01 to l03 without
  it. The elements, Chromium's tree, Tab, Enter, Space, a mouse click and
  `click()`. "(no page)" after a click is the app started again at the
  link's address, its semantics not turned on.
- **The list role round a bar, on Android** (`probe_list.dart.txt`,
  `ProbeI15ListTest.kt.txt`, run by `probe_list_android.py.txt` under the
  device lock; output `android-list-tree.txt`, `android-list-talkback.md`,
  `android-list-talkback-markers.txt`): `role: SemanticsRole.list` on a
  container round the destinations, as C07's probe has it round a `TabBar`.

| # | The destinations | List role | Navigation landmark |
| --- | --- | --- | --- |
| q01 | `NavigationBar` | yes, no name | yes, as the good example |
| q02 | `NavigationBar` | yes, no name | no |
| q03 | `NavigationBar`: the good example as it is | no | yes |
| q04 | `NavigationBar` | yes, named "Main" | no |
| q05 | three `TextButton`s, each a list item: a control TalkBack announces | yes, named "Main" | no |
| q06 | three `TextButton`s: the same without items or name | yes, no name | yes |
| q07 | `BottomNavigationBar` | yes, no name | yes |
| q08 | `BottomNavigationBar` | no | yes |
| q09 | `NavigationRail` | yes, no name | yes |
| q10 | `NavigationDrawer` | yes, no name | yes |
| q11 | `BottomNavigationBar` | yes, no name | no |
| q12 | `NavigationDrawer` | no | yes |

  The same fixtures in Chromium (`i15_list_probe.spec.js.txt`,
  `i15listprobe.config.js.txt`, output `web_list.txt`): the elements with a
  role or a name, and Chromium's own tree.

## The first two web VoiceOver recordings (2026-12-25)

`web-voiceover-first-recording.md` is not the probe app: it is the first
recording of I15's own web VoiceOver walk, in Chromium, which failed on what its
judge did not know. A tab's hint calls it "a tab, group, 2 of 3" or "a selected
tab, group, 1 of 3", and Home, as the cursor goes on to it from the navigation
landmark, is "Home selected tab, group, 1 of 3". The landmark was a stop of its
own, "navigation". The second recording, with both allowed, passed; it is kept
in `web-voiceover-second-recording.md`. The final tables of
the two have the same words in every row, and differ in two hints: Home's after
the landmark in `bad-order-changes` came late in the first and in time in the
second, and `bad-no-current-account` had none in the second. In the first's
other attempts too only the time of the hint on `entered` differs: over all of
them it came late in three of six, attempt 2 of `good-navigation-bar` and two of
`bad-order-changes`.

The walk's lists were then cut to what the two heard. Judged again so, every row
of both is right but one, `bad-no-current-opened`, where nothing was said. That
is right only if the reads were close enough together to have caught words and
the same hint again, and neither recording measured it. That is 152 rows in the first (the 72 that were wrong, each of them a
tab's, and the 80 that were right; the last attempt of each example that failed
is in it twice) and 47 in the second.

The third recording, which measures it, is the technique's transcript
(`docs/evidence/I15/voiceover-web.md`). It has the words of the second in every
row, and the hint on `bad-no-current-account` too. At most 254 ms at a time went
unread on `bad-no-current-opened`.

What was not measured with the probe app: VoiceOver on the web. TalkBack's command for the next
heading: Meta+H, Alt+H and Meta+Alt+H did not move by heading (Meta+H opened
the launcher). A screen reader on the drawer with the button role (p12).

The results are in FL-019, FL-305, FL-420, FL-422, FL-563, FL-830 and FL-831
of the [limitations log](../../../flutter-limitations.md), and in the
[spec](../../../specs/I15-navigation-structure.md), sections 2, 4.1 and 7.

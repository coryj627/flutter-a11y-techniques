# V07 probe: device orientation

The probe that came before V07's examples (2026-12-04, Flutter 3.47.5).
Its app, `probe.dart.txt` (a throwaway `lib/probe.dart`, not committed),
opens a home screen and pushes one fixture over it, inside the catalog
app's own `PageScaffold`, under an "Example" heading and in a padding of
16, as an example screen has it, with six lines below so that the page
scrolls in landscape. One and a half seconds after the first frame, and
again after every change of the screen's metrics, the count or keyboard
focus, it writes one line, `V07PROBE {json}`: the fixture; the screen's
size, pixel ratio and the orientation `MediaQuery.orientationOf` gives;
the orientation the fixture's `OrientationBuilder` was given (`builder`,
read from a global the builder sets: it is the last builder's, so it
means something only for m2 and m3); the count of the button, whether
the button has keyboard focus, the page's scroll offset and extent; the
layout errors reported; every paragraph's rectangle; and every labelled
semantics node's rectangle in logical pixels.

`analyse.py.txt` turns a log into one row per line: the size, the
orientation, the builder's, the count, focus, the scroll offset and
extent, and the rectangles of the picture ("Map"), the line and the
button as left,top,right,bottom. The table below is built from its
output on the raw logs here.

## The fixtures

Every fixture's content is a picture (a 96-point map icon labelled
"Map"), a line ("Your route has four stops and takes twelve minutes."), a
count and a button, "Add a stop".

| Id | What |
| --- | --- |
| n1 | The content stacked, with no orientation code |
| m1 | A `Flex` whose direction `MediaQuery.orientationOf` chooses: the text beside the picture in landscape |
| m2 | The same chosen by an `OrientationBuilder` inside the page's scroll view |
| m3 | An `OrientationBuilder` given a height of 200 (widget tests only) |
| l1 | n1 with `SystemChrome.setPreferredOrientations([portraitUp])` while the screen is open, and `[]` when it closes |
| l2 | The same with `[landscapeLeft, landscapeRight]` |
| r1 | m1's landscape layout, 480 wide, turned a quarter with a `RotatedBox` in portrait |
| t1 | In landscape the content replaced by "Turn your device to portrait to see your route." |
| h1 | The content in a box a third of the screen's height, clipped (not iOS) |
| a1 | n1, with the whole app locked to portrait in `main()` before `runApp` (not the widget tests or the web) |

## How each platform was run

Each fixture: opened; "Add a stop" pressed twice; Tab sent until the
button had keyboard focus; the page scrolled a little ("portrait");
turned to landscape ("turned"); turned back ("back"); turned to landscape
again and Back pressed, so that the fixture closed ("closed").

- **Widget tests** (`probe_test.dart.txt`; log `widget_tests_log.txt`):
  320 by 640 at a pixel ratio of 1, turned to 640 by 320, with the
  platform messages the app sent recorded.
- **Web** (`probe_web.spec.js.txt`, `probe_web.config.js.txt`; logs
  `web_log.txt` and `web_log_locks.txt`, the second a run of l1 and l2
  alone): Playwright's Chromium and WebKit against `flutter build web -t
  lib/probe.dart`, a viewport of 320 by 640 at a scale factor of 2 turned
  to 640 by 320. Every call to `screen.orientation.lock` and `unlock` was
  recorded with how it ended (`V07LOCK`), by wrapping them before the
  app's script ran; each step's `V07DOC` line gives the viewport,
  `screen.orientation.type`, the `(orientation: portrait)` media query
  and the labelled elements.
- **Android** (`android_probe.sh.txt`, then `android_probe2.sh.txt`, under
  the device lock): the Android 17 emulator (Pixel_10a), a debug build,
  at 320 by 640 pixels at 160 dpi (320 by 640 dp), auto-rotate off
  (`accelerometer_rotation` 0), turned by the user rotation (0 and 1);
  each fixture opened by its route, the probe's line read from its file,
  the display's rotation, the window manager's and the activity
  manager's orientation and a UI Automator dump. The settings, size,
  density, animation scales and accessibility services were read before
  and after. Logs: `android_log_first_run.txt` (the first run: for
  n1, m1, m2 and l1 the launcher was in front of the app when the
  rotation changed, so those rows say nothing of the app; the display
  turned with the launcher's NOSENSOR request in force), then
  `android_diag_log.txt` (`android_diag.sh.txt`: three cold starts of n1
  at the emulator's own size, the display following the user rotation
  each time), `android_log.txt` (all fixtures, 20 seconds' wait and the
  home key before the first; n1, m1, m2 and l1 still did not turn, the
  launcher again in front), and `android_log_rerun.txt` (n1, m1, m2 and l1
  again). In the rerun, n1's first step found the display already at
  rotation 1, with the user rotation read 0 just before (its "portrait"
  row is landscape's, and its taps missed: count 0); its "back" row is
  portrait's. After the rerun the settings read back were not those read
  before it: `accelerometer_rotation` 0 and `user_rotation` 1, where 1
  and 0 had been read. They were put back under the device lock
  (`android_restore.sh.txt`), which ran after V07's evidence run (the
  test reads the settings first and puts back what it read): it found
  `accelerometer_rotation` 0 and `user_rotation` 0, set 1 and 0, and
  read 1 and 0 at once and again ten seconds later, the display at
  rotation 0 (`android_restore_log.txt`).
- **iOS** (`ios_probe_test.swift.txt`, run by `ios_probe.sh.txt`, then
  `ios_probe2.sh.txt`, then `ios_probe3.sh.txt`, under the device lock):
  the shared iPhone 17 simulator (iOS 27.2), a debug build, turned with
  `XCUIDevice.shared.orientation` (landscape left, then portrait), the
  orientation read before and put back after (read 0, unknown, and put
  back 0, each run). Three runs:
  - `ios_log_first_run.txt`: the fixture's id was given as the
    environment variable `PROBE_ID` with
    `XCUIApplication.launchEnvironment`. It did not reach Dart's
    `Platform.environment`: every fixture ran as m1, the probe's default
    (its own lines say `"fixture":"m1"` throughout). Its l1 rows are m1's,
    and show nothing of a lock.
  - `ios_log_second_run.txt`: the id written to `v07probe_id.txt` in the
    app's temporary folder, the probe's other source. n1 ran as n1; from
    m1 on the file was written into a data container that no longer
    existed (each `xcodebuild` run installs the app again, and its
    container moved) and the probe read n1 again.
  - `ios_log.txt` and `ios_probe_lines.txt` (the probe's own lines,
    copied from the app's container after the run): the container found
    again before each fixture, and each fixture ran as itself (the id
    file's content is in each fixture's line of the log, and the probe's
    lines name it). This is the run the table uses.

## What was found

Rows from `analyse.py.txt` on the logs named. Rectangles are logical
pixels (points on iOS, CSS pixels on the web).

| Fixture | Platform | Portrait | Turned to landscape | Back in portrait | Closed, device in landscape |
| --- | --- | --- | --- | --- | --- |
| n1 | Widget tests | 320x640, count 2, focus on the button | 640x320, stacked, count 2, focus kept | 320x640, count 2, focus kept | |
| n1 | Chromium, WebKit | 320x640 | 640x320, stacked, count, focus kept | 320x640 | |
| n1 | iOS | window 402x874 | window 874x402, stacked | 402x874 | home screen, window 874x402 |
| m1 | Widget tests | map 16,56,112,112, line 16,128 (below) | line at 128,16, beside the map; count, focus kept | below again | |
| m1 | Chromium, WebKit | line 16,284 (below) | line 128,164, beside the map at 16..112; count, focus, scroll 8 kept | below again | |
| m1 | Android (rerun) | 320x640, line below | 640x320, line 165,184 beside the map at 53..149; count 2, focus, scroll 40 kept; display rotation 90 | 320x640, below, kept | display rotation 90 |
| m1 | iOS | line 16,346 (below) | window 874x402, line 205,172 beside the map at 93..189; count 2, focus kept | below again | |
| m2 | Widget tests, Chromium, WebKit, Android (rerun), iOS | builder portrait | builder still portrait: stacked in a 640x320 (874x402) screen | | |
| m3 | Widget tests | builder landscape at 320x640 (the 200-high box is wider than tall): beside | landscape | landscape | |
| l1 | Widget tests | sent `[DeviceOrientation.portraitUp]` | (the test turns the view: landscape) | | sent `[]` |
| l1 | Chromium | `lock(portrait-primary)` called and resolved | viewport 640x320, laid out as landscape | | `unlock()` called and returned |
| l1 | WebKit | `lock(portrait-primary)` called, neither resolved nor rejected (20 seconds to closing) | viewport 640x320, laid out as landscape | | `unlock()` called and returned |
| l1 | Android (rerun) | display rotation 0, `mLastOrientation` 1 (portrait) | user rotation 1, display still rotation 0, 320x640, count 2, focus kept | rotation 0 | display rotation 90 (the lock gone) |
| l1 | iOS | window 402x874 | device 3 (landscape), window still 402x874 | 402x874 | window 874x402 (the lock gone) |
| l2 | Android | 640x320 with the user rotation 0: display rotation 90, `mLastOrientation` 11 (user landscape) | 640x320 | 640x320 | |
| l2 | iOS | window 874x402 with the device in portrait | 874x402 | 874x402 | |
| l2 | Chromium | `lock(landscape-primary)` resolved; the viewport as set | | | `unlock()` |
| r1 | Widget tests, Chromium, WebKit, Android, iOS | the line on its side: 20 wide and over 300 high (40 wide in the widget tests, whose font is wider), the map at the right | upright, beside | on its side again | |
| r1 | Chromium | focus on the button | focus kept | focus lost (`focus=other`); WebKit kept it | |
| t1 | Widget tests, Chromium, WebKit, Android, iOS | count 2, focus on the button | the message alone, no map, no button; focus lost | the content back, count 2, focus not on the button | |
| h1 | Widget tests, Android, Chromium, WebKit | whole | the line and the button clipped (not in the tree) | whole | |
| a1 | Android | display rotation 0 | user rotation 1, display still 0 | | display still 0: the whole app portrait |
| a1 | iOS | window 402x874 | device landscape, window still 402x874 | | home screen, window still 402x874 |

On the web `screen.orientation.type` was `landscape-primary` at every step
in both browsers (a desktop's screen), whatever the viewport; the
`(orientation: portrait)` media query followed the viewport.

What the probe did not show: a phone's browser and the lock there; the
sensor of a real device; TalkBack or VoiceOver during a turn (the
technique's own walks are in portrait, and on TalkBack also in landscape).

## Files

| File | What |
| --- | --- |
| `probe.dart.txt` | The probe app |
| `probe_test.dart.txt` | The widget-test runner |
| `probe_web.spec.js.txt`, `probe_web.config.js.txt` | The web runner |
| `android_probe.sh.txt`, `android_probe2.sh.txt`, `android_diag.sh.txt` | The Android runners |
| `android_restore.sh.txt` | The script that put the rotation settings back |
| `ios_probe_test.swift.txt`, `ios_probe.sh.txt`, `ios_probe2.sh.txt`, `ios_probe3.sh.txt` | The iOS runner and its three scripts |
| `analyse.py.txt` | The analyser |
| `widget_tests_log.txt`, `web_log.txt`, `web_log_locks.txt` | Raw output |
| `android_log_first_run.txt`, `android_diag_log.txt`, `android_log.txt`, `android_log_rerun.txt`, `android_restore_log.txt` | Raw output |
| `ios_log_first_run.txt`, `ios_log_second_run.txt`, `ios_log.txt`, `ios_probe_lines.txt` | Raw output |

Screenshots were taken at every step on Android, iOS and the web, and
are not committed.

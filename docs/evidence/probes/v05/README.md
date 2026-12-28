# V05 probe: what Flutter's widgets do with the user's text size

Run on 2026-12-03 (widget tests, Android, the web) and 2026-12-04 (iOS),
Flutter 3.47.5, before the V05 examples were measured on the devices.
The fixture is `probe.dart.txt`, a second entry point and not part of the
app, under the catalog app's `MaterialApp` theme. Route `/f/<id>` shows one
fixture in a box framed by a magenta (#FF00FF) line 3 logical pixels wide,
with 8 logical pixels of the page inside it; `/f/all` shows every fixture,
one under the other; `/cycle` (iOS, round 3) shows each in turn for 3 s.

After every frame in which something it measures changed, and 600 ms after
the screen opens, the probe writes `V05P` lines from the render tree: the
screen's text scaler (what it scales 12, 14, 17, 22, 24 and 100 to, and the
deprecated factor the platform reports), and for each `RenderParagraph`
of the fixture, and of the screen's own `AppBar` title (`where=bar`), its
root font size, the size it is drawn at through its own text scaler
(`drawn`), times any scaling transform above it (`seen`), its line count,
whether it hit its line limit (`exceeded`), and whether it is shorter than
its text needs at its width with no limit (`cut`); an icon's size; a named
box's size; a layout overflow.

| # | Fixture | # | Fixture |
| --- | --- | --- | --- |
| w1 | `Text`, default style | m1 | `ListTile`: leading `Icon`, title, subtitle |
| w2 | `Text(maxLines: 1, overflow: ellipsis)` | m2 | `FilledButton` |
| w3 | `Text` in `SizedBox(height: 20)` | m3 | `FilledButton` in `SizedBox(height: 36)` |
| w4 | `FittedBox(scaleDown)` in `SizedBox(200 by 20)` | m4 | `FilledButton` with `fixedSize` 160 by 40 |
| w5 | `MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3)` | m5 | `Chip` |
| w6 | `Text(textScaler: TextScaler.noScaling)` | m6 | `TextField` with a label and helper text |
| w7 | `Text(textScaleFactor: 1.0)`, deprecated | m7 | `NavigationBar`, two destinations |
| w8 | `Text.rich`, 14 and 22 bold | m8 | `BottomNavigationBar`, two items |
| w9 | `Text` with `TextStyle(fontSize: 14)` | m9 | `MaterialBanner` |
| w10 | `Icon`, 24 | m10 | `TabBar`, two tabs |
| w11 | `Icon(applyTextScaling: true)` | m11 | `IconButton` with a tooltip |
| w12 | `Row` of two `Text`s, no `Flexible` | m12 | `AppBar(title:)` as a widget |
| w13 | `MediaQuery.withNoTextScaling` | m13 | `Card` with a `Text` |
| w14 | `Text` in `Container(height: 48)` | c1 | `CupertinoListTile`: title, subtitle |
| c2 | c1 with `Text(maxLines: 4)` each | c3 | `CupertinoButton.filled` |
| c4 | `CupertinoNavigationBar(middle:)` | c5 | `CupertinoTabBar`, two items |
| c6 | `CupertinoTextField` with a placeholder | c7 | `CupertinoSlidingSegmentedControl` |
| c8 | `CupertinoListSection.insetGrouped` with a tile | c9 | `Text` in `CupertinoTheme`'s text style |

The text of w1 to w3, w5 to w7, w9, w13, w14, m1's subtitle, m6's helper,
m9, m13, c1's and c2's subtitle and c9 is "Left with the neighbour at
number 12.".

## How it was looked at

- **Widget tests**: `probe_test.dart.txt`, every fixture on one screen 360
  logical pixels wide, at a linear text scale of 1, 1.5, 2 and 3.12, and 1
  changed to 2 while open (`flutter_log.txt`). The test font draws each
  letter as a square, about twice as wide as a real font, so a line wraps
  and cuts sooner there than on the devices.
- **Android**: `android_probe.sh.txt` on the Android 17 emulator (Pixel 10a
  image, 1080 by 2424 at 420 dpi, 411 by 923 logical): the system font scale
  set to 1.0, 1.5 and 2.0 (`settings put system font_scale`, read back),
  each fixture opened afresh by its route, 3 s, a screenshot and the lines
  (`android_log.txt`); then `/f/all` opened at 1.0 and the font scale
  changed to 2.0 and back while it ran; then w1 at 2.0 with the density
  raised by 30% (`wm density 546`). The font scale, the density and size,
  night mode and the animation scales were read before and after: "same as
  before: True".
- **Web**: `probe_web.spec.js.txt` with `probe_web.config.js.txt`, against
  `flutter build web -t lib/probe.dart -o build/web_probe`, in Playwright's
  Chromium and WebKit, 400 by 800 at a scale factor of 2: each fixture
  opened at a root font size of 16, 24 and 32 px; `/f/all` opened at 16 px
  and changed to 32 px and back while it ran; and 200% zoom as the page sees
  it: 1280 by 800 at 1 against 640 by 400 at 2, each fixture opened afresh,
  and in Chromium the change made while it ran
  (`Emulation.setDeviceMetricsOverride`). Round 1 set the root size by an
  init script, and the computed size stayed 16 px at every step: its lines
  are kept as `web_round1_log.txt` and not used; round 2, all of
  `web_log.txt`, put a style sheet in the page's head.
- **iOS**: see "iOS" below; its table is there.
- `analyse.py.txt` builds a table per step from a log, and from the
  screenshots the fixture's frame and its ink (every pixel more than 40 from
  the page in some channel), as row runs: a text drawn as N lines shows N
  runs, a run's height a line's ink (`android_analysis.txt`,
  `web_analysis.txt`). `table.py.txt` builds the table below from the logs.

| Fixture | widget 1.0 | widget 2.0 | widget 3.12 | Android 1.5 | Android 2.0 | Chromium 32 px | WebKit 32 px | Chromium 200% zoom | WebKit 200% zoom |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| w1 | 1.00 | 2.00 | 3.12 | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| w2 | 1.00 cut | 2.00 cut | 3.12 cut | 1.57 cut | 1.86 cut | 2.00 cut | 2.00 cut | 1.00 | 1.00 |
| w3 | 1.00 cut | 2.00 cut | 3.12 cut | 1.57 cut | 1.86 cut | 2.00 cut | 2.00 cut | 1.00 | 1.00 |
| w4 | 0.78 | 0.79 | 0.79 | 1.01 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w5 | 1.00 | 1.30 | 1.30 | 1.30 | 1.30 | 1.30 | 1.30 | 1.00 | 1.00 |
| w6 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w7 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w8 | 1.00 | 2.00 | 3.12 | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| w9 | 1.00 | 2.00 | 3.12 | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| w10 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 |
| w11 | icon 24x24 | icon 48x48 | icon 74.88x74.88 | icon 28x28 | icon 36x36 | icon 48x48 | icon 48x48 | icon 24x24 | icon 24x24 |
| w12 | 1.00; 1.00 | 2.00; 2.00 | 3.12; 3.12 | 1.57; 1.57 | 1.86; 1.86 | 2.00; 2.00 | 2.00; 2.00 | 1.00; 1.00 | 1.00; 1.00 |
| w13 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w14 | 1.00 cut | 2.00 cut | 3.12 cut | 1.57 cut | 1.86 cut | 2.00 cut | 2.00 cut | 1.00 | 1.00 |
| m1 | icon 24x24; 1.00; 1.00 | icon 24x24; 2.00; 2.00 | icon 24x24; 3.12; 3.12 | icon 24x24; 1.44; 1.57 | icon 24x24; 1.75; 1.86 | icon 24x24; 2.00; 2.00 | icon 24x24; 2.00; 2.00 | icon 24x24; 1.00; 1.00 | icon 24x24; 1.00; 1.00 |
| m2 | 1.00 | 2.00 | 3.12 | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| m3 | 1.00 | 2.00 cut | 3.12 cut | 1.57 | 1.86 cut | 2.00 cut | 2.00 cut | 1.00 | 1.00 |
| m4 | 1.00 | 2.00 cut | 3.12 cut | 1.57 | 1.86 cut | 2.00 cut | 2.00 cut | 1.00 | 1.00 |
| m5 | 1.00 | 2.00 cut | 3.12 cut | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| m6 | 1.00; 1.00 cut | 2.00; 2.00 cut | 3.12 cut; 3.12 cut | 1.44; 1.50 | 1.75; 2.00 cut | 2.00; 2.00 cut | 2.00; 2.00 cut | 1.00; 1.00 | 1.00; 1.00 |
| m7 | icon 24x24; 1.00; icon 24x24; 1.00 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.00; icon 24x24; 1.00 | icon 24x24; 1.00; icon 24x24; 1.00 |
| m8 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 |
| m9 | 1.00; 1.00 | 1.50; 1.50 | 1.50; 1.50 | 1.50; 1.50 | 1.50; 1.50 | 1.50; 1.50 | 1.50; 1.50 | 1.00; 1.00 | 1.00; 1.00 |
| m10 | 1.00; 1.00 | 2.00 cut; 2.00 cut | 3.12 cut; 3.12 cut | 1.57; 1.57 | 1.86; 1.86 | 2.00; 2.00 | 2.00; 2.00 | 1.00; 1.00 | 1.00; 1.00 |
| m11 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 |
| m12 | 1.00 | 1.34 | 1.34 | 1.23 | 1.34 | 1.34 | 1.34 | 1.00 | 1.00 |
| m13 | 1.00 | 2.00 | 3.12 | 1.57 | 1.86 | 2.00 | 2.00 | 1.00 | 1.00 |
| c1 | 1.00; 1.00 cut | 2.00 cut; 2.00 cut | 3.12 cut; 3.12 cut | 1.38; 1.50 | 1.71; 2.00 cut | 2.00; 2.00 cut | 2.00; 2.00 cut | 1.00; 1.00 | 1.00; 1.00 |
| c2 | 1.00; 1.00 | 2.00; 2.00 cut | 3.12; 3.12 cut | 1.38; 1.50 | 1.71; 2.00 | 2.00; 2.00 | 2.00; 2.00 | 1.00; 1.00 | 1.00; 1.00 |
| c3 | 1.00 | 2.00 | 3.12 | 1.38 | 1.71 | 2.00 | 2.00 | 1.00 | 1.00 |
| c4 | 1.00 | 1.24 | 1.24 | 1.24 | 1.24 | 1.24 | 1.24 | 1.00 | 1.00 |
| c5 | icon 30x30; 1.00; icon 30x30; 1.00 | icon 30x26; 2.00; icon 30x26; 2.00 | icon 30x0; 3.12; icon 30x0; 3.12 | icon 25.49x28; 1.50; icon 21.91x28; 1.50 | icon 25.49x23; 2.00; icon 21.91x23; 2.00 | icon 25.49x23; 2.00; icon 21.91x23; 2.00 | icon 25.49x23; 2.00; icon 21.91x23; 2.00 | icon 25.49x30; 1.00; icon 21.91x30; 1.00 | icon 25.49x30; 1.00; icon 21.91x30; 1.00 |
| c6 | 1.00 | 2.00 | 3.12 cut | 1.38 | 1.71 | 2.00 | 2.00 | 1.00 | 1.00 |
| c7 | 1.00; 1.00; 1.00; 1.00 | 2.00 cut; 2.00 cut; 2.00 cut; 2.00 cut | 3.12 cut; 3.12 cut; 3.12 cut; 3.12 cut | 1.54; 1.54; 1.54; 1.54 | 1.92; 1.92; 1.92; 1.92 | 2.00; 2.00; 2.00; 2.00 | 2.00; 2.00; 2.00; 2.00 | 1.00; 1.00; 1.00; 1.00 | 1.00; 1.00; 1.00; 1.00 |
| c8 | 1.00; 1.00 cut | 2.00; 2.00 cut | 3.12; 3.12 cut | 1.30; 1.38 | 1.70; 1.71 | 2.00; 2.00 | 2.00; 2.00 | 1.00; 1.00 | 1.00; 1.00 |
| c9 | 1.00 | 2.00 | 3.12 | 1.38 | 1.71 | 2.00 | 2.00 | 1.00 | 1.00 |

## iOS

`ios_probe.sh.txt` on the iOS 27.2 simulator (iPhone 17, 402 by 874 logical
at 3), against `flutter build ios --simulator --debug -t lib/probe.dart
--dart-define=V05_START=/cycle`.

- **Rounds 1 and 2 measured nothing** (`ios_round1_log.txt`,
  `ios_round2_log.txt`). Each fixture was opened with `simctl openurl
  fluttera11y:///f/<id>`: the simulator showed the system's "Open in ...?"
  dialog and the app did not navigate, and the app's `print` reached
  neither `simctl launch --console-pty` (round 1) nor the unified log
  (round 2).
- **Round 2 left the text size changed.** It was stopped by hand while the
  text size was accessibility-medium, and its script had no trap: the size
  stayed so from about 21:45:56 on 2026-12-03. Another technique's iOS run
  took the device lock in that state and hung for hours; the principal
  stopped every run, restarted the simulator and set the size back to large
  (read back: large, light, Increase Contrast off, VoiceOver off). A restore
  that had been queued as a separate locked command never ran. Since then
  every V05 script that changes a setting puts it back in the same locked
  command, on any exit (an `EXIT` trap), and reads it back.
- **Round 3** (`ios_round3_run.txt`, `ios_log.txt`), 2026-12-04 06:13 to
  06:27, one locked command: the device state read first
  (`device_state.sh.txt`); the text size read (large, light); for each of
  large, extra-extra-extra-large, accessibility-medium, accessibility-large
  and accessibility-extra-extra-extra-large: the size set with `simctl ui
  content_size` and read back, the app started afresh on `/cycle` (each
  fixture for 3 s, then `/f/all`), 125 s, a screenshot every 3 s, and the
  app's own `v05p.txt` copied out of its container. Then live: large,
  `/f/all`, the largest accessibility size set while it ran, 5 s, back to
  large, 5 s. The size was put back and read again: "same as before: True";
  the device state after matched the state before.

The text scaler the screen read, at each size (`ios_log.txt`):

| Larger Text | factor | 12 | 14 | 17 | 22 | 24 | 100 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| large | 1.00 | 12 | 14 | 17 | 22 | 24 | 100 |
| extra-extra-extra-large | 1.35 | 16.24 | 18.94 | 23 | 29.76 | 32.47 | 135.29 |
| accessibility-medium | 1.65 | 19.76 | 23.06 | 28 | 36.24 | 39.53 | 164.71 |
| accessibility-large | 1.94 | 23.29 | 27.18 | 33 | 42.71 | 46.59 | 194.12 |
| accessibility-extra-extra-extra-large | 3.12 | 37.41 | 43.65 | 53 | 68.59 | 74.82 | 311.76 |

Linear, the body size's ratio (17 to 23, 28, 33, 53). The live change was
followed in the frame after it (06:27:12, the size set; 06:27:12.94, the
scaler 3.12; the `AppBar` title at 29.48, w1 at 43.65 in three lines, c1's
title and subtitle cut), and back at 06:27:17.73.

Each fixture on `/f/all` at each size, as the table above:

| Fixture | iOS large | iOS XXXL (135%) | iOS AX M (165%) | iOS AX L (194%) | iOS AX XXXL (312%) |
| --- | --- | --- | --- | --- | --- |
| w1 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| w2 | 1.00 | 1.35 | 1.65 cut | 1.94 cut | 3.12 cut |
| w3 | 1.00 | 1.35 cut | 1.65 cut | 1.94 cut | 3.12 cut |
| w4 | 1.00 | 1.00 | 1.00 | 1.00 | 1.01 |
| w5 | 1.00 | 1.30 | 1.30 | 1.30 | 1.30 |
| w6 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w7 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w8 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| w9 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| w10 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 |
| w11 | icon 24x24 | icon 32.47x32 | icon 39.53x39.53 | icon 46.59x46.59 | icon 74.82x74.82 |
| w12 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 | 1.94; 1.94 | 3.12; 3.12 |
| w13 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| w14 | 1.00 | 1.35 | 1.65 cut | 1.94 cut | 3.12 cut |
| m1 | icon 24x24; 1.00; 1.00 | icon 24x24; 1.35; 1.35 | icon 24x24; 1.65; 1.65 | icon 24x24; 1.94; 1.94 | icon 24x24; 3.12; 3.12 |
| m2 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| m3 | 1.00 | 1.35 | 1.65 | 1.94 cut | 3.12 cut |
| m4 | 1.00 | 1.35 | 1.65 cut | 1.94 cut | 3.12 cut |
| m5 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 cut |
| m6 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 cut | 1.94; 1.94 cut | 3.12; 3.12 cut |
| m7 | icon 24x24; 1.00; icon 24x24; 1.00 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 | icon 24x24; 1.30; icon 24x24; 1.30 |
| m8 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 | icon 24x24; 1.00; icon 24x24; 0.86 |
| m9 | 1.00; 1.00 | 1.35; 1.35 | 1.50; 1.50 | 1.50; 1.50 | 1.50; 1.50 |
| m10 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 | 1.94; 1.94 | 3.12 cut; 3.12 cut |
| m11 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 | icon 24x24 |
| m12 | 1.00 | 1.34 | 1.34 | 1.34 | 1.34 |
| m13 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| c1 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 cut | 1.94; 1.94 cut | 3.12 cut; 3.12 cut |
| c2 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 | 1.94; 1.94 | 3.12; 3.12 |
| c3 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| c4 | 1.00 | 1.24 | 1.24 | 1.24 | 1.24 |
| c5 | icon 25.49x30; 1.00; icon 21.91x30; 1.00 | icon 25.49x30; 1.35; icon 21.91x30; 1.35 | icon 25.49x26; 1.65; icon 21.91x26; 1.65 | icon 25.49x23; 1.94; icon 21.91x23; 1.94 | icon 25.49x9; 3.12; icon 21.91x9; 3.12 |
| c6 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |
| c7 | 1.00; 1.00; 1.00; 1.00 | 1.35; 1.35; 1.35; 1.35 | 1.65; 1.65; 1.65; 1.65 | 1.94; 1.94; 1.94; 1.94 | 3.12; 3.12; 3.12; 3.12 |
| c8 | 1.00; 1.00 | 1.35; 1.35 | 1.65; 1.65 | 1.94; 1.94 | 3.12; 3.12 cut |
| c9 | 1.00 | 1.35 | 1.65 | 1.94 | 3.12 |

What iOS adds to the table above: the same caps as Android and the web
(m7 1.30, m8 1.00 and 0.86, m9 1.50, m12 1.34, c4 1.24) at every size from
135% up; c1's subtitle cut from accessibility-medium and its title too at
the largest size, c2 (`maxLines: 4`) whole at every size; a `Chip` (m5)
and a `Tab` (m10) cut at the largest size; `CupertinoTabBar` (c5) keeps its
height and its icons' height shrinks from 30 to 9 as the labels grow.

## Round 4, for FL-550: what lifts a bar's cap

On 2026-12-04, asked by the principal to measure before asserting that
nothing lifts the bars' caps. Four fixtures in `probe.dart.txt`, each a
bar whose text is given the page's own scaler, read outside the bar: o1,
an `AppBar` title `Text(textScaler: the page's)`; o2, an `AppBar` title in
a `MediaQuery` with the page's data; o3, a `CupertinoNavigationBar` middle
`Text(textScaler: the page's)`; o4, a `MaterialBanner` content `Text`
likewise. Each line now gives the box's top on the screen, to say whether
the text lies inside its bar. `fl550_probe.sh.txt`, one locked command
(`fl550_device_log.txt`), from 09:58 to 10:00: the emulator at 1.0 and
2.0, the simulator at large, accessibility-large and the largest
accessibility size, each set and read back, and both put back and read
again on exit ("same as before: True"). The web, in Chromium and WebKit at
16, 24 and 32 px (`fl550_web_log.txt`, 6 passed). The widget tests
(`fl550_probe_test.dart.txt`, `fl550_widget_log.txt`) at 2.0 and 3.12
also tried the bars' own parameters and the navigation bars' tooltips.

| Fixture | Android 2.0 | iOS accessibility-large | iOS largest | Chromium 32 px | Widget tests 2.0 / 3.12 |
| --- | --- | --- | --- | --- | --- |
| o1 `AppBar` title, page's scaler | 22 to 35 (1.59, the platform's curve), whole, inside the 56 bar | 22 to 42.71 (1.94), whole, inside | 68.59 (3.12), one line, whole; its line 87 high reaches 15.5 above and below the bar's 56 | 22 to 44, whole, inside | 2.00 inside / 3.12 cut, past the bar |
| o2 `AppBar` title, `MediaQuery` | as o1 | as o1 | as o1 | as o1 | as o1 |
| o3 `CupertinoNavigationBar` middle, page's scaler | 17 to 29 (1.71), whole, inside the 44 bar | 17 to 33 (1.94), whole, inside | 53 (3.12), clipped: 44 high where it needs 63 (the screenshot shows the letters cut at the bar's foot) | 17 to 34, whole, inside | 2.00 inside / 3.12 cut |
| o4 `MaterialBanner` content, page's scaler | 14 to 26 (1.86), whole, inside the 54 banner | 14 to 27.18 (1.94), whole, inside | 43.65 (3.12), whole, the banner 64 high | 14 to 28, whole, inside | 2.00 / 3.12, whole, the banner growing |

In the widget tests at 2.0 and 3.12: `AppBar(toolbarHeight: 112)` and
`AppBar(titleTextStyle: 22)` keep the title at 1.34; `NavigationBar
(labelTextStyle:)` keeps its labels at 1.30, `BottomNavigationBar
(selectedLabelStyle:)` at 1.00, and neither the page's scaler nor a
`MediaQuery` can reach their labels, which are `String`s; their long-press
tooltips (`NavigationDestination`'s the label by default, a
`BottomNavigationBarItem`'s when `tooltip` is given) are drawn at 2.00 and
3.12, whole. (Only the default font sizes, 12 and 14, were passed here.
Sizes computed from the page's scaler do lift the labels: the V05 widget
test, 2026-12-25, FL-550.)

## The V05 Android suite

`android_runs.sh.txt`, one locked command (`android_runs_log.txt`), on
2026-12-04 at 06:27 to 06:33, and again, ending at 10:21, after the
witnesses were narrowed: the device state read, V05's Android test
class run at the emulator's own size (1080 by 2424 at 420 dpi), then at
CI's 320 by 640 at 160 dpi with the three animation scales at 0, and
everything put back and read again ("restored: same as before"; the device
state after equal to the state before). Each test sets its own baseline
(font scale 1.0, the animation scales 1.0), reads it back, and puts back
what it read. Both runs: 13 tests, 12 passed, 1 skipped (`talkBackWalk`,
which runs under `tool/talkback.py` only). Each test's measures, from its
logcat lines: `android_tests_native.txt`,
`android_tests_320x640_animations_off.txt`. The witness, the description
line's ink, was 42 pixels at 1.0 and 73 at 2.0 at the native size, 16 and
27 at 320 by 640; in its negative control, 48 and 18 at 1.15, 60 and 23 at
1.5. Each test's "android screen" line: 1080 by 2424 at density 2.625,
then 320 by 640 at 1.0.

A third run, 12:29 to 12:50, after the review of pull request 228 (the logs
committed are this run's): the 2.0 witness reads the description's lines'
ink widths added up, less its letter spacing, against the same at 1.0
(`drawnScale`), and its controls are real captures at 0.85, 1.15, 1.5, 1.8
and 2.0. Drawn at, native then 320 by 640: 0.85 and 0.87 at 0.85; 1.13 and
1.14 at 1.15; 1.40 and 1.45 at 1.5; 1.58 and 1.64 at 1.8; 1.71 and 1.77 at
2.0, against the platform's 1.625 at 1.8 and 1.75 at 2.0. Both runs passed;
"restored: same as before".

A fourth run, 14:33 to 14:42, after the second review (the logs committed
are this run's): every good example's texts checked whole at 2.0 ("android
whole" lines), with each line of the capture painted out in turn, or its
lower half, as negative controls, none whole; a text that meets the
scrolling view's edge is scrolled before it is read ("scrolled" lines; none
in this run). Both runs: 14 tests, 13 passed, 1 skipped; "restored: same as
before".

Fifth round (the third review: each part's scale against the neighbouring
font scales). A calibration run at 17:35 to 17:43 logged every part's scale
at 2.0 and at its neighbours ("android scale" lines); two tests failed, as
expected of a run that sets the bands: `bad-fitted`'s band edge, set before
any capture, held `good-rich`'s line at 1.15 (1.103), and at the emulator's
own size the `bad-clamped` test ran out of memory, as each capture held its
whole screenshot (10 MB at 420 dpi, a dozen in that test). Each capture now
keeps its text's box alone (`V05Shot.kept`, with its own regressions), and
the bands were set from the run's captures (`bands.py.txt`). The final run,
17:46 to 17:53 (the logs committed are this run's), passed on both screens:
15 tests, 14 passed, 1 skipped; every neighbouring-scale control and every
line-removal and half-clip control in the one run; "restored: same as
before". Both runs' scales and raw captures are `neighbours_android.txt`.

Sixth round (the fourth review: no control passes on a failed measure).
The suite with each scale and witness reading required to be a measurement,
and a regression on made-up captures (logged as "android made-up scale",
apart from the probe's lines): 16 tests, 15 passed, 1 skipped, on both
screens; "restored: same as before" (the logs committed are this run's).

## Device state

`device_state.sh.txt` reads every setting V05's probes and tests change:
the emulator's font scale, size and density, the three animation scales,
night mode and accessibility services; the simulator's text size and
appearance. `device_state_after_pause.txt` is its reading at 21:23 on
2026-12-03, when V05's build resumed after a pause: font scale 1.0, 1080
by 2424 at 420, the transition and window scales 1.0 and the animator scale
unset, night mode off, no accessibility service; the simulator at large,
light. Every later reading, before and after each locked command above,
matched it.

## Files

| File | What it is |
| --- | --- |
| `probe.dart.txt` | The probe app's entry point (`lib/probe.dart`, not committed as code) |
| `probe_test.dart.txt` | The widget tests' probe; its output is `flutter_log.txt` |
| `android_probe.sh.txt` | The Android probe; its output is `android_log.txt` |
| `probe_web.spec.js.txt`, `probe_web.config.js.txt` | The web probe; its output is `web_log.txt` (round 2) and `web_round1_log.txt` (round 1, not used) |
| `ios_probe.sh.txt` | The iOS probe, round 3; its run is `ios_round3_run.txt`, its output `ios_log.txt`; rounds 1 and 2 are `ios_round1_log.txt` and `ios_round2_log.txt` |
| `analyse.py.txt` | Tables and ink runs from a log and its screenshots: `android_analysis.txt`, `web_analysis.txt` |
| `table.py.txt` | The tables above, from the logs |
| `device_state.sh.txt` | The device state reader; `device_state_after_pause.txt` |
| `android_runs.sh.txt` | V05's Android suite at two sizes; `android_runs_log.txt`, `android_tests_native.txt`, `android_tests_320x640_animations_off.txt` |
| `ios_tests.txt` | The iOS tree tests' results and their own "V05" lines (`tool/evidence.py V05 --only ios`, 2026-12-04, the run of the sixth round, after the fourth review: 27 tests, 0 failures, every scale the same as the fifth round's; it prints each part's scale at the size claimed and at its neighbours ("V05 ios scale"), each good example's whole check and its controls at both sizes, a drag where a text met the scrolling view's edge, and the body font's scale and `UIFontMetrics`' at each size) |
| `neighbours_web.txt`, `neighbours_android.txt`, `neighbours_ios.txt` | Each example's every part (each text, the tile's title and subtitle, `good-rich`'s two spans, the button's label) captured at the size claimed and at the neighbouring sizes, on each platform: the scale each was drawn at, the raw ink (each line's height and width), and the bands calibrated from them (spec section 6, "Each part's band") |
| `bands.py.txt` | The band calibration: `python3 bands.py.txt <log>...` reads the scale lines and prints each part's band, halfway between the size claimed and each neighbour, and its margin |
| `fl550_probe.sh.txt` | Round 4, for FL-550, on the emulator and the simulator; its output is `fl550_device_log.txt` |
| `fl550_web_log.txt` | Round 4 in Chromium and WebKit (the web probe with `-g "opened at a root font size"`, fixtures o1 to o4) |
| `fl550_probe_test.dart.txt` | Round 4 in the widget tests: each bar with a plain `Text`, the page's scaler, and a `MediaQuery`, and the bars' own parameters, at 2.0 and 3.12, and the navigation bars' tooltips; its output is `fl550_widget_log.txt` |
| `talkback-round1-fail.md.txt` | The first TalkBack walk's transcript, judged wrong: the tile's rows predicted two utterances, and TalkBack read one (the rows now record what was heard) |

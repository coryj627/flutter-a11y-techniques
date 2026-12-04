# V03 probe: what Flutter draws in the system's light and dark appearance

Run on 2026-11-28, Flutter 3.47.5, before the V03 examples were written.
The fixture is `probe.dart.txt`, a second entry point and not part of the
app. Its `MaterialApp` is the catalog app's: `theme` and `darkTheme` from
`ThemeData(colorSchemeSeed: Colors.indigo)`, light and dark, with
`themeMode` at its default, `ThemeMode.system`, so the platform's own
appearance chooses; nothing in the probe sets a brightness for a route.
Route `/f/<id>` shows one fixture in a box framed by a magenta (#FF00FF)
line 3 logical pixels wide, 16 logical pixels of the page inside the
frame, as V01's probe did. Above the box a line names the fixture and what
the app was told at the box: `platform=` (`MediaQuery.platformBrightnessOf`),
`theme=` (`Theme.of(context).brightness`) and `cupertino=`
(`CupertinoTheme.brightnessOf`), read inside any nested theme of the
fixture; the logs below record that line at every step.

| # | Fixture | # | Fixture |
| --- | --- | --- | --- |
| p0 | the page alone | c1 | `Text` in `CupertinoColors.label`, unresolved |
| a1 | `Text` at the theme's default | c2 | the same, `resolveFrom(context)` |
| a2 | `Text` in `Colors.black87` | c3 | `CupertinoListTile(title:)` |
| a3 | `Text` in `Colors.white` | c4 | `Text` in `CupertinoTheme.of(context).textTheme.textStyle` |
| a4 | `Text` black87 or white by `MediaQuery.platformBrightnessOf` | c5 | `CupertinoButton` |
| a5 | `Text` black87 or white by the platform's brightness read once, when first built | c6 | c3 under `CupertinoTheme(data: CupertinoThemeData(brightness: light))` |
| a6 | `Text` in `colorScheme.onSurface` | c7 | c3 under `CupertinoTheme(data: CupertinoThemeData())` |
| b1 | `IconButton` with `Icon(Icons.share)` | c8 | `ColoredBox(systemBackground.resolveFrom)` with `label.resolveFrom` text |
| b2 | the same with `color: Colors.black` | c9 | `ColoredBox(CupertinoColors.systemBackground)` unresolved, white text |
| b3 | `IconButton` with `Image.memory` of the black upload glyph | n1 | a section (`Material`: a text, an `OutlinedButton`, a `CupertinoListTile`) under `Theme(data: ThemeData(colorSchemeSeed: Colors.teal))` |
| b4 | `IconButton` with `ImageIcon` of the glyph | n2 | n1's section with `brightness: Theme.brightnessOf(context)` |
| b5 | the glyph, `Image(color: onSurface, colorBlendMode: srcIn)` | n3 | the section under a dark `Theme` (indigo) |
| b6 | `ImageIcon` of the glyph, alone | n4 | n3 with `cupertinoOverrideTheme: CupertinoThemeData(brightness: dark)` |
| b7 | `Icon(Icons.cloud_done)`, alone | n5 | n3 with a `CupertinoTheme(data: MaterialBasedCupertinoThemeData(materialTheme:))` under it |
| m1, m2 | `Checkbox` off, on | n6 | the section under `Theme.of(context).copyWith(colorScheme: …copyWith(primary: Colors.teal))` |
| m3 | `OutlinedButton` | n7 | the section under `ThemeData.light()` |
| m4 | `TextField`, outlined, with a label | | |
| m5, m6 | `Switch` off, on | | |

The glyph is a 48 by 48 PNG of opaque black on transparency, written by
`glyph.py.txt` (the same bytes as
`lib/techniques/v03_dark_light_themes/upload_glyph.dart`).

## How it was looked at

Each platform's own appearance, set by its own means, with the app opened
afresh in light, opened afresh in dark, and, for the fixtures listed as
live, opened in light, turned dark while it ran (a screenshot after 1.5 s
on the web, 3 s on the devices), and turned back.

- **Widget tests**: `probe_test.dart.txt`, at a device pixel ratio of 3,
  `platformBrightnessTestValue` set before the app was built, and changed
  while it ran for the live captures (`flutter_log.txt`: the fixture line
  at each step, and each fixture's semantics in light and dark).
- **Web**: `probe_web.spec.js.txt` with `probe_web.config.js.txt`, against
  `flutter build web -t lib/probe.dart -o build/web_probe`, in Playwright's
  Chromium and WebKit, 400 by 600, `emulateMedia({ colorScheme })` before
  the load and while the page ran (`web_log.txt`). Round 1 was at a scale
  factor of 1 (`web_round1_log.txt`; its screenshots were not kept: the
  anti-aliased letters left few pixels of one colour); round 2, all of
  `web_log.txt`, at 3. "The page itself": the document's and the body's
  computed `color-scheme` and background, and the meta tags, with the
  app's script withheld (the page before the app) and with the app
  running, in light and dark. Round 3 (`web_round3_log.txt`): three loads
  per browser in dark mode, the colour of the page's middle pixel from the
  navigation's commit about every 50 ms until it was the app's dark page.
  Chromium's accessibility tree for eight fixtures, light and dark.
- **Android**: the Pixel emulator, Android 17, 1080 by 2424 at 420 dpi,
  `android_probe.sh.txt` under the device lock: `cmd uimode night` read
  first and put back, each fixture opened by its route, `screencap`, the
  fixture line and, for some fixtures, the UI Automator tree, from a dump
  (`android_log.txt`, round 1; `android_round2_log.txt`, round 2, the
  fixtures b6, b7, and m1 to m6 added after round 1, run by
  `round2.sh.txt`). Round 2 found night mode on when it began (round 1 had
  found it off): it was put back on at its end, as found.
- **iOS**: the iPhone 17 simulator, iOS 27.0, `ProbeV03UITests.swift.txt`
  run by `ios_probe.sh.txt`, with `XCUIDevice.appearance` read first and put
  back: each fixture opened by the `fluttera11y` scheme, an `XCUIScreen`
  screenshot, the fixture line, and for some fixtures every element with a
  label. Round 2 (`round2.sh.txt`) was stopped after 31 screenshots: the
  simulator drew no dark mode (`ios-round2-stopped.txt`). Round 3
  (`ios_round3.sh.txt`, `ios_log.txt`): a screenshot of the Settings app
  in dark before (drawn light), the simulator shut down and booted again
  under the lock, the same screenshot after (drawn dark), then every
  fixture, and the appearance put back to light and read ("light" before
  and after).

`analyse.py.txt` (V01's analyser, adapted) reads the PNGs (its own
decoder, no libraries) and prints for each capture: the page colour (the
commonest along the inside of the frame); the fill, the commonest colour
that is not the page if it covers a fifth of the box (a section's own
page); the ten commonest solid colours with their share and their contrast
against the page and the fill; and the ink, the pixels that differ by more
than 12 from the page and the fill, with its commonest colour. A text
within 12 of the fill (n1's white tile title on the light section) is not
in the ink; it is in the solid colours. Outputs: `flutter_analysis.txt`,
`web_analysis.txt`, `android_analysis.txt`, `ios_analysis.txt` (round 3,
with the two Settings screenshots as whole-screen colours).

## What the probe showed

On every platform measured the app followed the system's appearance,
opened in it and changed while it ran, both ways: the fixture line's
three brightnesses were the system's, and the page #FBF8FF in light and
#121318 in dark. The same fixture gave the same solid colours on every
platform where the analyser found them. What follows, what does not
(a colour fixed in the code, a Cupertino colour left unresolved, a picture
drawn black, a colour chosen once), and what half applies (a section
`Theme` of another brightness, whose Cupertino tile keeps the app's
brightness, FL-530; a Cupertino theme fixed to light) is in the spec,
section 7, with every figure. What reaches assistive technology was the
same in light and dark wherever it was read. The web page before the app
is white in dark mode (FL-531). The iOS simulator drew no dark mode for
any app until it was shut down and booted again (rounds 2 and 3, above).

## The V03 tests' own measurements

- `widget_tests.txt`: the V03 widget tests' logged measures.
- `web_tests.txt`: the web tree spec's measures and results, from the
  evidence run of 2026-11-28 (its one failure then, the re-judge of the
  committed web VoiceOver transcript, was because no recording existed
  yet; it was recorded on 2026-12-03).
- `voiceover-web-round1-fail.md.txt`: the first web VoiceOver recording,
  2026-12-03, kept as it was written: "Result: FAIL (1 failed; 17
  passed)". Its one failed walk, WebKit's `good-material`, read
  "application" and "LogiPluginService has no windows" at 0, 0, 0, 0:
  another application had VoiceOver's cursor, not the page; it is not a
  reading of V03. The second recording passed
  (`docs/evidence/V03/voiceover-web.md`).
- `android_tests_native.txt` and `android_tests_320x640_animations_off.txt`:
  the Android tests, run with `android_runs.sh.txt` under the device lock,
  at the emulator's own size, then at CI's 320 by 640 at 160 dpi with the
  three animation scales at 0, as CI's runner sets them; the size, the
  density, night mode and the scales read first, put back, and compared
  (`android_runs_round1_state.txt`, `android_runs_round2_state.txt`). Each
  file is the test's own "V03" log lines, per test, from the logcat files
  Gradle keeps. `android_tests_native_round1.txt` and
  `android_tests_320x640_animations_off_round1.txt` are the first runs,
  which failed one test each on a lookup of the "Example" heading that
  missed while the theme changed (a NoSuchElementException); the lookup
  now waits. Both files were written again on 2026-12-03, after the tests'
  screenshots in polling loops came to be recycled, both runs passing,
  every figure the same as on 2026-11-28; only night mode at the start
  differs (no, where another run had left it yes then)
  (`android_runs_2026-12-03_state.txt`).
- `ios_tests.txt`: the iOS tests' measures and results, from the evidence
  run (iOS 27.0, 2026-11-28).
- `ios_simulator_2026-12-03.txt`: the iOS 27.2 simulator drawing no dark
  mode on 2026-12-03 (Settings drawn light with the appearance set dark),
  and drawing it again after a shutdown and boot under the device lock.
- `ios_tests_27.2.txt`: the iOS tests' measures and results on iOS 27.2,
  2026-12-03, after that boot.
- `ios_tests_27.2_2026-12-04_skipped.txt`: the iOS layer of 2026-12-04,
  after the review's pixel guards and light witness: every dark half
  skipped by the Settings witness (the system drawn light with the
  appearance set dark), none failed.
- `ios_tests_27.2_2026-12-04.txt`: the iOS layer run again the same day
  after a shutdown and boot under the device lock: 27 tests passed, no
  skip, every figure the same as in `ios_tests_27.2.txt`.
- `web_tests_solid.txt`: the web tree spec again, on 2026-12-03, after its
  measures took a text's and the picture's colour from solid parts only
  (for CI's Linux renderer; spec, section 6): every figure as before, and
  its one failure the same, the transcript not yet recorded.

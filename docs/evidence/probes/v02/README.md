# V02 probe: what Flutter draws when the platform asks for more contrast

Run on 2026-11-28, Flutter 3.47.5, before the V02 examples were written
(the widget-test and web rounds) and while they were (the device round).
The fixture is `probe.dart.txt`, a second entry point and not part of the
app, built from V01's probe (V01's fixtures, its framed box, its
analyser).

Route `/f/<set>/<id>/<mode>` shows one fixture in theme set `<set>`:

| Set | The theme an app with that set draws in, with the request |
| --- | --- |
| `a` | the catalog app's: no high-contrast theme, so the app's theme |
| `s` | `ColorScheme.fromSeed(seedColor: indigo, contrastLevel: 1.0)` |
| `n` | the same with `contrastLevel: 0.5` |
| `m` | `ColorScheme.highContrastLight()` and `highContrastDark()` |
| `y` | `ThemeData(colorSchemeSeed: indigo, useSystemColors: true)` |

`<mode>` is `sys` (what the platform tells the app) or `l`, `d`, `lh`,
`dh` (light, dark, each without and with the request, set in a
`MediaQuery` round the screen, for the widget tests). The screen puts the
set's `Theme`, and the `CupertinoTheme` Material derives from it, round the
fixture, as `MaterialApp` does for its own theme; ids ending in `s` put a
default `CupertinoThemeData` round it instead. `/r/<id>` shows a fixture
under the probe app's own `MaterialApp`, whose `highContrastTheme` and
`highContrastDarkTheme` are set `s`, chosen by the platform's flags alone.
The line above the box says what the screen was told: "V02 <set> <id>
<mode> hc=<bool> dark=<bool>", the witness that the request reached the
app.

| # | Fixture | # | Fixture |
| --- | --- | --- | --- |
| t1 to t5, t8 | `Text` in the default style, `onSurfaceVariant`, `primary`, `outline`, `error`, `outlineVariant` | k1 to k4, k6 to k9 | `Text` in `CupertinoColors.label`, `secondaryLabel`, `tertiaryLabel`, `placeholderText`, `systemBlue`, `systemGrey`, `systemIndigo`, `systemRed`, resolved against the context |
| m1, m2, m3, m5 | `FilledButton`, `OutlinedButton`, `TextButton`, `FilledButton.tonal` | c1, c2 | `CupertinoButton`, `.filled`, in the theme Material derives |
| m6, m10, m11 | outlined `TextField`: label and hint floating, with an error, disabled | c3s, c4s | the same under a default `CupertinoThemeData` (`systemBlue`) |
| m13, m14, m16 | `Checkbox` off, on; `Radio`s | c5 | `CupertinoTextField` with its default placeholder |
| m18, m19 | `Switch` off, on | c7, c8, c9 | `CupertinoSwitch` off, on; `CupertinoCheckbox`es |
| m21, m24 | `ListTile` selected and not; `SegmentedButton` | c11, c12, c13, c17 | `CupertinoSegmentedControl`, `CupertinoListTile`, `CupertinoListSection.insetGrouped`, `CupertinoSearchTextField` |
| m28, m29 | `Divider`, `Card.outlined` | e1, e2 | `CupertinoTextField` with placeholder and edge in an author grey with a high-contrast variant, and without one (the candidates for `good-cupertino` and `bad-no-contrast-variant`) |
| sc | the system colours the web engine read (`SystemColor`) | | |

## How it was looked at

- **Widget tests**: `probe_test.dart.txt`, at a device pixel ratio of 3,
  every Material fixture in sets `a`, `s`, `n`, `m` and every Cupertino
  fixture in set `a`, in the four modes; and `/r/m2` with the request and
  the brightness set on the test's platform dispatcher. The scheme roles
  are printed (`flutter_test_roles.txt`); `probe_roles_test.dart.txt`
  prints the error roles of `ColorScheme.fromSeed` at each contrast level
  (`roles_by_level.txt`).
- **Web**: `probe_web.spec.js.txt` with `probe_web.config.js.txt`, in
  Playwright's Chromium (scale factor 1) and WebKit (2): the system
  colours the engine read with forced colours off, turned on after the page
  read them, and on from the start, beside the page's own CSS system
  colours; 19 fixtures in sets `a`, `s`, `y`, mode `sys`, with
  `prefers-color-scheme` light and dark and `forced-colors` none and active;
  `prefers-contrast: more`; `/r/m2` with forced colours before and while
  the page was open (`web.txt`).
- **Android**: `android_probe.sh.txt` under the device lock, the Android
  17 emulator, 1080 by 2424 at 420 dpi: 10 fixtures (t1, t3, m2, m6, c4s,
  c5, c12, k2, e1, e2) in sets `a` and `s`,
  mode `sys`, at the contrast levels 0.0 and 1.0 (`settings put secure
  contrast_level`, read back; a first run with `cmd uimode contrast`, not a
  command on this image, set nothing and was stopped) and night mode no and
  yes, each opened by its route with the app stopped while the setting
  changed; `/r/m2` with the level changed while it was open; the medium
  level, 0.5 (`android_probe.txt`). Every setting read before and put
  back.
- **iOS**: `ios_probe.sh.txt` running `ProbeV02UITests.swift.txt` under the
  device lock, the iPhone 17 simulator, iOS 27.0 (2026-11-28): the same fixtures with
  Increase Contrast disabled and enabled (`xcrun simctl ui booted
  increase_contrast`, read back) and the appearance light and dark
  (`XCUIDevice.appearance`); `/r/m2` with Increase Contrast turned on and
  off while it was open (`ios_probe.txt`). Increase Contrast and the
  appearance read before and put back. The appearance set to dark read
  back dark, and the app was told light on every line (`dark=false`), as
  V12's probe found on this simulator: the iOS dark screenshots are light
  ones, and only the light ones are analysed (`devices_analysis.txt`).
- **The examples' elements on the web**: `fields_web.spec.js.txt` with
  `fields_web.config.js.txt`: each example's elements at rest and with DOM
  focus on the field, with forced colours off and on, in Chromium and
  WebKit, and Chromium's accessibility tree (`fields_web.txt`), from which
  the web VoiceOver walk's field patterns are written. It ran with the
  first error text, "Enter an email address"; the error is now "Not
  valid", and the web tree spec checks the field's name, "Email Not
  valid", in Chromium's tree. That probe listed some attributes only, and
  missed the error field's aria-description.
- **The fields' every attribute on the web, after the first web
  recording**: `error_field_web.spec.js.txt` with
  `error_field_web.config.js.txt` (2026-12-03): every attribute of each
  Material, Cupertino and error field's input and of the semantics nodes
  round it, at rest and with DOM focus, in Chromium and WebKit, and
  Chromium's accessibility node with its name's sources and its
  description (`error_field_web.txt`). The field in error has aria-label
  "Email\nNot valid" (with focus "Email\nRequired\nNot valid", placeholder
  "Required") and aria-description "Not valid" in both browsers; no other
  field has an aria-description. The error field's pattern is written
  from it.

`analyse.py.txt` is V01's analyser with its roles keyed by theme set and
mode; for each capture it prints the page colour and the solid colours in
the box with their contrast against the page (`flutter_analysis.txt`,
`web_analysis.txt`, `devices_analysis.txt`). `summarise.py.txt` puts each
fixture's modes side by side and says whether the request changed its
colours (`flutter_summary.txt`, `web_summary.txt`, `devices_summary.txt`).
`cupcolors.py.txt` computes, from the source's own values, every
`CupertinoColors` colour's ratio with and without its high-contrast variant
(`cupertino_colors_computed.txt`; computed, not drawn).

## What the probe showed

The figures are in the spec, section 7, and in FL-520 to FL-523.

## The V02 tests' own measurements

- `widget_tests_round1.txt`: the widget tests' first build, whose form
  showed an error in every Material example and had a
  `bad-material-2-scheme`; it found FL-522 (the hovered label "no text
  found" in light mode, 1.06:1 in dark) and the Material 2 dark scheme's
  error at 2.69:1. The form lost its error and the example was dropped
  (the spec, section 5).
- `contrast_witness_webkit.txt`: the web VoiceOver gate's contrast
  witness read in Playwright's WebKit, light and dark, with forced colours
  none and active (the third review's tree spec test, run on this Mac;
  CI has no WebKit).
- `widget_tests.txt`, `web_tests.txt`, `ios_tests.txt`,
  `android_tests_native.txt`, `android_tests_320x640_animations_off.txt`:
  the measures each layer's tests logged (the widget tests and Chromium on
  this Mac; iOS in the evidence run, on the iPhone 17 simulator, iOS 27.2;
  Android on the Android 17 emulator, Pixel_10a, at its own 1080 by 2424 at
  420 dpi and at CI's 320 by 640 at 160 dpi with the three animation scales
  at 0; 2026-12-03, and Android again 2026-12-04 with the drawn-frame
  witness, after CI's emulator read the page #000000 before a frame was
  drawn: neither local run had to wait for a frame, and the same tests
  without the witness passed locally at 320 by 640 as well). The 320 by
  640 file is from 2026-12-05, with the app closed before each change of
  the contrast level and its negative control, the clean-up's
  fault-injection controls, and the eighth review's two controls (an
  assumption with a failed clean-up reported as a failure; a failed first
  restore that still puts the second setting back), and the ninth's (a
  keyboard that fails after registering is removed): 26 tests, 25 passed,
  and `talkBackWalk` skipped, as it is outside `tool/talkback.py`.
- `android_ci_black_frames.txt`: why CI's emulator read the page #000000
  for 15 s and more in V02's Android tests (runs 47232383681 to
  47498989319): each time after a change of the contrast level with the
  app open, whose relaunched activity was taken down before its first
  frame, and the emulator's "bad color buffer handle", in V02's batch
  only. The test now closes the app before every change of the level.
- `android_runs.sh.txt`: the script that ran the Android tests at both
  sizes under the device lock, reading the size, the density and the
  scales first and putting them back, checked.
- `talkback-round1-fail.md.txt`: TalkBack's first walk, which failed on
  the field in error alone: predicted as "Email, Not valid" with the role
  and hint, heard as "Email Not valid,", an utterance of white space, "Not
  valid", the role and the hint. The row was written from it.
- `error_node_test.dart.txt` and its output `error_node.txt`: a widget
  test of the semantics nodes of `bad-hovered-error`'s field, with and
  without the catalog's `TestId`. Without it the field's node has label
  "Email" and hint "Not valid", and the error Text is a node of its own
  below it, "Not valid". With it the node a screen reader takes has label
  "Email\nNot valid" and the same hint: the copy in the name is the
  wrapper's ([FL-183](../../../flutter-limitations.md#fl-183)). The nodes
  below it are still listed in the dump but are merged into it.
- `voiceover-web-round1-fail.md.txt` and `voiceover-web-round1.log.txt`:
  the principal's first web VoiceOver recording (2026-12-03), "Result:
  FAIL (3 failed; 7 passed)", and its log: the field in error read "Email
  Required Not valid Not valid edit text" in both browsers, and one
  `good-cupertino` walk's end witness read the field's other form at its
  recorded position after "end of group". Judged again by the widened
  rules, those three walks are complete.
- `voiceover-web-round5-fail.md.txt`: the principal's fifth web VoiceOver
  recording (2026-12-04, on 8db6eb5), "Result: FAIL (1 failed; 9
  passed)". In Chromium, `bad-ignores-preference`'s field read "Email
  Required", its name with focus and no role, and the end witness's move
  back read it "Email Required Required edit text" at the same position.
  That is the form FL-142 records for such a field in Chromium (F02's web
  transcript reads "Date of birth DD/MM/YYYY"), so it was taken as a form
  of that one field (the spec, L4 VoiceOver web); the tree spec judges this
  walk complete from its rows, and the same reading at any other field,
  place or position wrong. Its log was not kept.
- `voiceover-ios-round1.txt`: iOS VoiceOver's first walk, which read the
  first error text ("Enter an email address") twice, 81 characters; the
  error became "Not valid".
- `voiceover-web-round6-fail.md.txt`: the principal's sixth web VoiceOver
  recording, 2026-12-04, which failed one WebKit walk
  (`bad-no-contrast-variant`): the end witness's move forward read "" at
  2608, 0, 3360, 1780, a place on the screen outside the browser's page
  (the walk's own stops are near 1044, 332), so VoiceOver's cursor had left
  the page and the judge failed the walk. It is not a reading of the
  example; the seventh recording, on the same commit, passed all 10 walks
  with no retry and is the one committed.

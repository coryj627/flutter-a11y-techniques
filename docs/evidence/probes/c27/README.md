# C27 probe: what a painted chart exposes

Run on 2026-12-24, Flutter 3.47.5, before the C27 examples took their
final form; they were settled from what it found. The fixture is
`probe.dart.txt`, a second entry point and not part of the app:
twenty-five fixtures, `p01` to `p25`, one per route (`/p01` …). Each sits
between a "Before pNN" text and a "pNN taps: N" text that counts the
presses that reached its handler.

The chart is four bars drawn by a `CustomPainter`, 280 by 100, with made-up
orders for Q1 to Q4: 20, 35, 50 and 80 (rising) or the reverse (falling).
Unless the table says otherwise each bar is a `CustomPainterSemantics` with
the label "Q1" and the value "20 orders, below target", a quarter of the
chart wide and its full height.

| # | Fixture |
| --- | --- |
| p01 | A label and a value on each point |
| p02 | One label on each point: "Q1, 20 orders, below target" |
| p03 | Control: `Text` with p02's words |
| p04 | Control: `Semantics(label:, value:)` widgets in a row, p01's words |
| p05 | `CustomPainter(repaint:)`, one painter kept; "Switch" changes the data |
| p06 | p05 with a text above the chart that changes in the same frame |
| p07 | p06 where the text also grows |
| p08 | Control: `setState` and a new painter |
| p09, p10 | Points 12 by 12 at the top of each bar, rising and falling |
| p11 | Full-height points, falling |
| p12, p13 | The points in `Semantics(container: true, label:)`; the same with `image: true` |
| p14 | Control: `Semantics(image: true, label:)` and no points (S02 `good-chart`) |
| p15 | No `semanticsBuilder` |
| p16, p17 | `attributedLabel` only; a label with `attributedValue` only |
| p18 | Control: `Semantics(attributedLabel:)` |
| p19, p20 | A right-to-left locale; the same with a `sortKey` on each point |
| p21 | p09 with a `sortKey` on each point |
| p22 | Points with a custom semantics action |
| p23 | p06 with the chart in `Semantics(container: true)` |
| p24 | Control for p23: `setState` and a new painter in the same container |
| p25 | Two series in one point's value |

How each platform was looked at, and the raw output:

- Widget tests: `probe_test.dart.txt` (every fixture's nodes in traversal
  order, and after a press of "Switch", with a check that the chart's
  pixels changed) and `probe2_test.dart.txt` (what beside a `repaint:`
  chart brings its points up to date: five neighbours by three wrappers).
  Output: `flutter_test.txt`.
- Web: Chromium, Playwright, `c27_probe.spec.js.txt` with
  `c27probe.config.js.txt`: the elements, Chromium's accessibility tree and
  the ARIA snapshot, before and after a click, with a check that the screen
  changed. Output: `web.txt`. VoiceOver was not run on the web.
- Android: Pixel emulator, Android 17, 1080 by 2424 at 420 dpi.
  `ProbeC27Test.kt.txt`, run by `probe_android.py.txt`: every node of each
  fixture, before and after a click action (`android-tree.txt`), and with
  TalkBack on, focus moved by action to each node of p01 to p04, p12 to
  p14 and p25 (`android-talkback.md`, `android-talkback-markers.txt`).
- iOS: iPhone 17 simulator, iOS 27.2, `ProbeC27UITests.swift.txt` run by
  `ios_probe.sh.txt`: the XCUITest elements of each fixture, before and
  after a tap, and a VoiceOver walk forward from the top of each fixture.
  Output: `ios.txt`. XCUITest element types: 1 other, 9 button, 43 image,
  46 scroll view, 48 static text. VoiceOver said its role words in Arabic
  in this run ("زر", button; "صورة", image), because of a mistake in the
  probe ("Role words", below); no finding rests on a role word.
- All of the above ran with a `/` route that built every fixture, under the
  one that was opened. `probe.dart.txt` now has it empty, and
  `ProbeC27UITests.swift.txt` and `ios_probe.sh.txt` now walk p19 and p20
  in runs of their own; neither change was run through the whole probe
  again. `ProbeC27LanguageUITests.swift.txt`, run by `ios_language.sh.txt`,
  is the check of the role words. Output: `ios-language.txt`.
- The finished examples' Android tree tests were run at the CI emulator's
  size, 320 by 640 at 160 dpi, by `android_320x640.sh.txt`, and passed.
  Output: `android_320x640.txt`.

## What was found

- **Name and value** (p01 to p04). Web: one text, "Q1 20 orders, below
  target". Android: one `View` described "20 orders, below target, Q1";
  TalkBack said the value, then "Q1", as separate utterances, for the
  painted point and the widget alike. With one label it said "Q1, 20
  orders, below target", as it did for a `Text`.
  iOS: a static text with the label "Q1" and the value apart; VoiceOver
  said them together, name first, "Q1 20 orders, below target".
- **Redrawing** (p05 to p08, p23, p24). The chart's pixels changed in every
  one on the web and in the widget tests (on Android and iOS the pixels
  were not read). p05, p06 and p07 had the new numbers on all four,
  because a text beside the chart changed in the
  same frame (in p05, the count of presses). p23, in a node of its own,
  kept the old numbers; p24, the same with a new painter, had the new ones.
  `probe2_test.dart.txt` separates the cases: with nothing else changing,
  or a text that changes inside a fixed `SizedBox`, `semanticsBuilder` was
  not called and the points stayed old; with a text laid out again under
  the same semantics node it was called once; in a `Semantics(container:
  true)` it never was; a `RepaintBoundary` made no difference.
- **Order** (p09 to p11, p19 to p21), widget tests, Chromium's tree,
  Android's, and VoiceOver's walk on iOS. Small points on a rising line: Q4, Q3, Q2, Q1. On a falling
  one: Q1 to Q4. Full height: Q1 to Q4 either way. A `sortKey` on each
  small point: Q1 to Q4. Right to left: Q4 to Q1, though the chart is drawn
  left to right; with a `sortKey`, Q1 to Q4.
- **A wrapper** (p12 to p14). Web: p12 is a `role="group"` named "Orders by
  quarter" round the points; p13 is a `role="img"` with that name before
  them. Android: TalkBack read "Orders by quarter" (p12), or "Orders by
  quarter, Image" (p13), as a stop of its own, then the points without it. VoiceOver on iOS
  did the same.
- **Nothing exposed** (p15): no node on any platform.
- **What a painted node drops** (p16 to p18, p22). `attributedLabel` alone:
  four nodes with no name. `attributedValue`: the label only. The custom
  action is on no node. The `Semantics` widget kept its `attributedLabel`.
- **Role words** (iOS). The simulator's `AppleLanguages` was `en-US`
  throughout. With p19 and p20 on the `/` route, under p05, VoiceOver said
  p05's button as "Switch زر" on a newly installed app. With `/` empty and
  nothing else changed it said "Switch Button". So a
  `Localizations.override` on a route that only lies under the screen is
  enough ([FL-360](../../../flutter-limitations.md#fl-360)). p05 was
  "Switch Button" in both launches made after one that opened p19, with
  nothing installed between, so the effect did not outlive the launch;
  p19's own launch was not listened to in that run. The first of the two
  was meant as a control in p19's launch, but `XCUIApplication.open(url)`
  launches the app each time, so the output's words for it are wrong.

## The lost words on the web (not run yet)

On 2026-12-25 several web VoiceOver recordings lost a stop's own words and
heard only VoiceOver's help for it: C27's second and I07's second. The
`phrase_probe*.txt` files look for the cause: I07's start ten times and C27's
move from Q1 to Q2 ten times, in Chromium, half with the walks' waits and
half with the next command held until the help has come. Every read of
VoiceOver's last phrase is written down with its times, and in some tries a
second reader asks for it every few milliseconds. A phrase that is not of
these pages is written as its length only.

It takes over the Mac's screen and speech for about five minutes. To run
it, copy the four files to `web_tests/vo/` under the names
`c27_phrase_probe.mjs`, `c27_phrase_probe_vo.spec.js`,
`c27_phrase_probe.config.js` and `c27_phrase_probe_dry.mjs`; then, in
`web_tests/vo` and holding the device lock (`tool/with_devices.py`),
`npx playwright test -c c27_phrase_probe.config.js` with
`FLUTTER_A11Y_VOICEOVER_RUN=1` and `PROBE_I07_BUILD` naming a `build/web`
that has I07. `c27_phrase_probe_dry.mjs` runs the same without VoiceOver.

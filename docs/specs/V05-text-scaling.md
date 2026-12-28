# Spec: V05 Text scaling

Status: Draft 1 (2026-12-03), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

Text grows with the user's text size setting, to 200% and beyond where the
platform goes, and none of it is lost: no clamp on the scale, no line limit
that cuts it, no box of a fixed height that clips it, nothing that shrinks it
back. How the setting reaches the app is V12's (its spec, section 7: Android's
font size, iOS's Larger Text, the web's root font size); what a narrow screen
does to a layout, and text spacing, are V06's (section 8 says what is handed
on).

## 1. Rule

Every text follows the platform's text size setting, the size the platform
gives each font size, and at the largest sizes every text is shown whole and
every control still works.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation ([FL-550](../flutter-limitations.md#fl-550)) | Limitation ([FL-550](../flutter-limitations.md#fl-550)) | Applies |

Every good example is Flutter's own widgets at their defaults or through
their own documented parameters; none is a custom solution (section 5).
What was measured, and how, is in sections 6 and 7.

- **Android, limitation.** The system font size (`settings put system
  font_scale`), before the example opened and while it was open; the
  scale is the platform's own, not linear: at the largest font size, 2.0,
  12 point text is drawn at 24, 14 at 26 (186%), 17 at 29, 22 at 35, 24 at
  36, and 100 at 100 (the probe; the engine asks the platform for each size,
  source read). No 14 point text reaches 200% by the font size alone on
  this Android; that is the platform's curve, which a native view gets as
  well (the Android reference's `sp`), not the app's.
- **iOS, limitation.** Larger Text, up to the largest accessibility size
  (`simctl ui content_size` in the probe; UIKit's per-app launch argument in
  the tests, section 6). The scale is linear, the body size's: 17 to 23 at
  extra-extra-extra-large (135%), 28 at accessibility-medium (165%), 33 at
  accessibility-large (194%) and 53 at the largest accessibility size
  (312%), where 14 point text is drawn at 43.65 (the probe).
- **Web, applies.** The page's root font size, which the engine takes as the
  text scale (32 px gives 200%), and 200% browser zoom as the page sees it
  (a viewport of half the width at twice the device pixel ratio). Under
  zoom the text scale stays 100% and the whole page is drawn twice as
  large, so no example loses text there (section 7).

Android and iOS are limitations because of
[FL-550](../flutter-limitations.md#fl-550): Material's and Cupertino's bars
cap their own text below 200% (an `AppBar` title at 134%), and no parameter
of theirs turns the cap off. A `Text` meets the rule on both. What lifts a
bar's cap was measured, not assumed (section 7, and FL-550's list): a
bar's title, middle or content given a `Text` with the page's own scaler
(`Text.textScaler`), or a `MediaQuery` with the page's data round it, is
drawn at the platform's size, whole and inside its bar, at 200% on Android,
iOS, the web and in the widget tests. A `NavigationBar`'s and a
`BottomNavigationBar`'s labels are `String`s, but their font size is a
parameter: computed from the page's own scaler, it draws them at 200%,
whole, too (widget tests only, in Roboto; at 312% long words are cut or
break). Titles and labels alike have only that way past the cap, and it is
a custom one: it reads the scaler past the bar's clamp. A hand-built fill
never makes a platform "applies" (the owner, 2026-12-09), so that unmet
requirement keeps Android and iOS limitations under the owner's rule (an unmet requirement with no documented workaround is a limitation,
not "applies, with a note"), as the principal agreed (section 5, decision
3). On the web 200% browser zoom enlarges every bar with the page, and
1.4.4 asks for one means.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.4 Resize Text](https://www.w3.org/TR/WCAG22/#resize-text) | Every example has text, and two have a control |

How it applies, as written, with its exceptions
([Understanding 1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)):

- "Except for captions and images of text, text can be resized without
  assistive technology up to 200 percent without loss of content or
  functionality." No text here is a caption or an image of text. Nothing
  here uses assistive technology to enlarge text: the platforms' text size
  settings and the browser's zoom are not assistive technology; a screen
  magnifier is, and is not used.
- **Loss of content**: a text shown cut short, with an ellipsis or clipped
  by its box, at a size up to 200% ([F69](https://www.w3.org/WAI/WCAG22/Techniques/failures/F69)).
  A text whose whole words stay in the accessibility tree is still lost to
  a sighted user who does not use a screen reader: F69 is about what is
  drawn.
- **Text that cannot be resized to 200%**: a text that stops growing (a
  clamp) or is shrunk back (a `FittedBox`) when the platform's setting asks
  for more. On Android and iOS the platform's text size setting is the means
  the user has; on the web the author may rely on the browser's zoom
  (Understanding 1.4.4: "the author is responsible for ensuring that
  content ... does not prevent the user agent from scaling the content
  effectively"; [G142](https://www.w3.org/WAI/WCAG22/Techniques/general/G142)).
  So a defect that only the root font size shows, and 200% zoom does not,
  is not a shown failure of 1.4.4 on the web.
- **Android's largest font size** gives 14 point text 186% (section 2), the
  platform's curve. An app cannot give more by the font size; whether a
  user reaches 200% there with "Display size" as well (the probe: font size
  2.0 and the density 30% higher drew 14 point text at 241% of its default
  pixels) is the platform's. The verdicts below say what the app does with
  the size the platform gives.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Text grows with the system's text size setting: no fixed size that does not scale, and no cap on body text below about 200% | [iOS Dynamic Type](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DynamicType.md) ("Avoid using fixed sized text which does not scale"; a cap "approximately 200%" only on "already large text styles"; "Never restrict the Dynamic Type range on body text"), [Android View Text Resizing and Reflow](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/TextResizingAndReflow.md) (rule 1, `sp` units), [`MediaQuery.textScalerOf`](https://api.flutter.dev/flutter/widgets/MediaQuery/textScalerOf.html) |
| R2 | Text is not in a container of a fixed height | iOS Dynamic Type ("Avoid placing text inside a container with a fixed height"), Android View (rule 2, `wrap_content`, "do not put `TextView` controls in a fixed-height layout container") |
| R3 | No line limit cuts the text, unless the whole text is available another way | iOS Dynamic Type ("Avoid using `.lineLimit()`"), Android View (rule 3, no `maxLines` "unless some mechanism exists to make the full text available") |
| R4 | Each size in a text grows by the platform's scale for that size | [`TextScaler`](https://api.flutter.dev/flutter/painting/TextScaler-class.html) ("scale" a font size; non-linear on Android 14 and later), iOS Dynamic Type (each text style scales) |
| R5 | Content and function are kept at 200%: every text whole, every control working | Understanding 1.4.4, F69 |

The iOS reference's other advice, a `ScrollView` round text and no
`HStack` of links at large sizes, is about the layout: V06's. Its advice to
cap large titles at about 200% is R1's exception, and no example here caps
one.

Flutter references for the mechanisms used:

- [`MediaQuery.textScalerOf`](https://api.flutter.dev/flutter/widgets/MediaQuery/textScalerOf.html),
  which every `Text` reads by default; [`TextScaler`](https://api.flutter.dev/flutter/painting/TextScaler-class.html)
  and its `scale`; `SystemTextScaler`, whose `scale` asks the platform for
  each font size (`PlatformDispatcher.scaleFontSize`, source read)
- [`MediaQuery.withClampedTextScaling`](https://api.flutter.dev/flutter/widgets/MediaQuery/withClampedTextScaling.html)
- [`Text.maxLines`](https://api.flutter.dev/flutter/widgets/Text/maxLines.html),
  [`TextOverflow`](https://api.flutter.dev/flutter/painting/TextOverflow.html)
- [`CupertinoListTile`](https://api.flutter.dev/flutter/cupertino/CupertinoListTile-class.html)
- [`Text.rich`](https://api.flutter.dev/flutter/widgets/Text/Text.rich.html)
- [`FittedBox`](https://api.flutter.dev/flutter/widgets/FittedBox-class.html)

The full set in the pinned framework for this subject (source read):
`MediaQueryData.textScaler`, `MediaQuery.textScalerOf` and
`maybeTextScalerOf`; `TextScaler.linear`, `TextScaler.noScaling`,
`TextScaler.clamp`, `SystemTextScaler`; `MediaQuery.withClampedTextScaling`
and `withNoTextScaling`; the deprecated `textScaleFactor` (on
`MediaQueryData`, `MediaQuery.textScaleFactorOf`, `Text`, `RichText`), which
on Android gives the platform's factor (2.0) and not its curve; `Text`'s and
`RichText`'s `textScaler`, `maxLines`, `overflow`, `softWrap`;
`DefaultTextStyle`'s `maxLines` and `overflow`; `Icon.applyTextScaling` and
`IconThemeData.applyTextScaling`; the widgets that set their own scale
(FL-550): `AppBar` (title, 1.34), `NavigationBar` (labels, 1.3),
`BottomNavigationBar` (labels, 1.0), `MaterialBanner` (content and actions,
1.5), `Slider`'s value indicator (1.3), the date and time pickers (several
caps and no scaling), `CircleAvatar` (none), `CupertinoNavigationBar` and
`CupertinoSliverNavigationBar` (1.235, and none during a transition),
`CupertinoPageScaffold`'s and `CupertinoTabScaffold`'s bars (none),
`CupertinoDatePicker` and `CupertinoTimerPicker` (none), Cupertino menus;
and the widgets that cut text to one line by default (FL-551, FL-141):
`CupertinoListTile`, `Chip`'s label, `Tab`'s text, `InputDecorator`'s helper
and error. On the web, the engine's text scale is the computed font size of
the `<html>` element over 16 (`findBrowserTextScaleFactor`), and browser zoom
reaches the app as the device pixel ratio.

Radix comparison bar: none; the bar is the platform's own text size setting
and the browser's zoom.

### Material, Cupertino, and the widgets layer

Material: `good-material` (`Text` at the text theme's styles, a
`FilledButton`) and its three bad counterparts. Cupertino:
`good-cupertino` and `bad-tile` (`CupertinoListTile`). The widgets layer:
`good-rich` and `bad-fitted` (`Text.rich`). A `CupertinoApp` is not built:
the catalog app is one `MaterialApp`, and the text scale is the widgets
layer's `MediaQuery` in either.

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A delivery note: "Parcel delivered", "Left with the neighbour at number 12.", a button "Track parcel", and "Tracked: 0", which counts its presses | `Text` at the text theme's `titleMedium` and default, in a `Column`; a `FilledButton`; all at their defaults | R1, R2, R3, R5 |
| `good-cupertino` | Cupertino | A list tile, "Parcel delivered" over "Left with the neighbour at number 12." | `CupertinoListTile` whose title and subtitle are `Text(maxLines: 10)` and `Text(maxLines: 20)`, at least twice the lines either needs at the largest sizes measured (section 5, decision 2) | R1, R3 |
| `good-rich` | Widgets layer | "Arrives Tuesday", the day in 22 bold | `Text.rich` with a span of its own size | R1, R4 |

No good example is a custom solution: each uses a framework widget at its
defaults or with its own documented parameters, and nothing is built. The
register's rows are in
[custom-solutions.md](../custom-solutions.md#v05-text-scaling).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-clamped` | `good-material` under `MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3)`: the text stops growing at 130% of its size | R1, R5 | 1.4.4 on Android and iOS; on the web none (zoom) |
| `bad-one-line` | `good-material` with its detail line `Text(maxLines: 1, overflow: TextOverflow.ellipsis)`: at large sizes the line is cut short | R3, R5 | 1.4.4 on Android and iOS; on the web none (zoom) |
| `bad-fixed-height` | `good-material` with its detail line in `SizedBox(height: 20)`, one line at 100%: at larger sizes the line is clipped to the box | R2, R5 | 1.4.4 on Android and iOS; on the web none (zoom) |
| `bad-fitted` | `good-rich`'s line in `FittedBox(fit: BoxFit.scaleDown)` in a box 32 high, its height at 100%: the text is shrunk back to about its 100% size | R1, R4 | 1.4.4 on Android and iOS; on the web none (zoom) |
| `bad-tile` | `good-cupertino`'s tile at its defaults: its subtitle is cut to one line ([FL-551](../flutter-limitations.md#fl-551)) | R3, R5 | 1.4.4 on Android and iOS; on the web none (zoom) |

What each shows, by platform, is in section 7. On the web each defect shows
with the root font size, the browser's text size setting's stand-in, and
none with 200% zoom; 1.4.4 asks for one means, and zoom is one, so no web
failure is claimed (section 3). Each bad example's defect is the
platform-independent mechanism; that it is not a shown failure on the web is
said, as V12 says of its iOS-only defect.

### Decisions

Made by the principal on 2026-12-04, on the engineer's questions; the
engineer's measurements that each asked for are in section 7.

1. **The web's verdict.** Each defect shows on the web at a root font size
   of 32 px and none at 200% zoom. The principal agreed: 200% browser zoom
   meets 1.4.4, so the web applies and no web failure is claimed (section
   3); the root font size measurements are kept as what they are, the
   browser's text size setting's stand-in, and each defect's mechanism.
2. **`good-cupertino`'s `maxLines`.** The tile cuts its lines to one by
   default, and `Text(maxLines: null)` keeps the limit (FL-551). The
   principal agreed to a finite `Text.maxLines` as the tile's documented
   parameter, provided the measured line count at the largest size on each
   platform fits inside the limits with room, and if any measured case
   reached a limit, the limit raised and said so. Measured (section 7):
   the widget tests' wide font put the title at 5 lines of its 6 at 312%
   on a screen 320 wide, so the limits were raised from 6 and 10 to **10
   and 20**; at those, every case measured uses at most half of each limit.

   | Where | Size | Title (limit 10) | Subtitle (limit 20) |
   | --- | --- | --- | --- |
   | Widget tests, 320 by 640 | 200% | 3 | 5 |
   | Widget tests, 402 by 874 | 312% | 3 | 5 |
   | Widget tests, 320 by 1600 | 312% | 5 | 7 |
   | iOS, iPhone 17 | the largest accessibility size, 312% | 2 | 3 |
   | Android, 1080 by 2424 at 420 dpi, and 320 by 640 at 160 dpi | font scale 2.0 | 1 | 2 |
   | Chromium | root font 32 px, 200% | 1 | 2 |

   The widget tests count each text's laid-out lines (asserted: 2 or more,
   at most half the limit). The devices and the browser count lines of
   ink in the tile, title and subtitle together, each line a run (the
   iOS run at the largest size: 5 runs, two the title's height and three
   the subtitle's; asserted on each, 6 runs or fewer, which leaves either
   text at most 5 lines).
3. **FL-550 and the platform statuses.** The principal agreed that Android
   and iOS are limitations citing FL-550, under the owner's rule (a measured
   gap with no documented workaround), and asked that the entry state
   exactly what was tried to lift the cap and what each measured, so that
   "no workaround" is a measurement; and that a documented override inside
   the title that lifts it is a workaround and changes the status, measured
   before it is asserted. Measured (the probe's round 4, section 7): the
   page's scaler in the title, or a `MediaQuery` with the page's data round
   it, lifts the cap of an `AppBar`, a `CupertinoNavigationBar` and a
   `MaterialBanner` at 200% on every layer; the bars' own parameters do
   not, at sizes that do not follow the text size. Corrected on 2026-12-25,
   after I15's review: only the default font sizes had been passed to the
   navigation bars, and sizes computed from the page's own scaler lift
   their labels too (widget tests only). So titles and labels alike have a
   custom way past the cap and no other, FL-550 says so, and the statuses
   stay limitation for both. The engineer's question for the principal:
   whether a navigation bar's long-press tooltip at 200% counts as its label's means (it would make
   Android and iOS "applies"), and whether the app's `PageScaffold`
   (`lib/app/widgets.dart`, shared) should give its `AppBar` title the
   page's scaler (section 8).
4. **The web VoiceOver judge, collector and state fixture.** The principal
   kept V03's (which passed review on 2026-12-04), with two corrections that
   V02's and V01's reviews found, applied here: `quitVoiceOver` treats only
   `killall`'s exit status 1 as nothing to quit (any other status, a signal
   or a timeout throws, and the state is read again afterwards; tested on
   doubles in the web tree spec), and every pixel accessor on every layer
   (JavaScript, Dart, Kotlin, Swift) refuses a coordinate outside the
   screenshot and an empty or clipped sampling region, with negative
   controls beyond all four edges. The walks wait 20 s for the "Example"
   heading, not 5 (a cold load timed out for V01 and V02).

### Not built

- **A bar** (`AppBar`, `NavigationBar`, `CupertinoNavigationBar` and the
  others of FL-550): each is its own technique's (wave 8, navigation); the
  caps, and what lifts them, were measured in the probe and the widget
  tests and are recorded in FL-550. The way past the cap, for a title and
  for a navigation bar's labels, is a custom solution and is not built as an
  example.
- **An icon that scales** (`Icon(applyTextScaling: true)`): 1.4.4 is about
  text; an icon is not text. Measured in the probe (w10, w11).
- **A row that overflows** (two `Text`s in a `Row` with no `Flexible`): what
  a larger text does to a layout's width is V06's (probe w12).
- **`TextScaler.noScaling`, `MediaQuery.withNoTextScaling` and the
  deprecated `Text(textScaleFactor: 1.0)`**: each stops a text growing as
  `bad-clamped` does, at 100% (probe w6, w7, w13); one clamp is built.
- **A `Chip`, a `Tab`**: they cut their text to one line by default as the
  tile does (FL-551); measured cut on iOS at the largest accessibility size
  and in the widget tests (that font's wide letters), not on Android at 2.0
  or on the web at 32 px (probe m5, m10).
- **A text field**: its label and helper are F01's and F02's (FL-141).

## 6. Assertions by layer

### The measures

- **The render tree** (widget tests only): each `RenderParagraph` of an
  example, its own text scaler's scale of its root font size, times any
  scaling transform above it (a `FittedBox`'s), is the size it is drawn at
  (`_seenScale`); it is cut when it hit its line limit (`didExceedMaxLines`)
  or is shorter than its text needs at its width with no limit (`_cut`).
- **The pixels**, on every layer, from screenshots: a text's rectangle (its
  element or node); the page, the commonest colour in it (the widget tests:
  in its top row, as the test font's square letters can outnumber the
  page); the ink, every pixel more than 40 from the page in some channel;
  its rows joined into runs across gaps of at most 3 rows (4 on the
  devices). A text drawn as N lines shows N runs, and the tallest run is a
  whole line's ink, ascender to descender. In the widget tests, whose font
  draws each letter as a filled square, the measure is the width of the
  first run of ink along the first line (the first word or its first
  letters), and the ink's height in letters of the text's laid-out size.
  On the web, Android and iOS each run also has an ink width, leftmost to
  rightmost pixel; a text's runs' widths added up are its whole length of
  ink however it wraps. Letter spacing is not scaled by the text scale
  (Flutter scales a style's font size, not its `letterSpacing`): Material's
  `bodyLarge` puts 0.5 between letters, and a 304 pixel description line
  at 16 px measured 588 at 32 px, 2 * (304 - 19.5) + 19.5. The witnesses
  that use the width take it out (`drawnScale`).
- **Whole** (`whole`, the same in JavaScript, Kotlin and Swift): a good
  example's text, or its tile's title and subtitle, holds every line at the
  larger size. Its runs are split among its parts in order, one run or more
  each; a split holds when each part's lines' ink widths add up to 0.88 to
  1.1 times its width where it was one line, times its scale (on Android
  the platform's for its font size; for good-rich's two sizes, from the one
  to the other), and each line is 0.65 to 1.15 times its one-line height
  times the scale (good-rich: 0.4 for a line of its smaller span alone, but
  not its last). A line lost takes a word or more of width; a line cut takes
  its height. The negative controls are the real capture itself, with each
  line in turn painted out, or its lower half, through the same check: on
  every good example, at 32 px on the web, at 2.0 on Android at both
  sizes, at Accessibility Large and the largest size on iOS.
- **The scale each part is drawn at** (`scalesOf`, in JavaScript, Kotlin
  and Swift): for each text, the tile's title and subtitle apart (its runs
  split where the two scales agree, as the platform's curve gives them),
  good-rich's two spans apart ("Arrives " and "Tuesday": one line split at
  its widest gap, which is the space between them, or two lines, a span
  each), and the button's label (in each row, the ink between the row's
  first and last pixel of the button's fill). On the web and Android the
  measure is the part's ink widths added up over the same at the default
  size: hundreds of pixels, where a height is a dozen at 160 dpi, and a
  pixel there is 5 to 8%, as far as 1.8 is from 2.0 for 16 sp. On iOS, at
  the accessibility sizes, it is the part's tallest line's ink height over
  the same at Large: a hundred pixels or so at 3 pixels a point, and not
  moved by where the screen's width wraps a line (the simulator in CI is
  not chosen by name); below them (`bad-clamped`, `bad-fitted`), where no
  line here wraps and a height is a pixel or two from the next size's, the
  widths. A width counts each line's ink from its first pixel to its last:
  a space lost where a line wraps, and letter spacing, make it a few
  percent less than the scale, the same at each size judged. So each
  part's band is not the platform's scale plus or minus a tolerance: it is
  calibrated from captures (`docs/evidence/probes/v05/bands.py.txt` over
  the logged scales, `neighbours_*.txt`), each edge halfway between the
  scale measured at the size judged and the one measured at its neighbour.
  Every part's real capture at every neighbouring size, judged as the size
  claimed, must fall outside its band, in the same run as the size
  claimed; the bands and their margins are in "Each part's band" below.
  Where there is no size above (Android's 2.0, iOS's largest), the top
  edge is as far above as the bottom is below.
- **The frame read is the whole text.** Flutter gives a node only the
  part of its rectangle inside its scrolling view, so a text that ran past
  the view's edge reported a shorter frame, and its ink was short: on iOS
  in the first review's run, `good-material`'s detail at the largest size
  read two lines of three (1,536 pixels of ink where its width at Large
  times 3.12 is 2,376), and passed, as the check then was its tallest run.
  On Android and iOS a text that meets the scrolling view's edge is now
  scrolled a quarter of the screen and read again; whole's widths are the
  witness that it was.
- **Each sampler refuses** a pixel or a rectangle outside the screenshot
  (it throws), with regressions for each edge, in Dart, JavaScript, Kotlin
  and Swift.
- **What the measures give up**: a text's ink run cannot tell two lines that
  touch (a font with no gap between lines) from one tall line; the only
  such text here is the tile's subtitle in the widget tests, measured there
  in letters. For the same reason a count of a text's lines from its ink
  can come out low, never high: the devices' bound on the tile's lines (six
  or fewer) is the upper one, and the exact counts are the widget tests',
  from the render tree. Glyphs with no ascender or descender in a line make that
  line's run shorter; each comparison is between the same text at two
  sizes, or between two examples' same words.

### The states each test claims, and their witnesses

Every state a test or a recording claims, the witness that shows it was
drawn, independent of what is measured, and the negative control that shows
the witness can fail. Each row was asked, on 2026-12-04, what else would
also satisfy its witness; the last column says what was found and what was
done.

| Layer | State claimed | How it is set | Witness (not the thing measured) | Negative control | What else would satisfy it |
| --- | --- | --- | --- | --- | --- |
| Widget tests | 100%, 120%, 200%, 312% | `textScaleFactorTestValue`, opened at it or changed while open | The screen's description line, outside the example: its first word's ink width is the scale times its width at 100%, within 3% and a pixel (`_witness`) | "the witness fails for a scale that was not set": at 100% the 200% check fails; at 200% the 130% check fails; real captures at 120% and 130% each fail the other's check, and 130% fails 140%'s | A scale within 3% of the one claimed; the scales set are exact test values, so none is near another. Found on CI's Linux runner: at 120% the rasteriser left a pale column between two of the test font's square letters, and the word read as one letter; a gap under a quarter of a letter is now inside the word (with its own test), and every true-or-false expectation prints its values |
| Widget tests | a 320 by 640, 320 by 1600, 800 by 1600, or 402 by 874 screen | `tester.view` | The size the app's layout is given, `MediaQuery.sizeOf` on the example screen, checked equal to the size claimed each time an example is opened (`_openOn`) | the same test: the 320 by 640 screen is not 800 by 1600 or 402 by 874 | Found: the row had no witness; one was added |
| Web | root font 16 px (default) | none; read | Computed root font 16px, and the description line's element 24 CSS pixels high within 2 (one line of 16 on 24) | "the witness fails for a size that was not set, drawn at a neighbouring size": real captures at 12 and 20 px (Chromium's Small and Large) and at 32 px fail it with the root font's reading held at 16px, on the height alone | Browser zoom, which leaves both the root font and CSS heights as they are. Nothing in these runs zooms: Playwright cannot use the browser's zoom (zoom is a viewport made so, the next rows), each test has a page of its own, and the VoiceOver walks judge words and stops, which zoom does not change |
| Web | root font 32 px, changed while open | `document.documentElement.style.fontSize` | Computed root font 32px, and the scale the description is drawn at (`drawnScale`: its lines' ink widths added up, less its letter spacing, over the same at 16 px on the same page) 2.0 within 5% (measured 1.96 at 2, 2.00 at 1) | the same test: real captures at 16, 24, 28 and 36 px fail it with the root font's reading held at 32px (28 px measured 1.71, 36 px 2.21); the 32 px capture fails 28's and 36's | Found: the check was "48 or more high", which 24 px (72, two lines) and 36 px also met, and its control changed the root font, so it passed with the rendered check deleted. Now the rendered check alone separates the neighbours |
| Web | root font 32 px, opened at it | a style sheet in the page's head before any script | The same as above | The same | The same |
| Web | 100% and 200% zoom as the page sees it | a new page at 1280 by 800 at 1, or 640 by 400 at 2 | `devicePixelRatio` and `innerWidth` read in the page, and the description drawn in one line, its ink width the zoom over 100 times its width at 100%, within 5% (measured 2.000) | "the zoom witness fails for a zoom that was not set": real pages at 100%, 175% and 250% (Chromium's steps next to 200%) fail the 200% check with the page's own size held at 200%'s (measured 1.750 and 2.497) | Found: the rendered part was "1.8 times as high or more", which 250% also met; now two-sided, on the width, and the neighbouring zooms are real captures |
| Android | font scale 1.0 (baseline) | `settings put system font_scale 1.0`, read back; the three animation scales set to 1.0 and read back | The description line's tallest ink run, 0.93 to 1.07 ems of its 16 point font (1.0 measured at 420 and 160 dpi), and within 5% of its ink when opened at 1.0 | `theWitnessFailsForAScaleThatWasNotSet`: real captures at 0.85 and 1.15, the sizes next to 1.0, and at 2.0 fail it; the 2.0 capture also with its own ink as the base (the ems alone) | Found: the band was 0.8 to 1.4 ems, which 1.15 and 1.3 also met, and the 5% check compares with the same run's own opening; narrowed, and the 1.15 control added |
| Android | font scale 2.0, changed while open | `settings put`, read back | The scale the description is drawn at (`drawnScale`: its lines' ink widths added up, less its letter spacing, over the same at 1.0) within 3.5% of the platform's own scale for 16 sp at 2.0 (`platformScale`, 1.75), and its tallest run within 10% of that in ems | the same test: real captures at 1.0, 1.5 and 1.8 fail it (1.8 gives 16 sp 1.625, 7.7% below 1.75, so the two bands do not meet); the 2.0 capture fails 1.8's | Found: the check was the tallest run within 10%, which 1.8 also met (16 sp to 26: a pixel at 160 dpi), and the setting's read-back was what told them apart. The width is hundreds of pixels long; it now separates them, and the 1.8 capture is the control |
| Android | CI's 320 by 640 at 160 dpi, animation scales 0 | the run script (`wm size`, `wm density`, `settings put global`), read before, put back and compared after | The run script's state lines, and each test's "android screen" line, the display metrics the device gives the test process (320 by 640 at 1.0 in this run) | the run at the emulator's own size: 1080 by 2424 at 2.625 | Found: the size was witnessed only by what the script set; the test's own reading was added |
| iOS | Large (default) | UIKit's launch argument `-UIPreferredContentSizeCategoryName UICTContentSizeCategoryL`, the app started afresh | The description's tallest ink run, 0.9 to 1.0 ems of its 16 point font at the screen's scale (0.9375 measured), and within 5% of its ink at Large | `testTheWitnessFailsForASizeThatWasNotSet`: at Accessibility Large the Large check fails, also with its own ink as the base; at Extra Large, the next size up, it fails | Found: the band was 0.8 to 1.4 ems, which Extra Large to Extra Extra Extra Large also met; narrowed, and the Extra Large control added |
| iOS | Accessibility Large, Accessibility XXXL | the same launch argument | The description's ink within 5% of UIKit's body scale for the size (the preferred body font's point size over 17) times its ink at Large, and 0.9 to 1.0 ems times that scale | the same test: at Large the Accessibility Large check fails; at Accessibility Large the largest's fails; at Accessibility XL the Accessibility Large check fails, at Accessibility XXL the largest's | Found: the check was "1.5 times and 1.6 ems or more" for both sizes, so a test claiming the largest size would have passed at Accessibility Large; each size now has its own scale, and the neighbouring sizes are controls. The first run of the narrowed check failed every test at Accessibility Large and the largest: the scale had been read from `UIFontMetrics.scaledValue`, which scales by a curve of its own (1.82 at Accessibility Large where the body font is 1.94, 2.82 at the largest where it is 3.12), and the 0.92 tolerance of the growth tests had hidden it; the scale is now the body font's point size, and the old reading is logged beside it |
| TalkBack walk | font scale 1.0 | the Android baseline, set and read back before the walk, put back after | The Android 1.0 witness, on each example's screen before its walk | As Android's | As Android's 1.0 row (narrowed with it) |
| iOS VoiceOver walk | Large | the launch argument, the app started afresh before each example | The iOS Large witness, before VoiceOver is turned on | As iOS's | As iOS's Large row (narrowed with it) |
| Web VoiceOver recording | root font 16 px | none; read | `textSizeWitness` (v05_vo_walks.js), before and after each walk: computed root 16px and the description 24 high within 2 | In the web tree spec: at 32 px it fails, also with the root's reading made 16px | As the web's 16 px row: zoom, which nothing in the run applies and which the words and stops judged do not depend on. The witness was not changed, so the recording made with it stands |
| Every layer | none claimed for the theme | each layer's default, not changed | none | none | The theme is not claimed: the ink is measured against the page's own colour, read in each shot, so a dark page would be measured the same way; V03 measures the theme |

### Each check, its neighbour, and its control

Every assertion of the three suites, the state next to the one it claims
(the neighbour), and what shows that the neighbour fails it: a real capture
where one can be made, run in the same suite run as the claim. "Exact" marks
an equality, which any other value fails; "made-up" a control on made-up
pixels or walks.

| Suite | Check | Its neighbour | The control |
| --- | --- | --- | --- |
| All three | The sampler: a pixel or a box inside the screenshot | a box clipped by an edge, beyond one, empty, inverted, or not finite | made-up: each refused, the whole screenshot read |
| All three | `whole` | a line lost, or half of one | the real capture with each line painted out, or its lower half; and made-up inks |
| All three | Every scale judged is a measurement (finite, above 0), at the size claimed and at each neighbour | a measure that failed: a label not read, NaN, 0, infinite, missing | made-up: a valid capture with a neighbour's unreadable label fails through the device tests' path; each such value fails (section 6, "No control passes on a failed measure") |
| All three | The part measures: the widest gap, the button's label, the tile's split | the label read with the page round the button; the other split of the tile | made-up: the box read against the fill gives 10 rows and 30 columns, the label 4 and 24; the other split gives 4.5 and 0.75 |
| Web | The PNG reader | a file one change from a good one | made-up: 27 malformed files refused, each naming what is wrong; the good one reads |
| Web | The 16 px witness (`textSizeWitness`) | 12 and 20 px | real captures, with the root font's reading held at 16px |
| Web | The 32 px witness (`drawnScale` within 5%) | 28 and 36 px (and 24) | real captures, with the root font's reading held at 32px; the 32 px capture fails 28's and 36's |
| Web | The 200% zoom witness | 175% and 250% (and 100%) | real pages, with the page's size held at 200%'s |
| Web | Each good example's every part at 32 px's scale | 28 and 36 px | every part's real capture at both, judged as 32 px: outside its band |
| Web | `good-material`'s detail wraps; `good-cupertino`'s subtitle wraps | one line | the 16 px captures, one line each (`onePart` and `tileParts` require it) |
| Web | `good-cupertino`'s tile in six lines of ink or fewer | seven lines | none made: a ceiling, from decision 2; the widget tests count the lines from the render tree, each at most half its limit |
| Web | `bad-clamped`'s every part at 1.3 | 20 px (1.25) and 24 px (1.5) | `bad-clamped`'s real capture at 20 px and `good-material`'s at 24 px, judged as its 32 px: outside its band |
| Web | `bad-fitted`'s line at most its band's top | the first size up, 20 px | `good-rich`'s real line at 20 px, through the same measure |
| Web | `bad-one-line`'s detail one run, drawn at the larger size | two lines; one line not scaled | `good-material`'s capture (two or more runs); its own 16 px capture fails "the larger size" |
| Web | `bad-fixed-height`'s detail one run, lower than a whole line, as wide as `good-material`'s first line, its box 20 | the whole line; the line not scaled; a box that grows | `good-material`'s first line; its own 16 px capture fails the width; `good-material`'s detail's box at 32 px is not 20 |
| Web | `bad-tile` two runs, its title in `good-cupertino`'s title band | three or more runs; the tile not scaled | `good-cupertino`'s capture; its own 16 px tile fails the band |
| Web | Opened at 32 px, drawn as changed to 32 px | 28 px | the real 28 px capture differs; `bad-clamped`'s detail opened at 32 px in its band (whose controls are above) |
| Web | Zoom: every text twice as many pixels, in as many lines | 175% zoom; the text scale grown with the zoom | every example's every text in a real page at 175%, and at 200% with the root font at 32 px: each fails |
| Web | The tree: each part one element, its whole text, in order; the examples marked for "end of group" | a part missing, extra, swapped or cut; a group not marked | exact |
| Web | The button counts at 32 px | no count | "Tracked: 0" before the click |
| Web | The VoiceOver judge, collector, retries, transcript and state fixture | a wrong, short, extra or stale walk; a state not put back | made-up walks, transcripts and doubles |
| Android | The 1.0 witness | 0.85 and 1.15 (and 2.0) | real captures |
| Android | The 2.0 witness | 1.8 (and 1.5, 1.0) | real captures; the 2.0 capture fails 1.8's |
| Android | Each good example's every part at 2.0's scale | 1.8 | every part's real capture at 1.8, judged as 2.0: outside its band |
| Android | The detail and the subtitle wrap; the tile in six lines or fewer | one line; seven lines | the 1.0 captures; none for the ceiling, as on the web |
| Android | `bad-clamped`'s every part at 1.3 | 1.15 and 1.5, the platform's steps on either side | `bad-clamped`'s real capture at 1.15 and `good-material`'s at 1.5: outside its band |
| Android | `bad-fitted`'s line at most its band's top | 1.15, the first step up | `good-rich`'s real line at 1.15 |
| Android | `bad-one-line`, `bad-fixed-height`, `bad-tile` | as on the web | as on the web, at 2.0 and 1.0; `good-material`'s detail's node at 2.0 is not 20 dp |
| Android | The parts in order at 1.0, each part's name at 1.0 and 2.0 | a part missing, extra, swapped or cut | exact |
| Android | The button counts at 2.0 | no count | the count 0 before the click |
| Android | The baseline put back (`withBaseline`) | a setting left changed | each setting read back and compared with what was read first |
| iOS | The Large witness | Extra Large (and Accessibility Large) | real captures |
| iOS | The Accessibility Large witness; the largest's | Accessibility XL (and Large); Accessibility XXL | real captures |
| iOS | Each good example's every part at Accessibility Large's scale | Accessibility Medium and Accessibility XL | every part's real capture at both, judged as Accessibility Large: outside its band |
| iOS | Each good example's every part at the largest size's scale | Accessibility XXL (there is no size above) | every part's real capture at Accessibility XXL, judged as the largest: outside its band |
| iOS | `bad-clamped`'s every part at 1.3 | XXL (1.24) and XXXL (1.35), UIKit's sizes on either side | `bad-clamped`'s real capture at XXL and `good-material`'s at XXXL: outside its band |
| iOS | `bad-fitted`'s line at most its band's top | Extra Large, the first size up | `good-rich`'s real line at Extra Large |
| iOS | `bad-one-line`, `bad-fixed-height`, `bad-tile`, the wraps, the tile's ceiling | as on the web | as on the web, at Accessibility Large and Large; `good-material`'s detail's frame there is not 20 points |
| iOS | Each part's identifier and label at both sizes | a part missing or cut | exact |
| iOS | The VoiceOver judge and collector; every expected utterance under 64 characters | a wrong, short or stale walk; a long utterance | made-up walks; `testTheJudgeRefusesALongExpectedUtterance` |
| Widget tests | Each text and span drawn at 2 at 200% (`_seenScale`, per span) | 180% and 225% | each good example at both, witnessed: every text and span fails; `bad-clamped` at 1.3, its control 120% |

### No control passes on a failed measure

A control is a check that must fail, so a measure that failed (NaN, 0,
infinite, nothing read) would pass it: every band and every witness is
false for NaN. Found in the fourth review: on Android a button's label that
could not be read gave NaN, and NaN was "outside the band". Now, on every
layer:

- Each scale, at the size claimed and at each neighbour, must be a finite
  number above 0 before it is judged (`measured` and `judgeScales` in
  Kotlin, `isMeasured` and `scaleProblems` in Swift and JavaScript); a part
  missing at a neighbour, a part with no band, or nothing measured at the
  size claimed, fails. A label or a span that cannot be read throws, and
  fails the test. Regressions on made-up captures, per layer
  (`aNeighbourWhosePartCannotBeMeasuredFailsTheScaleCheck`, and the same in
  Swift and JavaScript): a valid capture at the size claimed with a
  neighbour's button whose label cannot be read fails, through the same
  path as the device tests; with a readable label it passes; NaN, 0, less
  than 0, both infinities, and (JavaScript) null, undefined and a string
  each fail, at the neighbour and at the size claimed.
- The witnesses refuse a reading that was not made: Android's
  `witnessSays` (the ems and the drawn scale measured), the web's
  `sizeWitness`, `drawnAt`, `zoomWitness` and `zoomProblem` (the
  description found once, its height and ink measured), and each
  `textSizeWitness` control (`measuredReading`, the VoiceOver file
  unchanged). A web wait (`expect.poll`) treats such a reading as "not
  yet" (`notYet`, a `MeasureError` alone), and the witness is checked again
  after it, strictly.
- A text's capture with no ink is refused where it is read (Android's
  `ink` and `descriptionInk`, iOS's `settled`, which fails the test, and
  the web's `inkOfElement`); the widget tests' per-span check requires each
  span's scale finite and above 0 before "not 2".

What remains on a measurement path, and why it cannot pass a control:
`whole` returns no reason when a text is whole, and its controls are the
same box of the same screenshot with rows painted out (a capture with no
ink there is the line removed, measured); Kotlin's `waitFor` treats an
AssertionError as "not yet" in waits for a positive state, which time out
into a failure; iOS's `settled` returns nothing only after recording a
failure (`continueAfterFailure`), and `descriptionInk`'s 0 then follows a
failed test (the witness controls also require the neighbour's ink larger
than Large's); the PNG reader's catch rethrows as a `PngError`;
`withBaseline`'s catch rethrows.

### Each part's band

Each part's band of drawn scales at the size claimed, from the captures in
`docs/evidence/probes/v05/neighbours_web.txt`, `neighbours_android.txt` and
`neighbours_ios.txt`, through `bands.py.txt`: each edge halfway between the
scale measured at the size claimed and the nearest measured at the
neighbour on that side. "Measured" is the scale at the size claimed (a range
where two screens or runs differ); "below" and "above" are the neighbours'.
The margin is the nearest any capture comes to an edge, as a part of the
edge. Every neighbour in this table was captured and judged in the run that
passed the size claimed (section 7).

**Web** (Chromium at 2; the measure is each part's ink widths added up,
over the same at 16 px; neighbours 28 and 36 px):

| Part | Measured at 32 px | 28 px | 36 px | Band | Margin |
| --- | --- | --- | --- | --- | --- |
| `good-material` title | 1.982 | 1.738 | 2.227 | 1.860 to 2.104 | 5.8% |
| `good-material` detail | 1.917 | 1.683 | 2.152 | 1.800 to 2.034 | 5.7% |
| `good-material` count | 1.970 | 1.725 | 2.206 | 1.847 to 2.088 | 5.7% |
| `good-material` button's label | 1.974 | 1.726 | 2.216 | 1.850 to 2.095 | 5.8% |
| `good-cupertino` title | 2.049 | 1.789 | 2.309 | 1.919 to 2.179 | 6.0% |
| `good-cupertino` subtitle | 2.038 | 1.776 | 2.303 | 1.907 to 2.171 | 6.0% |
| `good-rich` "Arrives " | 1.966 | 1.727 | 2.205 | 1.847 to 2.085 | 5.7% |
| `good-rich` "Tuesday" | 1.982 | 1.737 | 2.228 | 1.859 to 2.105 | 5.8% |

| Part | Measured at 32 px (1.3) | Below: its own at 20 px (1.25) | Above: `good-material`'s at 24 px (1.5) | Band | Margin |
| --- | --- | --- | --- | --- | --- |
| `bad-clamped` title | 1.298 | 1.249 | 1.493 | 1.273 to 1.396 | 1.7% |
| `bad-clamped` detail | 1.285 | 1.240 | 1.479 | 1.263 to 1.382 | 1.6% |
| `bad-clamped` count | 1.290 | 1.244 | 1.481 | 1.267 to 1.385 | 1.6% |
| `bad-clamped` button's label | 1.288 | 1.242 | 1.484 | 1.265 to 1.386 | 1.6% |
| `bad-fitted` line (a top edge) | 1.004 | | `good-rich`'s at 20 px: 1.242 | at most 1.123 | 10.6% |

The clamp's lower neighbour is close: 1.25 against 1.3 is 4%, and the
measured scales are 1.249 and 1.298, about 1.6% of the edge each side. In
pixels: the detail is 595 at 20 px and 617 at 32 px, 11 from the edge each
side; the title 281 and 292, 5.5; the count, the narrowest part, 163 and
169, 3. The claim that `bad-clamped` stops at 1.3 also rests on
the widget tests' render tree (`_seenScale`, every text at 1.3 at 200%, and
at 1.2 at 120%), which is not the pixels.

**Android** (the measure is each part's ink widths added up, over the same
at 1.0; both screens, the emulator's own at 2.625 and 320 by 640 at 1.0; 2.0
is Android's largest step, so there is no neighbour above and the top edge is
as far above as the bottom is below). The bands were set from the first
run's captures (the clamp's from 320 by 640 alone: at the emulator's own
size that test ran out of memory, holding a dozen whole screenshots, and
each capture now keeps its text's box alone) and held in the final run on
both screens; the table gives both runs' scales and each band's margin
over all of them:

| Part | Measured at 2.0 | 1.8 | Band | Margin |
| --- | --- | --- | --- | --- |
| `good-material` title | 1.730 to 1.738 | 1.609, 1.611 | 1.671 to 1.797 | 3.3% |
| `good-material` detail | 1.783 to 1.788 | 1.678, 1.679 | 1.731 to 1.839 | 2.8% |
| `good-material` count | 1.803 to 1.826 | 1.697, 1.715 | 1.759 to 1.870 | 2.3% |
| `good-material` button's label | 1.842 to 1.844 | 1.727, 1.733 | 1.787 to 1.899 | 2.9% |
| `good-cupertino` title | 1.741 | 1.598, 1.601 | 1.671 to 1.811 | 3.8% |
| `good-cupertino` subtitle | 2.042 to 2.044 | 1.831, 1.865 | 1.953 to 2.132 | 4.1% |
| `good-rich` "Arrives " | 1.818 to 1.828 | 1.705, 1.716 | 1.767 to 1.879 | 2.7% |
| `good-rich` "Tuesday" | 1.577 | 1.435, 1.437 | 1.507 to 1.646 | 4.2% |

| Part | Measured at 2.0 (1.3) | Below: its own at 1.15 | Above: `good-material`'s at 1.5 | Band | Margin |
| --- | --- | --- | --- | --- | --- |
| `bad-clamped` title | 1.296 | 1.130, 1.130 | 1.432, 1.435 | 1.213 to 1.365 | 4.9% |
| `bad-clamped` detail | 1.258 to 1.287 | 1.164, 1.167 | 1.513, 1.549 | 1.212 to 1.385 | 3.3% |
| `bad-clamped` count | 1.288 to 1.291 | 1.167, 1.169 | 1.530, 1.552 | 1.227 to 1.409 | 4.1% |
| `bad-clamped` button's label | 1.292 to 1.299 | 1.163, 1.169 | 1.558, 1.564 | 1.234 to 1.429 | 4.1% |
| `bad-fitted` line (a top edge) | 1.067 to 1.069 | | `good-rich`'s at 1.15: 1.103, 1.104 | at most 1.086 | 1.6% |

Android's heights cannot separate 1.8 from 2.0 at 160 dpi: `good-material`'s
title is 12 pixels high at 1.0, 19 at 1.8 and 21 at 2.0, and a pixel is 8%
of the scale; its width is 115, 185 and 199. That is why the measure is the
width on both screens. `bad-fitted`'s edge is the closest: at 320 by 640 its
line is 134 pixels at 1.0, 143 at 2.0, and `good-rich`'s 148 at 1.15, so the
edge (145.5) is 2.5 pixels from each (6 at the emulator's own size: 374,
386, edge 380). `FittedBox` fits the larger text to the line's width, so the
line is drawn a little larger, not at 1.0. The claim that it is not drawn at
the platform's scale rests also on the widget tests' render tree
(`_seenScale`, the `FittedBox`'s transform: drawn at under 110% at 200%).

**iOS** (3 pixels a point; at the accessibility sizes the measure is each
part's tallest line's ink height over the same at Large, which does not move
with where the screen's width wraps a line; UIKit's body scale is 33/17,
1.94, at Accessibility Large and 53/17, 3.12, at the largest):

| Part | Measured at Accessibility Large | Accessibility Medium | Accessibility XL | Band | Margin |
| --- | --- | --- | --- | --- | --- |
| `good-material` title | 1.946 | 1.649 | 2.351 | 1.797 to 2.149 | 6.9% |
| `good-material` detail | 1.949 | 1.667 | 2.385 | 1.808 to 2.167 | 6.5% |
| `good-material` count | 1.938 | 1.625 | 2.344 | 1.781 to 2.141 | 7.3% |
| `good-material` button's label | 1.923 | 1.615 | 2.333 | 1.769 to 2.128 | 7.2% |
| `good-cupertino` title | 1.923 | 1.641 | 2.333 | 1.782 to 2.128 | 6.6% |
| `good-cupertino` subtitle | 1.912 | 1.618 | 2.324 | 1.765 to 2.118 | 6.9% |
| `good-rich` "Arrives " | 1.938 | 1.656 | 2.344 | 1.797 to 2.141 | 6.6% |
| `good-rich` "Tuesday" | 1.919 | 1.645 | 2.355 | 1.782 to 2.137 | 6.4% |

| Part | Measured at the largest | Accessibility XXL (no size above) | Band | Margin |
| --- | --- | --- | --- | --- |
| `good-material` title | 3.108 | 2.784 | 2.946 to 3.270 | 5.0% |
| `good-material` detail | 3.128 | 2.795 | 2.962 to 3.295 | 5.0% |
| `good-material` count | 3.094 | 2.750 | 2.922 to 3.266 | 5.3% |
| `good-material` button's label | 3.077 | 2.744 | 2.910 to 3.244 | 5.1% |
| `good-cupertino` title | 3.103 | 2.744 | 2.923 to 3.282 | 5.5% |
| `good-cupertino` subtitle | 3.088 | 2.706 | 2.897 to 3.279 | 5.8% |
| `good-rich` "Arrives " | 3.094 | 2.750 | 2.922 to 3.266 | 5.3% |
| `good-rich` "Tuesday" | 3.097 | 2.758 | 2.927 to 3.266 | 5.2% |

Below the accessibility sizes no text here wraps, and a height is a pixel or
two from the next size's (the title is 37 pixels at Large, 46 at XXL, 48
at 1.3), so the clamp and `bad-fitted` are measured by width, as on the web:

| Part | Measured at Accessibility Large (1.3) | Below: its own at XXL (21/17, 1.24) | Above: `good-material`'s at XXXL (23/17, 1.35) | Band | Margin |
| --- | --- | --- | --- | --- | --- |
| `bad-clamped` title | 1.295 | 1.233 | 1.347 | 1.264 to 1.321 | 1.9% |
| `bad-clamped` detail | 1.289 | 1.226 | 1.340 | 1.257 to 1.314 | 1.9% |
| `bad-clamped` count | 1.289 | 1.223 | 1.341 | 1.256 to 1.315 | 2.0% |
| `bad-clamped` button's label | 1.296 | 1.235 | 1.348 | 1.265 to 1.322 | 2.0% |
| `bad-fitted` line (a top edge) | 1.007 | | `good-rich`'s at Extra Large: 1.114 | at most 1.061 | 5.0% |

UIKit's steps round the clamp are 4% apart (1.24, 1.3, 1.35); in pixels
the title is 455 at XXL and 478 at 1.3, its edge (466) 11 from each; the
count, the narrowest part, 258 and 272, 7 from the edge. The heights at the
accessibility sizes: a text's line at Large is 32 to 62 pixels, so the edges
are 5 to 13 pixels from the size judged and from each neighbour (the title:
61 at Accessibility Medium, 72 at Accessibility Large, 87 at
Accessibility XL, the edges at 66.5 and 79.5). On every platform every
part is separated from its neighbours by pixels, so no part's claim rests
on another witness alone; where the margin is 2% or less (the clamp on the
web and iOS, `bad-fitted` on Android) the widget tests' render tree
(`_seenScale` per text and span: each good example's at 2 at 200%, and not
at 180% or 225%; `bad-clamped`'s at 1.3; `bad-fitted`'s under 110%) says the
same thing without pixels.

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines. Good, at 200% on 320 by 640 (opened at 100% and changed): every text drawn at 200%, none cut, none past the screen, no overflow. Each good example's every text and span drawn at 2 at 200%, and at 180% and 225% (witnessed) not. `bad-clamped` at 200%: every text at 130%, none cut; at 120%, every text at 120% (below the clamp it follows). `bad-fitted` at 200% (800 by 1600): its own scaler 2.0, drawn at under 110%; at 100% drawn at 100%. `bad-one-line`, `bad-fixed-height`, `bad-tile` (800 by 1600): the line whole at 100% and cut at 200%, by its line limit or (`bad-fixed-height`) clipped by its box of 20, every other text whole. Pixels at 100% and 200% (800 by 1600): the first word's ink 2.0 times as wide for the good examples, 1.3 for `bad-clamped`, 1.0 for `bad-fitted`; `bad-one-line`, `bad-fixed-height` and `bad-tile` one letter high of ink or less at 200% (the fixed height less than one), where the good counterpart, in the same test, draws two or more. Changed 100% to 200% and back while open: the good examples follow, `bad-clamped` to 130%. At 312% on 402 by 874: the good examples' texts drawn at 312%, none cut. `good-cupertino`'s title and subtitle at 200% on 320 by 640 and at 312% on 402 by 874 and 320 by 1600: each wraps and uses at most half its line limit (section 5, decision 2). The screen size each example is opened on, read back (`MediaQuery.sizeOf`). Semantics at 100% and 200%: each part one node with its whole text. The button counts a tap at 200% (`good-material`, `bad-clamped`). FL-550 on the SDK alone: the example screen's `AppBar` title at 134% where its description is at 200%; `AppBar` 1.34, `NavigationBar` 1.3, `BottomNavigationBar` 1.0, `MaterialBanner` 1.5, `CupertinoNavigationBar` 21/17. FL-550, what lifts a cap at 200%: the page's scaler in an `AppBar` title, a `CupertinoNavigationBar` middle and a `MaterialBanner`'s content, and a `MediaQuery` with the page's data round an `AppBar` title, each drawn at 200%, whole, inside its bar; at 312% the `AppBar` title so given cut and past its bar; `toolbarHeight`, `titleTextStyle`, `labelTextStyle` and `selectedLabelStyle` leave the caps; the navigation bars' long-press tooltips drawn at 200% where their labels stay at 130% and 100%; those labels at font sizes computed from the page's scaler, in Roboto, at 320 and 411 wide: whole at 200% in both bars, at 312% cut or on two lines (FL-550 has the sizes), with the default sizes as the control. FL-551: a tile's subtitle cut at its default and with `Text(maxLines: null)`, whole with `Text(maxLines: 10)` |
| L3 web | At 16 px and 32 px: each example's parts one element each, in order, with their whole text, the button a button with its name. The examples marked for "end of group" are those whose last element is inside a `role="group"`. Pixels, Chromium at 2: each good example's every part (each text, the tile's title and subtitle, good-rich's two spans, the button's label) drawn at 32 px's scale, in its band, and every part's real capture at 28 and 36 px outside it; `bad-clamped`'s every part at 1.3, and its own capture at 20 px and `good-material`'s at 24 px outside its band; `bad-fitted`'s line under its band's top, and `good-rich`'s at 20 px over it; `good-material`'s detail and `good-cupertino`'s tile wrapping at 32 px, the tile in six lines of ink or fewer; `bad-one-line`'s detail one run at 32 px, drawn at the larger size (its 16 px line not); `bad-fixed-height`'s one run, clipped below a whole line, as wide as `good-material`'s first line (its 16 px line not), its box 20 high (`good-material`'s not); `bad-tile`'s two runs where `good-cupertino`'s has three or more, its title in `good-cupertino`'s title band (its 16 px title not). Opened at 32 px: `good-material`'s detail drawn as when changed to it (and not as at 28 px), and `bad-clamped`'s in its band. The button counts a click at 32 px. 200% zoom as the page sees it: every example's every text twice as many pixels wide within 5% and high within 10%, in as many lines as at 100%; at 175% zoom, and at 200% with the root font at 32 px, every text fails that. The witness tests, each control a real capture at a neighbouring size or zoom. Every good example's texts whole at 32 px (`whole`), each line of the capture painted out in turn, or its lower half, as negative controls. The PNG reader checks every byte and names what is wrong: the signature, each chunk whole with its CRC, IHDR first and 13 bytes with its methods, one run of IDAT, IEND last and empty with nothing after it, the inflated data exactly a filter byte and a row per row, each filter byte 0 to 4, and only 8-bit RGB or RGBA; 27 malformed files refused, each one change from a good one, against a 3 by 5 image with every filter type in RGB and RGBA, and a Chromium screenshot of known colours, read right. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V03's cases on V05's screens), and the committed transcript judged again from its rows |
| L3 Android | Every test from the baseline (`withBaseline`), the screen's size and density logged from the test process. The tree: each example's parts in order at 1.0, each part's name at 1.0 and 2.0. Pixels, opened at 1.0 and changed while open (each witnessed): each good example's every part drawn at 2.0's scale, in its band, and every part's real capture at 1.8 outside it (the platform's own scale for each font size, `platformScale`, `TypedValue.applyDimension` for `sp`, logged beside it); `bad-clamped`'s every part at 1.3, and its own capture at 1.15 and `good-material`'s at 1.5 outside its band; `bad-fitted`'s line under its band's top, and `good-rich`'s at 1.15 over it; the detail and the tile's subtitle wrap, the tile in six lines of ink or fewer; every good example's texts whole at 2.0 (`whole`, with the tile's title at 17 and subtitle at 12), each line of the capture painted out in turn, or its lower half, as negative controls; `bad-one-line`'s detail one run where `good-material`'s, in the same test, has two or more, drawn at the larger size (its 1.0 line not); `bad-fixed-height`'s one run under 0.9 of a whole line, as wide as `good-material`'s first line (its 1.0 line not), its node 20 dp (`good-material`'s not); `bad-tile` two runs where `good-cupertino`'s has three or more, its title in `good-cupertino`'s title band (its 1.0 title not). The button counts at 2.0. Run at the emulator's size and at 320 by 640 at 160 dpi with the animation scales at 0 |
| L3 iOS | Every test starts the app at a size by the launch argument (no device setting changed). The tree: each part's identifier and label at Large and Accessibility Large. Pixels, each size opened afresh and witnessed: each good example's every part drawn at Accessibility Large's scale, in its band, and every part's real capture at Accessibility Medium and Accessibility XL outside it; the same at the largest size, against Accessibility XXL (UIKit's own body scale for each size, the preferred body font's point size over 17, `UIFont.preferredFont(forTextStyle: .body, compatibleWith:)`, in the test's own process, logged beside it); the detail and the tile's subtitle wrap; at both sizes every good example's texts whole (`whole`), each line of the capture painted out in turn, or its lower half, as negative controls, and the check on made-up inks; the tile in six lines of ink or fewer; `bad-clamped`'s every part at 1.3, and its own capture at XXL and `good-material`'s at XXXL outside its band; `bad-fitted`'s line under its band's top, and `good-rich`'s at Extra Large over it; `bad-one-line` one run where `good-material`'s has two or more, drawn at the larger size (its Large line not); `bad-fixed-height` clipped, as wide as `good-material`'s first line (its Large line not), its frame 20 points (`good-material`'s not); `bad-tile` two runs where `good-cupertino`'s has three or more, its title in `good-cupertino`'s title band (its Large title not). The button counts at Accessibility Large |
| L4 TalkBack | At the font scale 1.0, witnessed; each part of each example in turn, every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`); mutation tests in `tool/test_talkback.py` (`V05WholeUtterances`), which also judges the committed transcript walk by walk, with V03's regressions |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, checked (`V05VoiceOverState`, V03's copy of V12's); the app at Large, witnessed; every utterance from the top of the screen to its end (`V05Walk`, V03's copied): the screen's own title, description and defect, then exactly the example's stops; made-up walks for the judge and the collector |
| L4 VoiceOver web | V03's walk, judge and state fixture, copied (`web_tests/vo/v05_vo_walks.js`, `v05_vo_state.js`); the default text size witnessed before and after each walk; every stop judged, but for one trailing "end of group" on the examples whose last element the tree spec shows inside a group; the transcript judged again by the tree spec, its one result line a pass of all 16 browser and example pairs |

A text's size is drawn, not spoken, and a text cut short on the screen
keeps its whole words in the tree: the screen-reader layers record that each
bad example reads as its good counterpart. They are walked at the default
size; the trees (L3) are checked at both sizes.

## 7. What the build found (Flutter 3.47.5)

The probe ([evidence/probes/v05](../evidence/probes/v05/README.md)) came
first, on every layer, with 36 fixtures; the examples were chosen from it.

- **Every `Text` follows the platform's size by default**, on every
  platform, at the size the screen opened at and when it changed while
  open (Android, iOS, the web and the widget tests; the change was followed
  in the next frame). Android's scale is the platform's curve (section 2);
  iOS's and the web's are linear.
- **What loses text is something put between the text and the screen**: a
  clamp (130% from 135% up), a line limit, a box of a fixed height, a
  `FittedBox`, `TextScaler.noScaling`, `MediaQuery.withNoTextScaling`, the
  deprecated `textScaleFactor`. Each was measured; four are built as bad
  examples, one of each kind.
- **Framework defaults that lose text** (FL-550, FL-551): the bars' caps,
  the same on Android, iOS and the web, and the Cupertino tile's one line.
  A `Chip` and a `Tab` cut their text at iOS's largest size.
- **200% browser zoom** reaches the app as the device pixel ratio, and the
  text scale stays 100%: every text is drawn twice as large and no example
  loses text (Chromium and WebKit, a new page and a change while open in
  Chromium). Only the root font size shows the web's defects.
- **The iOS probe needed three rounds.** `simctl openurl` showed the
  system's "Open in ...?" dialog and the app's `print` was not found in the
  console or the unified log; round 3 had the app cycle through its
  fixtures and write its lines to a file. Round 2, stopped by hand, left
  the simulator's text size at accessibility-medium; another technique's
  run took the device lock in that state and hung (the probe README).

The runs on this branch (2026-12-04). The first round is described where
it differs; the second, after the principal's decisions and the review of
the witnesses (section 6), is the one committed.

- **Android** (`android_runs.sh.txt`, `android_runs_log.txt`): V05's 13
  tests at the emulator's size and at 320 by 640 at 160 dpi with the
  animation scales 0: 12 passed and `talkBackWalk` skipped (it runs under
  `tool/talkback.py`), both runs, both rounds. At font scale 2.0 the good
  examples' texts' tallest ink runs grew by 1.6 to 1.9 times their height
  at 1.0 at the native size, 1.5 to 1.8 at 320 by 640 (Android's curve, and
  fewer pixels), `bad-clamped`'s by 1.25 to 1.34, `bad-fitted`'s by 1.00 to
  1.02. The narrowed witness, in ems of the description's 16 point font:
  1.0 at 1.0, 1.14 and 1.13 at 1.15, 1.43 and 1.44 at 1.5, 1.74 and 1.69 at
  2.0 (native, then 320 by 640), against the platform's 1.75 for 16 sp at
  2.0 and 1.63 at 1.8. Each test's "android screen" line read 1080 by 2424
  at 2.625 in the first run and 320 by 640 at 1.0 in the second.
  `good-cupertino`'s tile: 3 runs of ink at 2.0 on both screens.
  Third round (the review of pull request 228), 12:29 to 12:50: the 2.0
  witness now reads the description's ink width (`drawnScale`); drawn at
  1.71 at 2.0 and 1.58 at 1.8 at the native size, 1.77 and 1.64 at 320 by
  640, against the platform's 1.75 and 1.625, so 1.8 fails 2.0's band
  (1.689 to 1.811) on both screens; 0.85 drew at 0.85 and 0.87, 1.15 at 1.13
  and 1.14. Both runs passed; the device state after matched the state
  before.
  Fourth round (the second review), 14:33 to 14:42: every good example's
  texts whole at 2.0 on both screens, 14 controls each (each line painted
  out, or its lower half), none whole; no text met the scrolling view's
  edge. Both runs: 13 passed, 1 skipped; the state after matched the state
  before.
- **iOS** (`tool/evidence.py V05 --only ios`, `ios_tests.txt`): 24 tests,
  0 failures. The second round's first run failed every test at
  Accessibility Large and the largest size: the narrowed witness compared
  the ink with `UIFontMetrics.scaledValue`'s scale, which is not the body
  font's (1.82 where the body font is 33/17, 1.94; 2.82 where it is 53/17,
  3.12), and the old check's tolerance had hidden it. The scale is now the
  preferred body font's point size; the next run's sampler test crashed on
  `CGRect.infinite`, whose huge, finite edges reached a conversion to
  `Int`, and the sampler now refuses them before it; then 24 of 24. At
  Accessibility Large the good examples grew by 1.9 to 1.95, `bad-clamped`
  by 1.30 to 1.31, `bad-fitted` by 1.02; `bad-fixed-height`'s detail was 34
  pixels of ink where a line is 76. The witness's ink: 45 at Large, 50 at
  Extra Large, 87 at Accessibility Large, 105 at Accessibility XL, 124 at
  Accessibility XXL, 140 at the largest. `good-cupertino`'s tile at the
  largest size: 5 runs of ink, two of the title's height and three of the
  subtitle's. Third round, 26 tests, 0 failures: at the largest size the
  tile's title's lines (119 and 121 high, 430 and 657 wide) added up to
  0.98 of its width at Large (357) times 3.12, its subtitle's three to 1.00
  (585 at Large); with the subtitle painted out the check failed (no
  subtitle line), with the title's last line painted out (0.39 of its
  width), the subtitle's (0.70), or the lower half of either (a run 60 or
  42 high, no line). Fourth round (the second review), 25 tests, 0
  failures: every good example's texts at both sizes checked whole, 38
  controls (each line painted out, or its lower half), none whole.
  `good-material`'s detail at the largest size met the scrolling view's
  bottom edge (frame 723 to 840 points, the view's to 840), was dragged
  into it, and read three lines, 99, 122 and 98 high, 2,207 pixels of ink
  against 2,376 (0.93); the third round's capture had been the first two.
  `good-material`'s title at the largest size wraps (113 and 115, 1,075
  against 369 times 3.12).
- **TalkBack** (`tool/evidence.py V05 --only talkback`): in the first
  round, the first walk was wrong on the two tiles: their rows predicted the
  title and the subtitle as two utterances, and TalkBack read one, "Parcel
  delivered Left with the neighbour at number 12." (the label's line break,
  which the log splits at). The rows were rewritten from what was heard,
  the mutation tests given "the tile read as two utterances", and the
  failed transcript kept (`talkback-round1-fail.md.txt`). Since then every
  row right on its first walk, both rounds, the transcript the same.
- **VoiceOver on iOS**: every example right on its first walk, every run;
  each bad example read as its good counterpart.
- **The widget tests**: 58, all pass (the full suite, 3221). CI's Linux
  runner failed one on the first push of pull request 228 ("at 200%
  bad-clamped: every text drawn at 130%"): the witness's first word read 19
  pixels at 120% where it is 59, a pale column between two of the test
  font's square letters splitting the word; the word now runs across a gap
  under a quarter of a letter, which macOS's rasteriser never left.
  **The web tree**: 71 pass, the committed web VoiceOver transcript
  (recorded by the principal, 16 passed) judged again among them. The 32 px
  witness drew at 1.96 (2.00 on the VoiceOver spec's 1280 by 720 pages at
  1), 28 px at 1.71, 36 px at 2.21; 175%, 200% and 250% zoom at 1.750,
  2.000 and 2.497.
- **Fifth round** (the third review: whole and "follows" let a
  neighbouring scale pass; the recorded Android `good-material` title at 2.0
  passed as 1.8, and 1.8's description as 2.0). Each example's every part
  is now measured on its own and judged against its neighbours' real
  captures (section 6, "Each part's band"). **Web**: the full V05 spec, 72
  passed, every band's controls among them, and at 175% zoom and at 200%
  zoom with the root at 32 px every text failed the zoom check (`bad-fitted`
  at 200% and 32 px on its height, 1.52). **Android**: the calibration run
  failed two tests, `bad-fitted`'s first edge (1.11, which `good-rich`'s
  line at 1.15 met, at 1.103) and, at the emulator's own size, the clamp's
  test, out of memory with a dozen whole screenshots held; each capture now
  keeps its text's box alone. The final run, 15 tests, 14 passed and 1
  skipped, on both screens. **iOS**: the calibration run and the final run,
26 tests and 0 failures each, measured every scale the same to the last
digit. **The widget tests**: each
  good example's every text and span drawn at 2 at 200%, and not at 180% or
  225%; 59 for V05, the full suite 3363.
- **Sixth round** (the fourth review: on Android a button's label that
  could not be read gave NaN, and NaN passed as "outside the band"). Every
  scale and every witness reading is now required to be a measurement
  before it is judged, on every layer (section 6, "No control passes on a
  failed measure"), with a regression per layer. **Web**: 73 passed.
  **iOS**: 27 tests, 0 failures, every scale the same as the fifth round's.
  **Android**: 16 tests, 15 passed and 1 skipped, on both screens;
  "restored: same as before". The made-up captures of the regressions log
  as "made-up scale", apart from the probe's scale lines. The widget
  tests: 59 for V05, the full suite 3363.
- **The device state** before and after every locked command matched the
  state read when the build resumed (the probe README, "Device state").

## 8. What is handed on

- **V06 Reflow and adaptive layout**: what a larger text does to a
  layout's width. A `Row` of two `Text`s with no `Flexible` overflowed at
  200% in the probe's widget tests (w12; the test font's wide letters) and
  not on the Android emulator at 2.0 or in the browsers at 32 px at the
  widths measured; and the text spacing overrides (V12's spec, section 7),
  which 1.4.12 asks for. V05 measured text size at the widths named, and
  claims nothing about a 320 CSS pixel reflow. V06 is built: its good
  examples pass the 200% text test at 320 by 640 (its spec, section 6),
  and the text spacing gaps are its
  [FL-560](../flutter-limitations.md#fl-560) (space after paragraphs) and
  [FL-562](../flutter-limitations.md#fl-562) (letter and word spacing on
  the web). FL-562 is the user's spacing; the letter spacing in section 6
  here is a style's own, which the text scale leaves alone.
- **Wave 8, navigation**: the bars of FL-550 (`AppBar`, `NavigationBar`,
  `BottomNavigationBar`, `TabBar`, `CupertinoNavigationBar`,
  `CupertinoTabBar`), each its technique's. In the probe a
  `CupertinoTabBar`'s icons grew smaller as its labels grew (c5: 30 high at
  100%, 23 on Android at 2.0, 9 on iOS and 0 in the widget tests at 312%);
  not looked into.
- **Wave 7, dialogs and overlays**: the date and time pickers' and Cupertino
  menus' own caps (FL-550, source read only), and `CupertinoAlertDialog`,
  which never shrinks text below 100% and lays itself out differently at
  the accessibility sizes (source read).
- **The app's own screens** (a question for the principal, section 5,
  decision 3): every screen's title is an `AppBar` title, capped at 134%
  (FL-550). The measured workaround, a title `Text` given the page's own
  scaler, would lift it to 200% inside the bar on every platform, and at
  iOS's largest size draw a line taller than the bar (87 in 56); it is a
  custom solution. `PageScaffold` (`lib/app/widgets.dart`) is shared, and
  nothing is changed here.
- **V08 Large content viewer**: iOS shows a bar item's text enlarged on a
  long press where a bar does not grow; Flutter has no API for it
  ([FL-025](../flutter-limitations.md#fl-025)), and FL-550 cites it.

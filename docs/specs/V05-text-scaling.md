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
of theirs lifts the cap. A `Text` meets the rule on both. What lifts a
bar's cap was measured, not assumed (section 7, and FL-550's list): a
bar's title, middle or content given a `Text` with the page's own scaler
(`Text.textScaler`), or a `MediaQuery` with the page's data round it, is
drawn at the platform's size, whole and inside its bar, at 200% on Android,
iOS, the web and in the widget tests; that is a workaround for an
`AppBar`, a `CupertinoNavigationBar` and a `MaterialBanner`, and a custom
one (it reads the scaler past the bar's clamp). A `NavigationBar`'s and a
`BottomNavigationBar`'s labels are `String`s, the clamp is inside the bar,
and nothing lifts theirs where they are drawn: only their long-press
tooltip is drawn at 200% (widget tests only). That unmet requirement, with
no workaround in place, keeps Android and iOS limitations under the owner's
rule (an unmet requirement with no documented workaround is a limitation,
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
   not; the navigation bars' labels are `String`s and nothing lifts theirs
   in place, their long-press tooltip drawn at 200% (widget tests only).
   So the bar titles have a workaround, and FL-550 says so; the navigation
   bars' labels have none, and the statuses stay limitation for them. The
   engineer's question for the principal: whether a navigation bar's
   long-press tooltip at 200% counts as its label's means (it would make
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
  tests and are recorded in FL-550. The workaround for a bar's title is a
  custom solution and is not built as an example.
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

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines. Good, at 200% on 320 by 640 (opened at 100% and changed): every text drawn at 200%, none cut, none past the screen, no overflow. `bad-clamped` at 200%: every text at 130%, none cut; at 120%, every text at 120% (below the clamp it follows). `bad-fitted` at 200% (800 by 1600): its own scaler 2.0, drawn at under 110%; at 100% drawn at 100%. `bad-one-line`, `bad-fixed-height`, `bad-tile` (800 by 1600): the line whole at 100% and cut at 200%, by its line limit or (`bad-fixed-height`) clipped by its box of 20, every other text whole. Pixels at 100% and 200% (800 by 1600): the first word's ink 2.0 times as wide for the good examples, 1.3 for `bad-clamped`, 1.0 for `bad-fitted`; `bad-one-line`, `bad-fixed-height` and `bad-tile` one letter high of ink or less at 200% (the fixed height less than one), where the good counterpart, in the same test, draws two or more. Changed 100% to 200% and back while open: the good examples follow, `bad-clamped` to 130%. At 312% on 402 by 874: the good examples' texts drawn at 312%, none cut. `good-cupertino`'s title and subtitle at 200% on 320 by 640 and at 312% on 402 by 874 and 320 by 1600: each wraps and uses at most half its line limit (section 5, decision 2). The screen size each example is opened on, read back (`MediaQuery.sizeOf`). Semantics at 100% and 200%: each part one node with its whole text. The button counts a tap at 200% (`good-material`, `bad-clamped`). FL-550 on the SDK alone: the example screen's `AppBar` title at 134% where its description is at 200%; `AppBar` 1.34, `NavigationBar` 1.3, `BottomNavigationBar` 1.0, `MaterialBanner` 1.5, `CupertinoNavigationBar` 21/17. FL-550, what lifts a cap at 200%: the page's scaler in an `AppBar` title, a `CupertinoNavigationBar` middle and a `MaterialBanner`'s content, and a `MediaQuery` with the page's data round an `AppBar` title, each drawn at 200%, whole, inside its bar; at 312% the `AppBar` title so given cut and past its bar; `toolbarHeight`, `titleTextStyle`, `labelTextStyle` and `selectedLabelStyle` leave the caps; the navigation bars' long-press tooltips drawn at 200% where their labels stay at 130% and 100%. FL-551: a tile's subtitle cut at its default and with `Text(maxLines: null)`, whole with `Text(maxLines: 10)` |
| L3 web | At 16 px and 32 px: each example's parts one element each, in order, with their whole text, the button a button with its name. The examples marked for "end of group" are those whose last element is inside a `role="group"`. Pixels, Chromium at 2: each text's tallest ink run at 32 px over 16 px, 1.84 to 2.25 for the good examples (below, `bad-clamped`'s 1.3; above, 36 px's 2.25), 1.2 to 1.4 for `bad-clamped`, 1.15 or less for `bad-fitted`; `good-material`'s detail and `good-cupertino`'s tile wrapping at 32 px, the tile in six lines of ink or fewer; `bad-one-line`'s detail one run at 32 px, drawn at the larger size; `bad-fixed-height`'s one run, clipped below a whole line, its box 20 high; `bad-tile`'s two runs where `good-cupertino`'s has three or more. Opened at 32 px: `good-material`'s detail drawn as when changed to it, and `bad-clamped`'s smaller. The button counts a click at 32 px. 200% zoom as the page sees it: every example's every text twice as many pixels wide within 5% and high within 10%, in as many lines as at 100%. The witness tests, each control a real capture at a neighbouring size or zoom. Every good example's texts whole at 32 px (`whole`), each line of the capture painted out in turn, or its lower half, as negative controls. The PNG reader checks every byte and names what is wrong: the signature, each chunk whole with its CRC, IHDR first and 13 bytes with its methods, one run of IDAT, IEND last and empty with nothing after it, the inflated data exactly a filter byte and a row per row, each filter byte 0 to 4, and only 8-bit RGB or RGBA; 27 malformed files refused, each one change from a good one, against a 3 by 5 image with every filter type in RGB and RGBA, and a Chromium screenshot of known colours, read right. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V03's cases on V05's screens), and the committed transcript judged again from its rows |
| L3 Android | Every test from the baseline (`withBaseline`), the screen's size and density logged from the test process. The tree: each example's parts in order at 1.0, each part's name at 1.0 and 2.0. Pixels, opened at 1.0 and changed to 2.0 (witnessed): each text's tallest ink run grows by 0.92 to 1.1 times what the platform's own converter gives its font size at 2.0 (above: a text scaled by 2.0 in a straight line, off the platform's curve) (`platformScale`: `TypedValue.applyDimension` for `sp` in a configuration of font scale 2.0): `good-material`'s title (16) and detail (14), `good-cupertino`'s tile (title 17), `good-rich` (22); the detail and the tile's subtitle wrap, the tile in six lines of ink or fewer; every good example's texts whole at 2.0 (`whole`, with the tile's title at 17 and subtitle at 12), each line of the capture painted out in turn, or its lower half, as negative controls; `bad-clamped`'s title and detail 1.2 to 1.4; `bad-fitted` 1.15 or less; `bad-one-line`'s detail one run where `good-material`'s, in the same test, has two or more; `bad-fixed-height`'s one run under 0.9 of a whole line, its node 20 dp; `bad-tile` two runs where `good-cupertino`'s has three or more. The button counts at 2.0. Run at the emulator's size and at 320 by 640 at 160 dpi with the animation scales at 0 |
| L3 iOS | Every test starts the app at a size by the launch argument (no device setting changed). The tree: each part's identifier and label at Large and Accessibility Large. Pixels, at Large and Accessibility Large (each witnessed): each good example's text grows by 0.92 to 1.08 times what UIKit sizes body text at between the two (the preferred body font's point size, `UIFont.preferredFont(forTextStyle: .body, compatibleWith:)`, in the test's own process: 17, 33, 53); the detail and the tile's subtitle wrap; at Accessibility XXXL the same against UIKit's scale there; at both sizes every good example's texts whole (`whole`), each line of the capture painted out in turn, or its lower half, as negative controls, and the check on made-up inks; the tile in six lines of ink or fewer; `bad-clamped` 1.2 to 1.4; `bad-fitted` 1.15 or less; `bad-one-line` one run where `good-material`'s has two or more; `bad-fixed-height` clipped, its frame 20 points; `bad-tile` two runs where `good-cupertino`'s has three or more. The button counts at Accessibility Large |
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
- **The device state** before and after every locked command matched the
  state read when the build resumed (the probe README, "Device state").

## 8. What is handed on

- **V06 Reflow and adaptive layout**: what a larger text does to a
  layout's width. A `Row` of two `Text`s with no `Flexible` overflowed at
  200% in the probe's widget tests (w12; the test font's wide letters) and
  not on the Android emulator at 2.0 or in the browsers at 32 px at the
  widths measured; and the text spacing overrides (V12's spec, section 7),
  which 1.4.12 asks for. V05 measured text size at the widths named, and
  claims nothing about a 320 CSS pixel reflow.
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

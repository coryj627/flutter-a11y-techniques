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
of theirs lifts the cap. A `Text` meets the rule on both; a screen with a
bar cannot, and every screen of this app has its title in an `AppBar`.
This follows the owner's rule that an unmet requirement with no documented
parameter is a limitation, not "applies, with a note"; the principal may
overrule it (section 5, Decisions). On the web 200% browser zoom enlarges
the bars with the page, and 1.4.4 asks for one means.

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
| `good-cupertino` | Cupertino | A list tile, "Parcel delivered" over "Left with the neighbour at number 12." | `CupertinoListTile` whose title and subtitle are `Text(maxLines: 6)` and `Text(maxLines: 10)`, more lines than either needs at the largest sizes measured | R1, R3 |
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

None made by the principal yet. Asked of the principal (the third is
applied provisionally, under the owner's rule):

1. **The web's verdict.** Each defect shows on the web at a root font size
   of 32 px and none at 200% zoom. The spec claims no 1.4.4 failure on the
   web (section 3). Is that the reading wanted, or should the root font size
   count as a means the author must not defeat?
2. **`good-cupertino`'s `maxLines`.** The tile cuts its lines to one by
   default, and `Text(maxLines: null)` keeps the limit (FL-551); the example
   uses `Text.maxLines` with 6 and 10, enough at every size measured. A
   finite number may still cut at a size not measured. Accept it as the
   tile's documented parameter, or record the Cupertino tile as a limitation
   with no good example?
3. **FL-550 and the platform statuses.** Every example screen's title is
   an `AppBar` title, drawn at 134% when the platform asks for 200%
   (measured: widget tests, Android, iOS, the web), and no parameter lifts
   the cap. Under the owner's rule (an unmet requirement with no documented
   parameter is a limitation) the engineer set Android and iOS to
   limitation, citing FL-550. Keep that, or make them "applies" on the
   ground that no example is a bar? `PageScaffold` is a shared file
   (`lib/app/widgets.dart`), and nothing is changed there.

### Not built

- **A bar** (`AppBar`, `NavigationBar`, `CupertinoNavigationBar` and the
  others of FL-550): each is its own technique's (wave 8, navigation); the
  caps were measured in the probe and the widget tests and are recorded in
  FL-550.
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
- **Each sampler refuses** a pixel or a rectangle outside the screenshot
  (it throws), with regressions for each edge, in Dart, JavaScript, Kotlin
  and Swift.
- **What the measures give up**: a text's ink run cannot tell two lines that
  touch (a font with no gap between lines) from one tall line; the only
  such text here is the tile's subtitle in the widget tests, measured there
  in letters. Glyphs with no ascender or descender in a line make that
  line's run shorter; each comparison is between the same text at two
  sizes, or between two examples' same words.

### The states each test claims, and their witnesses

Every state a test or a recording claims, the witness that shows it was
drawn, independent of what is measured, and the negative control that shows
the witness can fail.

| Layer | State claimed | How it is set | Witness (not the thing measured) | Negative control |
| --- | --- | --- | --- | --- |
| Widget tests | 100%, 120%, 200%, 312% | `textScaleFactorTestValue`, opened at it or changed while open | The screen's description line, outside the example: its first word's ink width is the scale times its width at 100%, within 3% and a pixel (`_witness`) | "the witness fails for a scale that was not set": at 100% the 200% check fails; at 200% the 130% check fails |
| Widget tests | a 320 by 640, 800 by 1600, or 402 by 874 screen | `tester.view` | The screen's layout is read from the render tree in each test | none needed: the size is the test framework's own |
| Web | root font 16 px (default) | none; read | Computed root font 16px, and the description line's element 24 CSS pixels high (one line of 16 on 24) | "the witness fails for a size that was not set": at 32 px the 16 px check fails, and fails on the height alone with the root font's reading made 16px |
| Web | root font 32 px, changed while open | `document.documentElement.style.fontSize` | Computed root font 32px, and the description line 48 or more high | the same test: at 16 px the 32 px check fails |
| Web | root font 32 px, opened at it | a style sheet in the page's head before any script | The same as above | The same |
| Web | 100% and 200% zoom as the page sees it | a new page at 1280 by 800 at 1, or 640 by 400 at 2 | `devicePixelRatio` and `innerWidth` read in the page, and the description line's ink 1.8 times as many pixels high or more at 200% | at 100% the 200% check fails (in the same test) |
| Android | font scale 1.0 (baseline) | `settings put system font_scale 1.0`, read back; the three animation scales set to 1.0 and read back | The description line's tallest ink run, 0.8 to 1.4 ems of its 16 point font, and within 5% of its ink when opened at 1.0 | `theWitnessFailsForAScaleThatWasNotSet`: at 2.0 the 1.0 check fails, also with the 2.0 ink as its own base (the ems alone) |
| Android | font scale 2.0, changed while open | `settings put`, read back | The description's ink at least 1.5 times its ink at 1.0, and 1.6 ems | the same test: at 1.0 the 2.0 check fails |
| Android | CI's 320 by 640 at 160 dpi, animation scales 0 | the run script (`wm size`, `wm density`, `settings put global`), read before, put back and compared after | The run script's state lines before and after | none: a size not set would leave the native size, which the before and after lines show |
| iOS | Large (default) | UIKit's launch argument `-UIPreferredContentSizeCategoryName UICTContentSizeCategoryL`, the app started afresh | The description's tallest ink run, 0.8 to 1.4 ems of its 16 point font at the screen's scale | `testTheWitnessFailsForASizeThatWasNotSet`: at Accessibility Large the Large check fails, also with its own ink as the base |
| iOS | Accessibility Large, Accessibility XXXL | the same launch argument | The description's ink at least 1.5 times its ink at Large, and 1.6 ems | the same test: at Large the Accessibility Large check fails |
| TalkBack walk | font scale 1.0 | the Android baseline, set and read back before the walk, put back after | The Android 1.0 witness, on each example's screen before its walk | As Android's |
| iOS VoiceOver walk | Large | the launch argument, the app started afresh before each example | The iOS Large witness, before VoiceOver is turned on | As iOS's |
| Web VoiceOver recording | root font 16 px | none; read | `textSizeWitness` (v05_vo_walks.js), before and after each walk: computed root 16px and the description 24 high within 2 | In the web tree spec: at 32 px it fails, also with the root's reading made 16px |
| Every layer | light mode | none: each layer's default, not changed | none: the light theme is not what is measured here, and V03 measures the theme | none |

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines. Good, at 200% on 320 by 640 (opened at 100% and changed): every text drawn at 200%, none cut, none past the screen, no overflow. `bad-clamped` at 200%: every text at 130%, none cut; at 120%, every text at 120% (below the clamp it follows). `bad-fitted` at 200% (800 by 1600): its own scaler 2.0, drawn at under 110%; at 100% drawn at 100%. `bad-one-line`, `bad-fixed-height`, `bad-tile` (800 by 1600): the line whole at 100% and cut at 200%, by its line limit or (`bad-fixed-height`) clipped by its box of 20, every other text whole. Pixels at 100% and 200% (800 by 1600): the first word's ink 2.0 times as wide for the good examples, 1.3 for `bad-clamped`, 1.0 for `bad-fitted`; `bad-one-line`, `bad-fixed-height` and `bad-tile` one letter high of ink or less at 200% (the fixed height less than one), where the good counterpart, in the same test, draws two or more. Changed 100% to 200% and back while open: the good examples follow, `bad-clamped` to 130%. At 312% on 402 by 874: the good examples' texts drawn at 312%, none cut. Semantics at 100% and 200%: each part one node with its whole text. The button counts a tap at 200% (`good-material`, `bad-clamped`). FL-550 on the SDK alone: the example screen's `AppBar` title at 134% where its description is at 200%; `AppBar` 1.34, `NavigationBar` 1.3, `BottomNavigationBar` 1.0, `MaterialBanner` 1.5, `CupertinoNavigationBar` 21/17. FL-551: a tile's subtitle cut at its default and with `Text(maxLines: null)`, whole with `Text(maxLines: 10)` |
| L3 web | At 16 px and 32 px: each example's parts one element each, in order, with their whole text, the button a button with its name. The examples marked for "end of group" are those whose last element is inside a `role="group"`. Pixels, Chromium at 2: each text's tallest ink run at 32 px over 16 px, 1.84 or more for the good examples, 1.2 to 1.4 for `bad-clamped`, 1.15 or less for `bad-fitted`; `good-material`'s detail and `good-cupertino`'s tile wrapping at 32 px; `bad-one-line`'s detail one run at 32 px, drawn at the larger size; `bad-fixed-height`'s one run, clipped below a whole line, its box 20 high; `bad-tile`'s two runs where `good-cupertino`'s has three or more. Opened at 32 px: `good-material`'s detail drawn as when changed to it, and `bad-clamped`'s smaller. The button counts a click at 32 px. 200% zoom as the page sees it: every example's every text 1.8 times as many pixels high, in as many lines as at 100%. The witness tests. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V03's cases on V05's screens), and the committed transcript judged again from its rows |
| L3 Android | Every test from the baseline (`withBaseline`). The tree: each example's parts in order at 1.0, each part's name at 1.0 and 2.0. Pixels, opened at 1.0 and changed to 2.0 (witnessed): each text's tallest ink run grows by at least 0.92 times what the platform's own converter gives its font size at 2.0 (`platformScale`: `TypedValue.applyDimension` for `sp` in a configuration of font scale 2.0): `good-material`'s title (16) and detail (14), `good-cupertino`'s tile (title 17), `good-rich` (22); the detail and the tile's subtitle wrap; `bad-clamped`'s title and detail 1.2 to 1.4; `bad-fitted` 1.15 or less; `bad-one-line`'s detail one run where `good-material`'s, in the same test, has two or more; `bad-fixed-height`'s one run under 0.9 of a whole line, its node 20 dp; `bad-tile` two runs where `good-cupertino`'s has three or more. The button counts at 2.0. Run at the emulator's size and at 320 by 640 at 160 dpi with the animation scales at 0 |
| L3 iOS | Every test starts the app at a size by the launch argument (no device setting changed). The tree: each part's identifier and label at Large and Accessibility Large. Pixels, at Large and Accessibility Large (each witnessed): each good example's text grows by at least 0.92 times what UIKit scales body text by between the two (`UIFontMetrics`, in the test's own process); the detail and the tile's subtitle wrap; at Accessibility XXXL the same against UIKit's scale there; `bad-clamped` 1.2 to 1.4; `bad-fitted` 1.15 or less; `bad-one-line` one run where `good-material`'s has two or more; `bad-fixed-height` clipped, its frame 20 points; `bad-tile` two runs where `good-cupertino`'s has three or more. The button counts at Accessibility Large |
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

The runs on this branch (2026-12-04):

- **Android** (`android_runs.sh.txt`): V05's 13 tests at the emulator's
  size and at 320 by 640 at 160 dpi with the animation scales 0: 12 passed
  and `talkBackWalk` skipped (it runs under `tool/talkback.py`), both runs.
  At font scale 2.0 the good examples' texts' tallest ink runs grew by 1.6
  to 1.9 times their height at 1.0 at the native size, 1.5 to 1.8 at 320
  by 640 (Android's curve, and fewer pixels), `bad-clamped`'s by 1.25 to
  1.34, `bad-fitted`'s by 1.00 to 1.02.
- **iOS** (`tool/evidence.py V05 --only ios`): 24 tests, 0 failures. At
  Accessibility Large (UIKit's body scale 1.94) the good examples grew by
  1.9 to 1.95, `bad-clamped` by 1.30 to 1.31, `bad-fitted` by 1.02;
  `bad-fixed-height`'s detail was 34 pixels of ink where a line is 76.
- **TalkBack** (`tool/evidence.py V05 --only talkback`): the first walk
  was wrong on the two tiles: their rows predicted the title and the
  subtitle as two utterances, and TalkBack read one, "Parcel delivered
  Left with the neighbour at number 12." (the label's line break, which
  the log splits at). The rows were rewritten from what was heard, the
  mutation tests given "the tile read as two utterances", and the failed
  transcript kept (`talkback-round1-fail.md.txt`). The second walk: right,
  every row, on its first walk.
- **VoiceOver on iOS**: every example right on its first walk, both runs;
  each bad example read as its good counterpart.
- **The widget tests**: 53, all pass. **The web tree**: 66 pass; the one
  failure is the committed web VoiceOver transcript, not recorded yet (the
  principal records it).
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
  (FL-550); `PageScaffold` is shared, and nothing is changed here.
- **V08 Large content viewer**: iOS shows a bar item's text enlarged on a
  long press where a bar does not grow; Flutter has no API for it
  ([FL-025](../flutter-limitations.md#fl-025)), and FL-550 cites it.

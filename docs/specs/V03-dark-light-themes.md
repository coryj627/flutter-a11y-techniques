# Spec: V03 Dark and light themes

Status: Draft 1 (2026-11-28), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

The app follows the system's light or dark appearance, also when it
changes while the app runs, and its text and pictures keep their contrast
in both. The contrast of Flutter's own widgets at the theme's defaults, in
light and dark and in every state, is V01's, which measured it and is
cited, not repeated; how the appearance reaches the app is V12's; a request
for more contrast is V02 (section 8 says what is handed on).

## 1. Rule

The app shows the system's appearance, light or dark, and changes with it
while it runs. Every text keeps 4.5:1 and every picture needed to
understand the content 3:1 against what is behind it, in both appearances,
before and after a change. No part of the screen stays in one appearance,
or is drawn half in each.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Every good example is Flutter's own widgets through their documented
parameters; none is a custom solution (section 5). Every colour cited was
measured from rendered pixels: the widget tests' layer tree, Chromium's
screenshots, the Android emulator's, and the iOS simulator's (section 6),
with the device's own appearance setting.

- **Android, applies.** Night mode set with `cmd uimode night`, before the
  example opened and while it was open: the app followed both ways (probe
  and tree tests).
- **iOS, applies.** The simulator's appearance, set with
  `XCUIDevice.appearance`, before the example opened and while it was
  open: the app followed both ways, once the simulator drew dark mode at
  all. When this build began it did not: the setting read back dark and
  the app stayed light, and so did the Settings app with `xcrun simctl ui
  appearance dark`; V01's notes record the same symptom from about 05:07
  that morning, and V12's probe the same ("neither tool changed the
  appearance"); whether V12's was this state was not measured. A shutdown
  and boot of the simulator, under the device lock, brought dark mode back
  (section 7). So the iOS tests check the page's colour before they
  measure, and fail, measuring nothing, if the page does not show the
  mode.
- **Web, applies.** The browser's `prefers-color-scheme`, set with
  Playwright's `emulateMedia`, before the page loaded and while it was
  open: the app followed both ways, in Chromium (tree tests) and WebKit
  (probe). Before the app's first frame the page is the browser's white in
  dark mode for about 0.2 to 0.6 s (FL-531, section 7); no text or
  picture is shown then, so no criterion of this technique applies to it.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum) | Every example has text, drawn on the page or on a section of its own |
| [1.4.11 Non-text Contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast) | Two examples have a picture that is the only thing to show a file was uploaded |

How each applies, as written, with its exceptions:

- **1.4.3.** 4.5:1, or 3:1 for large scale text (18 point, or 14 point
  bold; [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
  gives about 24 and 18.5 CSS pixels). No text here is large: the largest
  is the Cupertino tile's title, 17 logical pixels. No text is in an
  inactive component, incidental, or a logotype. The criterion has no
  exception for a mode: a text that fails in dark mode fails, whether or
  not it passes in light. A failure is claimed for the mode it is measured
  in.
- **1.4.11.** 3:1 for "parts of graphics required to understand the
  content" against adjacent colours
  ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  The upload picture is the only thing on the screen that says the file
  next to it was uploaded: the text "report.pdf" does not. Its text
  alternative ("Uploaded") does not change that the picture is what a
  sighted user reads. No example has a control whose boundary is needed to
  identify it: the boundaries of Material's controls at the theme's
  defaults, light and dark, were measured in the probe (section 7) and in
  every state by V01.
- **Neither criterion requires a dark mode**, nor that an app follow the
  system's appearance. So `bad-forced-light`, whose section stays light in
  dark mode with all its text over 4.5:1, fails no criterion: it is
  not a shown failure of a success criterion; shown because the section ignores the user's appearance (R1 of the sources, section 4; the principal's
  decision, section 5).

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The app follows the system's appearance setting, light or dark, with a theme for each, and shows a change of the setting | [Android View: Dark Theme](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/DarkTheme.md) ("Support both dark and light themes", following "the 'Dark theme' setting"), [Android Compose: Dark and Light Themes](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/app/src/main/java/com/cvshealth/accessibility/apps/composeaccessibilitytechniques/ui/dark_and_light_themes/DarkAndLightThemes.kt) (the theme "conditional on the system dark theme setting"; its instructions: toggle the setting, "Return to this app and note the color changes"), [`MaterialApp.themeMode`](https://api.flutter.dev/flutter/material/MaterialApp/themeMode.html) |
| R2 | Text has 4.5:1 in both appearances | [iOS: Dark Mode](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DarkMode.md) ("sufficient contrast in both light and dark mode"), Android View: Dark Theme ("Be sure both Light theme and Dark theme colors provide sufficient contrast"), Understanding 1.4.3 |
| R3 | Colours come from the theme of each appearance, not fixed in the code | Android View: Dark Theme (theme colours for the Light theme and, in `values-night`, for the Dark theme), Android Compose (a colour scheme for each), iOS: Dark Mode ("adjust the colors to meet contrast requirements for both modes") |
| R4 | A system colour that has a light and a dark value is resolved for the appearance it is drawn in | iOS: Dark Mode (colours chosen by the colour scheme), [`CupertinoDynamicColor`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor-class.html) ("When used to configure a non-Cupertino widget … a CupertinoDynamicColor may need to be manually resolved"), [`resolveFrom`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor/resolveFrom.html) |
| R5 | A picture needed to understand the content has 3:1 in both appearances | iOS: Dark Mode ("text and non-text content"), Understanding 1.4.11 |
| R6 | A part of the screen with a theme of its own keeps the appearance, and every widget in it, Material or Cupertino, is drawn for it | R1 and R2 for the part; [`Theme`](https://api.flutter.dev/flutter/material/Theme-class.html) (a `Theme` gives its Cupertino descendants the `CupertinoTheme` above it, which "can be overridden by wrapping the desired subtree with a `CupertinoTheme`") |

The iOS reference's example switches colours on `colorScheme`
(`@Environment(\.colorScheme)`); its Flutter counterpart is the theme's
brightness, which every widget below reads (`Theme.of`,
`MediaQuery.platformBrightnessOf`). Its advice on the accent colour ("an
`AccentColor` with sufficient contrast for light and dark") is R2 and R3
for the theme's primary colour, which V01 measured (6.12:1 and 10.90:1 on
the page). The Android Compose reference has no document for this entry;
its screen's text is cited.

Flutter references for the mechanisms used:

- [`MaterialApp.theme`](https://api.flutter.dev/flutter/material/MaterialApp/theme.html), [`darkTheme`](https://api.flutter.dev/flutter/material/MaterialApp/darkTheme.html) and [`themeMode`](https://api.flutter.dev/flutter/material/MaterialApp/themeMode.html), the app's (lib/app/app.dart): `ThemeData(colorSchemeSeed: Colors.indigo)`, light and dark, `themeMode` at its default, `ThemeMode.system`. Read in the source (`material/app.dart`, `_themeBuilder`): the dark theme is used when `themeMode` is dark, or system and `MediaQuery.platformBrightnessOf` is dark; the change is animated by an `AnimatedTheme` over `themeAnimationDuration`, 200 ms by default.
- [`ColorScheme.onSurface`](https://api.flutter.dev/flutter/material/ColorScheme/onSurface.html) and [`onSurfaceVariant`](https://api.flutter.dev/flutter/material/ColorScheme/onSurfaceVariant.html); `TextTheme.bodyMedium`
- [`CupertinoListTile`](https://api.flutter.dev/flutter/cupertino/CupertinoListTile-class.html); [`CupertinoColors.label`](https://api.flutter.dev/flutter/cupertino/CupertinoColors/label-constant.html) with [`CupertinoDynamicColor.resolveFrom`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor/resolveFrom.html), which resolves by `CupertinoTheme.maybeBrightnessOf` (read in the source, `cupertino/colors.dart`)
- [`Image.color`](https://api.flutter.dev/flutter/widgets/Image/color.html) and [`colorBlendMode`](https://api.flutter.dev/flutter/widgets/Image/colorBlendMode.html), `BlendMode.srcIn`
- [`Theme`](https://api.flutter.dev/flutter/material/Theme-class.html), [`Theme.brightnessOf`](https://api.flutter.dev/flutter/material/Theme/brightnessOf.html), [`ThemeData.brightness`](https://api.flutter.dev/flutter/material/ThemeData/brightness.html), [`ThemeData.cupertinoOverrideTheme`](https://api.flutter.dev/flutter/material/ThemeData/cupertinoOverrideTheme.html), [`MaterialBasedCupertinoThemeData`](https://api.flutter.dev/flutter/material/MaterialBasedCupertinoThemeData-class.html)

The full set in the pinned framework for this subject (source read):
`MaterialApp`'s and `CupertinoApp`'s `theme`, `darkTheme`,
`highContrastTheme` and `highContrastDarkTheme` (Material), `themeMode`,
`themeAnimationDuration`, `themeAnimationCurve`, `themeAnimationStyle`;
`MediaQueryData.platformBrightness` with `MediaQuery.platformBrightnessOf`;
`PlatformDispatcher.platformBrightness` with `onPlatformBrightnessChanged`
and `WidgetsBindingObserver.didChangePlatformBrightness`; `ThemeData`'s
`brightness`, `colorScheme` (`ColorScheme.fromSeed(brightness:)`,
`ColorScheme.brightness`), `cupertinoOverrideTheme`, `copyWith`;
`Theme.of`, `Theme.brightnessOf`, `Theme.maybeBrightnessOf`;
`CupertinoThemeData.brightness` (null follows `MediaQuery`),
`CupertinoTheme.brightnessOf`, `MaterialBasedCupertinoThemeData`;
`CupertinoDynamicColor` (`resolve`, `resolveFrom`, `maybeResolve`, its
light, dark, high-contrast and elevated values) and
`CupertinoUserInterfaceLevel`; `IconTheme` (a `Theme` gives its
`ThemeData.iconTheme`; `ImageIcon` and `Icon` take their colour from it);
`Image.color` and `colorBlendMode`; `SystemUiOverlayStyle`, which
`MaterialApp` sets for the status bar by the theme's brightness. The
high-contrast themes and the high-contrast colours are V02's.

Radix comparison bar: none; the bar is the platform's own appearance
setting, which every layer sets by the platform's own means.

### Material, Cupertino, and the widgets layer

Material: `good-material`, `good-section-theme`, and their bad
counterparts. Cupertino: `good-cupertino` and `bad-unresolved`, in the
app's `MaterialApp`, whose `Theme` gives Cupertino widgets a Cupertino
theme from the Material one. The widgets layer: `good-tinted-image` and
`bad-image` (`Image`). A `CupertinoApp` is not built: the catalog app is
one `MaterialApp`; read in the source, `CupertinoApp` resolves its theme's
brightness from `MediaQuery` in the same way.

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | Two lines, "Your files are backed up." and "Last backup: today" | `Text` at the text theme's default (`onSurface`) and in `ColorScheme.onSurfaceVariant`, under the app's `MaterialApp(theme:, darkTheme:)` | R1, R2, R3 |
| `good-cupertino` | Cupertino | A `CupertinoListTile` "Wi-Fi" and a line "Connected to Home." | `CupertinoListTile`, which resolves its own colours; `CupertinoColors.label.resolveFrom(context)` for the line | R1, R2, R4 |
| `good-tinted-image` | Widgets layer | The upload picture, named "Uploaded", beside "report.pdf" | `Image.memory(color: colorScheme.onSurface, colorBlendMode: BlendMode.srcIn)` | R1, R3, R5 |
| `good-section-theme` | Material | A section with a teal colour scheme of its own: "Teal section" and a `CupertinoListTile` "Wi-Fi" | `Theme(data: ThemeData(colorSchemeSeed: Colors.teal, brightness: Theme.brightnessOf(context)))` round a `Material` | R1, R2, R6 |

No good example is a custom solution: each uses a framework widget at its
defaults or with its own documented parameters, and nothing is built. The
register's rows are in
[custom-solutions.md](../custom-solutions.md#v03-dark-and-light-themes).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-hard-coded` | `good-material`'s lines, the first in `Colors.black87`: in dark mode it is black on the dark page, 1.11:1 | R2, R3 | 1.4.3, all platforms, dark mode |
| `bad-unresolved` | `good-cupertino` with the line's `CupertinoColors.label` given to a `TextStyle` unresolved: a `Text` draws it in its light value, black, in both modes: 1.13:1 in dark mode | R2, R4 | 1.4.3, all platforms, dark mode |
| `bad-image` | The upload picture as drawn, black on transparency: 1.13:1 on the dark page | R5 | 1.4.11, all platforms, dark mode |
| `bad-forced-light` | `good-section-theme`'s section with its theme built with no brightness, which is light: in dark mode it stays light, its text 16.31:1 on it | R1, R6 | none: not a shown failure of a success criterion; shown because the section ignores the user's appearance |
| `bad-half-theme` | `bad-forced-light`'s section with `good-section-theme`'s Cupertino tile: in dark mode the tile is drawn for dark mode, its title white on the light section, 1.05:1 ([FL-530](../flutter-limitations.md#fl-530)) | R2, R6 | 1.4.3, all platforms, dark mode |

`bad-half-theme` has `bad-forced-light`'s section, which stays light; its
own defect is the tile, whose text the section's brightness does not reach
(FL-530): were the section's brightness given to the tile, it would be
black on the light section, readable. Its fix is `good-section-theme`,
which keeps the app's brightness for the section, and with it the tile's.

### Decisions

The principal's, in review on 2026-12-03 (the owner may overrule):

1. **No interactive control in an example.** Accepted. The boundaries of
   Material's controls at the theme's defaults, light and dark, opened in
   each and changed while the app ran, are in the probe (fixtures m1 to
   m6, section 7); their every state, in light and dark, is V01's.
2. **`bad-forced-light` stays**: not a shown failure of a success criterion; shown because the section ignores the user's appearance. **`bad-half-theme` stays**
   with its one defect, the tile, whose text the section's brightness does
   not reach (FL-530).
3. **FL-531 and the launch screens** touch shared files (`web/index.html`,
   the platform launch screens): no change now; listed in section 8 as a
   question for the owner.
4. **The iOS dark skip** is accepted for now, with its stated reason. If
   V01 finds a way to set dark mode that works on CI's iOS 26.5, V03
   adopts it and drops the skip. Refined the same day, after V01's Codex
   review: a skip keyed on the iOS version or on the app's page alone
   would hide an app that forces light, and the simulator's fault is not
   tied to a version (it happened here on 27.0 and on 27.2, each time until
   the simulator was shut down and booted). So the dark half is skipped
   only when an independent witness of the system's own appearance, the
   Settings app's page in a screenshot, shows the system drawn light
   though its appearance reads back dark; the system drawn dark with the
   app's page light, a page that is neither page colour, and a system
   screen that is neither of its colours, all fail; the skip's message
   names the colours read (`darkDecision`, tested on made-up readings).
5. **A trailing "end of group" in a web VoiceOver walk** is recorded, not
   judged. S17's sixth web recording read it in Chromium after the last
   expected stop of two walks of five, at the page's own bounds, not on an
   element; every example screen's content column (`PageScaffold`,
   `lib/app/screens.dart`) is one element with `role="group"`, so
   VoiceOver may announce leaving it at the end of any example. The walk
   judge (`groupEnd`, then `judgeWalk`, in `web_tests/vo/v03_vo_walks.js`)
   and the transcript judge accept the expected list followed by exactly
   one final stop whose phrase is exactly "end of group", only on the
   examples marked for it (`GROUP_END_EXAMPLES`: all nine, because the web
   tree spec measures, light and dark, that each example's last element
   has a `role="group"` ancestor and asserts the marked set is the
   measured set). With that stop the end witness must read, back, the last
   expected stop at exactly its recorded position and, forward, "end of
   group". Still wrong: any other phrase there, "end of group" twice, mid
   walk, or with the last expected stop missing, on an unmarked example,
   help text in its place, a lost read after it, and a witness at another
   position or with another phrase. **What the row no longer proves:**
   whether VoiceOver announces leaving the group at the end of a screen;
   a walk with it and one without both pass.

### Not built

- **A control whose boundary identifies it** (a checkbox, a field, a
  switch). The boundaries of Material's controls at the theme's defaults
  were measured in light and dark, opened in each and on a change while
  the app ran, in the probe on every platform (section 7, fixtures m1 to
  m6), and in every state, focused, hovered and pressed, in light and dark,
  by V01. An example with one would repeat V01's measures of the same
  widgets in the same theme, which found some of them under the threshold
  in a state of their own, not in an appearance: a Material button's or
  list tile's text held by a mouse on the web (FL-515), an
  `OutlinedButton`'s text focused, hovered and held at once in light mode
  (FL-518), and a `CupertinoSwitch` at its defaults in light mode (FL-516).
  None of V03's examples has those widgets; V03's own text and picture
  are measured at rest, in each appearance and on a change. A hard-coded boundary colour fails as
  `bad-hard-coded` does, by the same mechanism.
- **An app forced to one appearance** (`themeMode: ThemeMode.light`):
  the catalog's `MaterialApp` is shared by every technique, so an example
  cannot change it; `bad-forced-light` forces a section, by the mechanism
  an app would use for its whole theme (a `ThemeData` with no brightness).
- **A colour read once from the platform's brightness** (probe a5): it
  keeps the colour it chose, and after a live change to dark it was
  1.11:1 on every platform measured. V12's `bad-read-once` is the
  read-once mechanism; here it is a probe finding only.
- **A forced Cupertino theme** (`CupertinoTheme(data:
  CupertinoThemeData(brightness: Brightness.light))`, probe c6): in dark
  mode the Cupertino tile's title stays black on the dark Material page,
  1.13:1. Measured in the probe only, as a second form of a section's
  theme that half applies; `bad-half-theme` is the one built.
- **A `CupertinoApp`**: see section 4.
- **The page before the app's first frame**, on the web (FL-531): it is
  the shared `web/index.html`, not an example.

## 6. Assertions by layer

### The measures

Every layer implements the same measures, in its own test file (Dart,
JavaScript, Kotlin, Swift), on its own screenshots: the widget tests' layer
tree at a device pixel ratio of 3, Chromium at a device scale factor of 3,
the Android emulator at its own density (2.625, and 1.0 at CI's size), and
the iOS simulator at 3, drawn into sRGB. Contrast is WCAG's
relative-luminance ratio, checked on known pairs (21, 4.54, 3.03, 1).

1. **Text** (V01's text measure, copied). The text's box, in screenshot
   pixels. For each column, the pixels 6 above and 6 below the box are the
   colours round the text there. A pixel in the box that differs from both
   by more than 12 in some channel is a text pixel. The text's colour is
   the commonest text pixel, exactly; on the web, the commonest colour of
   the text's solid parts only (below). The contrast is the lowest, over
   every column that has a pixel of exactly that colour, of the text colour
   against either colour round it there. More than 20 text pixels are
   required.
2. **Picture.** The picture's rectangle. The colour round it is the pixel
   6 to the left of it at its vertical middle. A pixel of the rectangle
   that differs from that by more than 12 in some channel is a picture
   pixel; the picture's colour is the commonest, exactly (on the web, of
   its solid parts only); its contrast is against the colour round it.
   More than 20 picture pixels are required.
3. **The page and a section.** The page's colour is read beside the
   "Example" heading at the screen's left edge (the widget tests: 2 logical
   pixels in; the web: the screenshot's bottom right corner; Android: the
   commonest colour of the 8 dp at the left edge level with the heading;
   iOS: 2 points in). A section's colour is read inside its padding: 2
   logical pixels inside its top left corner (widget tests), or 4 above its
   text and 2 right of the text's left edge (the devices and the web).

What these measures leave out, and what each gives up:

- The text measure ignores text pixels within 12 of a colour round the
  text: the faintest anti-aliasing. It cannot see a text whose colour is
  within 12 of its background. `bad-half-theme`'s white title on its
  light section (#FFFFFF on #F4FBF8, 11 apart in the red channel) is one,
  so for that title, and only there, the threshold is 2 (`over`), on every
  layer, in both modes; the widget tests' FL-530 cases that fail use 2 as
  well. At 2, pixels of the faintest anti-aliasing count as text, which
  can only lower the commonest-colour count, not change the colour, on
  these renderings (the logs give, for each text, how many of its pixels
  were exactly the text colour).
- **On the web, a colour only from solid parts.** CI's web job runs on
  Linux, whose font rendering differs from the Mac's, and the shades of a
  letter's anti-aliased edges with it. So the web measures take a text's,
  and the picture's, colour from its solid parts only: the commonest
  colour among the pixels that begin a 2 by 2 block of one colour, every
  pixel of it text (`solidColour`, with a made-up regression where an edge
  shade is as common as the stroke's colour and met first); more than 10
  such pixels are required, and a text with none is not measured, which
  fails. What it gives up: a text or picture with no solid part, drawn
  thinner than two pixels, is not measured; none here is (every web log
  gives, for each, how many of its solid pixels were its colour). The
  threshold and the colours asserted are then on a solid area's colour on
  both renderers; the run on Linux was not made here (section 7). The
  widget tests, Android and iOS keep V01's commonest text pixel.
- It takes the commonest text pixel as the text's colour, and skips
  columns with no pixel of exactly that colour (the anti-aliased edges of
  letters); a background that changes under those columns only is not
  seen. It takes the background 6 pixels above and below the box; the logs
  give the colour each text was measured against, and the section tests
  check it is the section's.
- The picture measure takes the colour round the picture from one pixel,
  6 to its left; the picture sits on the page or on nothing else, so that
  pixel is the page (the tests' logs give it). It counts the picture's
  pixels; it does not find its shape.
- A Cupertino tile's title has no box of its own on the web, Android and
  iOS (it is merged into the tile's node): its box is what is drawn in the
  tile, less 2 logical pixels at each side (the web: inkBox, V01's, joined
  shapes; Android: V01's pieces, which must be one; iOS: V01's inkBox, the
  smallest rectangle of what differs from the area's commonest colour,
  grown by 2 pixels), with the threshold of the measure it feeds.
- A state is measured once it has stopped changing: the widget tests
  settle the frame (`pumpAndSettle`); the web takes two screenshots 250 ms
  apart that must agree in every pixel; Android two 300 ms apart that must
  agree within 12 in every channel over the example's part of the screen;
  iOS two 400 ms apart that differ by more than 2 in no pixel of the
  example's region. The theme's change is animated for 200 ms.
- Each mode is set and shown set by a witness other than the pixels
  measured: the platform's own setting read back (the media query, `cmd
  uimode night`, `XCUIDevice.appearance`) and the page's colour, and
  undone and shown undone.
- Colours the widget tests compare exactly are compared within 2 in each
  channel on Android and iOS.
- **No read outside a screenshot.** A screenshot's pixels are one flat
  array, row by row, so a box past the right edge would read the next
  row's pixels (the first Codex review of pull request 225: a picture box
  (55, 12) to (70, 18) on a 60 by 40 screenshot passed at 21:1 from
  unrelated pixels, and a text box wholly past the right edge passed). On
  every layer the pixel accessor throws for a coordinate outside the
  screenshot, and every measure checks its whole rectangle, the rows round
  a text and the pixel round a picture included, before it reads anything
  (`requireInside`); a region is no longer cut to the screenshot. Each
  layer's own test reads past every edge and across the row boundary, and
  each fails (the widget tests, the web tree spec,
  `noMeasureReadsOutsideTheScreenshot` on Android,
  `testNoMeasureReadsOutsideTheScreenshot` on iOS).

### By layer

Every pixel test runs each example in four ways: opened in light mode,
opened in dark mode, opened in light and turned dark while it is open, and
turned back to light. A mode turned while the example is open is waited
for on the page's colour, then on the screen settling.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines. Every example at 200% text on 320 by 640: no overflow, no text at its line limit, none taller than its box, none past the screen. Each example's nodes after the "Example" heading, in order, in light and in dark: one node each with its identifier and its text, the picture an image and nothing else, no node a button or with a tap. Pixels, in the four ways: `good-material` both lines 4.5:1 or more; `bad-hard-coded` the first line under 4.5:1 and over 1:1 in dark, 4.5:1 or more in light, its colour `Colors.black87` laid over the page in both, the second line 4.5:1 or more in both; `good-cupertino` the tile's title and the line 4.5:1 or more; `bad-unresolved` the line black, under 4.5:1 in dark, 4.5:1 or more in light, the tile 4.5:1 or more in both; `good-tinted-image` the picture 3:1 or more, the file name 4.5:1 or more; `bad-image` the picture black, under 3:1 in dark, 3:1 or more in light; `good-section-theme` the section dark only in dark mode, its text and tile 4.5:1 or more on it; `bad-forced-light` the section light in both, its text 4.5:1 or more on it; `bad-half-theme` the section light in both, the tile's title white and under 4.5:1 on it in dark, 4.5:1 or more in light, its text 4.5:1 or more. FL-530 on its own in the app's themes: a dark `Theme` in light mode, with and without `cupertinoOverrideTheme`, and a light `Theme` in dark mode: the Material theme is the section's and the tile's Cupertino brightness the outer one, its title under 4.5:1; with a `CupertinoTheme(data: MaterialBasedCupertinoThemeData(materialTheme:))` round the tile, the tile's brightness is the section's and its title 4.5:1 or more |
| L3 web | Each example's parts in light and dark: one element each, in order, a text with its words (Chromium's role generic), the picture an image named "Uploaded"; an image only where there is a picture, and Back the only button. The same pixel assertions as L1, in the four ways, on Chromium screenshots at a scale factor of 3, by `prefers-color-scheme` (read, set, the media query and the page's colour checked; put back and checked after every test). The measures on made-up pictures (the threshold of 2, the solid colour, the picture measure). No expected VoiceOver stop holds "/". The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (S16's and V12's cases, and the "end of group" cases of decision 5); each example's last element inside a `role="group"` element, light and dark, the measured set equal to `GROUP_END_EXAMPLES`; and the committed transcript re-judged from its rows (section 7) |
| L3 Android | Each example's nodes in light and dark: their identifiers in order, each name, the class (`android.view.View`, the picture `android.widget.ImageView`), none clickable. The same pixel assertions as L1, in the four ways, on `UiAutomation.takeScreenshot` (each bitmap recycled once its pixels are copied), by `cmd uimode night` from the test's shell (read first, each change asserted to have taken, put back and asserted, whatever happens). TalkBack walked in light mode, set and put back. Run at the emulator's own size, and at 320 by 640 at 160 dpi with the three animation scales at 0 as CI's runner sets them |
| L3 iOS | Each example's elements after the heading in light and dark: type (static text, the picture an image), label and identifier, and nothing else. The same pixel assertions as L1, in the four ways, on `XCUIScreen` screenshots in sRGB, by `XCUIDevice.appearance` (read in setUp, each change read back and shown on the page, put back and checked at the test's end and in tearDown). Dark is measured only once the page shows it: if it does not, the Settings app is opened and its page read, the witness of the system's own appearance (#F2F2F7 light, #000000 dark); drawn light, the test skips its dark half, after what it measured in light, its reason naming the colours read; drawn dark with the app's page light, or either colour neither of its two, it fails (`expectDark`, `darkDecision`, decision 4, with its own test on made-up readings). On CI's iOS 26.5 simulator the dark appearance did not take for V01's tests, so there the dark and turned-dark readings may not be made, and the spec says so (section 7) |
| L4 TalkBack | Each part of each example in turn, light mode (night mode set no and read back, and each example's page witnessed drawn light, `showing(false)`, before TalkBack moves over it; put back and read back after), every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`); mutation tests in `tool/test_talkback.py` (`V03WholeUtterances`), which also judges the committed transcript walk by walk (S17's reading after its first Codex review): exactly one "Result: PASS", the last walk right on its own with every row, every earlier walk incomplete on its own, no row taken from another walk, with regressions (three incomplete walks each missing another row, a failed result with right rows, a wrong walk then a right one, no result line) |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, checked (V03VoiceOverState, V12's copied); light mode, set and read back, each example's page witnessed drawn light (#FBF8FF) before it is walked, and put back and checked however the walks end; every utterance from the top of the screen to its end (V03Walk, S16's walk copied): the screen's own title, description and defect, then exactly the example's stops; made-up walks for the judge and the collector |
| L4 VoiceOver web | S12's walk and judge as the S08 to S12 judge update has them on main (pull request 222: S16's walk with the positions row, the "/" escape, the help message in both wordings and as the end witness's move back; `web_tests/vo/v03_vo_walks.js`), inside V12's state fixture (`web_tests/vo/v03_vo_state.js`); before each example's walks the page's colour scheme set light and read back, and the page as drawn witnessed light, its colour near the viewport's corner #FBF8FF, not dark's #121318, and afterwards the scheme it had put back and read back (`inLightMode`, `web_tests/vo/v03_vo_appearance.js`, tested in the tree spec on doubles, an app drawn dark failing before any walk, and on the real page); every stop judged, but for one trailing "end of group" with its witness on the examples whose last element the tree spec shows inside a group (decision 5: recorded, not judged); the transcript re-judged by the tree spec from its rows, and its one result line required to be a pass of all 18 browser and example pairs (`resultProblems`: a recording whose walks completed and whose VoiceOver cleanup failed is written "Result: FAIL" by the tool and fails) |

A colour is drawn, not spoken: the screen-reader layers record that each
bad example reads as its good counterpart. They are walked in light mode;
the trees (L3) are checked to be the same in both modes.

### Every state a test claims, its witness, and its negative control

After the first Codex review of pull request 225, every state a V03 test
or recording says it was in is shown by a witness other than what the
test measures, and every witness has a test in which it fails when the
state is not there.

| Layer | State claimed | Set by | Witness | Negative control |
| --- | --- | --- | --- | --- |
| L1 widget | Light or dark, opened | `platformBrightnessTestValue` | The page's colour in the capture, #FBF8FF or #121318 within 2 (`_expectPage`), and the app theme's brightness | "the page witness fails for the mode the page is not drawn in": light fails as dark and dark as light |
| L1 widget | Turned dark while open, and back | The same value changed while it runs | The page's colour before the change and after it | The same test: the change turns which mode the witness holds for |
| L1 widget | Light or dark, for the guidelines and the semantics | `platformBrightnessTestValue` | The app theme's brightness, asserted equal to the mode (not what is checked) | Each test runs in both modes, and each asserts its own brightness, so one would fail in the other |
| L1 widget | A section's brightness | The section's `ThemeData` | The section's own colour, 2 logical pixels inside it | `good-section-theme` is dark in dark mode where `bad-forced-light` stays light: each fails the other's assertion |
| L3 web | Light or dark, opened, turned, back | `page.emulateMedia({ colorScheme })` | The media query read back, and the page's colour in the screenshot (`steadyIn`), waited for | The real-page test: each mode reads its own page colour and not the other's, by the pixel tests' witness and by the VoiceOver walk's |
| L3 web | The tree in both modes | The same | The same (`openIn`) | The same |
| L3 Android | Light or dark, opened, turned, back | `cmd uimode night` from the test's shell | Night mode read back, and the page's luminance in the screenshot (`showing`), waited for | `theLightWitnessFailsOnAPageDrawnDark`: with night mode on, `showing(false)` fails |
| L3 iOS | Light or dark, opened, turned, back | `XCUIDevice.appearance` | The appearance read back, and the page's colour in the screenshot (`expectPage`); not dark, the Settings app's page as the system's own witness (`darkDecision`) | `testTheLightWitnessFailsOnAPageDrawnDark`; `testTheDarkDecisionOnMadeUpReadings` (an app light on a system drawn dark fails) |
| L4 TalkBack | Light | Night mode no, read back | `showing(false)` on each example before it is walked | `theLightWitnessFailsOnAPageDrawnDark` |
| L4 VoiceOver iOS | Light | `XCUIDevice.appearance` light, read back | `expectPage(.light)` on each example before it is walked | `testTheLightWitnessFailsOnAPageDrawnDark` |
| L4 VoiceOver web | Light | `page.emulateMedia({ colorScheme: 'light' })` | The media query read back, and the page's colour near the viewport's corner (`inLightMode`) | The tree spec's doubles: a page drawn dark under a light scheme, a scheme that does not take, a page drawn white, each fails before any walk; the real page read in both modes |
| L3, L4 | The device put back | Each test's own restore | The setting read back after (night mode, the appearance, the colour scheme, VoiceOver's state); the Android runs' size, density and animation scales compared before and after | The VoiceOver state fixtures' doubles (a failed restore fails); `inLightMode`'s doubles (a scheme not put back fails) |
| All | Every pixel read inside its screenshot | The measures | The accessor and `requireInside` throw | Each layer's test reading past every edge and across the row boundary |
| All | Focus | Not claimed | No example has a control (decision 1) | None needed |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/v03](../evidence/probes/v03/README.md), with its fixtures,
its raw output, and the analyser.

- **The app follows the system's appearance, opened in it and when it
  changes while the app runs.** The probe's line, read at every step,
  gave the platform's, the Material theme's and the Cupertino theme's
  brightness as the system's in light and in dark, opened afresh in each,
  and on a change while the app ran, both ways: in the widget tests
  (`platformBrightnessTestValue`), in Chromium and WebKit
  (`prefers-color-scheme`), on Android (`cmd uimode night`), and on iOS (`XCUIDevice.appearance`, after the simulator was booted
  again; `ios_log.txt`). The page was #FBF8FF in light and #121318 in dark on every
  platform.
- **What follows and what does not** (probe, every fixture in light and
  dark and the live ones turned both ways; `flutter_analysis.txt`,
  `web_analysis.txt`, `android_analysis.txt`, `ios_analysis.txt`; every
  solid colour named here was the same on every platform where the
  analyser found it, as V01 found for the same theme):
  - Follow: a `Text` at the theme's default (#1B1B21, 16.30:1, and
    #E4E1E9, 14.35:1), one in `colorScheme.onSurface` (a6), one chosen by
    `MediaQuery.platformBrightnessOf` (a4); an `Icon` or `ImageIcon` in an
    `IconButton` (#46464F, 8.88:1, and #C7C5D0, 10.89:1) or alone
    (#212122, 15.30:1, and #FFFFFF, 18.55:1); the glyph tinted with
    `Image.color` (b5); a `CupertinoListTile`'s title, a text in
    `CupertinoColors.label.resolveFrom`, or in
    `CupertinoTheme.of(context).textTheme.textStyle`, and a
    `CupertinoButton` (#515B92 and #BAC3FF, the Material primary); a
    `CupertinoTheme` whose data has no brightness (c7); a section whose
    `ThemeData` has the app's brightness (n2) or is the app's
    `copyWith` (n6). Material's control boundaries: a `Checkbox`'s border
    #46464F and #C7C5D0 (8.88:1 and 10.89:1), checked #515B92 and #BAC3FF
    (6.12:1, 10.90:1); an `OutlinedButton`'s and a `TextField`'s outline
    #767680 and #90909A (4.27:1 and 5.87:1); a `Switch` off, its outline the
    same, its track #E4E1E9 (1.23:1) and #34343A (1.50:1) inside it; on,
    its track #515B92 and #BAC3FF (m1 to m6).
  - Do not follow, and fail in the other mode: `Colors.black87` (a2) and
    `Colors.white` (a3) as text, 1.11:1 in dark and 1.05:1 in light; an
    `Icon` in `Colors.black` (b2) and the black glyph as an `Image` (b3),
    1.13:1 in dark; `CupertinoColors.label` given to a `TextStyle` as it
    is (c1), black in both, 1.13:1 in dark; a `ColoredBox` in
    `CupertinoColors.systemBackground` as it is (c9), white in both; a
    colour chosen once from the platform's brightness as the screen was
    first built (a5), which kept its light-mode colour after a change to
    dark, 1.11:1, on every platform where the change was made while it ran.
  - Half apply: a `CupertinoTheme` fixed to light (c6) under the app's dark
    Material page, its tile's title black, 1.13:1; a section theme of
    another brightness than the app's (n1, n3, n4, n7), whose Cupertino tile
    is drawn for the app's brightness: white on the light section in dark
    mode, 1.05:1 (n1, n7), black on the dark section in light mode, 1.13:1
    (n3, n4, in the widget tests and Chromium; on Android and iOS the line
    reads the tile's Cupertino brightness light), with
    `cupertinoOverrideTheme` (n4) as without (FL-530). A `CupertinoTheme`
    from the section's theme round the tile (n5) draws it for the
    section's brightness: white on the dark section.
- **What reaches assistive technology does not change with the
  appearance.** In the probe, every fixture's semantics in the widget
  tests, Chromium's tree for eight fixtures, and the UI Automator tree for
  eight on Android, and XCUITest's elements for eight on iOS, were the same in light and dark: an
  `IconButton` with an icon a button named by its tooltip; with the black
  glyph as an `Image`, on Android an `android.widget.ImageView` with the
  tooltip's name, as FL-031 records for an image left in a button (on iOS
  an element of type 9, as for the others). The
  examples' trees were checked the same in both modes on every layer
  (section 6).
- **The web page before the app** (FL-531): with
  `prefers-color-scheme: dark` the document's and the body's computed
  `color-scheme` were `normal` and their backgrounds transparent, before
  the app and with it running, in Chromium and WebKit; with the app's
  script withheld the whole screenshot was #FFFFFF; on a normal load from
  the local server the page's middle was #FFFFFF for 174 to 593 ms after
  the navigation's commit in Chromium and 202 to 513 ms in WebKit, then
  #121318.
- **The iOS simulator drew no dark mode** when the build began, for any
  app: round 2 of the probe, at about 11:50, read the app's page #FBF8FF
  in every dark and turned-dark capture (`ios-round2-stopped.txt`, 35
  captures, stopped), and round 3 began with a screenshot of the Settings
  app with the appearance set dark, drawn light (`settings-dark-before`,
  `ios_log.txt`). The simulator was shut down and booted under the device
  lock at 12:12; the same screenshot then drew Settings dark
  (`settings-dark-after`), and the probe and every test since drew the
  app's dark page. The cause was not found. V12's probe, which found the
  appearance changed no app on this simulator, Flutter or native, may
  have met the same state; V01's notes record it from about 05:07 to
  06:38 that morning, ended the same way.
- **What the examples measured** (each layer's own log, in the probe
  folder: `widget_tests.txt`, `web_tests.txt`, `android_tests_native.txt`
  and `android_tests_320x640_animations_off.txt`, `ios_tests.txt`): the
  same in the four ways each is measured (opened light, opened dark,
  turned dark, turned back), so the table gives light and dark:

  | Example | What | Light | Dark |
  | --- | --- | --- | --- |
  | `good-material` | the two lines | 16.30, 8.88 | 14.35, 10.89 |
  | `bad-hard-coded` | the first line; the second | 15.30; 8.88 | **1.11**; 10.89 |
  | `good-cupertino` | the tile's title; the line | 19.97; 19.97 | 18.55; 18.55 |
  | `bad-unresolved` | the tile's title; the line | 19.97; 19.97 | 18.55; **1.13** |
  | `good-tinted-image` | the picture; the file name | 16.30; 16.30 | 14.35; 14.35 |
  | `bad-image` | the picture; the file name | 19.97; 16.30 | **1.13**; 14.35 |
  | `good-section-theme` | the section; its text; the tile's title | #F4FBF8; 16.31; 20.00 | #0E1513; 14.32; 18.50 |
  | `bad-forced-light` | the section; its text | #F4FBF8; 16.31 | **#F4FBF8**; 16.31 |
  | `bad-half-theme` | the section; its text; the tile's title | #F4FBF8; 16.31; 20.00 | #F4FBF8; 16.31; **1.05** |

  Ratios to the second decimal place, the same on every layer, at the
  emulator's own size and at 320 by 640, and the same turned dark as
  opened dark, and turned back as opened light. The widget tests log some
  of these (`widget_tests.txt`), each the same; they assert the others. The Android logs are of
  the engineer's runs of the suite with `android_runs.sh.txt` (the evidence
  run's log does not keep the test's measures); the first of them failed
  one test at each size on a lookup of the "Example" heading that missed
  while the theme changed (`android_tests_native_round1.txt`,
  `android_tests_320x640_animations_off_round1.txt`): the lookup now waits
  for it, and the runs after the change are `android_tests_native.txt` and
  `android_tests_320x640_animations_off.txt`.

- **The evidence run** (2026-11-28, `python3 tool/evidence.py V03 --only
  android,talkback,ios,voiceover-ios,web`; iOS 27.0): Android, TalkBack, iOS and iOS
  VoiceOver passed, each on its first run; the TalkBack walk and the iOS
  VoiceOver walk read every example as predicted, on their first walk
  (`docs/evidence/V03/talkback-android.md`, `voiceover-ios.md`). The web
  tree spec passed but for its re-judge of the web VoiceOver transcript,
  which had not been recorded then (it was on 2026-12-03, below). The Android suite passed at the emulator's
  own size and at 320 by 640 at 160 dpi with the animation scales at 0,
  every setting read back as before (`android_runs_round2_state.txt`;
  night mode was on when the runs began, left so by another run, and was
  put back on).
- **After the evidence run** (2026-12-03), from the reviews of other
  techniques: the web measures take a colour from solid parts only, for
  CI's Linux renderer, and the web tree spec passed with them, every
  figure as before (`web_tests_solid.txt`); it has not been run on Linux
  here (it needs Playwright's Linux image, which is not on this Mac). The
  web VoiceOver walk and judge were moved to S12's, as on main since pull
  request 222, and the transcript judge requires the result line; their
  regressions passed.
- **iOS 27.2** (2026-12-03, an iPhone 17 simulator on iOS 27.2, Xcode
  27.2; the figures above were first measured on iOS 27.0, Xcode 27.1, on
  2026-11-28). `python3 tool/evidence.py V03 --only ios,voiceover-ios`:
  iOS VoiceOver passed, every example read as on 27.0
  (`docs/evidence/V03/voiceover-ios.md`). The iOS layer failed every test
  that sets dark: the page stayed #FBF8FF. Under the device lock the
  Settings app, with the appearance set dark and read back dark, was
  drawn light (#F2F2F7); the simulator was shut down and booted, and
  Settings was then drawn dark (#000000), the appearance put back to
  light and read back (`ios_simulator_2026-12-03.txt`): the state of
  2026-11-28, on another runtime, ended the same way. The iOS layer, run
  again with the Settings witness of decision 4, passed, all 25 tests,
  no skip; its 52 logged figures are the same as on 27.0, to the second
  decimal place (`ios_tests_27.2.txt`, `ios_tests.txt`).
- **Android again** (2026-12-03, the same Android 17 emulator,
  1080 by 2424 at 420 dpi, night mode no, no settings overrides), after
  the screenshots taken in polling loops came to be recycled (section 6):
  `python3 tool/evidence.py V03 --only android,talkback` passed, the
  TalkBack walk reading every row as before on its first walk; the suite
  then passed at the emulator's own size and at 320 by 640 at 160 dpi with
  the three animation scales at 0, every logged figure the same as on
  2026-11-28, and the size, density, scales and night mode read back as
  before (`android_tests_native.txt`,
  `android_tests_320x640_animations_off.txt`,
  `android_runs_2026-12-03_state.txt`).
- **After the first Codex review of pull request 225** (2026-12-04, the
  same iPhone 17 simulator on iOS 27.2 and Android 17 emulator), with the
  pixel guards and the light witness on every speech walk (section 6), on
  the tree merged with main: `python3 tool/evidence.py V03 --only
  android,talkback,ios,voiceover-ios,web` passed every layer. Android
  passed, the guard and the light witness's regressions with it; the
  TalkBack and iOS VoiceOver walks, each example's page witnessed drawn
  light first, read every row as before
  (`docs/evidence/V03/talkback-android.md`,
  `docs/evidence/V03/voiceover-ios.md`); the web tree spec passed 103 of
  103. In that run the iOS layer skipped every dark half, 11 of 27 tests,
  none failed: the Settings witness of decision 4 saw the system drawn
  light (#F2F2F7) with the appearance set and read back dark, on a
  simulator that had been shut down and booted that morning before other
  runs used it (`ios_tests_27.2_2026-12-04_skipped.txt`); V01's evidence
  run that day skipped its dark halves the same way, and drew dark after
  a boot just before (V01's spec, section 2). The simulator
  was shut down and booted again under the device lock and the iOS layer
  run alone: all 27 tests passed, no skip, the negative control of the
  light witness failing on the page drawn dark as it must; every one of
  the earlier run's 220 logged figures is the same, the one new line being
  that control's dark page (`ios_tests_27.2_2026-12-04.txt`). The
  appearance read light and the text size large before and after.
- **The web VoiceOver recording is to be made again**: after the first
  Codex review of pull request 225 the walk sets light mode and witnesses
  the page as drawn before each example (`inLightMode`), so its spec and
  its method text changed after the recording below was made, which had
  only Playwright's default scheme, light, unchecked.
- **The web VoiceOver recording** (recorded 2026-12-03 by the principal,
  `python3 tool/voiceover_web.py V03`, macOS 27.2.1, Playwright 1.65.0,
  Guidepup 0.40.0; `docs/evidence/V03/voiceover-web.md`): "Result: PASS
  (18 passed (4.2m))", VoiceOver off afterwards. Every browser and example
  pair once, each complete on its first walk, with its start, positions,
  end and unresolved rows; no unresolved read and no help message in any
  walk. Every example read as predicted: its title, description and, for
  a bad example, its defect, the "Example" heading, then its texts, the
  picture as "Uploaded image"; each bad example as its good counterpart,
  a colour not being spoken. In Chromium three walks, `good-material`,
  `good-cupertino` and `bad-image`, ended with "end of group" at the
  page's bounds (22, 139, 1302, 859), each with its witness (back the
  last expected stop at its recorded position, forward "end of group"):
  recorded, not judged (decision 5). None in WebKit. WebKit's first start
  row (`good-material`) read the window's title and "Back button has
  keyboard focus", the others "" at Back's bounds; the start row is not
  judged. The tree spec's re-judge of the transcript passed, the spec 98
  of 98.
  - **The first recording failed for a reason outside V03** (kept as
    `docs/evidence/probes/v03/voiceover-web-round1-fail.md.txt`): "Result:
    FAIL (1 failed; 17 passed (4.2m))". Its failed walk, WebKit's
    `good-material`, read "application" and then "LogiPluginService has
    no windows", both at 0, 0, 0, 0, and the end witness failed on them:
    another application had VoiceOver's cursor, not the page; nothing of
    V03's was read. Its other 17 walks were complete. In it, Chromium's
    "end of group" ended `bad-hard-coded` and `bad-half-theme`, not the
    three of the second recording: which walks end so varies between
    recordings, as S17 found.

**Not done yet.** An example with a control whose boundary identifies it
(section 5, "Not built"); an app with a forced `themeMode`; a
`CupertinoApp`; the launch screens of the Android and iOS template, white
in both modes by their files (read in the source, not measured); the
status bar's style, which `MaterialApp` sets by the theme's brightness
(not measured); the web in real Safari, Chrome, and Firefox, and in a
browser that follows the Mac's own appearance (Playwright's colour scheme
is set by the test); a real iPhone and a real Android phone; the
high-contrast themes (V02).

## 8. What is handed on

- **V02 High contrast preference**: `MaterialApp.highContrastTheme` and
  `highContrastDarkTheme`, which `_themeBuilder` chooses with the dark
  theme by `MediaQuery.highContrastOf` (read in the source); the
  high-contrast values of `CupertinoDynamicColor`, which `resolveFrom`
  takes by `MediaQuery.maybeHighContrastOf`. A section theme of its own
  (`good-section-theme`) is not a high-contrast theme, and would hide the
  app's: whether a section should take the app's high-contrast theme is
  V02's question.
- **V12 Detecting accessibility settings** (on main since pull request
  221): its spec says dark mode on iOS was not measured, because neither
  `XCUIDevice.appearance` nor `simctl ui appearance` changed the
  simulator's appearance for any app, a native UIKit app's included
  (`docs/specs/V12-accessibility-settings.md`, section 2 and the iOS
  table). On this simulator the appearance can stop reaching every app,
  the Settings app included, until the simulator is shut down and booted
  again: V03 saw it on iOS 27.0 (2026-11-28) and on 27.2 (2026-12-03 and
  2026-12-04), each time the Settings app drawn light with the appearance
  set dark and dark after a boot (section 7). V12's "not measured" may be this state; whether
  it was was not measured. After a boot `XCUIDevice.appearance` reached
  the running app (`platformBrightness` dark and back, the probe's live
  fixtures, `ios_log.txt`), and V03's iOS tests now tell this state from an
  app that stays light by the Settings app's page (decision 4).
- **A question for the owner, on shared files** (the principal's decision
  3): `web/index.html` has no `color-scheme` and no background (FL-531);
  the Android and iOS launch screens of the template are white in dark
  mode (read in the source). A change to any of them is a change to every
  technique's app, and none is made here.
- **Wave 8, navigation**: `SystemUiOverlayStyle`, which `MaterialApp` sets
  for the status bar by the theme's brightness: not measured.

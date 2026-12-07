# Spec: V01 Colour contrast

Status: Draft 1 (2026-11-28), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

The contrast of text, and of the parts of a control that identify it and
its state, in every state, light and dark; and whether a state is shown by
colour alone. A user's request for more contrast is V02; the app's light
and dark themes as such are V03; focus indicators are
[V14](V14-focus-indicators.md), which measured them and is cited, not
repeated (section 8 says what is handed on).

## 1. Rule

Text and images of text have a contrast of at least 4.5:1 with what is
behind them (3:1 for large text). The parts of a control that are needed to
see it and its state have 3:1 against the colours next to them. A state, or
a difference between items, is never shown by colour alone. All three hold
in light and dark mode and in every state a control can be in.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Every good example is Flutter's own widgets through their documented
parameters; none is a custom solution (section 5). Every colour cited here
was measured from rendered pixels: the widget tests' layer tree, Chromium's
screenshots, the Android emulator's, and the iOS simulator's, in light and
dark mode (section 6).

- **Android, applies.** Every example measured at rest, with keyboard focus
  from a registered keyboard, and with a finger held down until two
  screenshots agree, the first at 750 ms or later, in light and dark mode
  set with `cmd uimode night`. Hover was not measured: the emulator has no
  mouse the tests can drive.
- **iOS, applies.** Every example measured at rest and with keyboard focus
  by Tab, in light and dark mode set with `XCUIDevice.appearance`. The
  figures and which runtime each was measured on:
  - light and dark, every example: the iPhone 17 simulator on iOS 27.0
    (Xcode 27.1), 2026-11-28 (`ios_tests.txt`, the iOS layer's evidence
    run before review);
  - the VoiceOver transcript: iOS 27.0 on 2026-11-28, and again on iOS
    27.2 (Xcode 27.2) on 2026-12-03, the same readings
    (`docs/evidence/V01/voiceover-ios.md` gives the runtime);
  - light and dark, every example, the reviewed suite with the second
    review's state witnesses: iOS 27.2 (Xcode 27.2), 2026-12-04, after
    the simulator was shut down and booted again (`ios_tests_27_2.txt`;
    every dark page #121318, no test skipped; the measures the same as
    the suite's run of 2026-12-03, which it replaces). Again with the
    third review's checks of every pixel read, in that day's later
    evidence run, after another shutdown and boot: 21 tests, none
    skipped, every ratio the same; and again after the fifth review, the
    same.
  Dark mode did not always take. On CI's simulator, iOS 26.5, in pull
  request 223's first CI run, and on the local simulator on iOS 27.2 on
  2026-12-03 before it was shut down and booted again,
  `XCUIDevice.appearance` read back dark and every app page stayed light
  (#FBF8FF); `simctl ui appearance dark` from the host, then a fresh
  launch, drew the app light as well (`ios_dark_probe.txt`). On
  2026-12-04 the evidence run's iOS layer skipped all 12 dark halves the
  same way, Settings drawn light (#F2F2F7), on a simulator booted that
  morning and then used by three other techniques' runs; shut down and
  booted again just before, the next run drew dark. On iOS 27.0
  it had once done the same until a reboot (section 7), as V03's engineer
  also found on iOS 27.2. So before a test's dark half the app's page is
  read, and a page that is not dark is judged by a witness outside the
  app, the Settings app's page in a screenshot (the pixel 2 points from
  the left half way down: #F2F2F7 drawn light, #000000 drawn dark, the
  witness and colours V03 uses). The dark half is
  skipped, after its light half has been measured and asserted, only when
  the appearance reads back dark and Settings is drawn light too: the
  simulator's own fault. The skip's reason gives the colours read. It
  fails if Settings is drawn dark and the app light, if Settings' drawing
  cannot be read, or if the page is neither the light nor the dark page
  colour. Where dark is drawn it is measured and asserted. On CI (iOS
  26.5) dark is expected to be skipped only if Settings is drawn light
  there as well (the decision is tested on made-up readings; the
  Settings witness has not yet run on a simulator with the fault). A held
  press and a hover could not be measured: XCUITest's press returns only
  after the finger is lifted, and has no pointer.
- **Web, applies.** Every example measured at rest, focused, hovered,
  focused and hovered, with a mouse button held 2 s and 4 s, and focused
  by Tab, hovered, and held at once, in light
  and dark mode by `prefers-color-scheme`, in Chromium. In that last
  state `good-material`'s "Send" is 4.19:1 in light mode
  ([FL-518](../flutter-limitations.md#fl-518)): the example keeps
  Flutter's defaults, and `ButtonStyle.overlayColor`, a documented
  parameter, measures 5.07:1 at half of each default (widget tests only). With the theme's
  default ink splash, a mouse button held on a Material button or list
  tile takes its text under 4.5:1, in Chromium and in WebKit
  ([FL-515](../flutter-limitations.md#fl-515)); `good-material` and
  `good-selection` are under the theme with no splash, a documented
  parameter, which keeps every text at 4.5:1 or more (section 5).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum) | Every example has text: labels, placeholders, hints, a caption, titles |
| [1.4.11 Non-text Contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast) | A field's edge, a checkbox's box and mark, a radio button's ring and dot, a button's outline |
| [1.4.1 Use of Color](https://www.w3.org/TR/WCAG22/#use-of-color) | Two examples show which of three views is chosen |

How each applies, as written, with its exceptions:

- **1.4.3.** 4.5:1, or 3:1 for large scale text, at least 18 point or 14
  point bold, which [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
  gives as about 24 and 18.5 CSS pixels. No text in the examples is large:
  the largest is the caption, 16 logical pixels. The criterion applies to
  placeholder text (the Understanding document says so) and to text shown
  on hover or focus. Its exceptions: text in an inactive component (no
  example has one; a disabled control's text, measured in the probe at
  2.34:1 to 3.84:1, is excepted), incidental text, and logotypes (none
  here). The caption is not incidental: it names the picture. A pressed
  state is not excepted; it is measured as any other (section 5,
  Decisions). [F83](https://www.w3.org/WAI/WCAG22/Techniques/failures/F83)
  is the failure of text over a background image without enough contrast,
  which `bad-caption` is.
- **1.4.11.** 3:1 for the "visual information required to identify user
  interface components and states" against adjacent colours
  ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  A text field's edge is required when it is what shows where the field
  is: the Understanding document's failing example is a light grey input
  border. A button with text needs no boundary; its outline is measured
  but no verdict rests on it. The criterion does not compare a control's
  states with each other, and does not apply to inactive components. Its
  exception for appearance "determined by the user agent and not modified
  by the author" does not cover Flutter's widgets, on the reasoning of
  [V14's spec](V14-focus-indicators.md), section 3: Flutter draws them as
  part of the app, on every platform. Where the least contrasting part of
  a gradient decides, the lowest figure is used.
- **1.4.1.** Colour must not be "the only visual means" of showing a state
  or telling items apart. [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
  counts a difference of lightness of 3:1 or more between the colours as a
  means besides hue. So `bad-colour-only` fails it: its chosen title
  differs from the others by hue and by 2.66:1 (light) or 1.32:1 (dark),
  and by nothing else that is drawn. `good-selection` passes: a radio
  button's dot is a shape. That the state reaches the screen reader in
  both (section 7) does not change the verdict: the criterion is about
  what is seen.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Text 4.5:1 against its background, 3:1 if large (18 point, or 14 point bold) | [iOS SwiftUI: Contrast](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Contrast.md), Understanding 1.4.3 |
| R2 | Borders, icons, and controls 3:1 against adjacent colours; a text field's border meets it | iOS SwiftUI: Contrast (`.textFieldStyle(.roundedBorder)`), Understanding 1.4.11 |
| R3 | Semantic colours that adapt to light and dark mode rather than fixed ones, and checked in both | iOS SwiftUI: Contrast (`.primary`, `.secondary`; "Color.black or Color.white" do not adapt) |
| R4 | Placeholder text meets R1 | Understanding 1.4.3 |
| R5 | Text over a picture keeps R1 wherever the picture is under it | [F83](https://www.w3.org/WAI/WCAG22/Techniques/failures/F83), Understanding 1.4.11 ("choose the least contrasting area") |
| R6 | A state is shown by more than colour, or by a lightness difference of 3:1 | Understanding 1.4.1 |
| R7 | Every state of a control keeps R1 and R2: focused, hovered, pressed, selected | Understanding 1.4.3 (text on hover or focus), Understanding 1.4.11 ("must not lose contrast with the adjacent colors") |

The iOS reference document says that `.secondary` meets 4.5:1 "in most
configurations". Its Flutter counterpart, `CupertinoColors.secondaryLabel`,
was measured at 3.38:1 on this app's light page
([FL-517](../flutter-limitations.md#fl-517)). The reference does not cover
placeholders, disabled controls, states, or colour alone; R4 to R7 come
from the Understanding documents. The reference repositories have no
Android document for this entry.

Flutter references for the mechanisms used:

- [`ColorScheme.fromSeed`](https://api.flutter.dev/flutter/material/ColorScheme/ColorScheme.fromSeed.html), through `ThemeData(colorSchemeSeed:)`, and its roles; [`ColorScheme.outlineVariant`](https://api.flutter.dev/flutter/material/ColorScheme/outlineVariant.html), "for decorative elements"
- [`InputDecoration.floatingLabelBehavior`](https://api.flutter.dev/flutter/material/InputDecoration/floatingLabelBehavior.html), `hintMaxLines`
- [`CupertinoTextField.placeholderStyle`](https://api.flutter.dev/flutter/cupertino/CupertinoTextField/placeholderStyle.html) and [`decoration`](https://api.flutter.dev/flutter/cupertino/CupertinoTextField/decoration.html), with [`CupertinoDynamicColor`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor/highContrastColor.html) colours
- `CupertinoButton.pressedOpacity`
- [`ThemeData.splashFactory`](https://api.flutter.dev/flutter/material/ThemeData/splashFactory.html) and [`NoSplash.splashFactory`](https://api.flutter.dev/flutter/material/NoSplash/splashFactory-constant.html)
- [`GridTileBar.backgroundColor`](https://api.flutter.dev/flutter/material/GridTileBar/backgroundColor.html)
- [`RadioListTile`](https://api.flutter.dev/flutter/material/RadioListTile-class.html) in a `RadioGroup`; [`ListTile.selected`](https://api.flutter.dev/flutter/material/ListTile/selected.html)

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A line of body text, an outlined field "Email" with its hint "Required" shown at rest, a checkbox "Send me updates", and a button "Send", at the theme's colours | `TextField(decoration: InputDecoration(border: OutlineInputBorder(), floatingLabelBehavior: always, hintMaxLines: 2))`, `CheckboxListTile`, `OutlinedButton`; colours from the app's `colorSchemeSeed`; under `Theme(data: ….copyWith(splashFactory: NoSplash.splashFactory))` (FL-515) | R1 to R4, R7 |
| `good-cupertino` | Cupertino | A field "Email", with a label above it, its placeholder "Required" and its edge in a stronger grey, and a filled button "Send" | `CupertinoTextField(placeholderStyle:, decoration:)` with `systemGrey`'s high-contrast colours, #6C6C70 and #AEAEB2, as one `CupertinoDynamicColor`; `CupertinoButton.filled(pressedOpacity: 0.9)` | R1 to R4, R7 |
| `good-caption` | Material | A picture, pale at the left and dark at the right, with the caption "Harbour" on a bar | `GridTile` with `GridTileBar(backgroundColor: Colors.black54)` | R1, R5 |
| `good-selection` | Material | A choice of view, Day, Week, or Month, Week chosen | `RadioListTile`s in a `RadioGroup`: the chosen radio button has a dot; under the theme with no splash, as `good-material` | R6, R7 |

The `OutlinedButton` in `good-material` is not a `FilledButton` because a
`FilledButton`'s text is under 4.5:1 with focus and a hover in light mode
([FL-253](../flutter-limitations.md#fl-253)). The hint is shown at rest so
that every layer can measure it without focusing the field (on Android,
focusing a field can bring up the soft keyboard over the example), and
`hintMaxLines: 2` lets it wrap at 200% text rather than be cut.

No good example is a custom solution: each is a framework widget at its
defaults or with its own documented parameters, and nothing is built. The
register's rows, with what each fills, are in
[custom-solutions.md](../custom-solutions.md#v01-colour-contrast).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-cupertino-placeholder` | `good-cupertino`'s field with the default placeholder colour, `CupertinoColors.placeholderText`: #C5C5C7 on white, 1.72:1; #464649 on black, 2.23:1 ([FL-510](../flutter-limitations.md#fl-510)) | R4 | 1.4.3, all platforms, light and dark |
| `bad-caption` | `good-caption` with the bar at its default, no background: the caption #E6E0E9 lies on the pale part of the picture, 1.33:1 to 1.35:1 ([FL-512](../flutter-limitations.md#fl-512)) | R5 | 1.4.3, all platforms, light and dark |
| `bad-colour-only` | The same choice as three `ListTile`s with `selected`: the chosen title is `primary` and the others `onSurface`, 2.66:1 apart in light mode and 1.32:1 in dark, and nothing else is drawn ([FL-513](../flutter-limitations.md#fl-513)) | R6 | 1.4.1, all platforms, light and dark |
| `bad-faint-edge` | An outlined field whose edge is `outlineVariant`, the scheme's role for decorative lines: 1.62:1 against the page in light mode, 1.99:1 in dark. With focus its edge turns `primary`, 6.12:1 and 10.90:1 | R2 | 1.4.11, all platforms, light and dark |

### Decisions

The principal's, made in review on 2026-11-28 (the owner may overrule):

1. **A held press is held to 1.4.3**, as every state is: the label is
   still text the user reads while pressing.
2. **FL-515: the documented parameter, not a limitation.** With the
   theme's default ink splash, a mouse button held on `good-material`'s
   button and tile and on `good-selection`'s tiles took their texts to
   4.19:1 ("Send", light) and 4.25:1 (the tile titles, dark) in Chromium
   and WebKit, at 2 s and 4 s. Measured in probe round 3, each layer
   turned off in turn: the splash, drawn over the pressed highlight and
   the hover tint, is what takes them under (FL-515 gives every figure).
   `ThemeData.splashFactory: NoSplash.splashFactory` round the two
   examples (`WithoutSplash`) keeps them at 4.79:1 and more ("Send",
   light) and 7.07:1 and more (the titles, dark) in both browsers; the
   press is still shown by its highlight. The web is therefore applies,
   and FL-515 stays as the default's gap with that workaround.
3. **`pressedOpacity: 0.9` in `good-cupertino` stays.** It is
   `CupertinoButton`'s documented parameter, and the value is the
   example's own choice: there is no source for it, and any value whose
   measured pressed ratio is 4.5:1 or more would serve. At 0.9 the text is
   5.14:1 (light) and 6.66:1 (dark) while pressed in the widget tests, and
   5.13:1 and 6.65:1 on the web with a mouse button held 2 s and 4 s
   (`web_pressed_without_splash.txt`), and 5.13:1 and 6.65:1 on Android
   with a finger held until steady (`android_tests_native.txt`); 0.85 sits on the threshold, 4.54:1 in light mode
   (computed from the colours, not measured). The default, 0.4, is 1.88:1
   and 2.42:1 ([FL-514](../flutter-limitations.md#fl-514)), measured in
   the widget tests only: the default's press is not measured on a
   device.
4. **`good-cupertino`'s greys stay**, the example's choice among
   `CupertinoColors`' documented colours: `systemGrey`'s high-contrast
   colours, #6C6C70 and #AEAEB2. Measured on every layer: the placeholder
   5.23:1 on the field's white and 9.50:1 on its black; the edge 4.97:1
   against the page and 5.23:1 against the field in light mode, 8.39:1 and
   9.50:1 in dark. `secondaryLabel` and its high-contrast colour do not
   reach 4.5:1 in light mode (3.38:1 and 4.10:1 to 4.16:1 on the page;
   [FL-517](../flutter-limitations.md#fl-517)).
5. **C02's `good-toggle-buttons`** is not V01's to change: it is handed on
   as a question for the owner (section 8).
6. **The web VoiceOver walk's text fields** (after the first recording
   failed on them): the expected lists stay as they were where both
   browsers and both directions agreed; the three fields with a hint or
   placeholder are judged by a pattern, a same-position re-read of one is
   logged and not a second stop, and the end witness on a marked field may
   read "" or the field's other form at its exact position (section 6
   says what this no longer proves and what it still does). The sentence
   that the Material hint is not spoken holds for TalkBack and VoiceOver
   on iOS and not for the web (section 7, FL-142).
7. **"end of group" after the last expected stop** (the principal,
   2026-12-03, after S17's sixth web recording, for every technique's
   example screens): VoiceOver's announcement as its cursor leaves the
   screen's content group is its own, and varied between recordings, so
   one final "end of group" after the whole expected list is recorded and
   not judged, on the examples whose last element is inside a group on the
   web, all eight by the tree spec's measure; with its own end witness, and
   no leniency elsewhere (section 6 says what the row no longer proves).

### Not built

- A bad example of body text in a weak colour (`Colors.grey`, 2.55:1 on
  the light page; `outline` as text, 4.27:1): the defect is the author's
  colour, and `bad-cupertino-placeholder` and `bad-caption` show 1.4.3
  failing already. The probe's figures for every role as text are in
  section 7.
- `CupertinoSwitch` and `CupertinoListTile` with their defaults
  ([FL-516](../flutter-limitations.md#fl-516),
  [FL-517](../flutter-limitations.md#fl-517)): measured in the probe,
  not built, to keep to one defect a bad example and to what the examples
  can show on every layer.
- A widgets-layer example: the widgets layer has no controls of its own
  with colours to measure; its `Text` takes its colour from the
  `DefaultTextStyle` the Material or Cupertino theme gives it.
- Focus indicators: [V14](V14-focus-indicators.md).

## 6. Assertions by layer

### The measures

Every layer implements the same three measures, in its own test file
(Dart, JavaScript, Kotlin, Swift), on its own screenshots: the widget
tests' layer tree at a device pixel ratio of 3, Chromium at a device scale
factor of 3, the Android emulator at its own density (2.625, and 1.0 at
CI's size), and the iOS simulator at 3, drawn into sRGB. Contrast is WCAG's
relative-luminance ratio, checked on known pairs (21, 4.54, 3.03, 1).

1. **Text.** The text's paragraph box, in screenshot pixels. For each
   column, the pixels 6 above and 6 below the box are the colours round the
   text there. A pixel in the box that differs from both by more than 12 in
   some channel is a text pixel. The text's colour is the commonest text
   pixel, exactly. The contrast is the lowest, over every column that has
   a pixel of exactly that colour, of the text colour against either colour
   round it there. More than 20 text pixels are required.
2. **Edge.** From a pixel outside a control, a straight walk into it: the
   edge is the pixel on the way that contrasts most with the first; it is
   taken against the first (outside) and the last (inside). On the devices
   and the web, the first pixel must be the page's colour, or the test
   fails.
3. **Marks.** The pixels of an area that are 3:1 or more against a colour:
   a checkbox's mark on its fill, a radio button's dot on the page.

Every pixel read, on every layer, is checked against the screenshot: a
coordinate off it is a failure, never a colour. Every region read or
compared (a text's box with its rows 6 above and below, an edge walk, a
marks area, a search for ink, a checkbox's inside, two screenshots
compared for a state) must be whole pixels, not empty, and wholly on the
screenshot, and two screenshots compared must be the same size; otherwise
the test fails. Nothing is clipped to what is on the screenshot. Before
the third review's finding, a flat read past the right edge gave the next
row's pixel, one past the bottom gave black on the web, and a comparison
clipped to nothing counted nothing changed: a text box wholly off the
web's screenshot measured 4.54:1, and a region off it would have witnessed
"unchanged" or "undone". Each layer has negative controls on a made-up
screenshot past each of its four edges, for the text measure, the edge
walk, the marks measure, the search for ink, and the state comparisons:
the widget tests' group "pixel reads off the capture", the web's test
"beyond each of the four edges every pixel read and every region throws,
and none is clipped", Android's `pixelReadsOffTheScreenshotThrow`, and
iOS's `testPixelReadsOffTheScreenshotFail`. Swift records the failure
(`XCTFail`) and returns a reading that passes no claim (an edge of 1:1, -1
pixels changed or marked, no box, no fill); the others throw.

What these measures leave out, and what each gives up:

- The text measure ignores text pixels within 12 of a colour round the
  text: the faintest anti-aliasing. It cannot see a text whose colour is
  within 12 of its background (no example's is).
- It takes the commonest text pixel as the text's colour. On a device the
  letters' strokes have cores of that exact colour; a text drawn so thin or
  so blended that no colour is commonest among its pixels would be
  measured by its anti-aliasing, which lowers the ratio, so leans to
  failing. The logs give, for each text, how many of its pixels were
  exactly the text colour.
- It skips columns with no pixel of exactly the text colour: the
  anti-aliased edges of letters. A background that changes under those
  columns only is not seen.
- It takes the background 6 pixels above and below the box. A shape that
  lies there is taken as the background; each layer's logs give the colour
  each text was taken against, and none is another shape's.
- On the web, Android, and iOS, a text that has no element of its own (a
  field's label and hint, a tile's title, a button's text, which are
  merged into the control's node) has its box found from the pixels at
  rest: the pixels of a search area that differ from its commonest colour
  by more than 12. On Android and iOS the box is grown by 2 pixels; on the
  web it is not (its rows 6 above and below are outside the letters either
  way). The search areas are each layer's, from the control's rectangle
  and the probe's geometry (the layers' file headers name them). The box
  is kept for the other states, after checking the control did not move.
- A state is measured once it has stopped moving: the widget tests settle
  the frame (`pumpAndSettle`), and capture a held press twice, a finger
  at 300 ms and 400 ms and a mouse at 2.1 s and 2.25 s, the two required
  to agree in every pixel of the control and its text's measured rows;
  the web takes two screenshots 250 ms apart that agree in every pixel of
  what is measured, a held press at 2 s and at 4 s; Android holds a press until two screenshots agree, the first
  at 750 ms or later (earlier ones are logged, not judged), and settles
  other states to within a caret's area; iOS settles to within 0.5% of the
  region, and measures a focused field's texts in two screenshots 600 ms
  apart that must agree, as its caret blinks. Each state is set and shown
  set by a witness other than the pixels measured (a focus flag, the tree,
  on the web Flutter's mouse cursor with the element hit-tested at the
  mouse and the hover's own pixels, an empty field for a hint, the browser's `:active` for a mouse
  button held on the web, the page's colour for the mode, the system's
  own configuration for the mode on Android and the Settings app's
  drawing on iOS, pixels changed elsewhere than the text and removed by
  the release; in the widget tests a hover by a hit test where the app
  received the mouse, reaching the control's `MouseRegion`, and a text
  field's press, which draws nothing, by its focus after the lift), and
  undone and shown undone. A press must be told from a completed click:
  the widget tests, the web, and Android each have regressions in which a
  click, a press beside the control, a capture mid-fade, or a release not
  yet finished is not taken for the state.
- Colours: the widget tests, the web, and iOS compare colours exactly;
  Android within 2 in each channel.
- The edge measure walks one line, at the control's vertical middle. A
  faint stretch of edge elsewhere is not seen; a mark on the line (a
  letter) would be taken as the edge, which leans to passing, so each
  walk is placed where no text lies.
- The marks measure counts pixels; it does not find a shape. The dot is
  told from the ring by area: the middle of the radio button only.

### Every state the tests claim, its witness, and its negative control

A state's witness is something other than the pixels measured; its
negative control is a regression, on real or made-up input, in which the
state is absent and the witness fails. Swept on 2026-12-03, after the
second Codex review, and again on 2026-12-04, after the third, asking of
each witness what else would satisfy it; "none" is stated where there is
none, with why. The second sweep found, besides the pixels read off a
screenshot (the measures, above): on iOS, a checkbox's inside read off the
screenshot gave "no fill", which the unchecked box's witness takes for
unchecked; it now fails. On Android, the hint's witness took a node
flagged as showing its hint for an empty field even while it held text;
Flutter's bridge puts the field's value in the node's text and never sets
that flag, so only an empty text is taken now.

| Layer | State | Witness | Negative control |
| --- | --- | --- | --- |
| L1 widget | Light | The page exactly #FBF8FF at 2 logical pixels from the left, half way down (`_drawnIn`), in every pixel test, guideline test, and limitation fixture | The app following a dark platform, asked for light, fails |
| L1 widget | Dark | The page exactly #121318, the same places | An app forced to `ThemeMode.light` with the platform dark fails, though its texts still pass 4.5:1 |
| L1 widget | At rest | No focused semantics node, no mouse connected (`_atRest`); the checkbox unchecked by the tree | Focus on the field fails; a connected mouse fails |
| L1 widget | Focused | The tree's focus flag, false before the Tab and true after | The flag false before each Tab; a press beside the field leaves it unfocused |
| L1 widget | Hovered | A hit test where the app received the mouse reaches the control's `MouseRegion` (`_over`), and 200 or more pixels outside the text changed (`_drawn`), but on `good-cupertino`, which draws no hover and must be unchanged | A hover beside each of four controls: `_over` false, `_drawn` fails |
| L1 widget | Focused and hovered | The focus flag and `_over`, and `_drawn` but on the focused field, which draws none | As focused and as hovered |
| L1 widget | Pressed by a finger | Two captures at 300 and 400 ms that agree (`_steady`), and `_drawn` against the capture before; a field: unfocused while held, focused after the lift | A press beside each of four controls; captures mid-fade; a tap in place of the press (two buttons, the checkbox, which ends checked, the field, focused before the lift) |
| L1 widget | Held 2.1 s by a mouse | As a finger press, captures at 2.1 and 2.25 s | A mouse button held beside each of four controls. None for a mouse click or a mouse capture mid-fade: those regressions use a finger through the same helpers |
| L1 widget | Focused by Tab, hovered, and held 2.1 s by a mouse (every good example's controls; FL-518) | The focus flag set by Tab and still set while held, the highlight mode `traditional`, `_over`, the hover's `_drawn` against the focused capture (not on the focused field, nor `good-cupertino`'s button, which draw none), `_steady`, the pointer held on the control at both captures (`_heldOn`), and the press's `_drawn` against the focused-and-hovered capture (a focused field draws none: `_undone` against it instead, so `_heldOn` is its press's witness); let go off the control and the mouse back on it, every pixel as in the focused-and-hovered capture, still focused; then the mouse off and focus taken off, as before | On both Send buttons, after a held press passes: focus and hover with no button for the same time fail `_drawn`; an early release (down and up at once) fails `_drawn`; on Material's Send, which draws its hover, the return compared with the focused capture fails `_undone`. On the focused Material field: no button, and an early release, pass every other witness and fail `_heldOn` |
| L1 widget | A pointer held on the control (every held press, finger or mouse, and FL-514's and FL-518's fixtures) | `_heldOn`: at both captures, a pointer the app received a down event for, with no up or cancel since, whose down was delivered (a hit test at its position as it arrived) to the control's render object or one inside it | A press beside each of four controls fails it; no button, and an early release, on the focused field |
| L1 widget | Focused by Tab, then pressed by a finger (`good-material`'s tile and button) | The focus flag kept while held, the highlight mode `touch`; the press's `_drawn` against the capture just after the lift, still focused (against the focused capture nothing changes: the hidden focus highlight and the press are the same tint on Send) | As pressed by a finger |
| L1 widget | Undone | Every pixel of the control as before (`_undone`), `_over` false, the checkbox unchecked by the tree | A release captured mid-fade; a tap leaves the checkbox checked |
| L1 widget | Checked | The tree unchecked then checked across the tap, before the capture; the square three quarters or more one colour unlike unchecked, the colour the edge measure takes for the fill (`_filled`) | A missed tap: still unchecked by the tree, `_filled` at 61% |
| L1 widget | A choice moved by a tap (`good-selection`, `bad-colour-only`) | The tree, Week only before and Day only after, before the capture | A missed tap under Month: the flags unchanged, the dot still in Week, Day's colour still not Week's |
| L1 widget | Placeholder or hint shown | The field empty, nothing hiding the text (`_placeholderShown`) | Text in the field fails, in all three examples |
| L1 widget | 200% text | Each paragraph's `textScaler.scale(10)` is 20 | At 100% it fails |
| L1 widget | Pressed, FL-514's fixture | `_steady` and `_drawn` | None on the fixture itself; the regressions run on `good-cupertino`'s `CupertinoButton.filled`, the same widget with `pressedOpacity: 0.9` |
| Web | Light | The media query matches, and the page is drawn #FBF8FF; again on restore | An app forced dark under a light browser fails by its page colour |
| Web | Dark | The media query matches, and the page is drawn #121318 | An app forced light under a dark browser fails by its page colour |
| Web | At rest | No control focused or under the mouse, no cursor, nothing `:active` (`atRest`); in the state tests, the control's pixels as at rest | A focused field fails; the mouse on Send fails |
| Web | Hint or placeholder shown | The input's value empty, before and at each capture | Text typed in fails; deleted, it passes again |
| Web | Focused | `document.activeElement` inside the control, before and at the capture | Focus on another control, or on Back, fails |
| Web | Day focused (by Up, which chooses it) | The focus witness, and Day checked in the tree after Week was | Week focused with no Up fails |
| Web | Hovered | Flutter's cursor, the element hit-tested at the mouse being the control's own, and 1% or more of its pixels outside its texts changed (the Material field, the tiles, the Material button) | The mouse on another control with the same cursor fails by the element, and by the pixels alone where the control draws a hover |
| Web | Focused and hovered | As hovered, the pixels against the focused capture (tiles, Material button); the focused Material field and the Cupertino field and button draw no hover, so the element under the mouse is their only control-specific witness | Focus on the target and the mouse on another control fails by the element |
| Web | Pressed (held 2 s and 4 s) | Focus, the cursor, `:active` on the control, and its pixels against the focused-and-hovered baseline once let go (buttons and tiles); a field draws nothing, so `:active` alone | A completed click; with `:active` off, a click fails by pixels; a press the mouse left and came back to |
| Web | Focused by Tab, hovered, and pressed (held 2 s and 4 s; every good example's controls; FL-518) | Focus by Tab (Day by Up from Week), then as focused and hovered, captured: the capture the press begins from; then as pressed, `:active` on the control at both captures (fields included), its pixels against the baseline once let go; and the baseline, the mouse back on the control, every pixel as in that capture | On Material's Send, after the state passes: focus and hover with no button put down fails by `:active`, and by the pixels with `:active` off; an early release (a click) the same; the return compared with the focused capture without the mouse fails. On the focused Material field, which draws nothing for a press: no button and an early release fail by `:active`, and pass with it off, so it is its only witness |
| Web | A capture of a field with no text cursor drawn | The first screenshot if it has no cursor in the field (`caretFree`); else the time Flutter draws its frames at (the time `requestAnimationFrame` hands it, wrapped by an init script before the page loads) held and moved on 150 ms at a time, the app's frames waiting between steps, one frame and one screenshot after each step, until one has no cursor, for at most 20 steps (3 s of the frames' time) and 20 s; the page's timers are untouched; one with the cursor drawn is never taken, and nothing in it is left unmeasured. Cupertino's cursor fades and is wholly off for 237 ms a second, which slow frames on CI's runner skipped every second (run 47520068298; `docs/evidence/probes/v01/web_caret.txt`); 150 ms steps of the frames' time cannot skip it. Playwright's `page.clock` did the same but made a screenshot under SwiftShader take 26 s | The Material field's edge, a line as tall as a cursor that never goes, fails when its steps or time run out; on made-up pictures, a contrast defect (1.96:1) under the cursor and one beside it each fail the text measure on the capture the witness returns, while the same measure on the screenshots with the cursor drawn over it would pass and the witness never returns them, failing with only those; a defect beside the cursor drawn only with focus differs from the capture at rest |
| Web | Checked | The tree unchecked before and checked after; the box's inside the page's colour before and one other colour after, the measured fill | A missed click fails by the tree, and by the inside with the tree witness off |
| Web | A choice moved by a click | The tree (or `aria-current` for `bad-colour-only`) before and after; the rings' middles or the titles redrawn, Month's unchanged | A missed click fails by the tree, and by the pixels with the tree witness off |
| Web | Undone | Focus back to Back, the tree as at first, the control's pixels as at rest | None of its own: an undo that failed would fail the next control's check as at rest |
| Android | Light | The night setting reads back no, the system's configuration notnight, the page #FBF8FF within 2 | Made up: the system light but the page dark; another light colour; night when light was asked; the setting yes or auto; the system unread |
| Android | Dark | The setting yes, the configuration night, the page #121318 within 2 | Made up: forced light (the system dark, the page light); the system not dark; the setting not taken; unread; #000000; 3 off |
| Android | At rest | No node focused (`stopOf`) | Made up: a focused field |
| Android | Focused | The node's focused flag; the `uinput` keyboard absent before and removed after | Made up: no node, and two nodes focused |
| Android | Pressed (buttons, tiles) | Two agreeing captures, each with more than 100 dp² outside the text differing from rest and from after the lift | Made up: a completed tap, a missed press, still changing, only the second capture drawn, not removed by the lift, only in the text rows, one capture |
| Android | Pressed (field) | Two captures as at rest but a caret, its focused edge after the lift, lifted under 500 ms, then the tree's focus flag | Made up: a tap completed before the captures, a second capture after it, a tap that drew nothing |
| Android | Press undone (buttons) | The control back to its pixels at rest | Within the press witness's "not removed by the lift"; no regression of its own |
| Android | Checked | The tree unchecked then checked before the capture; the box's inside one colour, not the page's, the edge walk's fill | Made up: a no-op tap; already checked; an unchecked box that passes the fill and mark measures fails |
| Android | A choice moved (tap, press, arrow key) | The tree's change before the capture (`transitionVerdict`); the dot in the chosen ring only; `bad-colour-only`'s colour moved | Made up: a no-op input, a wrong choice, the dot left in Week, dots in two rings, a faint dot, both titles the chosen colour |
| Android | Placeholder or hint shown | The field empty in the tree: the node's text empty (Flutter puts the value there and never sets "showing hint text", so that flag is not taken) | Made up: a field holding text, flagged as showing its hint or not |
| iOS | Light | The appearance reads back light; the page #FBF8FF within 2, before every measure | Made up: a dark page and another colour fail |
| iOS | Dark | The appearance reads back dark; the page #121318 within 2; a light page judged by the Settings app's page (`V01DarkHalf.decide`) | Made up: a forced-light page fails; the system dark and the app light fails. By design, on a simulator that reads back dark and draws everything light, a forced-light app is skipped, not failed, with the colours in the reason |
| iOS | Field focused | `hasKeyboardFocus` | Real: false at rest before the Tabs, and after the next Tab |
| iOS | A control focused by Tab | More than 1000 pixels of its frame changed outside its texts, and none in other controls' frames | Real: Send's witness with focus elsewhere, Day's and Month's with focus on Week; made up: five failing cases |
| iOS | Focus gone | The frame as at rest | Made up: focus still drawn, one pixel still drawn |
| iOS | Checked | The value "0" then "1" before the capture; the interior one colour at three spots the mark does not cross, the edge walk's fill | Real: a no-op tap on the heading leaves "0" and no fill; made up: an unchecked box passes the edge and marks measures and fails the fill; spots off the screenshot are a failure, not "no fill" |
| iOS | A choice moved by a tap | `isSelected`: Week alone before, Day alone after | Real: a no-op tap on the heading leaves Week alone |
| iOS | Placeholder or hint shown | The field's value empty at rest | Made up: "a", "Required", and none fail |
| All | Every pixel read and every region read or compared on the screenshot | Each coordinate checked; each region whole pixels, not empty, wholly on the screenshot, and two screenshots compared the same size; nothing clipped | Made up, on each layer: a text box, an edge walk, a marks area, a search for ink, and a state comparison past each of the four edges, wholly off, and empty, each failing. Each control takes only the bounds checks' own failure: on iOS an expected failure matching only the off-shot message, with the value returned asserted outside it; in Kotlin and Dart not the array's own index error; in JS the checks' messages. With the horizontal checks removed (a read past the right edge giving the next row's pixel), the controls fail, run on the web, in the widget tests, and on iOS |
| All | Hovered, and focused, hovered, and held, on Android and iOS; pressed on iOS; error; disabled | None: not claimed (no pointer the tests can drive on Android and iOS; XCUITest cannot hold a press; no example has an error or a disabled control) | None |

On 2026-12-04 every witness and negative control above ran on the
devices, and all passed. The iOS Settings witness also met a faulty
simulator: in the evidence run's first iOS layer the appearance read
back dark, Settings was drawn #F2F2F7 and the app #FBF8FF, and all 12
dark halves were skipped with that reason. After the simulator was shut
down and booted again, the next run measured every dark half.

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines; at 200% text on 320 by 640, no overflow and no text cut short, for every example. Names and roles: the fields (the Cupertino field's name is "Email" and its placeholder, `Email\nRequired`), the checkbox, the button, the caption as one node, `good-selection`'s three radio buttons in a group with Week checked and a tap on Day checking Day, `bad-colour-only`'s three buttons with Week selected and a tap selecting Day. Pixels, light and dark, each test, the guideline tests and the limitation fixtures first finding the page exactly #FBF8FF or #121318 as asked, with nothing focused and no mouse connected (an app forced to `ThemeMode.light` with the platform dark is not taken for dark, a regression): every text of `good-material` 4.5:1 or more at rest, focused, hovered, focused and hovered, pressed by a finger (captured at 300 ms and 400 ms, the two agreeing) and held 2.1 s by a mouse (captured again at 2.25 s); focused by Tab, then pressed by a finger (the focus highlight hidden by touch mode); and focused by Tab, hovered, and held by a mouse at once, on every good example's controls, let go back to the focused-and-hovered capture in every pixel, every text 4.5:1 or more but `good-material`'s "Send" in light mode, asserted under 4.5:1 (FL-518), with the checkbox's outline, the button's outline, and the radio rings 3:1 or more in the same capture; each hover and press witnessed by pixels of the control outside its text that differ from the capture before the input (a field's press by its focus after the lift; a focused field's hover by the mouse over its hover region), and shown undone: the pointer moved off before it is lifted, the control back in every pixel, the checkbox not checked; its field's edge, checkbox, and outline 3:1 or more; checked, the tap shown checking it by the tree before the capture, and the square three quarters or more one colour other than unchecked, the colour the edge measure takes for the fill; the fill 3:1 against the page and the mark 3:1 on the fill (a tap that misses fails both witnesses, though the edge and marks measures alone pass it). `good-cupertino`: label, placeholder, and "Send" 4.5:1 or more, the edge 3:1 against the page and the field; "Send" focused, hovered, and pressed 4.5:1 or more. `good-caption` 4.5:1 or more over the whole picture. `good-selection`: titles 4.5:1, rings 3:1, a dot in Week's radio only, moving to Day with a tap shown in the tree first; a tap that misses leaves Week chosen, by the tree and the dots. Each bad example's defect, under its threshold and over 1:1, with its positive control (`bad-faint-edge` with focus 3:1 or more; `bad-caption`'s colour 4.5:1 or more against the picture's dark end; `bad-colour-only`'s colour moving with a tap shown in the tree first, and not with a tap that misses; nothing else drawn on its tiles). FL-511, FL-514, and FL-518 (with the defaults, and with `ButtonStyle.overlayColor` at half of each default, 4.5:1 or more), each widget on its own, light and dark |
| L3 web | Role, name, and state of every control by Chromium's accessibility tree; the Cupertino field named "Email Required"; `good-selection` a radio group with Week checked, a click checking Day; `bad-colour-only` three buttons with no selected, pressed, or checked state (Flutter writes `aria-current` on the chosen one). The same pixel assertions on Chromium screenshots at a scale factor of 3, light and dark by `prefers-color-scheme` (the page colour and the media query checked first, light put back after), states by Tab, mouse hover (witnessed by Flutter's mouse cursor, by the element the page hit-tests at the mouse's position being the control's own, and, where the control draws a hover, by a hundredth or more of its pixels outside its texts changed from the capture without the mouse; the mouse on another control with the same cursor fails), both, a mouse button held 2 s and 4 s, and focus by Tab, hover, and a held button at once (let go, the control drawn in every pixel as in the focused-and-hovered capture taken before the press; `good-material`'s "Send" in light mode asserted under 4.5:1, FL-518; focus and hover alone, an early release, and a return to the focused capture fail), each capture witnessed by focus, Flutter's cursor, the browser's `:active` on the control, and, on a button or tile, a tenth or more of its pixels outside its texts changed from the same control focused and hovered once the button is let go and the mouse moved back on (a text field draws nothing for a press, so there `:active` alone tells a held press from a click); the two readings required to agree, every text 4.5:1 or more; a completed click, and a press the mouse left and came back to, in place of the held press fail (regressions); each state undone (focus back to Back, the mouse moved off before it is let go, so no click) and shown undone. The VoiceOver judge regressions and the transcript re-judge (section 7) |
| L3 Android | Class, name, and checked or selected state of every control; a tap moving each choice. The same pixel assertions on `UiAutomation.takeScreenshot`, light and dark by `cmd uimode night` (each change and the put-back made with the app closed and the home app then idle, the put-back guarded so that a close that fails or is interrupted, or a read of the mode that fails, still puts the mode back, keeps the test's own failure, and fails rather than skips after an assumption, tested by interrupting the close and by failing the read; asserted, put back, asserted: [black page on CI](../evidence/probes/v01/android_ci_black_page.txt)), witnessed outside the app by the system's own configuration (`cmd activity get-config`, night or notnight) and in the app by the page colour, #FBF8FF or #121318 within 2 (any other fails; nothing is skipped), focus from a `uinput` keyboard (FL-433), a finger held by injected events until two screenshots agree, the first at 750 ms or later, each press witnessed at both captures by pixels outside the measured text that differ both from the control at rest and from it after the lift (so a completed tap or a missed press fails), the field by two captures the same as at rest and its focused edge after the lift, and the button's press shown undone. Every tap, click or arrow key that sets a state is asserted as a change in the tree before the capture (a no-op input fails); the checkbox's fill is witnessed in the pixels apart from the measures (its inside one colour, not the page's, and the edge walk's), the dot in the chosen ring only, and a placeholder shown only in an empty field. Before an example opens the device must be awake and unlocked, and once it is open a screenshot must show one of the two page colours at the screen's left edge within 10 s, or the test fails there with the screen's state. The mode, drawn, press, checkbox and state witnesses' decisions are tested on made-up readings, including a forced-light app in dark mode and an unchecked box that passes the fill and mark measures. TalkBack walked in light mode, set and checked. Run at the emulator's own size and at 320 by 640 at 160 dpi |
| L3 iOS | Type and label of every element; a tap moving each choice (`isSelected`). The same pixel assertions on `XCUIScreen` screenshots in sRGB, light and dark by `XCUIDevice.appearance` (the page colour checked, put back, checked), dark mode skipped, with the colours read, only when the simulator reads back dark and the Settings app is drawn light as well (section 2); a light app with Settings drawn dark, an unread witness, or an unexpected page colour fails, and the decision is tested on made-up readings; focus by Tab with no modifier, witnessed by `hasKeyboardFocus` for a field and by pixels changed in the control outside its texts for the others, and shown gone after the next Tab; a checkbox checked and a choice moved each shown by the tree changing before the capture (value "0" to "1"; Week alone to Day alone), the checkbox also by its interior filled at three spots the mark does not cross, after a tap beside the controls that must change neither (the no-op regression), and each put back by a tap and checked; a field's hint or placeholder measured with the field empty; a control's drawn focus shown not to be another's; the mode, focus, and fill witnesses tested on made-up input in which the state is absent. No held press (XCUITest cannot hold one and take a screenshot), no hover |
| L4 TalkBack | Each text and control of each example in turn, every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`) |
| L4 VoiceOver iOS | Every utterance from the top of the screen to its end (V01Walk, S16's walk): the screen's own title, description, and defect, then exactly the example's stops |
| L4 VoiceOver web | S16's walk and judge with the S08 to S12 update (`web_tests/vo/v01_vo_walks.js`), every stop judged; the transcript re-judged by the tree spec from its rows. Three stops are relaxed, by the principal's decision (section 5): the fields with a hint or placeholder (below) |

**The web VoiceOver walk's field rules** (the principal's decisions,
2026-11-28). This technique is about contrast, which no screen reader
speaks; the walk's purpose here is to show that each example's texts and
controls are reached, in order, with their roles. Because a field's words
change with its focus (section 7), three stops, each marked in the
expected list as a field with a hint (`good-material`'s, `good-cupertino`'s,
and `bad-cupertino-placeholder`'s field), are judged by the pattern
`^Email( Required){0,2} edit text$`, and `bad-faint-edge`'s field is marked
as a text field for the end witness only (its words are judged exactly):

- **What the relaxed rows no longer prove**: how many times "Required" is
  read at those three fields, so nothing about whether the hint or the
  placeholder is in the spoken name; and, where a marked field is the
  last stop, that its words are read again on the return to it.
- **What the walk still proves**: each field is one stop, in its place in
  the list, whose words begin "Email" and end with its role, "edit text",
  with nothing else; every other stop exactly as before. A reading of the
  pattern at exactly the position of the field just read is that field
  read again, logged on the positions row as a re-read, not a second
  stop; at another position it is a second stop and fails. The end's
  witness still needs the move back to read the stop before the last,
  freshly and not empty, at another position (the proof the capture was
  live); the move forward may read "" or another form of the last stop
  only if that stop is a marked field and the position is its exact
  recorded position; a move back may read the stop before the last in its
  other field form only at that stop's exact recorded position.
- No other stop has any of this leniency; regressions in the tree spec
  show it (an empty witness on a button, a repeated word on a heading, a
  third "Required", "Email edit", a role after the field's, a second field
  reading elsewhere, a witness in the other form elsewhere), and
  `judgeTranscript` applies the same rules from the transcript's rows.

**"end of group" after the last expected stop** (the principal's decision
of 2026-12-03, section 5, decision 7). In S17's sixth web recording,
Chromium read every expected stop of 2 walks of 5 and then one more, "end
of group", at the page's own bounds (22, 139, 1302, 859), not on an
element; none of S17's five earlier recordings had it, and neither has
V01's committed transcript, which still judges complete unchanged. Every
example screen's content is one `role="group"` element, the screen's
column (`PageScaffold`, `lib/app/widgets.dart`, used by
`lib/app/screens.dart`). The tree spec ("the last element after the
"Example" heading of each example marked for "end of group" is inside a
group") opens each example in Chromium, takes the last element after the
"Example" heading in the semantics tree's order that has a name of its own,
checks it is the element the expected list ends on ("Send", "Harbour",
"Month", the "Email" field), and finds it inside a group in all eight; it
asserts that the examples marked (`GROUP_END_EXAMPLES` in
`web_tests/vo/v01_vo_walks.js`) are exactly those. On those, `judgeWalk`
accepts the expected list, or the expected list followed by exactly one
final stop whose phrase is exactly "end of group", taken off and recorded,
not judged, with its own end witness (`groupEndWitnessHolds`, applied by
the collector, `judgeWalk` and `judgeTranscript` alike): the move back must
read the last expected stop at exactly its recorded position, and where
that stop is a field with a hint (`bad-cupertino-placeholder`'s) any form
of the pattern counts there, `bad-faint-edge`'s field by its words; the
move forward must read exactly "end of group" at its own position. Still
wrong for good: any other phrase after the last expected stop, "end of
group" twice, mid-walk, or with the last expected stop missing, a lost read
after it, VoiceOver's help in its place, on an example not marked, and a
witness at another position or with another phrase (VoiceOver's help, an
empty phrase, or the field's leniency on the move forward included).
Regressions in the tree spec show each in the judge, the collector, the
retry loop (a wrong walk with "end of group" ends the example, a clean
walk after it never made), and the transcript judge, the field cases among
them. **What the row no longer proves**: whether VoiceOver announces
leaving the group. A walk with the announcement and one without both pass,
so the transcript does not show that VoiceOver says the end of the
screen's group, only, where it does, that it says it once, last, after
the whole list.

A colour is drawn, not spoken: the screen-reader layers record that the
bad examples read as their good counterparts, and that
`bad-colour-only`'s chosen tile reaches the screen reader as selected
while only a colour shows it on the screen.

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/v01](../evidence/probes/v01/README.md), with its fixtures,
its raw output, and the analyser. Every figure here is read from pixels;
"read in the source" marks what was not.

- **Flutter draws the same colours on every platform.** Every solid colour
  that both the widget tests and Chromium found in a probe fixture was the
  same in both, to the last digit, but for the translucent action sheet
  (c14), whose blurred fill differed by one in a channel; the fixtures
  analysed on Android and iOS gave the same colours again
  (`devices_round1.txt`), and so did the examples on every layer (the
  layers' logs). Chromium and the devices find fewer solid colours in
  text, whose real letters are anti-aliased where the test font's are
  solid boxes. The ratios below hold on every layer to within
  0.1, except where a layer is named.
- **The Material scheme from the app's seed, as text on its page**
  (`surface`, #FBF8FF light, #121318 dark): `onSurface` 16.30:1 and
  14.35:1, `onSurfaceVariant` 8.88:1 and 10.89:1, `primary` 6.12:1 and
  10.90:1, `error` 6.14:1 and 10.93:1, `outline` 4.27:1 and 5.87:1,
  `outlineVariant` 1.62:1 and 1.99:1 (probe t1 to t8). So `outline` is
  enough for an edge and not for text in light mode, and `outlineVariant`
  is enough for neither: the API documents it as "for decorative
  elements".
- **Material's widgets at their defaults** (probe m1 to m35): every text of
  every enabled control 4.5:1 or more, light and dark: a field's label and
  hint `onSurfaceVariant`, its edge `outline` (4.27:1, 5.87:1), focused
  `primary`; the error text `error`; a checkbox's border
  `onSurfaceVariant`; a filled button's text on `primary`. Disabled text is
  2.34:1 to 3.84:1, excepted. With states: focus and hover tints lower a
  text's contrast. A `FilledButton` with focus and a hover is 4.28:1 in
  light mode (FL-253), and a selected `ListTile` with focus and a hover
  4.25:1 (probe m21, widget tests; FL-253); every other state measured
  stays over 4.5:1 in the widget tests. On the web, in Chromium and
  WebKit, a mouse button held on an `OutlinedButton` or a list tile with
  the default ink splash takes its text to 4.19:1 (the button, light) and
  4.25:1 (the tiles, dark) once the splash has spread; with the theme's
  `splashFactory: NoSplash.splashFactory` 4.79:1 and 7.07:1 or more
  (FL-515, probe round 3). The good examples are under that theme.
  Under it, the `OutlinedButton` focused by Tab, with the mouse on it and
  its button held, draws its focus, hover, and pressed highlights at
  once: "Send" 4.24:1 in the widget tests and 4.19:1 in Chromium in light
  mode, 6.00:1 in dark; any two of the three 4.80:1 or more (FL-518,
  found by V02 on its own button: FL-524, V02's, pending merge). The
  example keeps Flutter's defaults. `ButtonStyle.overlayColor` at half
  of each default, each highlight still drawn, gives 5.07:1 and 8.24:1
  (widget tests). Every other good control in that state stays 4.5:1 or
  more for text and 3:1 or more for the checkbox's outline and the radio
  rings. A finger after Tab hides the focus highlight (touch mode), and
  the press alone is 5.32:1.
- **Material shows some states by colour alone.** A selected `ListTile`
  colours its title `primary`, 2.66:1 against the others' `onSurface` in
  light mode and 1.32:1 in dark, and draws nothing else (FL-513,
  `bad-colour-only`). `ToggleButtons`' chosen button is a fill of 1.19:1
  against the page and a text colour 1.81:1 from the others' (probe m25).
  A `FilterChip`, a `ChoiceChip`, and a `SegmentedButton` draw a check
  mark; a `TabBar` an underline; a `Radio` a dot; a `Checkbox` a mark
  (probe m16, m22 to m26).
- **Cupertino's defaults, in the app's theme** (probe c1 to c17, k1 to
  k5; Cupertino's primary colour here is the Material theme's): the
  placeholder `placeholderText` 1.72:1 on white and 2.23:1 on black
  (FL-510); the field's hairline edge 1.25:1 against the page and 1.32:1
  against the field in light mode, 1.31:1 and 1.49:1 in dark (FL-511); a
  `CupertinoButton.filled` 6.44:1 and 7.71:1 at rest and 1.88:1 and
  2.42:1 while pressed (FL-514); a `CupertinoSwitch` off, track 1.20:1 and
  thumb 1.05:1 against the page in light mode, on, track `systemGreen`
  2.11:1 (FL-516); `secondaryLabel` text 3.38:1 in light mode, which a
  `CupertinoListTile`'s subtitle uses, and `tertiaryLabel` 1.71:1
  (FL-517); a `CupertinoActionSheet`'s title and message 3.40:1 in light
  mode (FL-441). Under a default `CupertinoThemeData`, whose primary is
  `systemBlue`, a `CupertinoButton`'s text is 3.82:1 on the page and a
  filled one's white text 4.02:1 on its fill (FL-242).
- **A nested `Theme` passes the app's Cupertino theme on unchanged.** The
  probe's first round put a dark `Theme` inside a light `MaterialApp`, and
  the Cupertino fixtures were drawn light (`flutter_test_round1.txt`).
  Read in the source: `Theme` passes on the `CupertinoTheme` above it
  before deriving one from its own data (`material/theme.dart`,
  `_inheritedCupertinoThemeData`). The app's own dark mode is not
  affected: `MaterialApp` builds the top `Theme` from `darkTheme`. Handed
  to V03 (section 8).
- **Text over a picture** (probe g1 to g4, `good-caption`,
  `bad-caption`): `GridTileBar` draws its title #E6E0E9 with no background
  by default, 1.33:1 to 1.35:1 over the picture's pale end (FL-512); with
  `backgroundColor: Colors.black54`, 5.28:1 to 5.43:1 over the whole
  picture.
- **What the examples measured**, by layer (logs in the probe folder:
  `widget_tests.txt`, `web_tests_round1.txt`, `ios_tests.txt`, and for
  Android `android_tests_native.txt` and
  `android_tests_320x640_animations_off.txt`, which come from the
  engineer's own run of the Android suite with `android_runs.sh.txt`, not
  from the evidence run, whose log does not keep the test's measures;
  `android_tests.txt` and `android_tests_320x640.txt` are the first
  version of the suite, before review):

  | Example | Widget | Web | Android | iOS (27.0 and 27.2, the same) |
  | --- | --- | --- | --- | --- |
  | `good-material`, texts at rest (light / dark) | 6.12 to 16.30 / 10.89 to 14.35 | same | same | same |
  | `good-material`, edges | 4.27, 8.88, 4.27 / 5.87, 10.89, 5.87 | same | same | same |
  | `good-cupertino`, placeholder | 5.23 / 9.50 | 5.23 / 9.50 | 5.23 / 9.50 | 5.23 / 9.50 |
  | `good-caption` | 5.33 | 5.33 | 5.33 (5.43 at 320 by 640) | 5.28 |
  | `bad-cupertino-placeholder` | 1.72 / 2.23 | 1.72 / 2.23 | 1.72 / 2.23 | 1.72 / 2.23 |
  | `bad-caption` | 1.34 | 1.35 | 1.35 (1.39) | 1.33 |
  | `bad-colour-only`, chosen against others | 2.66 / 1.32 | 2.66 / 1.32 | 2.66 / 1.32 | 2.66 / 1.32 |
  | `bad-faint-edge`, at rest; focused | 1.62, 6.12 / 1.99, 10.90 | same | same | same |

- **What reaches the screen reader.** `bad-colour-only`'s chosen tile is
  "selected" to TalkBack ("selected. / Week / Button") and VoiceOver on iOS
  ("selected Week Button"). In Chromium's accessibility tree the three
  tiles are buttons with no selected, pressed, or checked state; Flutter
  writes `aria-current="true"` on the chosen one, which the tree read over
  the DevTools protocol does not show. The Material field's hint is not
  spoken by TalkBack or VoiceOver on iOS. The Cupertino field's
  placeholder is part of its name, "Email Required", on every platform.
- **A radio button not chosen is described "Not selected" only on Apple
  platforms.** Flutter gives it that hint only where its target platform
  is iOS or macOS (`widgets/raw_radio.dart`, read), and on the web that
  platform is the browser's operating system. Measured: VoiceOver on iOS
  reads "Day Button Not selected"; Chromium on macOS gives the element the
  description "Not selected", and VoiceOver on the web reads "Day Not
  selected radio button, 1 of 3"; CI's Chromium on Linux gives no
  description (pull request 223's first CI run); TalkBack says no such
  words. The web tree spec expects the description by the page's
  `navigator.platform`.
- **On the web a field's hint joins its name, and is read twice, once the
  field has focus.** From the dumps in `fields_web.txt` (from
  `fields_web.spec.js.txt`; Playwright's Chromium and WebKit, the same in
  both; the accessibility tree read in Chromium only, over the DevTools
  protocol, which WebKit does not offer): at rest `good-material`'s input
  has `aria-label="Email"` and no placeholder attribute (Chromium's name
  "Email"), and each Cupertino field's input `aria-label="Email\nRequired"`
  and no placeholder attribute (Chromium's name "Email Required"). Given
  DOM focus, `good-material`'s input has `aria-label="Email\nRequired"`
  (the hint joins the name while the field is focused and empty, FL-142),
  and all three inputs gain `placeholder="Required"`; Chromium's name then
  comes from the label and the placeholder. `bad-faint-edge`'s input, with
  no hint, does not change. In the first web VoiceOver recording
  (`voiceover-web-round1-fail.md.txt` and `.log.txt`), whose cursor gives
  a field DOM focus, VoiceOver read the focused fields "Email Required
  Required edit text" in Chromium and in WebKit, and a Cupertino field
  before its focus "Email Required edit text"; in Chromium
  `bad-cupertino-placeholder`'s field was read in both forms, one after
  the other, at the same position; and the move forward that witnesses
  the end, back to `bad-faint-edge`'s field, read "" at its exact position
  in both browsers. So on the web the hint is spoken, twice, once the
  field has focus ([FL-142](../flutter-limitations.md#fl-142)).
- **The second web VoiceOver recording** (`docs/evidence/V01/voiceover-web.md`,
  recorded 2026-11-28, with the field rules) passed: 16 walks of 16, each
  complete on its first walk, every end witnessed, no help message read.
  The fields, by browser (the forward walk; the back witness where the
  field was the stop before the last):
  - `good-material`: Chromium "Email edit text", the field read before its
    focus (in round 1 it read "Email Required Required edit text" in
    both); WebKit "Email Required Required edit text".
  - `good-cupertino`: "Email Required Required edit text" in both, and
    the same on the move back of the end witness, at the field's position.
  - `bad-cupertino-placeholder`: Chromium "Email Required edit text", then
    "Email Required Required edit text" at the same position, logged as a
    re-read on the positions row (the only re-read in the recording), and
    the same on the move forward of the end witness; WebKit "Email
    Required Required edit text" once, and the same forward.
  - `bad-faint-edge`: "Email edit text" in both, and the move forward of
    the end witness "" at its position, in both, as in round 1.
  So a field's form changed between the two recordings in Chromium, as
  round 1 had shown it can within one walk; the rows judge only what
  section 6 says they still prove.
- **The shared iOS simulator during the build** (notes, not findings).
  From about 05:07 on 2026-11-28 the simulator drew no dark mode: the
  appearance set by `XCUIDevice.appearance`, by `simctl ui appearance
  dark`, and by a tap on Dark in Settings each read back dark, and
  Settings and the app stayed light; at 04:39 the same test had drawn
  dark. At 06:38 it was shut down and booted again, under the device
  lock, and dark mode was drawn again, also after a VoiceOver walk. The
  cause was not found. While looking, `simctl openurl` left two "Open in
  'Flutter A11Y Techniques'?" dialogs on the home screen; a later run
  under the lock tapped Cancel on both, and a screenshot showed the home
  screen clear. The appearance was put back to light, and checked, after
  every run. The iOS tests fail, measuring nothing, if the page does not
  show the mode.

**Not done yet.** Hover on Android and iOS; a held press on iOS; the
default ink splash held on Android (the examples are without it; the
probe's Android presses were short); the colour schemes of other seeds; forced
colours and Windows High Contrast (V02); the examples in WebKit and Firefox (probe round 3 measured FL-515 in WebKit); text over a
real photograph (the picture is a gradient so that every layer measures
the same pixels); every other Material and Cupertino widget in every
state on the devices (the probe measured them in the widget tests and
Chromium, and at rest on Android and iOS).

## 8. What is handed on

- **V02 High contrast preference**: `CupertinoDynamicColor`'s
  high-contrast variants, which `good-cupertino` uses by hand, are what
  Flutter resolves to when the device asks for more contrast; whether
  they do on each platform was not measured. `secondaryLabel`'s
  high-contrast colour is still 4.10:1 on the light page (FL-517).
- **V03 Dark and light themes**: a nested `Theme` passes the app's
  Cupertino theme on unchanged, so Cupertino widgets under a nested dark
  `Theme` keep the app's brightness (section 7, read in the source and
  seen in the probe's first round).
- **C02 Toggle button**: `ToggleButtons` shows its chosen button by
  colour alone (FL-513).
- **S14 Values and state descriptions**: on the web a selected `ListTile`
  is a button with `aria-current`, and no selected state in Chromium's
  tree.
- **Wave 8, navigation**: `NavigationBar`'s chosen destination is a pill
  of 1.22:1 against the bar, with label colours 1.8:1 apart (probe m27);
  not judged here.

# Spec: V02 High contrast preference

Status: Draft 1 (2026-11-28), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

When the user asks the system for more contrast, the app answers with
colours of more contrast, and keeps 1.4.3 in every presentation. How the
request reaches an app on each platform is V12's (cited, not repeated:
[V12's spec](V12-accessibility-settings.md), section 7, on main
since pull request 221, with [FL-500](../flutter-limitations.md#fl-500) to [FL-504](../flutter-limitations.md#fl-504)); the default colours of
Flutter's widgets, and the measures used here, are V01's ([V01's
spec](V01-colour-contrast.md), sections 6 and 7, on main since pull
request 223, with [FL-510](../flutter-limitations.md#fl-510) to
[FL-518](../flutter-limitations.md#fl-518)).

## 1. Rule

An app's default presentation meets 1.4.3. When the platform asks for more
contrast, the app draws its colours with more contrast, through the
framework's documented parameters for it, and still meets 1.4.3 in light
and dark and in every state.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Applies | Limitation |

The principal's decision of 2026-12-03 made the web a limitation citing
FL-501 and FL-521, with Android and iOS applying. The third review of pull
request 226 (2026-12-04) applied the owner's rule to every platform: a
measured gap with no documented workaround makes the platform a
limitation, not "applies" with a note. Android is now a limitation; iOS
and the web are unchanged (section 5, "Decisions", item 3).

- **Android, limitation**, citing V12's [FL-504](../flutter-limitations.md#fl-504)
  and [FL-520](../flutter-limitations.md#fl-520). The contrast level of
  Android 14 and later (the secure setting `contrast_level`) reaches the
  app as `MediaQueryData.highContrast`, and both good examples answer it
  (section 7). But R1, the request answered, fails in three measured ways,
  none fixed by a documented parameter:
  - "High contrast text", which `MediaQueryData.highContrast`'s own
    documentation names as its Android source, sets nothing, so a user who
    asks that way is not answered ([FL-504](../flutter-limitations.md#fl-504)).
  - A change of the level starts a running app again, so whatever it held
    only in memory is lost ([FL-504](../flutter-limitations.md#fl-504)).
  - The level reaches the app only as on or off, so a user who asks for
    medium contrast gets the high presentation
    ([FL-520](../flutter-limitations.md#fl-520)).
- **iOS, applies.** Increase Contrast reaches the app while it runs (V12's
  probe and tree test), and both good examples answer it, in light and
  dark, at rest and with focus (section 7). No platform gap was measured.
  The two V02 limitations that can be seen on iOS are not iOS's gaps:
  [FL-522](../flutter-limitations.md#fl-522) (a hovered field in error) is
  Material's default colour for every platform, not measured on iOS (no
  pointer), and the good examples do not show an error;
  [FL-523](../flutter-limitations.md#fl-523) (`CupertinoCheckbox`'s fill)
  is one widget's default, which no example uses, with a documented
  parameter (`activeColor`) to set it. Neither stops an iOS app answering
  the request with documented parameters, as both good examples do.
- **Web, limitation.** The engine sets `highContrast` from `forced-colors:
  active` alone. `prefers-contrast: more`, which a system's contrast
  setting sets (macOS's Increase contrast among them), sets nothing
  (V12's [FL-501](../flutter-limitations.md#fl-501), measured again here: section 7), and no documented
  parameter reads it, so a web user who asks for more contrast that way is
  not answered. Under forced colours, which the engine does hear, the
  browser does not recolour Flutter's canvas, so the user's chosen colours
  are not used either, and the one documented way to take them,
  `ThemeData(useSystemColors: true)`, reads them once
  ([FL-521](../flutter-limitations.md#fl-521)). Both good examples answer
  forced colours, measured in Chromium (section 7). By the owner's rule of
  2026-11-23, R1 not met with no documented parameter that meets it makes
  the platform a limitation, as the principal decided.

Neither good example is flagged a custom solution; `good-material` is
borderline (section 5).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum) | Every presentation the user gets, the one for the request included, must have text at 4.5:1 |
| [1.4.6 Contrast (Enhanced)](https://www.w3.org/TR/WCAG22/#contrast-enhanced) | The level the request for more contrast is measured against: 7:1 for text |

How each applies, as written, with its exceptions:

- **1.4.3** applies to every presentation, the default and the one for the
  request, in every state (Understanding 1.4.3 includes text shown on hover
  or focus). Its exceptions: inactive components (none here; the probe's
  disabled fields are measured but no verdict rests on them), incidental
  text, logotypes. No text here is large: the largest is the body text, 14
  logical pixels. A system setting is not one of 1.4.3's sufficient
  techniques: G174 is "a link or control on the page" that switches to a
  presentation with sufficient contrast, and Understanding 1.4.3 does not
  mention a system or user agent setting as meeting it. So an app whose
  default fails 1.4.3 does not meet it by answering the request; every
  example here meets it without the request.
- **1.4.6** asks 7:1 for text (4.5:1 for large text), with the same
  exceptions. No example is claimed to meet 1.4.6: an app conforms at
  AA here, and a system setting is not the page's own control (G174), so
  whether a presentation the user gets only by a system setting counts
  toward 1.4.6 is not settled by WCAG's documents. The good examples'
  texts with the request are measured at 7:1 or more, which is what the
  tests hold them to, and say so.
- **A bad example that ignores the request fails no criterion**:
  `bad-ignores-preference` and `bad-no-contrast-variant` meet 1.4.3 in every
  presentation measured, with and without the request. Their defect is
  the requirement R1, from the iOS reference and the framework's own
  documentation, not a WCAG failure. `bad-hovered-error` fails 1.4.3
  (its label, text) and 1.4.11 (its field's edge, which shows where the
  field is) while a pointer is over the field, with the request, where a
  pointer was measured (the widget tests and Chromium).

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | When the user asks for more contrast, the app increases the contrast of its UI | [iOS SwiftUI: Increase Contrast](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/IncreaseContrast.md) ("enhance the contrast of the UI if the user enables Increase Contrast"; `colorSchemeContrast`), [`MediaQueryData.highContrast`](https://api.flutter.dev/flutter/widgets/MediaQueryData/highContrast.html) ("expects the application to adjust its color palette to meet higher accessibility standards") |
| R2 | The default presentation has sufficient contrast without the request | iOS SwiftUI: Increase Contrast ("Make sure that text and non-text content has sufficient contrast in the default presentation"), [Understanding 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) |
| R3 | With the request, text reaches the enhanced level, 7:1, and no colour has less contrast than without it | [Understanding 1.4.6](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html), iOS SwiftUI: Increase Contrast |
| R4 | The presentation for the request keeps 1.4.3 and 1.4.11 in every state: focused, hovered, pressed | Understanding 1.4.3 (text on hover or focus), [Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) |
| R5 | Light and dark each have their own high-contrast presentation | [`MaterialApp.highContrastDarkTheme`](https://api.flutter.dev/flutter/material/MaterialApp/highContrastDarkTheme.html), [`CupertinoDynamicColor`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor-class.html) (`darkHighContrastColor`) |

The iOS reference's own example chooses its colours and a border by hand
from `colorSchemeContrast`; its Flutter counterpart is reading
`MediaQuery.highContrastOf`. The reference repositories have no Android
document for this entry. On the web, the request is
[forced colours](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)
or [`prefers-contrast`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast)
(MDN): with forced colours a browser replaces a page's colours with the
user's, which it cannot do for a canvas.

Flutter references for the mechanisms used, and the full set the pinned
framework has (source read: every file under `packages/flutter/lib/src`
that names high contrast, and the web engine's):

- [`MaterialApp.highContrastTheme`](https://api.flutter.dev/flutter/material/MaterialApp/highContrastTheme.html)
  and `highContrastDarkTheme`: `MaterialApp`'s theme builder
  (`material/app.dart`, `_themeBuilder`) takes them when
  `MediaQuery.highContrastOf` is true.
- [`MediaQuery.highContrastOf`](https://api.flutter.dev/flutter/widgets/MediaQuery/highContrastOf.html),
  which rebuilds its caller when the flag changes.
- [`ColorScheme.fromSeed`](https://api.flutter.dev/flutter/material/ColorScheme/ColorScheme.fromSeed.html)
  with `contrastLevel` ("medium and high contrast correspond to 0.5 and
  1.0"); [`ColorScheme.highContrastLight`](https://api.flutter.dev/flutter/material/ColorScheme/ColorScheme.highContrastLight.html)
  and `highContrastDark`, Material 2 schemes whose documentation says they
  "shouldn't be used to update the Material 3 color scheme".
- [`CupertinoDynamicColor`](https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor-class.html)
  (`withBrightnessAndContrast`, `highContrastColor`,
  `darkHighContrastColor`), resolved against a context by
  `CupertinoDynamicColor.resolve`, which reads `MediaQuery`'s high-contrast
  flag; `CupertinoColors`, most of which have high-contrast variants;
  `CupertinoTheme`, whose colours resolve the same way. Cupertino widgets
  that resolve their own defaults: the text field's placeholder, the
  switch, the list tile, the list section, the segmented controls, the
  checkbox (section 7).
- [`ThemeData.useSystemColors`](https://api.flutter.dev/flutter/material/ThemeData/useSystemColors.html)
  and `dart:ui`'s `SystemColor`: on the web only
  (`SystemColor.platformProvidesSystemColors`), the browser's CSS system
  colours, read by the web engine's `SystemColorPaletteDetector`.
- The web engine's `forced-color-adjust: none` on its hidden text inputs,
  so that forced colours do not show them: nothing else in the engine
  answers forced colours but the flag.
- What a widget that hard-codes colours does: a `Color` is drawn as it is;
  a `CupertinoDynamicColor` made with `withBrightness` has no
  high-contrast variant (its high-contrast colours are its normal ones).

### Material, Cupertino, and the widgets layer

Both Material and Cupertino are built. The widgets layer has no colours of
its own: its `Text` takes the colour of the `DefaultTextStyle` a Material or
Cupertino ancestor gives it, and reading the flag is the widgets layer's
`MediaQuery`, which both good examples use.

## 5. Examples

The Material examples show the same short form: the line "We reply within
two days.", an outlined field "Email" with its label floating and its hint
"Required" shown at rest, and an outlined button "Send" (V01's form, without
its checkbox). The Cupertino examples show a field "Email" with a label above
it and the placeholder "Required", its edge in the same grey as the
placeholder (V01's Cupertino field).

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | The form in a scheme of more contrast when the platform asks for it | `Theme(data:)` chosen by `MediaQuery.highContrastOf`: `ColorScheme.fromSeed(seedColor: Colors.indigo, contrastLevel: 1.0)` for the request, the app's theme otherwise, each with no ink splash (V01's [FL-515](../flutter-limitations.md#fl-515)) | R1 to R5 |
| `good-cupertino` | Cupertino | The field's placeholder and edge in a grey with a high-contrast variant | One `CupertinoDynamicColor.withBrightnessAndContrast`: #6C6C70 and #AEAEB2 (`systemGrey`'s high-contrast colours, V01's), and for the request #3C3C43 and #EBEBF5 (the base colours of `CupertinoColors.label`'s light and dark greys, opaque); the example's own choice, with no source for the values | R1, R2, R3, R5 |

`good-material` chooses its theme round itself because the catalog's
`MaterialApp` (`lib/app/app.dart`) is shared and sets no
`highContrastTheme`; in an app, `MaterialApp(highContrastTheme:,
highContrastDarkTheme:)` with the same schemes does it for every screen,
and the probe measured that it does (section 7). Two consequences of the
choice made round the example, both measured: the page under the example
and the line of text keep the app's colours (the page's `Scaffold` and its
`DefaultTextStyle` are the app's), which are 16.30:1 and 14.35:1 already;
and Cupertino widgets inside it would keep the app's Cupertino theme (V01's
finding that a nested `Theme` passes the `CupertinoTheme` above it on).

`good-material` misses R2 in one state, by a framework default
([FL-524](../flutter-limitations.md#fl-524), the fourth review of pull
request 226). With its button focused by Tab, then hovered and held by a
mouse, light mode, without the request, "Send" is 4.19:1 (Chromium) and
4.24:1 (the widget tests). Material paints the focus, hover and press
highlights together, with the ink splash already off (V01's
[FL-515](../flutter-limitations.md#fl-515)). It is the gap V01 records as
[FL-518](../flutter-limitations.md#fl-518) on its own Send button, with the
same colours (4.24:1 and 4.19:1). Each
highlight alone, and focus with hover, keep 4.5:1 or more (4.79:1). With
the request it is 7.96:1. The documented `ButtonStyle.overlayColor` could
lighten the highlights by hand (V01 measured it in FL-518: at half of each
default, 5.07:1 light and 8.24:1 dark, in its widget tests; not measured on
V02's button); the example keeps the defaults under the
"framework widget first" rule, and the tests assert the gap, written to
fail when it closes. Whether the example should set the overlay by hand is
a question for the principal (section 8).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-ignores-preference` | `good-material`'s form, always in the app's theme: the request changes nothing drawn | R1 | none: 1.4.3 is met with and without the request (section 7) |
| `bad-hovered-error` | `good-material` with its field showing an error, "Not valid": with the request and a pointer over the field, the label and the edge are drawn in `onErrorContainer`, about 1:1 against the page ([FL-522](../flutter-limitations.md#fl-522)) | R4 | 1.4.3 (the label) and 1.4.11 (the edge), with the request, hovered, light and dark, where a pointer was measured: the widget tests and Chromium |
| `bad-no-contrast-variant` | `good-cupertino`'s grey made with `CupertinoDynamicColor.withBrightness`: no high-contrast variant, so the request changes nothing drawn | R1 | none: 5.23:1 and 9.50:1 on the field with and without the request |

`bad-hovered-error`'s defect is a framework default under the parameter
`good-material` uses: the scheme from `contrastLevel: 1.0` (and from 0.5)
gives `onErrorContainer` a colour for text on `errorContainer`, which
`InputDecorator`'s Material 3 defaults draw on the page for a hovered
field in error (source read: `material/input_decorator.dart`,
`_InputDecoratorDefaultsM3`). It is why `good-material`'s field shows no
error. Its positive control is the same hover without the request (8.90:1
light, 14.36:1 dark) and the same field at rest with it (13.32:1 and
16.28:1).

### Decisions

The principal's decisions of 2026-12-03, on the engineer's proposals
(recorded as the principal's; the owner may overrule):

1. **The web's status: limitation**, citing [FL-501](../flutter-limitations.md#fl-501)
   and [FL-521](../flutter-limitations.md#fl-521) (Android's status:
   item 3).
   Both good examples answer forced colours in Chromium; the gap is the
   request made with `prefers-contrast` alone, which reaches no app, and
   forced colours' own palette, which no documented parameter takes
   reliably.
2. **`good-material` stays as built**, with documented parameters only
   (`MediaQuery.highContrastOf`, `Theme`, `ColorScheme.fromSeed(contrastLevel:)`),
   and is registered as the register's rule judges it: borderline, because
   the theme choice is what `MaterialApp.highContrastTheme` does for a
   whole app, made by hand round one example. A real app sets
   `MaterialApp.highContrastTheme` and `highContrastDarkTheme` once, and
   every screen answers the request; this catalog's shared `MaterialApp`
   (`lib/app/app.dart`) has neither. Whether it gets them is a question
   for the owner (section 8); it is not changed here. Had it them,
   `good-material` would be the form under the app's own themes, and the
   bad example would need a `Theme` of its own to ignore them.
3. **Android is a limitation** (the principal's decision of 2026-12-04, on
   the third review of pull request 226, under the owner's rule that a measured gap with no
   documented workaround is a limitation). This replaces the first
   decision of 2026-12-03, which kept Android "applies" with the medium
   level told as high in a note. The gaps are "High contrast text"
   unheard and the app starting again on a change of the level
   ([FL-504](../flutter-limitations.md#fl-504)), and the medium level
   told as high ([FL-520](../flutter-limitations.md#fl-520)). iOS stays
   "applies": it has no measured platform gap (section 2).
4. **The web VoiceOver judge is V01's**, S16's walk with the S08 to S12
   update and V01's text-field rules, not S16's alone, because every V02
   screen has a field whose element changes with VoiceOver's focus
   (section 6), on the conditions V01 got: only the stops marked as
   fields in `EXPECTED_STOPS` get the field rules; regressions show that
   every other stop gets none of the leniency; and section 6 says what
   those rows no longer prove.

Taken from decisions already made (recorded as the principal's): a
trailing "end of group", which VoiceOver sometimes announces after an
example screen's last stop as its cursor leaves the screen's content
group (S17's sixth web recording, 2026-12-03), is recorded and not judged
on the examples whose last element is inside a group (section 6).

### Not built

- **The Material 2 high-contrast schemes as a bad example.** With
  `ColorScheme.highContrastDark()` as the high-contrast dark theme, a
  field's error text is #9B374D on the dark page, 2.69:1: the request makes
  it fail 1.4.3 where the default (10.93:1) does not (the widget tests'
  first build of this technique, `docs/evidence/probes/v02/widget_tests_round1.txt`;
  the probe's set m). Not built: the schemes are documented as not for
  Material 3, and the form with an error is `bad-hovered-error`'s.
- **`ThemeData(useSystemColors: true)` as the web's answer to forced
  colours.** It reads the system colours once (FL-521); measured in the
  probe only.
- **Cupertino's own defaults with the request** (V01's
  [FL-510](../flutter-limitations.md#fl-510),
  [FL-517](../flutter-limitations.md#fl-517)): the default placeholder and
  `secondaryLabel` stay under 4.5:1 with the request (section 7). Not
  built: V01 has them as bad examples, and FL-510 and FL-517 are V01's
  entries to extend (section 8).
- **A widgets-layer example**: the widgets layer has no colours of its own.

## 6. Assertions by layer

### The measures

V01's three measures (V01's spec, section 6), copied into each layer's own
test file: the text measure, the edge measure, and the ink box of a text
that has no element of its own; and V01's steady screenshot. Contrast is
WCAG's relative-luminance ratio, checked on known pairs. What the measures
leave out, and what each gives up, is V01's list, unchanged: the faintest
anti-aliasing (within 12 of the colours round a text), the columns with no
pixel of exactly the text's colour, the background taken 6 pixels above and
below the text's box, an edge measured along one line, and, on the web,
Android and iOS, a text's box found from the pixels at rest and kept for
the other states. Added here:

- The page's colour under an example is the app's in every presentation
  (#FBF8FF light, #121318 dark): `good-material`'s theme does not reach the
  page (section 5). Every edge walk starts on it, checked.
- A Material field's geometry: its box is 48 logical pixels tall (seen in
  Chromium's screenshots), the hint inside it, an error below it; each
  edge walk is at 24 logical pixels below the field's top on the web,
  Android and iOS, and at 28 below the decorator's top in the widget
  tests, clear of the label and the hint.
- "Unchanged" is every measured colour within 2 in each channel on
  Android and iOS, and exact in the widget tests and on the web.
- `bad-hovered-error`'s hovered label is measured by its strongest pixel
  against the page, in the box the label's ink had at rest: with the
  request the label can be too close to the page for the text measure to
  find it at all.
- On the web, a text is held to a threshold, and its colour compared
  between two presentations, only where its strokes have a solid inside:
  at least 6 pixels of the text's colour whose four neighbours are that
  colour too (`judgedText`). CI's web job runs on Linux, whose glyphs are
  anti-aliased otherwise than the Mac's, and a ratio read from
  anti-aliased pixels differs there (the coordinator's rule of
  2026-11-28). A text with no solid inside is logged, "not judged", and
  given up on: on the Mac every text measured had one (16 solid pixels or
  more, `web_tests.txt`), so on the Mac nothing is given up; on Linux
  what is given up is not known until CI runs. The edges, a line 3 pixels
  wide or more at the scale factor of 3, and the page are solid areas and
  are always judged. "Unchanged" on the web compares every edge and every
  text judged in both presentations.

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The request is a test value of the test's platform dispatcher (`FakeAccessibilityFeatures(highContrast: true)`), whose setter tells the framework as the engine does; each example's own context is checked to be told it (`MediaQuery.highContrastOf`). Good, light and dark, with and without the request: the four guidelines. Every example, with and without the request: at 200% text on 320 by 640, no overflow and no text cut short. Names and roles with and without the request: the Material field "Email" (`bad-hovered-error`'s "Email" and its error), the button "Send", the Cupertino field "Email\nRequired" and no node of its own for the label above it. Pixels at a device pixel ratio of 3, light and dark: the good examples without the request every text 4.5:1 or more and every edge 3:1 or more; with it every text 7:1 or more and no weaker, every edge 3:1 or more and changed, and the field's own texts changed; `good-cupertino`'s placeholder 4.5:1 and 7:1 on the field's own fill, and its edge 3:1 against it; each of `bad-ignores-preference` and `bad-no-contrast-variant`, with the request, every colour exactly as without it and every text 4.5:1 or more, and the good example of its kind, with the same request, changed; `bad-hovered-error` at rest with the request, its label, error and edge 7:1 or more, and hovered (the decorator's `isHovering` the witness) its label's strongest pixel and its edge under 1.5:1 against the page (written to fail when either reaches it), and without the request the same hover 4.5:1 and 3:1 or more. The request turned on and off while the example is open: the good examples follow and come back; the two that ignore it draw the same colours, though told. States, light and dark, with and without the request: `good-material`'s field and button focused (Tab) and hovered, and its button pressed 300 ms by a finger and held 2 s by a mouse after Tab focus and a hover (the field has no pressed state), and focused and hovered together, each text 7:1 or more with the request and 4.5:1 without, the focused field's edge 3:1 or more; each state with its own witness, never the measured text (V01's review, 2026-12-03): focus, the primary focus inside the control; the field hovered, `isHovering`; the button hovered, its fill (a point inside its outline, clear of the text) changed from rest; pressed by a finger, the fill changed from rest; held by a mouse, the fill changed from the button only hovered; `good-cupertino`'s placeholder with the field focused |
| L3 web | Chromium at a device scale factor of 3, the request by forced colours (`emulateMedia({ forcedColors })`), light and dark by `prefers-color-scheme`, every media setting read first, checked on the page's own media queries and the page's colour, the request drawn on or off witnessed before every example is opened on good-material's field (its darkest pixel #46464F off and #000000 on in light mode, its lightest #C7C5D0 and #FFFFFF in dark; the page's colour is the same either way), and put back after, checked. Roles and names in Chromium's accessibility tree with and without forced colours: each field a textbox with its name ("Email", "Email Not valid", "Email Required"), the button "Send", one textbox. The same pixel assertions as the widget tests, with and without forced colours; `bad-hovered-error`'s hover witnessed by Flutter's "text" mouse cursor on the page; the states (Tab focus, its DOM focus the witness; hover, Flutter's cursor and, for the button, its fill, a solid area clear of the text, changed from rest; the button focused by Tab and hovered, measured, then held 2 s by a mouse, its fill changed in every pixel from that baseline while held and back once let go, with the gate's negative controls). Forced colours turned on and off while the example is open: the good examples follow and come back, the two bad ones draw the same colours. `prefers-contrast: more` leaves `good-material` exactly as without it, with the page's media query matching it, and forced colours, the control, changes it (V12's [FL-501](../flutter-limitations.md#fl-501), written to fail when the engine reads it). Each screen shows the title and lines the VoiceOver judge expects; the VoiceOver judge's and the transcript's regression cases and the fixture's (below) |
| L3 Android | The request by the contrast level (`settings put secure contrast_level`, 0.0 and 1.0), read back before every example is opened, and set only while the example is not open (a change starts a running app again, [FL-504](../flutter-limitations.md#fl-504)); every test reads the contrast level and "High contrast text" first, sets the baseline (0.0, off), checks it, and puts both back as found (deleted where not set) and checks them; night mode by `cmd uimode night`, read back, put back, checked (V01's `inNight`). Each example's nodes at both levels: the field an `EditText` whose name starts "Email", one such node, the button "Send". Pixels from `UiAutomation.takeScreenshot` at the emulator's own density: the good examples at both levels, light and dark, as the widget tests; the two bad examples that ignore the request every colour within 2 of the standard level's, every text 4.5:1 or more, and the good example of its kind, opened at the same level in the same test, changed; `bad-hovered-error` at rest, every text 4.5:1 or more at both levels and its label, error and edge 7:1 or more at the high level. With a keyboard registered through the shell's `uinput` tool (V01's), at the high level: each good example's controls focused by Tab (the node's focused flag the witness), each text 7:1 or more and the focused field's edge 3:1 or more. TalkBack walked at the standard level in light mode, both set and checked. Run at CI's 320 by 640 at 160 dpi as well |
| L3 iOS | The request by Increase Contrast, the simulator's own Settings switch driven by XCUITest (V12's): read first, a teardown block registered at once that puts it back and checks it, the off baseline set and checked; each turn checked on the switch, tapped until it reads as wanted, at most four times. Light and dark by `XCUIDevice.appearance`, checked on the page's colour and put back (V01's). Each example's elements: the field a text field whose label starts "Email", one such element, the button "Send". Pixels from `XCUIScreen` screenshots in sRGB: every example measured with the switch off and then on, light and dark, opened afresh after each turn, with the widget tests' assertions; the two that ignore it within 2 in each channel, with the good example of its kind, measured in the same run, changed. With the switch on: each good example's field focused by Tab with no modifier (`hasKeyboardFocus` the witness), its texts 7:1 or more in two screenshots 600 ms apart, and the focused edge 3:1 or more |
| L4 TalkBack | Each text and control of each example in turn, at the standard contrast level and in light mode, every row a whole utterance (`== A / B / C`), each walk judged whole (`walk_strictly`); the committed transcript read walk by walk (S17's rule, 2026-12-03): exactly one "Result: PASS", the last walk right on its own and every earlier one incomplete on its own, no row taken from another walk, with regressions (three incomplete walks each missing another row, a failed result with every row right, a wrong walk then a right one, no result line, among others); mutation tests in `tool/test_talkback.py` (`V02WholeUtterances`: speech said twice, an added role, a wrong word, each sibling's label, each field with another's name or a button's or a toggle's hint) |
| L4 VoiceOver iOS | Increase Contrast not touched (the examples' nodes and words are the same with and without it, the widget tests' semantics group; reading the switch first failed once in the simulator's Settings app, which skipped the walk; the evidence run reads it with `simctl` before and after), and VoiceOver's state read first and put back after, checked (V12's `V12VoiceOverState`, copied as `V02VoiceOverState.swift` with every name prefixed): every utterance from the top of the screen to its end (V02Walk, V01's copy of S16's walk, with V12's state handling and a judge that refuses an expected utterance of 64 characters or more): the screen's own stops, then exactly the example's. Made-up walks test the judge and the collector |
| L4 VoiceOver web | V01's walk and judge, copied (`web_tests/vo/v02_vo_walks.js`), with V01's state fixture (`v02_vo_state.js`, V12's): each field one stop by its pattern, `^Email( Required){0,2} edit text$` for the fields with a hint or a placeholder (`bad-ignores-preference`'s alone may also read "Email Required", its name with focus and no role, FL-142's Chromium form, heard in the fifth recording, 2026-12-04, whose move back read the same field "Email Required Required edit text" at the same position; no other field, and no other place or position, takes it) and `^Email( Required)? Not valid( Not valid( Required)?| Required( Not valid)?)? edit text$` for the field in error. The error field's pattern is written from its element in Chromium and WebKit (`docs/evidence/probes/v02/error_field_web.txt`, after the first recording): its aria-label "Email\nNot valid" at rest and "Email\nRequired\nNot valid" with focus (the error merged into the field's label by `TestId`'s `MergeSemantics`), its aria-description "Not valid" (the decorator's own `Semantics(hint: errorText)`, which the web engine writes as aria-description), and with focus placeholder "Required"; so "Not valid" once or twice and "Required" at most twice, and no other forms. What a field row no longer proves: how many times VoiceOver reads "Required" at a field and "Not valid" at the field in error, and which of the field's forms (with focus or without) it read there. A re-read and either end witness on a field are matched by `matchesStop` against the one field expected there, never by any field pattern, so a normal field read in the error's form, or the field in error read without it, is wrong (the first review of pull request 226). What it still proves: one stop, in its place, a name beginning "Email", the role "edit text", and for the field in error its error words at least once; every other stop is judged exactly, which a regression checks for every unmarked stop of every example. The expected lists were predictions from the fields' elements (`docs/evidence/probes/v02/fields_web.txt`) and V01's recording of the same kinds of element; the second recording (recorded 2026-12-03, section 7) read every one of them, the first having failed on three field readings. The browsers' colour scheme, forced colours and contrast preference are set before each walk (light, none, no preference), checked by their media queries and by the walked example's page drawn on #FBF8FF, which tells light from dark; the request drawn off is witnessed before each walk on good-material, opened from a fresh load with the same settings, its field's darkest pixel #46464F, after the same page opened with forced colours active has read #000000, the witness's control in that browser (`withClaimedAppearance` and `readWitness`, `web_tests/vo/v02_contrast_witness.js`, the third review of pull request 226); logged (`V02VOMEDIA`), and put back and checked afterwards. The third recording (2026-12-04) has the media check but predates the drawn witness. `judgeTranscript` also requires exactly one result line, a pass as `tool/voiceover_web.py` writes it, counting one passed test for every browser and example, and nothing failed or flaky: a recording whose walks completed but whose VoiceOver cleanup failed is written "Result: FAIL" and fails the committed-recording test (the coordinator's rule of 2026-11-28; regressions: no result line, FAIL with every walk complete, the line twice, a pass and a fail, a count one short, a flaky test, a pass with no summary). The judge's regressions are V01's (S16's with the S08 to S12 update) on V02's screens with V01's tile content made up as the content, as V12's spec does; the transcript's are V01's; V01's field-rule regressions on V02's fields; V01's test of its first recording's rows has no V02 counterpart. A trailing "end of group" (the principal's decision of 2026-12-03, S17's rule): on the examples whose last element is inside a `role="group"` element on the web, which the tree spec measures to be all five (`GROUP_END_EXAMPLES`), the walk may read one final stop "end of group" after the last expected one, with the end witness reading the last expected stop back at exactly its recorded position (its phrase exactly or, where that stop is a marked field, another of the field's forms, as V01's field witness allows; the first recording's `good-cupertino` walk read the field's other form there) and "end of group" forward; it is recorded and not judged. Still wrong for good: any other phrase after the last expected stop, "end of group" twice, mid-walk, with the last expected stop missing, on an unmarked example, help text in its place, or a witness at another position or with another phrase; `judgeTranscript` applies the same from the rows, with regressions for the judge, the collector, the retry loop and the transcript judge. What such a row no longer proves: whether VoiceOver announces leaving the group. The committed transcript is judged again from its rows by a test that is never skipped |

Every state a V02 test or recording claims, with what shows it was
reached and what shows that witness can fail (the first review of pull
request 226 and the reviews of V01 and V03, 2026-12-03). No V02 example
has a checked or selected state, and the field in error is built in error:
its error is asserted in its semantics (its name and hint) and measured
drawn at rest, with no transition to miss.

| Layer | State claimed | Witness | Negative control |
| --- | --- | --- | --- |
| Widget tests | Light or dark | The example's context told the brightness, and the page drawn in its colour, #FBF8FF or #121318, read from the screen before anything is measured (`_expectRendered`) | A light page claimed dark fails, by the context and by the drawn page alone |
| Widget tests | The request on or off | The example's context told it (`MediaQuery.highContrastOf`); the good examples' colours changed | Claimed on while off fails; the two bad examples' colours unchanged while the good example of their kind changed in the same test |
| Widget tests | Focused | The primary focus inside the control | Tab that does not reach the control fails (`tabTo`) |
| Widget tests | The field hovered | `InputDecorator.isHovering` | The mouse on the button: the field not hovering |
| Widget tests | The button hovered | Its fill, a point inside its outline clear of its text, changed from rest, and no focus inside it (a focus changes the fill too) | The mouse on the field: the button's fill as at rest; the button focused by Tab with the mouse off: its fill changed, so "not focused" is what tells a hover |
| Widget tests | The button pressed by a finger | Its fill changed from rest, with no focus inside it (a finger does not hover), and back to rest once let go | A finger's tap let go at once and shot after the same 300 ms leaves the fill as at rest, light and dark, with and without the request |
| Widget tests | The button held 2 s by a mouse | From a baseline of the button focused by Tab and then hovered (its primary focus checked), its fill changed while held, and back to the baseline once let go (`_heldBaseline`) | From the same baseline, light and dark, with and without the request: 2.1 s with no press, and a press let go at once and shot 2.1 s later, both leave the fill as the baseline, so the gate fails for both |
| Widget tests | The pixel read is the one meant | `_Shot.at` throws outside the capture; each text box with its rows above and below, and each edge walk's far end, checked inside | A pixel and a rectangle outside a 3 by 2 capture refused |
| Chromium | Light or dark; forced colours; `prefers-contrast` | The media queries match, and the page is drawn in the mode's colour, before measuring; all put back after, checked (`openIn`, `restore`). The page's colour tells light from dark only: it is the same with the request on and off | A page drawn in one mode is not the other's, and its media query is not the other scheme |
| Chromium | The request drawn on or off | Before every example `openIn` opens, good-material opened from a fresh load with the same settings, and its field's witness pixel read (`readWitness`, `web_tests/vo/v02_contrast_witness.js`): the darkest in and round the field in light mode, #46464F off and #000000 on; the lightest in dark mode, #C7C5D0 off and #FFFFFF on | In Chromium at the VoiceOver config's viewport, light and dark: the witness reads "off" with forced colours none and "on" with them active, so each assertion rejects the other state (also read so in WebKit once, locally, 2026-12-04, `docs/evidence/probes/v02/contrast_witness_webkit.txt`: WebKit is not on CI, so the VoiceOver gate checks it in every recording, below); on made-up colours, the outline's and the body text's colours read as neither |
| Chromium | Forced colours change nothing drawn on the bad examples | Every colour as without, while the good example of their kind changed in the same test | (the good example's change is the control) |
| Chromium | Focused | DOM focus on the control's element, and its outline (`leftStrip`) drawn changed from the same page unfocused, as Flutter draws focus (DOM focus alone can sit on an element Flutter does not draw as focused) | Tab that does not reach it fails (`focusByTab`); the button focused: the field's outline as at rest and no focus on it |
| Chromium | Hovered (the field, the button, `bad-hovered-error`'s field) | The element under the mouse is the target's own (`elementFromPoint`), the target's outline changed from rest, and the target without focus (a focus changes the outline too); Flutter's cursor as well | The mouse on the button: the field neither under the mouse nor changed; the field focused by Tab with the mouse off: its outline changed but it is focused and not under the mouse, so it fails as a hover |
| Chromium | The button held 2 s | `heldGate`: from a baseline of the button focused by Tab and then hovered (its DOM focus, and the button the element under the mouse), steady, the fill box changed in every pixel by more than 12 in a channel while held, with focus and hover kept; and back to the baseline once let go | In light and dark, with forced colours none and active: focus and hover alone, shot after the same 2 s, and a press let go at once and shot 2 s later, both fail the gate (no pixel changed); the press held passes it |
| Chromium | The pixel read is the one meant | The decoder's `at` throws outside the capture or for a fractional pixel; text boxes and edge walks checked inside | (as the widget tests') |
| Android | The contrast level | `settings get` reads it back before each example opens; the good examples drawn changed | The bad examples drawn the same with the good example changed at the same level |
| Android | A frame of the example drawn | Before anything is measured, settled screenshots are taken until the page beside the field reads one of the app's two page colours, #FBF8FF or #121318, the same at both contrast levels (`drawn`); after 15 s the test fails with the colour read. On CI's emulator a screenshot taken about a second after an example opened read #000000, with the example's nodes already in the tree (2026-12-04) | `theDrawnFrameWitnessRefusesAnUndrawnScreen`: a screen of #000000, or of white, is not a page |
| Android | No activity of the app running when the contrast level changes | Before every change of the level, and before it is put back, the app's activities are finished and the test waits until the lifecycle monitor has none left that is not destroyed (`closeApp`); after 10 s it fails with what is left. A change with the app open gives it a new start (FL-504), and on CI's emulator (API 35) that new activity, taken down by the next example's start or the test's end before its first frame was drawn, was followed each time by the emulator's "bad color buffer handle" and then by screenshots of #000000 for 15 s and more (run 47498989319: three tests running, about 70 s; runs 47385602775 and 47349612444, where V12, V13 and V14 failed after V02). No other class's batch logged the error (`docs/evidence/probes/v02/android_ci_black_frames.txt`) | `theClosedAppWitnessSeesAnOpenExampleAndNoneAfterClosing`: with an example open the lifecycle monitor lists its activity, and after `closeApp` none |
| Android | The settings put back, whatever the clean-up meets | After every test (`putBack`): the app closed, then each of the two settings put back and read back in its own guarded step, whatever the close threw (a runtime exception or an interrupt included) or the other setting did; every failure reported, added to the test's own failure if it failed; an interrupt cleared while the settings are put back and set again after. Before a change of the level, a close that throws leaves the level unwritten (`setContrast`). From the seventh review of pull request 226, Codex. A test stopped by an assumption (a level that did not take) whose clean-up then failed ends as a failure, an AssertionError with the assumption as its cause and the clean-up's failures added, since JUnit 4 reports an assumption as a skip without looking at what was added to it (`cleanUpReport`). The fault-injection tests' own clean-up, and night mode's (`inNight`), are guarded the same way, each setting in its own step (`putEach`, `fallback`). From the eighth review (Codex) | `theCleanUpPutsBothSettingsBackWhenTheCloseThrows` and `theCleanUpPutsBothSettingsBackWhenTheCloseIsInterrupted`: with both settings changed, a close made to throw, after a failing test and a passing one; both settings read back as before, the fault reported (added to the test's failure, or as the failure), the interrupt set again after the interrupted close. `aFailedCloseBeforeALevelChangeLeavesTheLevelAsItWas`: the level unchanged after either fault. `junitReportsACleanUpFailureAfterAnAssumptionAsAFailure`: five ends run through JUnit's own leaf runner (`ParentRunner.runLeaf`) under a JUnitCore of their own; an assumption with a failed clean-up counted a failure, not a skip, and with a clean one still a skip; a passing test with a failed clean-up a failure; a failing test its own failure with the clean-up's added. `aFailedFirstRestoreStillPutsTheSecondBack`: the first put made to throw an IOException; the second setting still put back and read back, the first still changed, its failure the one reported |
| Android | The keyboard removed, whatever its registration meets | Once the `uinput` session is open, anything the registration meets (a failed device read, an interrupt in a wait, the 10 s timeout) closes both of the session's descriptors before the constructor gives up, since the test never gets the keyboard to close; the original failure escapes with any failure to close added, and the interrupt status is kept (`V02Keyboard`). Its close runs each step whatever the other did, and `removeKeyboard` waits for the device to go even if the close threw. No screenshot bitmap outlives the read of its pixels: the screenshot and its copy are recycled whatever the copy or the read throws (`shot`). These are the file's only acquired resources: the `UiAutomation` and the app's activities belong to `TechniqueTest`, and the file starts no thread. From the ninth review of pull request 226 | `aKeyboardThatFailsAfterRegisteringIsRemoved`: the device read made to throw an IOException once it lists the keyboard, then the thread interrupted in the wait after the registration; each time the keyboard seen attached before the fault, the fault the one that escapes (the interrupt with its status kept), and the input device gone after; then another keyboard registers and is removed |
| Android | Night mode | `cmd uimode night` reads it back; the page drawn is the mode's own colour, #FBF8FF light and #121318 dark, before measuring | `theDrawnFrameWitnessRefusesAnUndrawnScreen`: each mode's page refused as the other's, and #000000 and white refused as either |
| Android | Focused | The node's focused flag, from a registered keyboard's Tab | (a Tab that lands elsewhere fails) |
| Android | CI's 320 by 640 at 160 dpi, scales 0 | `wm size`, `wm density` and the scales read back, and put back, checked | (the native run, the same tests at the emulator's own size) |
| Android | The pixel read is the one meant | `V02Shot.at` throws outside the capture; boxes and walks checked inside | `thePixelAccessorRefusesAPixelOutsideTheCapture` |
| iOS | Increase Contrast | The Settings switch read back after each turn; the good examples drawn changed | The bad examples drawn the same with the good example changed in the same run |
| iOS | Light or dark | `XCUIDevice.appearance` read back and the page drawn in its colour; a skip only when the Settings app's own background shows the mode was not drawn either | Settings drawing the mode while the app does not fails the test |
| iOS | Focused | `hasKeyboardFocus` | (a Tab that lands elsewhere fails) |
| iOS | The pixel read is the one meant | `Shot.at` stops the test outside the capture; text boxes and walks checked inside | `testThePixelAccessorRefusesAPixelOutsideTheCapture` (`inside`) |
| TalkBack | Light mode at the standard contrast level | Both set and read back, and, before TalkBack starts, good-material drawn on the #FBF8FF page with its label in the standard #46464F | The same witness refuses good-material drawn at the high level, in the same test |
| VoiceOver on iOS | Light mode with Increase Contrast off | The appearance set light and read back, the page drawn #FBF8FF, and good-material's label drawn #46464F, before the walk; the appearance put back by tearDown, checked | The tree tests' own measure with Increase Contrast on reads that label #000000 |
| VoiceOver on the web | Light, no forced colours, no contrast preference | Set with `emulateMedia`, not left to Playwright's defaults. Before each walk, in whichever browser it walks: good-material opened from a fresh load with forced colours active, its field's witness pixel read #000000, the request drawn on (the witness's own control in that browser); then opened again with the claimed settings, and read #46464F, the request drawn off (`readWitness`; the page's colour, #FBF8FF, is the same either way); then the walked example opened from a fresh load, its media queries matching and its page drawn #FBF8FF (light). Put back after, checked (`withClaimedAppearance`, `web_tests/vo/v02_contrast_witness.js`, logged `V02VOMEDIA`) | The "on" control before every walk, in the recording's own browser. `withClaimedAppearance` itself, run in the tree spec with a made-up walk: it passes and puts the media back; on a page whose media queries say "off" while forced colours are active, it fails at the "off" witness and never walks (the third review of pull request 226); on a page where forced colours never take, it fails at the "on" control and never walks (the fourth review) |
| VoiceOver on the web | VoiceOver put back as found | `pgrep -x VoiceOver` before and after; a quit by `killall VoiceOver`, whose exit 1, no process left, is nothing to quit (Codoki's review); the state read again after any restart or quit, whatever it said | On doubles: killall's 0, 1, another status and no status; a VoiceOver that quits by itself before the kill passes; a quit that fails otherwise fails the test, after a fresh read |
| VoiceOver on the web | Each field stop, re-read and end witness | `matchesStop` against the one field expected there (the error field's pattern only for the field in error) | A normal field read in the error's form, and the field in error read without it, are wrong in a re-read, a witness, and from the transcript's rows |
| VoiceOver on the web | The walk reached its end | The end witness: the move back at exactly the position recorded for the stop before the last, whatever it reads (that stop's words, a field's other form, or VoiceOver's help about it), and the move forward at the last stop's (`witnessBackHolds`, `witnessForwardHolds`; S17's rule, the sixth review of pull request 226); a re-read only at its stop's recorded position (`rereadProblem`); with no positions row, nothing holds | The move back reading the stop's own words at another position: "Email Required" twice on `bad-ignores-preference` (the review's case), a Material field's own words, and WebKit's Cupertino walks' heading, each moved away in the collector and in the committed recording's rows, are wrong |

What the tests skip or cannot see, and what each gives up:

- No hover and no press on Android and iOS (no pointer the tests can
  drive; XCUITest's press returns after the lift): `bad-hovered-error`'s
  defect is measured in the widget tests and Chromium only, and whether
  it shows with a mouse on Android or a pointer on iPadOS is not measured.
- The contrast level, Increase Contrast and forced colours are set before
  an example is opened on Android and iOS; a change while it is open is
  measured in the widget tests and on the web only (on Android it starts
  the app again, [FL-504](../flutter-limitations.md#fl-504); on iOS V12's tree test measured that it reaches a
  running app).
- On iOS, a test whose appearance does not reach the app is skipped, with
  the reason, only when the system's own drawing shows the setting did
  not take either (V01's review, 2026-12-03): the witness is the Settings
  app's background, not the app's page; where Settings draws the mode and
  the app does not, the test fails. On CI's iOS 26.5 simulator the dark
  appearance did not take for V01's tests. At CI's 160 dpi on Android, a
  text with no solid stroke (none had one there) is logged and not
  judged; at the emulator's own density every text must have one. A test whose Increase Contrast
  switch cannot be found or set in the simulator's Settings app is
  skipped, with the reason, and measures nothing (it happened once, on
  2026-12-03: every Increase Contrast test of one run was skipped so, and
  the same test passed in the next). On Android, a contrast level
  that does not read back skips the test the same way.
- On the web, Chromium only: WebKit's own CSS system colours did not
  change under emulated forced colours (the probe), and the examples were
  not measured in WebKit.
- The medium contrast level (0.5) is measured in the probe only.

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/v02](../evidence/probes/v02/README.md), with its
fixtures, its raw output, and the analyser (V01's, with its roles keyed by
theme set and mode). Every figure here is read from pixels; "read in the
source" marks what was not.

- **Material's widgets answer the request only through a theme.** With
  no high-contrast theme (the probe's set `a`, the catalog's situation),
  every Material fixture drew the same colours with the request as
  without it, on every layer that measured them (the widget tests;
  Chromium and WebKit under forced colours; the Android emulator at the contrast level 1.0, light and dark; the iOS simulator with Increase Contrast on, light only (below)). The colours come
  from the theme, and nothing in Material's widgets reads the flag (source
  read).
- **`ColorScheme.fromSeed(contrastLevel: 1.0)` raises every role the form
  uses**, as text on the page (#FBF8FF light, #121318 dark; probe set `s`,
  widget tests): `onSurfaceVariant` 8.88:1 to 19.97:1 (light) and 10.89:1
  to 18.55:1 (dark), `primary` 6.12:1 to 13.32:1 and 10.90:1 to 16.20:1,
  `outline` 4.27:1 to 13.20:1 and 5.87:1 to 16.28:1, `error` 6.14:1 to
  13.32:1 and 10.93:1 to 16.28:1. The page itself (`surface`) does not
  change. At `contrastLevel: 0.5` (set `n`) `outline` is 7.38:1 and
  8.74:1. `MaterialApp(highContrastTheme:, highContrastDarkTheme:)` drew
  the same colours as the set-`s` screen, chosen by the flag alone, in the
  widget tests, in Chromium and WebKit under forced colours (`/r/m2`),
  on the Android emulator at the contrast level 1.0 and on the iOS simulator with Increase Contrast on (light).
- **One default fails under that scheme: a hovered field in error**
  ([FL-522](../flutter-limitations.md#fl-522)): its label and edge are
  `onErrorContainer`, #FFFFFF on #FBF8FF (1.05:1) and #220001 on #121318
  (1.06:1), where without the request they are 8.90:1 and 14.36:1. At
  `contrastLevel: 0.5` `onErrorContainer` is 1.05:1 and 1.13:1 against the
  surface too (computed by `ColorScheme.fromSeed`, `roles_by_level.txt`).
- **The Material 2 schemes** (`ColorScheme.highContrastLight()` and
  `highContrastDark()`, set `m`): every text 9:1 or more but the dark
  scheme's `error`, #9B374D, 2.69:1 to 2.72:1 on the dark page (the widget
  tests' first build, `widget_tests_round1.txt`, and the probe); its
  `secondary`, #66FFF9, fills a `FilledButton.tonal` and a chosen segment at
  1.22:1 against the white page.
- **Cupertino's colours answer by themselves.** A `CupertinoDynamicColor`
  resolved against the context took its high-contrast variant with the
  request, on every layer that measured it (widget tests; Chromium and
  WebKit; the Android emulator, and the iOS simulator in light mode). As text on the light page (widget tests):
  `systemBlue` 3.82:1 to 7.19:1, `systemGrey` 3.10:1 to 4.97:1,
  `secondaryLabel` 3.38:1 to 4.16:1, `tertiaryLabel` and
  `placeholderText` 1.71:1 to 2.02:1; the default `CupertinoTextField`
  placeholder 1.64:1 to 1.93:1 against the page (V01's [FL-510](../flutter-limitations.md#fl-510) holds with
  the request), a `CupertinoListTile`'s subtitle 3.38:1 to 4.16:1 (V01's
  [FL-517](../flutter-limitations.md#fl-517) holds), a `CupertinoSwitch`'s on track 2.11:1 to 4.18:1; a
  `CupertinoButton` under a default `CupertinoThemeData` 3.82:1 to 7.19:1
  (its default fails 1.4.3 in light mode, V01's FL-242, and meets it only
  with the request). `cupertino_colors_computed.txt` has every
  `CupertinoColors` value's ratio, computed from the source's colours.
- **Cupertino widgets in a Material app keep the Material theme's
  primary.** A `CupertinoButton` and `CupertinoButton.filled` under the
  theme Material derives draw the Material scheme's `primary`, the same
  with and without the request (set `a`), and the high-contrast scheme's
  under set `s`. A `CupertinoCheckbox`'s fill did not change with the
  request (#007AFF, [FL-523](../flutter-limitations.md#fl-523), widget
  tests only).
- **A colour without a high-contrast variant stays.** The probe's e2
  (`CupertinoDynamicColor.withBrightness`) drew #6C6C70 and #AEAEB2 with
  and without the request; e1 (`withBrightnessAndContrast`) #3C3C43 and
  #EBEBF5 with it, on every layer that measured them (the Android emulator, light and dark; the iOS simulator, light).
- **The web: forced colours only, and Flutter's own colours.** Forced
  colours set the flag, in Chromium and WebKit, turned on before the page
  opened and while it was open; `prefers-contrast: more` did not, while the
  page's own media query matched it (V12's [FL-501](../flutter-limitations.md#fl-501), measured again in the
  probe and asserted by the web tree spec). The browser does not recolour
  Flutter's canvas ([FL-521](../flutter-limitations.md#fl-521)).
  `ThemeData(useSystemColors: true)` (set `y`): in Chromium, a page that
  first read the system colours with forced colours on drew its buttons in
  them (ButtonFace and ButtonText, white and black in the light forced
  palette); one that had read them before kept the old values. In WebKit
  the system colours did not change under emulated forced colours.
- **Android: the contrast level.** Set before the app started, 1.0 told the app
  `highContrast` true and 0.0 false, in every fixture's line, light and
  dark; every colour the analyser found on the emulator's screenshots was
  the widget tests' colour, to the digit (`devices_summary.txt`). Changed
  from 0.0 to 1.0 with `/r/m2` open, the app's line said `hc=true` 4 s
  later, with the same process id, and the high-contrast theme drawn; back
  to 0.0, `hc=false` (`android_probe.txt`; that the app starts again is
  V12's [FL-504](../flutter-limitations.md#fl-504), from its timestamps, not measured again here). The medium
  level, 0.5, told the app `highContrast` true, and the probe app's
  `MaterialApp` drew the same high-contrast colours as at 1.0
  ([FL-520](../flutter-limitations.md#fl-520)). Every setting read the same
  after the probe as before it (night mode was "yes" when the probe began,
  and was put back).
- **iOS: Increase Contrast** (the probe, on the iOS 27.0 simulator, 2026-11-28). Increase Contrast set with `xcrun simctl ui` before
  each run told the app `highContrast` true, and disabled false, in every
  fixture's line; with `/r/m2` open, the line said `hc=true` within a
  second of the switch's enabling and `hc=false` within a second of its
  disabling (`ios_probe.txt`). The colours on the simulator's light
  screenshots were the widget tests', but for `secondaryLabel`'s
  high-contrast colour, #797980 (4.11:1) where the widget tests drew
  #79787F (4.16:1). Dark mode: `XCUIDevice.appearance` set to dark read
  back dark, and the app was told light (`dark=false` on every line), as
  V12's probe found on this simulator; the probe's dark screenshots are
  light ones and are not analysed.

What the examples measured, by layer (logs: `widget_tests.txt`,
`web_tests.txt`, `android_tests_native.txt`, `ios_tests.txt` in the probe
folder; Android's at CI's size in `android_tests_320x640_animations_off.txt`):

| Example, without / with the request (light; dark) | Widget tests | Web (Chromium) | Android (Android 17 emulator, 1080 by 2424 at 420 dpi, 2026-12-03) | iOS (27.2 simulator, 2026-12-03) |
| --- | --- | --- | --- | --- |
| `good-material`, field label | 8.88 / 19.97; 10.89 / 18.55 | same | same | same |
| `good-material`, "Send" | 6.12 / 13.32; 10.90 / 16.20 | same | same | same |
| `good-material`, field edge and outline | 4.27 / 13.20; 5.87 / 16.28 | same | same | same |
| `good-material`, the line of text | 16.30 / 16.30; 14.35 / 14.35 (the page's text colour, section 5) | same | same | same |
| `good-cupertino`, placeholder on the field | 5.23 / 10.94; 9.50 / 17.73 | same | same | same |
| `good-cupertino`, edge against the page | 4.97 / 10.41; 8.39 / 15.67 | same | same | same |
| `bad-ignores-preference`, every colour | the same with and without | same | same | same |
| `bad-no-contrast-variant`, placeholder | 5.23 / 5.23; 9.50 / 9.50 | same | same | same |
| `bad-hovered-error`, label and error at rest | 6.14 / 13.32; 10.93 / 16.28 | same | same | same |
| `bad-hovered-error`, label and edge hovered | 8.90 / 1.05; 14.36 / 1.06 | 8.90 / 1.05; 14.36 / 1.06 | not measured (no pointer) | not measured (no pointer) |

"same" is the widget tests' figure to the hundredth; every text measured
in Chromium and on the emulator at its own size had a solid stroke and was
judged. At CI's 320 by 640 at 160 dpi, with the three animation scales at
0, no text had one (a 12 to 14 sp stroke is one pixel wide there), so the
texts were logged and not judged, and the edges, every colour comparison
and the witnesses were: every edge the same as at the emulator's own size,
and every text colour read the same but the error's, whose commonest
pixel there is an anti-aliased one. States with the request (the widget
tests and Chromium: focused, hovered, pressed, held 2 s; Android and iOS:
focused; Android's lowest, the Cupertino placeholder focused in light
mode, 10.94:1): every text 7:1 or more, the lowest "Send" held 2 s by a
mouse after Tab focus, 7.52:1 in dark mode (widget tests) and 7.57:1
(Chromium); without the request every text 4.5:1 or more but that same
held "Send" in light mode, 4.24:1 (widget tests) and 4.19:1 (Chromium),
[FL-524](../flutter-limitations.md#fl-524); the next lowest is "Send"
focused and hovered, 4.79:1 and 4.80:1.

What reaches the screen reader (the transcripts): iOS VoiceOver (the first walk, 2026-12-03, kept as
`docs/evidence/probes/v02/voiceover-ios-round1.txt`): the form "We reply within
two days.", "Email Text field Double tap to edit.", "Send Button"; the
Cupertino field "Email Required Text field Double tap to edit."; the field
in error, then with the error "Enter an email address", "Email\nEnter an
email address Text field Enter an email address Double tap to edit.": the
error in the name (merged there by the catalog's `TestId`, below) and again
as the hint after the role, 81 characters, over the 64 an expected utterance may have. The error became
"Not valid" (55 characters), and the walk passed on the iOS 27.2
simulator (`docs/evidence/V02/voiceover-ios.md`): "Email Not valid Text
field Not valid Double tap to edit." for the field in error, the rest as
above. TalkBack on the Android 17 emulator
(`docs/evidence/V02/talkback-android.md`), passed on its first walk of the
second run: each form "We reply within two days.", "Email / Edit box /
Double-tap to edit text. Actions available, use Tap with 3 fingers to
view", "Send / Button"; each Cupertino field "Email Required" with the
same role and hint; the field in error "Email Not valid," then an
utterance of white space, "Not valid", the role and the hint: the error
in the name and again as the hint, as on iOS (below). The first walk failed on that row alone, which had
been predicted as "Email, Not valid" with the role and hint
(`docs/evidence/probes/v02/talkback-round1-fail.md.txt`); the row was
written from what was heard.

The field in error carries its error twice, and half of that is this
catalog's test wrapper, not Flutter alone. `InputDecorator` gives the
field the error as its semantics hint (`Semantics(hint: errorText)`, read
in `input_decorator.dart`), which TalkBack and iOS VoiceOver read after
the role and the web engine writes as aria-description. The copy inside
the field's name comes from `TestId`'s `MergeSemantics`, which merges the
visible error Text, otherwise a node of its own, into the field's label
([FL-183](../flutter-limitations.md#fl-183); F06 marks its fields with
`Semantics(identifier:)` instead, for that reason). In an app without that
wrapper the error Text stays its own node, under the field: the words are
still met twice, once as the field's hint and once as that node, but not
inside one field reading. A widget test shows the nodes both ways
(`docs/evidence/probes/v02/error_node.txt`: without `TestId` the field's
label "Email", its hint "Not valid", and a node "Not valid" below it; with
it, the label "Email\nNot valid" and the same hint); what a screen reader
says without the wrapper was not measured. V02 keeps the wrapper the
brief asks for, so its transcripts show the merged reading.

Web VoiceOver: the principal's first recording (2026-12-03,
`docs/evidence/probes/v02/voiceover-web-round1-fail.md.txt` and its log)
failed on three walks, each a field reading the judge did not allow: the
field in error read "Email Required Not valid Not valid edit text" in both
browsers (the label, then the description), and in one browser
`good-cupertino`'s walk ended "Email Required edit text", "end of group",
with the end witness's move back reading the field's other form, "Email
Required Required edit text", at its recorded position. The error field's
pattern was widened to the forms its element can produce, and the
end-of-group witness takes a marked field's other form at exactly its
recorded position; judged again by the new rules, those three walks are
complete and the other seven unchanged.

The principal's second recording (recorded 2026-12-03, macOS 27.2.1,
Playwright's Chromium and WebKit, `docs/evidence/V02/voiceover-web.md`)
passed: "Result: PASS (10 passed (4.9m))", each of the ten browser and
example pairs complete on its first walk, no unresolved read, no re-read,
no help message, every end witnessed. The fields:
- The Material fields (`good-material`, `bad-ignores-preference`) read
  "Email Required Required edit text" in both browsers, in the walk and
  on the end witness's move back.
- The field in error read "Email Required Not valid Not valid edit text"
  in both browsers, in the walk and on the move back: its label with
  focus, then its description (the hint).
- The Cupertino fields (`good-cupertino`, `bad-no-contrast-variant`): in
  Chromium the walk read "Email Required edit text", then "end of group"
  at the page's bounds, recorded and not judged, and the move back read
  the field's other form, "Email Required Required edit text", at the
  field's recorded position; in WebKit the walk read "Email Required
  Required edit text" with no "end of group", the move back the heading
  and the move forward the field again.
- No Material walk ended with "end of group". WebKit's first walk's start
  row read the window's title and "Back button has keyboard focus" at the
  Back button; every other start read an empty phrase there.

The principal's third recording (2026-12-04, `docs/evidence/V02/voiceover-web.md`,
"Result: PASS (10 passed (5.3m))") was made after the first review's
sweep: the walk set the appearance and contrast preference it claims and
checked the media queries and the page's colour, and the judge matched a
field's re-read and end witness against that one field. The third review
found that check could not tell the request on from off: the page is
#FBF8FF either way. The walk then read a drawn witness of the request off
before each walk (section 6), and the principal's fourth recording
(2026-12-04, the one committed, "Result: PASS (10 passed (5.3m))") was
made with it. After the fourth review the gate also reads its own control
first, the witness "on" with forced colours active in the same browser
(WebKit cannot be checked on CI), so the web VoiceOver recording must be
made again; the fourth recording passes the judge from its rows and was
made behind the "off" witness, but not behind its control.

The evidence runs (2026-12-03, under the device lock): iOS tree, 19 tests
passed, none skipped, light and dark both drawn, on the iPhone 17
simulator, iOS 27.2 (an earlier run that day skipped all four Increase
Contrast tests when Settings' switch was not found; the same test passed
in the next run); iOS VoiceOver passed; Chromium, every test passed,
the committed web recording's included once it was recorded (second
recording, 2026-12-03). Increase Contrast
read disabled and the appearance light with `simctl` before and after each
run. Android, on the Android 17 emulator (Pixel_10a, 1080 by 2424 at 420
dpi), 2026-12-03: the tree tests passed (the evidence tool, and again at
the emulator's own size), TalkBack passed on its second run, and the tests
passed at 320 by 640 at 160 dpi with the three animation scales at 0 after
two fixes: the error's band is now found below the box's own bottom edge
(a fixed band from the top edge took in the bottom edge at that size), and
a text with no solid stroke is logged and not judged below 2 pixels a dp,
and fails at the emulator's own density. The contrast level, "High
contrast text", bold text, the font scale, the animation scales, the
accessibility services, night mode, the size and the density read the same
after every Android run as before it (null, null, null, 1.0, 1.0, 1.0 and
null, none, no, 1080 by 2424 at 420).

After the first review's sweep (2026-12-04, under the device lock): the
Android tree, TalkBack, and the Android tests at the emulator's own size
and at 320 by 640 at 160 dpi passed; the iOS tree, 20 tests, passed with
none skipped, and iOS VoiceOver passed. An earlier attempt at these runs
began with the simulator's text size at accessibility-medium, left by
another technique's run, and was stopped before its iOS tests ran; nothing
iOS from it is kept. The rerun read the text size "large" inside the lock
before starting, and its text size witness read the body line 20 points
high on every example. Every setting read the same after as before.

**Not done yet.** Hover and a press on Android and iOS; the medium
contrast level on Android beyond the flag (the app cannot tell it from
high, FL-520); forced colours on a real Windows contrast theme, and in
WebKit and Firefox; `prefers-contrast: less`; Cupertino's own widgets with
Increase Contrast on a device (measured in the widget tests and Chromium).

## 8. What is handed on

- **V01** (on main since pull request 223): [FL-510](../flutter-limitations.md#fl-510)
  and [FL-517](../flutter-limitations.md#fl-517) hold with the request (the
  default placeholder 1.93:1 and 2.62:1 against the page, `secondaryLabel`
  4.16:1 on the light page, measured here in the widget tests and
  Chromium); their entries do not say so yet, and can.
- **V03 Dark and light themes**: an app's `highContrastDarkTheme` is
  chosen only when the platform is dark and asks for more contrast; a
  `themeMode` of dark without a dark platform uses it too (source read,
  `_themeBuilder`).
- **The owner** (a question, not a change): whether the shared app
  (`lib/app/app.dart`) gets `highContrastTheme` and
  `highContrastDarkTheme`, so that every catalog screen answers the
  request, as a real app would (section 5, decision 2).
- **The principal** (a question, not a change): whether `good-material`
  should set `ButtonStyle.overlayColor` by hand so that its button keeps
  4.5:1 when focused by Tab, hovered and held
  ([FL-524](../flutter-limitations.md#fl-524), section 5), or keep
  Flutter's defaults with the gap recorded, as now.
- **The test wrapper round a field in error** (a question for review, not
  changed here): V02 wraps every field in `TestId`, as the brief asks, and
  its `MergeSemantics` puts the error into the field's name
  ([FL-183](../flutter-limitations.md#fl-183)); F06 marks its fields with
  `Semantics(identifier:)` instead. Doing so here would change every
  layer's field readings and need every transcript recorded again.
- **Material components with error states**: FL-522 is in
  `InputDecorator`'s defaults; any technique that shows a field in error
  under a raised contrast level meets it.

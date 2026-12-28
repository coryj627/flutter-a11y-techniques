# Spec: V06 Reflow and adaptive layout

Status: Draft 3 (2026-12-24): `good-scrolling-table`'s two buttons.
Draft 2 (2026-12-04) was written with the build; the principal's
decisions of 2026-12-04 and the owner's of 2026-12-24 are in section 5. Wave 5, visual preferences.
Flutter pin: 3.47.5.

Content reflows to a narrow width, and the text spacing a user sets loses
nothing. Text size is V05's (Text scaling, built alongside; section 8 says
what is handed on); how a setting reaches the app is V12's; orientation is
V07's.

## 1. Rule

At a width of 320 logical pixels nothing is cut off and nothing scrolls
sideways but content that needs its two dimensions, such as a data table;
a layout chooses its form by the width it is given. Text spacing set by
the user, up to WCAG 1.4.12's values, loses no content.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Limitation |

Every good example is Flutter's own widgets through their documented
parameters; none is a custom solution (section 5).

- **Android, applies.** 1.4.10 measured at 320 by 640 dp (the screen set
  to 320 by 640 pixels at 160 dpi by the tests, CI's size), from the
  accessibility tree and from screenshots. No Android setting changes text
  spacing: V12 measured the four overrides null on Android, so 1.4.12's
  defect of `bad-fixed-height` is not shown there.
- **iOS, applies.** No iPhone is 320 points wide. Measured on the shared
  iPhone 17 simulator (402 points; iOS 27.2) by the tests, and in the
  probe also on an iPhone SE (3rd generation) simulator, 375 points, the
  narrowest this Xcode offers for iOS 27.2 (made for the probe and
  deleted after). Display Zoom was not set: the simulator has no
  documented way to set it from a test, and it would change the shared
  simulator for every other worktree. A defect that needs less than 375
  points is not shown on iOS (`bad-extended-rail`'s cut page: section
  7). No iOS setting changes text spacing (V12: null).
  At 402 points and the default text size the table of
  `good-scrolling-table` fits, so it has no buttons there; their tests
  start the app at a larger text size (XXXL), where it does not fit.
- **Web, limitation**, the principal's decision of 2026-12-04 (section
  5, "Decisions"), citing FL-560 and FL-562. 1.4.10 is met: measured at
  320 by 640 CSS pixels and at 320 by 256 at a device pixel ratio of 4,
  what a 1280 by 1024 window at 400% gives a page. The measured gap is a
  user's text spacing override that is not drawn, or is drawn at the
  wrong size: of the four values the engine reads, `Text` applies three;
  the space after paragraphs reaches `MediaQuery` and no framework widget
  draws it ([FL-560](../flutter-limitations.md#fl-560)); letter and word
  spacing set in em are applied as the pixels of a 16-pixel font to every
  text, so a 22-pixel title gets 0.087 em where the user set 0.12
  ([FL-562](../flutter-limitations.md#fl-562)). Nothing is lost by
  either, so no example fails 1.4.12 by them; but R6 (section 4), that
  the user's spacing reaches the text, is not met, and no documented
  parameter fills the gap. What was tried, all on the pinned framework:
  - the framework's text widgets as they are, with the 1.4.12 style sheet
    added before the app ran and while it ran (Chromium and WebKit in the
    probe, Chromium in the tree spec): `Text` laid out with the line
    height, letter and word spacing, and no space after the paragraph;
    the page as tall as with no sheet (FL-560); the title wider by
    exactly the pixel figures of a 16-pixel font (FL-562);
  - a `Text` whose own style set the height, letter and word spacing (to
    1.0 and 0; probe s4): the overrides still applied, so a style cannot
    restore the user's em values;
  - every documented parameter of the text widgets and their styles,
    read in the source: `Text`, `RichText`, `SelectableText` and
    `EditableText` apply `MediaQueryData`'s `lineHeightScaleFactorOverride`,
    `letterSpacingOverride` and `wordSpacingOverride` and nothing else;
    none reads `paragraphSpacingOverride` (`Text.build` has a TODO for
    it); `TextStyle` has no paragraph spacing, and its `letterSpacing` and
    `wordSpacing` are logical pixels, with no em unit; `StrutStyle` and
    `TextHeightBehavior` change the line box, not the space after a
    paragraph; the overrides are single numbers in pixels, as the engine
    measured them on its 16-pixel paragraph, so the font size they were
    meant for is not passed on.
  Not tried, and not built: reading
  `MediaQuery.maybeParagraphSpacingOverrideOf` and adding the space after
  each paragraph, or scaling the letter and word spacing by each text's
  size over 16; either would be a mechanism of the app's own, which the
  framework-widget-first rule does not allow as a good example. Under the
  owner's rule of 2026-11-23 that is a limitation, with no good example
  for R6's paragraph spacing.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.10 Reflow](https://www.w3.org/TR/WCAG22/#reflow) | Every 1.4.10 example has content wider than 320 logical pixels in some form: five tags, a line, a table, navigation |
| [1.4.12 Text Spacing](https://www.w3.org/TR/WCAG22/#text-spacing) | Two examples are a paragraph whose box does or does not grow with the spacing |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | A table that scrolls sideways has columns that are seen only by scrolling it |

How each applies, as written, with its exceptions:

- **1.4.10.** Content can be presented without loss of information or
  functionality, and without scrolling in two dimensions, for vertically
  scrolling content at a width equivalent to 320 CSS pixels, except for
  parts that require two-dimensional layout for usage or meaning;
  [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
  names data tables among them, and says 320 CSS pixels is a 1280-pixel
  window at 400%. Every example screen scrolls vertically (the app's
  `PageScaffold`). So: a list of tags that scrolls sideways
  (`bad-scroll-row`) fails, two dimensions for content that does not need
  them; a data table that scrolls sideways in a page that reflows
  (`good-scrolling-table`) is the exception, applied as written: the
  table alone scrolls, and its rows and columns keep their meaning only
  side by side. A line cut off at the screen's edge
  (`bad-fixed-width`) and a page squeezed beside a wide rail until its
  lines are cut (`bad-extended-rail`) are loss of information. A failure
  is claimed for the platform and width it is measured at.
- **1.4.12.** In content implemented using markup languages that support
  the text style properties, no loss of content or functionality occurs
  when line height is set to at least 1.5 times the font size, spacing
  after paragraphs 2 times, letter spacing 0.12 times, and word spacing
  0.16 times, and no other style property changes; its exception is for
  languages and scripts that do not use a property (none here: every
  text is English). Flutter's web output draws text into a canvas, not
  markup text, but its engine reads a user's text spacing style sheet
  and the app applies it (V12; section 7), so the criterion is applied
  on the web as written, with the style sheet the criterion's test uses.
  Android and iOS have no setting for these properties (V12 measured
  the overrides null), so on them no example can be tested against
  1.4.12 and none is said to fail it. `bad-fixed-height` fails 1.4.12 on
  the web: with the spacing its third line is cut off.
- **2.1.1.** All functionality of the content is operable through a
  keyboard interface, without specific timings; its exception is for a
  function that depends on the path of the user's movement (scrolling to
  a column does not). So a keyboard must be able to bring every part of
  the table into view. `good-scrolling-table` had this gap until
  2026-12-24 (section 7) and has two buttons for it now. `bad-scroll-row`
  is listed for 1.4.10, its one defect; that in WebKit no key reaches its
  hidden tags either (in Chromium the browser's own Tab stop does, section
  7) follows from the same defect, the sideways scroll.
- **None fails** where none is listed: the good examples fail neither
  1.4.10 nor 1.4.12 at the widths measured, and `good-scrolling-table`'s
  table can be scrolled with the keyboard at 320 by 640. 2.1.1 is claimed
  for that table only. Scrolling the page itself with a keyboard was not
  tested here and is not claimed; it is in
  [I14](I14-scrolling-regions.md).

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Content reflows at a narrow width: nothing truncated, no sideways scrolling for text | [iOS: Responsive Layouts](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ResponsiveLayouts.md) ("without truncation or requiring horizontal scrolling"), [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) |
| R2 | Only content that needs two dimensions scrolls in two | Understanding 1.4.10 (its exception, data tables among its examples) |
| R3 | The layout adapts to the width it is given, not to the device | [Android Compose: Adaptive Layouts](https://github.com/cvs-health/android-compose-accessibility-techniques/tree/main/app/src/main/java/com/cvshealth/accessibility/apps/composeaccessibilitytechniques/ui/adaptive_layouts) (its example switches on the window's width size class, Compact, Medium and Expanded), iOS: Responsive Layouts ("Use size classes to create layouts"), [Flutter docs: Adaptive and responsive design](https://docs.flutter.dev/ui/adaptive-responsive) |
| R4 | No fixed width or height that cuts content | iOS: Responsive Layouts ("Avoid forcing content into a fixed horizontal layout"), [Android View: Text Resizing and Reflow](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/TextResizingAndReflow.md) ("do not put `TextView` controls in a fixed-height layout container") |
| R5 | Text spacing up to 1.4.12's values loses no content | [Understanding 1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html), Android View: Text Resizing and Reflow (no `maxLines`, no fixed height) |
| R6 | The text spacing a user sets reaches the text | Understanding 1.4.12 (its intent: that people can override an author's text spacing), [`MediaQueryData.letterSpacingOverride`](https://api.flutter.dev/flutter/widgets/MediaQueryData/letterSpacingOverride.html) and the other three overrides |
| R7 | Content that scrolls can be scrolled with the keyboard alone | [WCAG 2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard); the framework gives a scroll view no focus and no key of its own (Flutter 3.47.5, read in the source: `widgets/scrollable.dart`, `widgets/scroll_view.dart` and `widgets/single_child_scroll_view.dart` make no `FocusNode`) |

The Android View reference's other advice, `sp` units for text size, is
V05's. The iOS reference's orientation advice is V07's.

Flutter references for the mechanisms used:

- [`Wrap`](https://api.flutter.dev/flutter/widgets/Wrap-class.html) (`spacing`, `runSpacing`)
- [`Row`](https://api.flutter.dev/flutter/widgets/Row-class.html) and [`Expanded`](https://api.flutter.dev/flutter/widgets/Expanded-class.html)
- [`SingleChildScrollView`](https://api.flutter.dev/flutter/widgets/SingleChildScrollView-class.html) (`scrollDirection: Axis.horizontal`) and [`DataTable`](https://api.flutter.dev/flutter/material/DataTable-class.html)
- [`ScrollController.jumpTo`](https://api.flutter.dev/flutter/widgets/ScrollController/jumpTo.html), [`ScrollMetricsNotification`](https://api.flutter.dev/flutter/widgets/ScrollMetricsNotification-class.html) (whether the table fits, by the scroll view's own metrics) and [`TextButton`](https://api.flutter.dev/flutter/material/TextButton-class.html), its focus ring through its own `style` as in S10 ([FL-430](../flutter-limitations.md#fl-430))
- [`LayoutBuilder`](https://api.flutter.dev/flutter/widgets/LayoutBuilder-class.html), [`NavigationBar`](https://api.flutter.dev/flutter/material/NavigationBar-class.html), [`NavigationRail`](https://api.flutter.dev/flutter/material/NavigationRail-class.html); 600 logical pixels, the compact width's end in Material's window size classes, as the Compose reference uses
- `Text` with no fixed height; the overrides of `MediaQueryData` it applies (`Text.style`'s documentation: the platform "may override" its height, letter and word spacing)

The full set in the pinned framework for this subject (source read):
layout by the width given, `LayoutBuilder`, `MediaQuery.sizeOf`,
`OrientationBuilder`; widgets that wrap or stack, `Wrap`, `Flow`,
`OverflowBar`, `Flex` (`Row`,
`Column`) with `Flexible` and `Expanded` (`FlexFit`), `Spacer`,
`FittedBox` (scales down: text size, not reflow), `IntrinsicWidth`;
scrolling in one axis, `SingleChildScrollView`, `ListView`,
`CustomScrollView`, `Scrollbar`; tables, `DataTable`,
`PaginatedDataTable`, `Table`; navigation, `NavigationBar`,
`NavigationRail` (`extended`, `minExtendedWidth` 256 by default),
`NavigationDrawer`; text, `Text` (`softWrap`, `maxLines`, `overflow`),
`TextStyle` `height`, `letterSpacing`, `wordSpacing`, `StrutStyle`
`height`, `TextHeightBehavior`, and `MediaQueryData`'s
`lineHeightScaleFactorOverride`, `letterSpacingOverride`,
`wordSpacingOverride` and `paragraphSpacingOverride` (`Text`,
`SelectableText` and `EditableText` apply the first three; none applies
the fourth, FL-560). `TextStyle` has no paragraph spacing.

Radix comparison bar: none; the bar is the browser's own reflow of HTML at
320 CSS pixels, and 1.4.12's style sheet.

### Material, Cupertino, and the widgets layer

The layout widgets are the widgets layer's (`Wrap`, `Row`, `Expanded`,
`LayoutBuilder`, `SingleChildScrollView`, `Text`). Material:
`good-wrap`'s tags take the theme's outline colour; `DataTable`,
`NavigationBar` and `NavigationRail` are Material's. Cupertino: no
example. Cupertino has no table, no rail and no wrap of its own; its
`CupertinoTabBar` is a bar at the bottom of a `CupertinoTabScaffold`,
which the catalog's one `MaterialApp` screen cannot host as an example,
and its text and layout reflow by the same widgets-layer widgets.

## 5. Examples

The tags are "Vegan", "No nuts", "Organic", "Low salt", "Low fat". The
line is "Your order ships on Monday and arrives in three days." The
destinations are Home, Search and Profile, each with a page line ("Home:
your recent orders and the items you saved."). The paragraph is
"Delivery is free on orders over 20 pounds. Orders placed by noon ship
today."

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-wrap` | Material | Five tags that start a new row where a row is full | `Wrap(spacing: 8, runSpacing: 8)` | R1, R2 |
| `good-expanded` | Widgets layer | An icon and a line that wraps beside it | `Row` with the text in `Expanded` | R1, R4 |
| `good-scrolling-table` | Material | A table of four columns that scrolls sideways on its own, with Scroll left and Scroll right under it where it does not fit | `DataTable` in `SingleChildScrollView(scrollDirection: Axis.horizontal)`; two `TextButton`s that move its `ScrollController` | R1, R2, R7 |
| `good-navigation-by-width` | Material | A bar under the page below 600, a rail beside it from 600 | `LayoutBuilder`, `NavigationBar`, `NavigationRail` | R1, R3 |
| `good-text-spacing` | Widgets layer | A paragraph with no fixed height | `Text` | R5, R6 |

No good example is a custom solution. The register's rows are in
[custom-solutions.md](../custom-solutions.md#v06-reflow-and-adaptive-layout).
The tags are text in an outlined box, not Material's `Chip`, which is a
checkbox on the web ([FL-561](../flutter-limitations.md#fl-561)).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-scroll-row` | `good-wrap`'s tags in a `Row` in a sideways `SingleChildScrollView`: on a narrow screen the tags past the edge are reached only by scrolling sideways, in a page that scrolls down | R1, R2 | 1.4.10: the web at 320 and at 400%, Android at 320 dp, iOS at 402 points |
| `bad-fixed-width` | `good-expanded`'s line in a `SizedBox` 400 wide: on a narrow screen it runs past the edge and is cut off | R1, R4 | 1.4.10: the web at 320 and at 400%, Android at 320 dp, iOS at 402 points |
| `bad-extended-rail` | `good-navigation-by-width`'s rail, `extended: true` at every width: it is 256 wide, and at 320 the page beside it is a strip about 20 wide whose lines are cut off | R1, R3 | 1.4.10: the web at 320 and at 400%, Android at 320 dp; not shown on iOS at 402 points, where the strip is about 100 wide and its lines fit |
| `bad-fixed-height` | `good-text-spacing`'s paragraph in a `SizedBox` 41 high, two lines of body text: with 1.4.12's spacing it is three lines of 21, and the third is cut off | R4, R5 | 1.4.12, the web; none on Android and iOS, which have no text spacing setting |

### Decisions

The principal's, of 2026-12-04, on the engineer's questions:

1. **The web is a limitation**, citing FL-560 and FL-562: a user's text
   spacing override that is not drawn, or is drawn at the wrong size, is
   the measured gap, and no documented parameter fills it (section 2
   says what was tried).
2. **FL-561** (`Chip` a checkbox on the web) stays recorded where it is,
   and is handed to the C-series (`Chip`); V06 does nothing more with it.
3. **FL-563**: `good-navigation-by-width` keeps the framework's
   `NavigationRail` from 600 wide (framework widget first), with the gap
   stated on the example's doc so that a reader is not misled; the
   statuses are unchanged, and the gap is handed to the navigation
   techniques of wave 8. The bar is not kept at every width.

The owner's, of 2026-12-24:

4. **`good-scrolling-table` gets two buttons**, Scroll left and Scroll
   right, under the table. Both stay enabled at the table's ends, where
   they do nothing: a button that is disabled while it has keyboard focus
   loses it to another control
   ([FL-633](../flutter-limitations.md#fl-633)). Where the table fits
   there are none. The bad examples do not change.

### Not built

- **`OverflowBar`**: measured in the probe (o1, o2): three buttons in an
  `OverflowBar` stacked at 320 and stood in a row at 1280; in a `Row`
  the last two ran past the edge at 320. It is the same reflow as
  `good-wrap` for a row of buttons, and an example of it would add
  buttons, keys and activation for no new measure.
- **A row that overflows with no scroll view** (probe w2, f4): it is
  `bad-fixed-width`'s defect by another widget. On Android the parts past
  the edge were not in the accessibility tree at all (probe, 320 dp):
  TalkBack could not reach them either.
- **A table with no scroll view** (probe t2): its last column ran past the
  edge and was cut at 320 on every platform measured; `bad-fixed-width`
  is that defect.
- **`maxLines` with an ellipsis** (probe s3): cut at 320 with no spacing
  already; it is text size and truncation, V05's.
- **A text spacing setting on Android or iOS**: there is none (V12).

## 6. Assertions by layer

### Every state a test claims, its witness, and its control

Each witness is something other than what is measured, that only the
claimed state satisfies; its control is the neighbouring state, which
the witness is shown to refuse.

| State | Layer | Set by | Witness, other than what is measured | Control that shows the witness can fail |
| --- | --- | --- | --- | --- |
| A width of 320 by 640 (and 1280 by 800) | Widget tests | `tester.view.physicalSize`, a pixel ratio of 1 | The example screen's `MediaQuery` size is exactly the size set (`_screenIs`) | Opened at 375 by 640 and at 321 by 640, the witness refuses 320 |
| The navigation's form by the width it is given | Widget tests, web | The screen's width | The width the example's `LayoutBuilder` is given (widget tests); the tab list or the rail's buttons (web) | At 599 (a window of 631) a bar, at 600 (632) a rail: the form changes exactly there |
| A width of 320 by 640 dp | Android | `wm size 320x640`, `wm density 160` from the test's shell; the size and density read first, each required readable (a "Physical" line; an empty reply, as `wm`'s errors give through the test's shell, or error text stops the test before any change, so an override there is never lost to a reset), the overrides put back (reset where there was none), the size and the density each on its own with its own read-back, and checked after, with the size and density they give; every clean-up failure collected and added to the test's failure, never replacing it, and thrown as a failure where the test passed or an assumption skipped it (`narrow`) | `wm`'s effective size and density read 320x640 and 160: the override, or the physical value where there is none (Android keeps no override when the value asked for is the screen's own, measured, as on CI's emulator, 320x640 at 160 already); the display reads 320 by 640 pixels and 320 by 640 dp (`screenIs320x640`), and each screenshot measured is 320 by 640 pixels | The predicate refuses 375 and 321 wide, the emulator's own 1080 by 2424 at 420, 320 by 640 pixels at 320 dpi, the overrides read before the display has changed, and nothing read from `wm`; the reading takes the override over the physical value and gives nothing for neither; and on the device, the emulator's own size and density asked for leave no override, the wait still sees them taken, and the put-back leaves the overrides as found (CI's case, made locally); through the test's shell seam, an empty or error first reading of the size, or of the density, throws and runs no write and no reset, while a reply of "Physical" lines only sets, runs the test, and resets; a throw putting the size back still leaves the density put back and read back, and the other way round, with the test's own failure thrown and the clean-up's suppressed in it, the clean-up's thrown where the test passed, and thrown as a failure, the assumption suppressed in it, where an assumption skipped it; the emulator's own size is what is read before and put back |
| A width of 480 by 640 dp, where the table fits | Android | `wm size 480x640`, `wm density 160`, as for 320 by 640, put back the same way | `wm`'s effective size and density and the display's pixels and dp read 480 by 640 at 160 (`atScreen`) | 320 by 640, where the two buttons are there |
| The text size XXXL, at which the table does not fit | iOS | The launch argument `-UIPreferredContentSizeCategoryName UICTContentSizeCategoryXXXL` | The table's right end out of view, and the two buttons there | The default text size, where the table fits and has no buttons |
| The simulator's width, 402 points | iOS | not set (cannot be): the iPhone 17 here, the iPhone 17 Pro on CI, both 402 | The app's window frame, asserted 402 (`widthIs402`) by every test, and each screenshot measured is the window at its scale, pixel for pixel | The predicate refuses 375, 320, 401.5, 403 and 440 |
| 320 by 640, 320 by 256 at 4, 1280 by 800 | Web | Playwright's viewport and scale factor | `window.innerWidth` and `innerHeight` exactly the size (`viewportIs`), `devicePixelRatio` exactly the factor, and each screenshot measured the viewport at that ratio, pixel for pixel | The predicate refuses 375, 321 and 641; a ratio not set fails its exact read |
| A drawn, settled frame in light appearance, before a pixel measure | Android, iOS, web | the app's launch and theme; no appearance is set | Screenshots taken until two in a row are the same (inside the emulator's frame on Android) and the page's colour level with the band is the light page's, #FBF8FF (on iOS within 2 a channel); web also `prefers-color-scheme: dark` false | A screen not drawn yet (black) or another page colour is waited for, then fails with the colour read |
| No sideways scroll | Web | the layout | The document's scroll width not past its client width, and `scrollX` 0 (`documentSideways`) | A 400-pixel element added to the page makes it true |
| The row scrolled sideways | Widget tests, Android, iOS, web | A drag, `ACTION_SCROLL_FORWARD`, a swipe, the wheel | The last tag's rectangle moving onto the screen; on the web also a middle tag (`tag-3`) moving left as far as the last did and more than 20; the page not moved: the "Example" heading at its height before, with a control at 256 high that makes its own state: the page wheeled toward the side it has room on (read from its scroll element's `scrollTop` and room, logged), up to 20, and back, the wheel repeated until the move is made (one wheel moves the page a quarter as far on CI's Linux Chromium as on macOS's, measured), each way the heading moving more than half a pixel, the middle tag (less the view's lift) with it, and the page's `scrollTop` as far; the tags one row before and after, every top the same to half a pixel (good-wrap's tags, 40 apart, refused); each tag lifted from its own height before by exactly the view's `scrollTop`, at most its vertical room and at most 2 ([FL-564](../flutter-limitations.md#fl-564): the engine writes the sideways offset to `scrollTop`; measured 2 on CI's Linux Chromium at both sizes, 0 on macOS's Chromium, which has no room), with the write reproduced on macOS by adding 2 pixels of room, where the view has less than 2 of its own (the pointer placed from the view's box read before each wheel; the lift asserted against the measured room; Flutter keeps the sideways view's `scrollLeft` at 0, measured, so it is no witness; the first tag is clipped at the view's edge) | Before it, the last tag's rectangle is past the edge |
| Text spacing on | Widget tests | A `MediaQuery` above the app with the four overrides (as the engine gives them for a 16-pixel root) | The style each paragraph is laid out with: height 1.5, letter spacing 1.92, word spacing 2.56; and `MediaQuery`'s four values at the screen | With no spacing, the same reads show the theme's own style and null overrides |
| Text spacing on | Web | 1.4.12's style sheet added before the app runs, or while it runs | Drawn: the "Example" heading, seven letters, wider than drawn plain by seven letter spacings of 1.92 (within 1.5) and taller (`spacingDrawn`); and what the engine reads, the style Chromium computes for its measurement paragraph (24, 1.92, 2.56, 32 pixels) | With no sheet the engine reads its own 100 pixels each and the heading is as drawn plain; with half the letter and word spacing (and the line height) the witness refuses the heading's width |
| The space after paragraphs set (FL-560) | Web | The sheet's paragraph rule alone | Drawn by the browser on two markup paragraphs of the test's own, outside the app: 32 pixels between them; and the engine's read of 32 | With the sheet turned off, 0 between them |
| A destination selected | Widget tests, Android, iOS, web | A tap, a click, or Tab and Enter | The destination's selected flag (`isSelected`, `aria-selected`) and the page line's text | Before the tap, Home is selected and the page is Home's |
| VoiceOver on and off | iOS VoiceOver | `XCUIVoiceOverService`, read first and put back (V06VoiceOverState) | The service's own state, read back | Doubles of the service (`V06FakeVoiceOver`), each failure asserted by its message |
| VoiceOver on the Mac | Web VoiceOver | Guidepup, in V06's state fixture | `pgrep -x VoiceOver` before and after, and again after any restart or quit, whatever it said; `killall VoiceOver`'s status 1 alone is nothing to quit, any other status or a timeout fails | Doubles of the Mac and of `killall`, in the web tree spec |
| TalkBack on | TalkBack | `tool/talkback.py` (shared) | TalkBack in the enabled services | The walk skips unless it is |

No device or web test sets an appearance, a text size or an animation
scale, except `good-scrolling-table`'s iOS keyboard test and its last
VoiceOver walk, which start the app at the text size XXXL. The
pixel measures assume the light page only through their witness above;
the examples have nothing that animates but the navigation bar's
indicator, which no test reads. The Android suite is run once at 320 by
640 at 160 dpi with the three animation scales at 0, as CI's emulator
starts, and they are put back and read back after (section 7).

### The measures

- **Widget tests: the reflow measure** (`_measure`). Under the example:
  the layout errors the framework reported (an overflowing `RenderFlex`);
  every horizontal `Scrollable` with room to scroll; every paragraph whose
  right edge is past the screen's and that is not inside a sideways
  scrollable; every paragraph whose box is shorter than its laid-out
  lines, or that hit its line limit. Each part has a bad example that
  trips it (`bad-fixed-width`: an overflow and past the edge;
  `bad-scroll-row`: sideways; `bad-extended-rail`: cut;
  `bad-fixed-height` with spacing: cut).
- **All of the table, by keyboard.** What part of the table is in view is
  read before and after each press of a button, from the headers' places
  and a `DataTable`'s margin of 24 outside the first and the last; what
  has been in view must add up to the whole table, from its left end to
  its right. The control is the start: some of the table is out of view
  then.
- **The buttons, as a screen reader presses them.** A screen reader asks
  the button's node for its action; a button could answer a touch and a
  key and not that. So the action itself is performed, not a tap: the
  semantics tap action in the widget tests, `ACTION_CLICK` on Android,
  VoiceOver's VO-Space on the web. The table's place is read before and
  after, from its headers. Not on iOS: `XCUIVoiceOverService` (Xcode 27.2,
  its header read) has `moveForward`, `moveBackward`, `moveIn`, `moveOut`
  and `currentSpeech`, and no activation, and XCUITest's `doubleTap()`
  with VoiceOver on acts on what is under it, not on what VoiceOver's
  cursor is on ([C04's probe](../evidence/probes/c04/README.md)).
- **Pixels: ink at the right edge** (`edgeInk`, the same on the web,
  Android and iOS): the pixels of the screenshot's last two columns over
  the rows of a part's band unlike the page's colour (the commonest of
  the 8 pixels at the left edge over the same rows) by more than 12 in a
  channel. It cannot see a cut that is not at the right edge (a cut
  inside the screen, such as `bad-extended-rail`'s and
  `bad-fixed-height`'s, is measured by the element's size instead), nor
  ink paler than 12 from the page. Every read is checked to lie inside
  the screenshot, and a read outside throws; every band, rectangle and
  frame is refused, never clipped, when it is empty or not wholly inside
  the screenshot (on iOS a frame in points is compared as floating point
  before any conversion to Int, so a null, infinite or huge frame such as
  `CGRect.infinite` is refused, not a trap). Each layer has negative
  controls past all four edges, for a band (past the top, the bottom,
  empty, upside down), a rectangle or frame, and a pixel (past the
  right edge, where flat indexing would wrap into the next row, the
  left, the top and the bottom); each control asserts the message of the
  guard that must refuse it, so that losing that guard fails the control
  even when a later read would also throw. The screenshot's own form is
  checked: the web's PNG decoder reads 8-bit RGB and RGBA only and throws
  on any other colour type, bit depth, interlacing, data length or filter
  type; Android reads an ARGB_8888 bitmap only; iOS an image of 8 bits a
  channel, 32 a pixel, in an RGB space only.
- **Element sizes.** An element's rectangle is clipped to the window on
  the web and on Android (probe), so a part past the edge is seen by
  pixels, not by its rectangle. A part cut inside its box is seen by its
  box: `bad-extended-rail`'s page fills its 240-high box at a width of
  about 20; `bad-fixed-height`'s paragraph stays 41 high while
  `good-text-spacing`'s, the same text at the same width and spacing,
  grows to 63 (the control: both are two lines with no spacing).

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, light and dark: the four guidelines. Every good example at 200% text on 320 by 640: no overflow, no text cut or past the edge, nothing sideways but the table. Each example's nodes after the "Example" heading, in order, with identifiers and labels; the table's table, row, header and cell roles. 1.4.10 at 320 by 640, with 1280 by 800 as the control: `good-wrap` clean, in more rows than when wide; `bad-scroll-row` one sideways scrollable, its last tag past the edge until dragged, in a page that scrolls down, clean when wide; `good-expanded` clean, more than one line; `bad-fixed-width` a `RenderFlex` overflow and the line past the edge, its box 400 wide, clean when wide; `good-scrolling-table` the table's own sideways scrollable only, clean when wide; `good-navigation-by-width` a bar and no rail at 320, a rail and no bar at 1280, clean in both, each destination selecting its page by tap and by Tab and Enter, in both; `bad-extended-rail` the page cut, under 48 wide, the rail 256, clean when wide. 1.4.12: `good-text-spacing` at 320 and 1280 laid out with the spacing (the witness), taller, not cut; `bad-fixed-height` at 1280 (the test font draws each letter as a square, so at 320 the paragraph is five lines and too tall for its box with no spacing at all) whole without the spacing and cut with it; the paragraph spacing reaching `MediaQuery` and changing no height (FL-560). 2.1.1, `good-scrolling-table` at 320 by 640: Tab, then Enter or Space, at 100% and 200% text, brings every pixel of the table into view and back, focus staying on the button at both ends; each button's semantics tap action does the same, with the platform set to Android and to iOS, one more at each end moving nothing; a press moves four fifths of the view; right-to-left; the buttons there exactly where the table does not fit; the window widened with focus on either button (the buttons go, focus goes to Back) and narrowed again; text enlarged while it is open; the focus ring, light and dark; `bad-scroll-row` moved by none of the framework's keys (Arrow Right, Page Down, End, Control and Arrow Right), with Control and Arrow Right shown to scroll a sideways view that has the focused button in it |
| L3 web | At 320 by 640: each example's identified parts in order with their texts, no checkbox; the table's roles; the bar a tab list of three tabs, Home selected, and at 1280 three buttons; the rail's buttons. 1.4.10 at 320 by 640 and at 320 by 256 at 4 (the example scrolled into view with the wheel first), each size and pixel ratio read back and 375 and 321 refused: the document never scrolls sideways (by construction: Flutter fixes the body to the window with its overflow hidden, asserted; the control widens the document's root); `good-wrap` every tag on the screen, more than one row, no sideways scroll view, no ink at the edge; `bad-scroll-row` one sideways scroll view with room, the last tag past the edge until scrolled with the wheel, a middle tag moving with it, one row; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` its element clipped to the window, one line, ink at the edge, nothing to scroll; `good-scrolling-table` one sideways scroll view, with the table in it, and the document not; `good-navigation-by-width` tabs side by side under the page, the page over 200 wide, a click selecting its page; `bad-extended-rail` the rail over 200 wide, the page under 48, filling its box or the window. At 1280 by 800, the controls: nothing scrolls sideways, the 400-wide line fits, the rail's page fits its box. The navigation is a bar at a window of 631 (599 given) and a rail at 632 (600 given). Keyboard: Tab reaches Profile and Enter selects it, at 320 and 1280; `good-scrolling-table`'s two buttons, named by their texts and enabled at both ends, none at 1280; Tab, then Enter or Space, brings every pixel of the table into view and back (Chromium); the window made wide while a button has focus, and narrow again. 1.4.12: the control (no sheet: the engine's own values, both paragraphs two lines); the sheet before the app runs and while it runs: the rendered witness (the "Example" heading's ink wider by six letter spacings of 1.92 pixels, within 1.5, and its box taller; no sheet and half the spacing refused), `good-text-spacing` grows, `bad-fixed-height` stays 41 and is shorter than its lines; FL-560 (the markup's own paragraphs 32 apart with the sheet, 0 with it disabled, while Flutter's paragraph grows by nothing); FL-562. The edge measure, the PNG decoder (refusing other colour types, depths, interlacing and filters) and the region reads on made-up pixels, refusing past every edge. The examples marked for "end of group" are those whose last element is inside a group. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V03's cases, on V06's screens); the committed transcript re-judged from its rows (recorded on 2026-12-25) |
| L3 Android | At 320 by 640 dp (`narrow`): each example's identified parts, every one reached (scrolling the page, or the sideways scroll view, to it), in order, with their names, none clickable but the table's two buttons, each an enabled `android.widget.Button`; the destinations, one each, clickable, Home selected. `good-wrap` every tag wholly on the screen, more than one row, no sideways scroll view, no ink at the edge; `bad-scroll-row` one `HorizontalScrollView`, the last tag not wholly on the screen until it is scrolled forward, one row, the page a `ScrollView`; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` the line reaching the edge, one line, ink at the edge; `good-scrolling-table` one sideways scroll view, the table's, every cell reached; Tab, then Enter or Space, on its two buttons brings it from its left end to its right and back, by less than the view, focus staying on the button at both ends; `ACTION_CLICK` on each button's node does the same, one more at each end moving nothing; at 480 by 640 dp, where it fits, no button; `good-navigation-by-width` destinations side by side under the page, each selecting its page; `bad-extended-rail` the rail over 200 dp, the page under 48 filling its 240-dp box; the text spacing paragraphs two lines and the same height (no setting). The edge measure on made-up pixels. TalkBack walked at 320 by 640 dp |
| L3 iOS | At the simulator's width, read: each example's elements after the heading (type, label, identifier). `good-wrap` every tag on the screen, more than one row, no ink; `bad-scroll-row` the last tag past the edge until swiped, one row; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` reaching the edge, ink at the edge; `good-scrolling-table` every cell, the description and first header on the screen, and at 402 points, where it fits, no button; with the app started at the text size XXXL, where it does not fit, the two buttons, and Tab, then Enter or Space, bringing it from its left end to its right and back; `good-navigation-by-width` a bar under the page, each tap selecting its page; `bad-extended-rail` the rail over 200 wide and the page under a third of the width, not cut at 402 (its cut is not shown on iOS); the text spacing paragraphs two lines and the same height. The edge measure on made-up pixels |
| L4 TalkBack | TalkBack focus on each part and destination in turn, at 320 by 640 dp, every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`); mutation tests in `tool/test_talkback.py` (`V06WholeUtterances`), which also judges the committed transcript walk by walk |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, checked (V06VoiceOverState, V03's copied); every utterance from the top of the screen to its end (V06Walk, V03's copied): the title, description and defect, then exactly the example's stops, each judged whole but one: the paragraph (76 characters), at its one stop in `good-text-spacing` and `bad-fixed-height` (`Speech.long`), judged by its first 64 whether the service returns it whole or cut there (V12's rule); a test refuses any other utterance of 64 or more, and mutations show the same 64 characters with other words after them fail at any other stop, a screen stop included; `good-scrolling-table` once more at the text size XXXL, with its two buttons (the row `good-scrolling-table-large-text`); made-up walks for the judge and the collector |
| L4 VoiceOver web | V03's walk, judge, collector, retry loop and state fixture, copied (`web_tests/vo/v06_vo_walks.js`, `v06_vo_state.js`), with V06's screens and stops, at a viewport of 320 by 640 read in the page before each walk; the page's whole accessibility snapshot (Playwright's `ariaSnapshot()`) is read before each walk and once more after its last move, the pointer moved to the window's corner and Back's tooltip waited for first (`pageReads`: VoiceOver takes the pointer along), and must be the example's (`EXPECTED_PAGES`, which the tree spec holds against the page): another page is wrong, whatever else happened, one without the "Example" heading or of another width too, and only one that was still loading or could not be read, a tooltip that stays open included, ends that try alone; each command waits until VoiceOver has given its help for the stop before, or for a limit made from that stop's length (`web_tests/vo/speech_end.js`), and every phrase read until then is kept in the stop's row and judged: words of the stop before that come late are marked as its and left out, any other words beside the stop's own are wrong, and a stop of which only help, or only the words of the stop before, was heard is an empty phrase, so the walk is incomplete; VoiceOver's own help for the table, "To navigate the cells within this table press @VOModifier(), and then Up Arrow, Down Arrow, Left Arrow, or Right Arrow.", as both browsers' walks of 2026-12-25 heard it once they waited for it, is shown in the row as VoiceOver's help and not judged, that sentence only and only alone after the table's words; three moves in a row on which nothing is heard end a walk, incomplete, as does a call that fails or hangs (each has an end of its own, `web_tests/vo/v06_vo_session.js`: what was heard by then is judged, and the next walk has a new browser and VoiceOver started again), a phrase that can be told as a macOS notification, by VoiceOver's help alone too, is written as fixed words, is no part of a stop's words, and leaves the walk incomplete at best; of a phrase that joins one to other words a control's name and role are kept and judged, and the rest is withheld with it (`web_tests/vo/v06_vo_notifications.js`; the transcript is still read whole before it is committed), as does a side of the end witness on which no words are heard, help or nothing, at the very place of its stop (`assumed`), one last stop straight after the last expected one on which no words are heard ("end of group", its capture lost: `withGroupEnd`), and an end witness that finds VoiceOver's cursor at the walk's start again with nothing wrong read before it (`lostCursor`; heard only on `bad-scroll-row` in Chromium, from "end of group", in all four of its walks in the recording of 2026-12-25, 16:30, and the trial of 17:55, why is not known; in that browser and on that example alone such a walk is complete, `closesAtStart`, by a rule made after those walks: every stop, then "end of group", then Back's words and the title's must have been read, and the page's snapshot be the expected one before the walk and after it; the four walks had no such reading); one last "Profile tab, group, 3 of 3" straight after "Profile tab, 3 of 3", the last stop of `good-navigation-by-width`, is recorded and not judged, and the walk's reason says so (`tabAgain`, by a rule made after the recording of 2026-12-28, where Chromium's walk read it): only in that wording, at the same place, heard once, with no other words on its move (VoiceOver's help may follow it there) and nothing new on the moves after it, help included, and with an end witness that reads "Search tab, 2 of 3" back and the last tab forward, each in its place; heard again on a later move, it is a stop of its own, and wrong; a stop with the words and the place of an earlier one is wrong; the transcript re-judged by the tree spec from its rows and its one result line a pass of all 18 browser and example pairs. The first recording (2026-12-04, kept in the probe) failed three walks in both browsers on stops the judge had predicted: the bar's tabs with their place, the rail's selected button with "current item", the table read cell by cell with "end of table". The judge now expects that speech exactly; since 2026-12-24 the table's walk goes on to "Scroll left button" and "Scroll right button" after "end of table", as the recording of 2026-12-25 read them in both browsers. Wherever the stop before the last shares its words with another stop (`sharedWords`) the move back is judged by its position first; in V06 only the table's two Total cells share words, and no walk ends so. The tree spec replays the failed recording through it (every walk complete but the table's two, which have no buttons) and fails each neighbouring state. The committed transcript (2026-12-25, 18 passed) has one walk made again: `bad-fixed-height`'s first in WebKit read its title as an empty phrase, was judged incomplete, and its second was right. After the table's walk the page is loaded again and compared as before a walk, and each button pressed with VoiceOver's own activation (`web_tests/vo/v06_vo_presses.js`): "Scroll right", reached by DOM focus, then "Scroll left", by VoiceOver's move back. Right needs the button read, the click on that button alone, and the table gone from one end to the other; a table that does not move or moves the wrong way, a click on another control and other words are wrong for good, whatever read fails after the table has had five seconds to move; a press that never reached the page is incomplete and tried again, three times at most. The tree spec runs the same code on the page in Chromium with a click in VoiceOver's place, the page as it is and with either button dead, and `tool/test_voiceover_web_v06.py` on a made-up page; it also runs every example's walk, and the table's presses, on a made-up VoiceOver that drops the words of a command sent too early, and sees each wait that is left out |

A layout is drawn, not spoken: the screen-reader layers record that each
bad example reads as its good counterpart.

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/v06](../evidence/probes/v06/README.md), with its
fixtures, its raw output, and the analyser; its table is built from the
raw files.

- **Reflow by the framework's widgets** (probe, every platform measured:
  widget tests, Chromium and WebKit at 320 by 640, at 320 by 256 at 4 and
  at 1280 by 800, Android 17 at the emulator's own 411 dp and at 320 by
  640 dp; iOS below). `Wrap`, `Expanded`, `Flexible`, `OverflowBar` and a
  `LayoutBuilder` choosing a `NavigationBar` laid out every part on the
  screen at 320 with no overflow and nothing cut; a `Row` of tags, a
  `SizedBox` 400 wide, an unflexed `Text` in a `Row`, a `Row` of buttons,
  and a bare `DataTable` each ran past the edge; a `SingleChildScrollView`
  scrolled sideways (188 pixels of room for the probe's tags at 288 on the
  web; 58 for the table); an extended `NavigationRail` left the text
  beside it shorter than its lines at 320 and not at 1280.
- **iOS** (probe, iPhone 17 at 402 points and iPhone SE at 375, iOS
  27.2): the same widgets clean, and the `Row` of tags, the 400-wide line
  and the unflexed line past the edge at both widths; the table in its
  scroll view had 12.6 points of room at 375 and none at 402; the
  extended rail did not cut the text beside it at either width (nor on
  Android at its own 411 dp): its defect needs a screen narrower than any
  iPhone this Xcode offers.
- **`good-scrolling-table` could not be scrolled with a keyboard**, found
  on 2026-12-24, after V06 was merged; until then this good example had
  that gap. At 320 its table is about 58 pixels wider than its view. No
  scroll view of the framework takes keyboard focus
  ([FL-820](../flutter-limitations.md#fl-820)), and nothing in the
  table does, so Tab went from Back round to Back, and the keys that
  scroll (the arrows on the web, Control or Command with an arrow on
  Android and iOS), which Flutter gives to the scroll view round the
  focused control, had none to move. On the web Chromium itself makes a
  scroll area with nothing focusable in it a Tab stop, met here because
  Flutter had no control left after it, and its arrows moved the table;
  WebKit does not, and there nothing did
  ([web_table_keys.txt](../evidence/probes/v06/web_table_keys.txt)). That
  is a desktop browser, where the app's example screen is not the primary
  scroll view; where the page is, as by default in a phone's browser,
  Flutter takes those arrows first
  ([FL-890](../flutter-limitations.md#fl-890)). With
  the two buttons Tab reaches them in both browsers, Enter and Space move
  the table from end to end in both, and Chromium's own stop is no longer
  met. When the window is widened until the table fits
  while a button has focus, the buttons go and focus goes to Back.
- **What reaches assistive technology of a part past the edge.** On the
  web an element is clipped to the window (`bad-fixed-width`'s line, 52 to
  320); a part wholly past the edge of an overflowing `Row` had no
  element past the window. On Android at 320 dp the node of a tag half
  past the edge was clipped to the screen ("Organic" 304 to 320), and one
  wholly past it was not in the tree ("Low sugar"), with no scroll view
  to bring it: TalkBack could not reach it. In a sideways scroll view the
  parts past the edge are reached by scrolling it.
- **Text spacing on the web** (probe, Chromium and WebKit, added before
  the app ran and while it ran): the app was told line height 1.5, letter
  spacing 1.92, word spacing 2.56 and paragraph spacing 32, and every
  `Text` was laid out with the first three, also one whose own style set
  them to 1.0 and 0 (s4). No space was drawn after a paragraph (FL-560).
  Letter and word spacing are the pixels of the 16-pixel measurement
  paragraph, applied to every text whatever its size (FL-562: the title,
  43.52 pixels wider, exactly the pixel figures). With the spacing,
  `good-text-spacing` went from 40 to 63 pixels high, and
  `bad-fixed-height` stayed 41 (the web tree spec).
- **Material's `Chip` is a checkbox on the web** (FL-561), found while
  building the tags; the tags are text in an outlined box.
- **The navigation's roles differ by width**: on the web the bar's
  destinations are tabs in a tab list, with `aria-selected`, and the
  rail's are buttons named "Home Tab 1 of 3". On Android and iOS the
  bar's are buttons and the rail's have no role
  ([FL-563](../flutter-limitations.md#fl-563)): Android's
  `android.view.View` (the probe, extended or not), TalkBack reading
  "selected. / Home Tab 1 of 3" where the bar's is "selected. / Home Tab
  1 of 3 / Button"; on iOS an "other" element and two static texts,
  VoiceOver reading "selected Home Tab 1 of 3" where the bar's ends
  "Button". The rail builds its destinations with a tap action and no
  button flag (source read). So `bad-extended-rail` does not read quite
  as `good-navigation-by-width`, and `good-navigation-by-width` itself,
  from 600 wide, shows a rail with this gap. On the web VoiceOver read
  the rail's selected destination "Home Tab 1 of 3 current item button"
  (its selected state written as `aria-current`, as the engine writes a
  selected state on any role but row and tab:
  [FL-201](../flutter-limitations.md#fl-201)'s mechanism) and the others
  "Search Tab 2 of 3 button"; the bar's "Home selected tab, 1 of 3",
  "Search tab, 2 of 3" (the first web recording, 2026-12-04, in Chromium
  and WebKit). This changes nothing about the roles on the web: the
  rail's are buttons and say so, the bar's are tabs; the rail's name
  carries "Tab 1 of 3", the destination's place, on every platform. For
  a navigation destination, "current item" says which one is current,
  which is what `aria-current` is for, so the web's state is no gap
  here (FL-201 is a gap for a toggle, whose state is pressed, not
  current).
- **The device runs** (Android 17 emulator at 320 by 640 dp; iPhone 17
  simulator at 402 points): every Android and iOS test passes, and the
  TalkBack and VoiceOver iOS transcripts are right
  ([talkback-android.md](../evidence/V06/talkback-android.md),
  [voiceover-ios.md](../evidence/V06/voiceover-ios.md)). Found on the
  way, with the first runs kept in the probe folder: the emulator's
  screenshots have a green frame two pixels wide round the screen, drawn
  over the app, which the edge measure now looks inside; TalkBack's
  notification dialog ("Allow Android Accessibility Suite to send you
  notifications?") was the active window when the walk began, and the
  walk now finds the app in any window and lets the dialog settle (it
  is not answered); VoiceOver stops on `bad-scroll-row`'s sideways scroll
  view, saying nothing, before its tags; the service returned the
  76-character paragraph whole, which the judge accepts by its first 64
  characters; at 402 points XCUITest gives the row's last tag cut at the
  row's edge, and whole once scrolled.
- **The device runs of 2026-12-25**, for `good-scrolling-table`'s two
  buttons (the same emulator and simulator): every Android and iOS test
  passed, and TalkBack and VoiceOver on iOS were recorded again and are
  right. On Android at 320 by 640 dp one press moved the table 58 dp, and
  on iOS at the text size XXXL 33.9 points, each time from its left end to
  its right. TalkBack read "Scroll left / Button" and "Scroll right /
  Button"; VoiceOver on iOS stopped on the table's scroll view, saying
  nothing, as on `bad-scroll-row`'s, then read the table, "Scroll left
  Button" and "Scroll right Button".
- **The web VoiceOver recording** (2026-12-28, 16:20;
  [voiceover-web.md](../evidence/V06/voiceover-web.md)): every example
  right in Chromium and WebKit, each at its first walk. After the table's
  "end of table" it read "Scroll left button" and "Scroll right button",
  with no stop on the table's scroll view. VoiceOver's own press of "Scroll
  right" brought the table to its right end, and that of "Scroll left" back
  to its left end, in both browsers. One of 2026-12-25 was right too, but
  its transcript has no copy of the page to judge it by.
- **Later web recordings of 2026-12-25** (16:30, and a trial of two
  examples at 17:55; [the probe](../evidence/probes/v06/README.md)). On
  `bad-scroll-row` in Chromium, going back from "end of group", read at the
  page's own bounds after the last tag, took VoiceOver to Back at the top
  of the page, in all four walks of these two. In the two Chromium walks
  recorded before them, and in the WebKit walks of all these recordings,
  "end of group" was not read and the move
  back read "Low salt". On the other examples the move back from "end of
  group" read the last stop. The reason is not known. In the trial VoiceOver's own press of each of the table's
  buttons was right in both browsers: the button is read as a button, and
  after the press the table is at its end and nothing new was heard.
- **The web recording of 2026-12-28** (13:58;
  [the probe](../evidence/probes/v06/README.md)): 17 of 18 walks right,
  and the table's presses in both browsers. In Chromium, on
  `good-navigation-by-width`, one more move after "Profile tab, 3 of 3"
  read "Profile tab, group, 3 of 3" at the same place, and the walk was
  judged wrong. The judge now records those words and does not judge them.
  The reason VoiceOver says them is not known. In the recording of 16:20
  they were not heard: that walk ended with "end of group". In both
  recordings, going back from "end of group" on `bad-scroll-row` in Chromium
  took VoiceOver to Back again.

The device runs (`python3 tool/evidence.py V06 --only
android,talkback,ios,voiceover-ios,web`) are reported in the hand-back
and in the probe folder.

**Not done yet.** VoiceOver's own activation of the table's buttons on
iOS (section 6: no automation for it; the widget test covers the action it
calls); a real iPhone and Display Zoom; a real Android phone;
the web in real Safari, Chrome and Firefox, and the browsers' own zoom
(Playwright sets the viewport and scale factor). 500% zoom, which the plan ties to Flutter
3.50, was not measured. Landscape (V07).

## 8. What is handed on, and questions for the principal

- **V05 Text scaling**: every good example passes the 200% text test at
  320 by 640 here (section 6); `maxLines` with an ellipsis (probe s3) and
  `FittedBox` are text size, V05's. The test font draws each letter as a
  square, so widths at 200% in the widget tests are wider than on a
  device; V06's tags were shortened to fit them.
- **The C-series (`Chip`)**: FL-561, a Material `Chip` is a checkbox on
  the web, "not checked", even with no action; found here, recorded
  here, and nothing more done with it in V06 (the principal's decision
  2).
- **Wave 8, navigation**: FL-563, a `NavigationRail`'s destinations have
  no button role on Android and iOS, where a `NavigationBar`'s do (the
  destinations are built inside the rail; no workaround).
  `good-navigation-by-width` keeps the framework's rail from 600 wide,
  with the gap stated on its doc (the principal's decision 3).

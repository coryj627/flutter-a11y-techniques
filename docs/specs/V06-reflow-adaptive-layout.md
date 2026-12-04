# Spec: V06 Reflow and adaptive layout

Status: Draft 1 (2026-12-03), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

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
- **Web, limitation**, the engineer's proposal, for the principal to
  decide (section 5, "Decisions"). 1.4.10 is met: measured at 320 by 640
  CSS pixels and at 320 by 256 at a device pixel ratio of 4, what a 1280
  by 1024 window at 400% gives a page. Of the text spacing a user sets,
  the engine reads all four values and `Text` applies three: the space
  after paragraphs reaches `MediaQuery` and no framework widget draws it
  ([FL-560](../flutter-limitations.md#fl-560)); letter and word spacing
  set in em are applied as the pixels of a 16-pixel font to every text,
  so a 22-pixel title gets 0.087 em where the user set 0.12
  ([FL-562](../flutter-limitations.md#fl-562)). Nothing is lost by
  either, so no example fails 1.4.12 by them; but R6 (section 4), that
  the user's spacing reaches the text, is not met, and no documented
  parameter makes the framework's widgets meet it. Under the owner's rule
  of 2026-11-23 that is a limitation, with no good example for R6's
  paragraph spacing.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.10 Reflow](https://www.w3.org/TR/WCAG22/#reflow) | Every 1.4.10 example has content wider than 320 logical pixels in some form: five tags, a line, a table, navigation |
| [1.4.12 Text Spacing](https://www.w3.org/TR/WCAG22/#text-spacing) | Two examples are a paragraph whose box does or does not grow with the spacing |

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
- **None fails** where none is listed: the good examples fail neither
  criterion at the widths measured.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Content reflows at a narrow width: nothing truncated, no sideways scrolling for text | [iOS: Responsive Layouts](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ResponsiveLayouts.md) ("without truncation or requiring horizontal scrolling"), [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) |
| R2 | Only content that needs two dimensions scrolls in two | Understanding 1.4.10 (its exception, data tables among its examples) |
| R3 | The layout adapts to the width it is given, not to the device | [Android Compose: Adaptive Layouts](https://github.com/cvs-health/android-compose-accessibility-techniques/tree/main/app/src/main/java/com/cvshealth/accessibility/apps/composeaccessibilitytechniques/ui/adaptive_layouts) (its example switches on the window's width size class, Compact, Medium and Expanded), iOS: Responsive Layouts ("Use size classes to create layouts"), [Flutter docs: Adaptive and responsive design](https://docs.flutter.dev/ui/adaptive-responsive) |
| R4 | No fixed width or height that cuts content | iOS: Responsive Layouts ("Avoid forcing content into a fixed horizontal layout"), [Android View: Text Resizing and Reflow](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/TextResizingAndReflow.md) ("do not put `TextView` controls in a fixed-height layout container") |
| R5 | Text spacing up to 1.4.12's values loses no content | [Understanding 1.4.12](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html), Android View: Text Resizing and Reflow (no `maxLines`, no fixed height) |
| R6 | The text spacing a user sets reaches the text | Understanding 1.4.12 (its intent: that people can override an author's text spacing), [`MediaQueryData.letterSpacingOverride`](https://api.flutter.dev/flutter/widgets/MediaQueryData/letterSpacingOverride.html) and the other three overrides |

The Android View reference's other advice, `sp` units for text size, is
V05's. The iOS reference's orientation advice is V07's.

Flutter references for the mechanisms used:

- [`Wrap`](https://api.flutter.dev/flutter/widgets/Wrap-class.html) (`spacing`, `runSpacing`)
- [`Row`](https://api.flutter.dev/flutter/widgets/Row-class.html) and [`Expanded`](https://api.flutter.dev/flutter/widgets/Expanded-class.html)
- [`SingleChildScrollView`](https://api.flutter.dev/flutter/widgets/SingleChildScrollView-class.html) (`scrollDirection: Axis.horizontal`) and [`DataTable`](https://api.flutter.dev/flutter/material/DataTable-class.html)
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
| `good-scrolling-table` | Material | A table of four columns that scrolls sideways on its own | `DataTable` in `SingleChildScrollView(scrollDirection: Axis.horizontal)` | R1, R2 |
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

None yet. The engineer's questions for the principal are in section 8.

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

| State | Layer | Set by | Witness, other than what is measured | Control that shows the witness can fail |
| --- | --- | --- | --- | --- |
| A width of 320 (and 1280, 400%) | Widget tests | `tester.view.physicalSize`, a pixel ratio of 1 | The example screen's `MediaQuery.sizeOf` equals the size set | The same test at 1280 reads 1280 |
| A width of 320 by 640 dp | Android | `wm size 320x640`, `wm density 160` from the test's shell; read first, put back and checked after (`narrow`) | `wm`'s override reads 320x640 and 160, and the device reports a display 320 by 640 pixels | The emulator's own 1080 by 2424 at 420 is what is read before and put back |
| The simulator's width | iOS | not set (cannot be) | The app's window frame, 402 points, logged by each test | none: the width is the simulator's |
| 320 by 640, 320 by 256 at 4, 1280 by 800 | Web | Playwright's viewport and scale factor | `window.innerWidth`, `innerHeight` and `devicePixelRatio` read in the page | Each value is asserted, so a viewport not set fails |
| Text spacing on | Widget tests | A `MediaQuery` above the app with the four overrides (as the engine gives them for a 16-pixel root) | The style each paragraph is laid out with: height 1.5, letter spacing 1.92, word spacing 2.56; and `MediaQuery`'s four values at the screen | With no spacing, the same reads show the theme's own style and null overrides |
| Text spacing on | Web | 1.4.12's style sheet added before the app runs, or while it runs | The style Chromium computes for the engine's measurement paragraph (24, 1.92, 2.56, 32 pixels) | With no sheet it is the engine's own 100 pixels each |
| A destination selected | Widget tests, Android, iOS, web | A tap, a click, or Tab and Enter | The destination's selected flag (`isSelected`, `aria-selected`) and the page line's text | Before the tap, Home is selected and the page is Home's |
| The row scrolled sideways | Widget tests, Android, iOS, web | A drag, `ACTION_SCROLL_FORWARD`, a swipe, the wheel | The last tag's rectangle moving onto the screen | Before it, the last tag's rectangle is past the edge |
| VoiceOver on and off | iOS VoiceOver | `XCUIVoiceOverService`, read first and put back (V06VoiceOverState) | The service's own state, read back | Doubles of the service (`V06FakeVoiceOver`) |
| VoiceOver on the Mac | Web VoiceOver | Guidepup, in V06's state fixture | `pgrep -x VoiceOver` before and after | Doubles of the Mac, in the web tree spec |
| TalkBack on | TalkBack | `tool/talkback.py` (shared) | TalkBack in the enabled services | The walk skips unless it is |

No test sets an appearance, a text size, or an animation scale: none is
claimed, and the examples have nothing that animates but the navigation
bar's indicator, which no test reads. The Android suite is run once at
320 by 640 at 160 dpi with the three animation scales at 0, as CI's
emulator starts, and they are put back and read back after (section 7).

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
- **Pixels: ink at the right edge** (`edgeInk`, the same on the web,
  Android and iOS): the pixels of the screenshot's last two columns over
  the rows of a part's band unlike the page's colour (the commonest of
  the 8 pixels at the left edge over the same rows) by more than 12 in a
  channel. It cannot see a cut that is not at the right edge (a cut
  inside the screen, such as `bad-extended-rail`'s and
  `bad-fixed-height`'s, is measured by the element's size instead), nor
  ink paler than 12 from the page. Every read is checked to lie inside
  the screenshot, and a read outside throws; each layer has a regression
  for a band past the bottom and a pixel past the right edge (where flat
  indexing would wrap into the next row).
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
| L1 widget tests | Good, light and dark: the four guidelines. Every good example at 200% text on 320 by 640: no overflow, no text cut or past the edge, nothing sideways but the table. Each example's nodes after the "Example" heading, in order, with identifiers and labels; the table's table, row, header and cell roles. 1.4.10 at 320 by 640, with 1280 by 800 as the control: `good-wrap` clean, in more rows than when wide; `bad-scroll-row` one sideways scrollable, its last tag past the edge until dragged, in a page that scrolls down, clean when wide; `good-expanded` clean, more than one line; `bad-fixed-width` a `RenderFlex` overflow and the line past the edge, its box 400 wide, clean when wide; `good-scrolling-table` the table's own sideways scrollable only, clean when wide; `good-navigation-by-width` a bar and no rail at 320, a rail and no bar at 1280, clean in both, each destination selecting its page by tap and by Tab and Enter, in both; `bad-extended-rail` the page cut, under 48 wide, the rail 256, clean when wide. 1.4.12: `good-text-spacing` at 320 and 1280 laid out with the spacing (the witness), taller, not cut; `bad-fixed-height` at 1280 (the test font draws each letter as a square, so at 320 the paragraph is five lines and too tall for its box with no spacing at all) whole without the spacing and cut with it; the paragraph spacing reaching `MediaQuery` and changing no height (FL-560) |
| L3 web | At 320 by 640: each example's identified parts in order with their texts, no checkbox; the table's roles; the bar a tab list of three tabs, Home selected, and at 1280 three buttons; the rail's buttons. 1.4.10 at 320 by 640 and at 320 by 256 at 4 (the example scrolled into view with the wheel first): the document never scrolls sideways; `good-wrap` every tag on the screen, more than one row, no sideways scroll view, no ink at the edge; `bad-scroll-row` one sideways scroll view with room, the last tag past the edge until scrolled with the wheel, one row; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` its element clipped to the window, one line, ink at the edge, nothing to scroll; `good-scrolling-table` one sideways scroll view, with the table in it, and the document not; `good-navigation-by-width` tabs side by side under the page, the page over 200 wide, a click selecting its page; `bad-extended-rail` the rail over 200 wide, the page under 48, filling its box or the window. At 1280 by 800, the controls: nothing scrolls sideways, the 400-wide line fits, the rail's page fits its box. Keyboard: Tab reaches Profile and Enter selects it, at 320 and 1280. 1.4.12: the control (no sheet: the engine's own values, both paragraphs two lines); the sheet before the app runs and while it runs: the witness, `good-text-spacing` grows, `bad-fixed-height` stays 41 and is shorter than its lines; FL-560; FL-562. The examples marked for "end of group" are those whose last element is inside a group. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V03's cases, on V06's screens); the committed transcript re-judged from its rows (not recorded yet: this test fails until it is) |
| L3 Android | At 320 by 640 dp (`narrow`): each example's identified parts, every one reached (scrolling the page, or the sideways scroll view, to it), in order, with their names, none clickable; the destinations, one each, clickable, Home selected. `good-wrap` every tag wholly on the screen, more than one row, no sideways scroll view, no ink at the edge; `bad-scroll-row` one `HorizontalScrollView`, the last tag not wholly on the screen until it is scrolled forward, one row, the page a `ScrollView`; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` the line reaching the edge, one line, ink at the edge; `good-scrolling-table` one sideways scroll view, the table's, every cell reached; `good-navigation-by-width` destinations side by side under the page, each selecting its page; `bad-extended-rail` the rail over 200 dp, the page under 48 filling its 240-dp box; the text spacing paragraphs two lines and the same height (no setting). The edge measure on made-up pixels. TalkBack walked at 320 by 640 dp |
| L3 iOS | At the simulator's width, read: each example's elements after the heading (type, label, identifier). `good-wrap` every tag on the screen, more than one row, no ink; `bad-scroll-row` the last tag past the edge until swiped, one row; `good-expanded` on the screen, more than one line, no ink; `bad-fixed-width` reaching the edge, ink at the edge; `good-scrolling-table` every cell, the description and first header on the screen; `good-navigation-by-width` a bar under the page, each tap selecting its page; `bad-extended-rail` the rail over 200 wide and the page under a third of the width, not cut at 402 (its cut is not shown on iOS); the text spacing paragraphs two lines and the same height. The edge measure on made-up pixels |
| L4 TalkBack | TalkBack focus on each part and destination in turn, at 320 by 640 dp, every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`); mutation tests in `tool/test_talkback.py` (`V06WholeUtterances`), which also judges the committed transcript walk by walk |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, checked (V06VoiceOverState, V03's copied); every utterance from the top of the screen to its end (V06Walk, V03's copied): the title, description and defect, then exactly the example's stops; an expected utterance of 64 characters or more judged by its first 64, whether the service returns it whole or cut there (the paragraph, V12's rule), refused otherwise; made-up walks for the judge and the collector |
| L4 VoiceOver web | V03's walk, judge, collector, retry loop and state fixture, copied (`web_tests/vo/v06_vo_walks.js`, `v06_vo_state.js`), with V06's screens and predicted stops, at a viewport of 320 by 640 read in the page before each walk; the transcript re-judged by the tree spec from its rows and its one result line a pass of all 18 browser and example pairs. Not recorded yet |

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
  from 600 wide, shows a rail with this gap.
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

The device runs (`python3 tool/evidence.py V06 --only
android,talkback,ios,voiceover-ios,web`) are reported in the hand-back
and in the probe folder.

**Not done yet.** The web VoiceOver recording (the principal records). A
real iPhone and Display Zoom; a real Android phone; the web in real
Safari, Chrome and Firefox, and the browsers' own zoom (Playwright sets
the viewport and scale factor). 500% zoom, which the plan ties to Flutter
3.50, was not measured. Landscape (V07).

## 8. What is handed on, and questions for the principal

- **V05 Text scaling**: every good example passes the 200% text test at
  320 by 640 here (section 6); `maxLines` with an ellipsis (probe s3) and
  `FittedBox` are text size, V05's. The test font draws each letter as a
  square, so widths at 200% in the widget tests are wider than on a
  device; V06's tags were shortened to fit them.
- **Questions for the principal**:
  1. The web as a limitation (FL-560, FL-562), or applies with 1.4.12
     met because nothing is lost (section 2).
  2. FL-561 (`Chip` a checkbox on the web) is outside V06's subject; it is
     recorded here because it was found here. Whether C-series work
     should take it.
  3. The navigation's roles change with width (section 7), and on
     Android and iOS the rail's destinations have no role at all
     (FL-563, recorded with no workaround: the destinations are built
     inside the rail). `good-navigation-by-width` keeps the framework's
     rail from 600 wide (framework widget first); whether it should
     instead keep the bar at every width until FL-563 is fixed, or the
     gap go to the navigation techniques of wave 8.

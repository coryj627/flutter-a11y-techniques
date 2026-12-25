# Spec: C27 Charts

Status: Draft 1 (2026-12-24), written with the build. Wave 8, navigation
and complex components. Flutter pin: 3.47.5.

A chart drawn by the app: its data points, its series, its statuses, and
what is said of them when the data changes. One short alternative for a
whole chart, with its data in text beside it, is
[S02](S02-informative-images.md)'s `good-chart`, cited here and not built
again. Colour alone in a control's state, and contrast in general, are
[V01](V01-colour-contrast.md)'s. A group of pieces replaced by one label is
[S10](S10-content-group-replacement.md)'s. The order parts are read in is
[S11](S11-reading-traversal-order.md)'s. The same data as a table is C19
Data table, not built yet. A point that can be chosen, focused or moved to
with the arrow keys is a control, and out of scope.

## 1. Rule

Each data point of a chart is exposed with its name and its value in
words; the words follow the data when it changes; and no series or status
is told by colour alone, in the drawing or in the words.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Limitations the good examples meet: Flutter has no chart widget, so the
app exposes each point ([FL-870](../flutter-limitations.md#fl-870)), and
the points of one painter are a flat list
([FL-873](../flutter-limitations.md#fl-873)), so each point of the line
chart names both series.

One mechanism, `CustomPainter.semanticsBuilder` used as its documentation
says, gives the same points on all three. It is not a custom solution: the
points are text, with no role, state, focus, key or action (section 5).

iOS has audio graphs, and Flutter has no counterpart
([FL-025](../flutter-limitations.md#fl-025), extended). The iOS reference's
Charts technique does not ask for one, so no requirement of section 4 is
unmet (the principal's decision).

The year button of `good-data-points` is a `TextButton`. Its own focus tint
is under 3:1, measured in widget tests
([FL-430](../flutter-limitations.md#fl-430)), so its `style` adds an
outline on every platform. On the web a Material button's text can
fall under 4.5:1 while a mouse button is held on it
([FL-515](../flutter-limitations.md#fl-515), measured on an
`OutlinedButton`, not on this one). Neither is one of section 4's
requirements.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.1.1 Non-text Content](https://www.w3.org/TR/WCAG22/#non-text-content) | A chart is non-text content, and needs "a text alternative that serves the equivalent purpose". A drawing with none (`bad-nothing-exposed`) fails it. So does an alternative that leaves out what the chart says: which quarter a number is for (`bad-bare-values`), what a colour means for each bar (`bad-colour-in-alternative`, W3C failure F13), or the numbers now drawn (`bad-stale-points`, W3C failure F20) |
| [1.3.3 Sensory Characteristics](https://www.w3.org/TR/WCAG22/#sensory-characteristics) | What the page says about a chart must not rely on shape and colour alone. "Red, hatched bars are below it" does where nothing else says which bars those are, so `bad-colour-in-alternative` fails it (F13, whose title names 1.1.1, 1.3.3 and 1.4.1). `good-data-points` has the same words and does not fail it: its points say "below target", and the target's number is in the text |
| [1.4.1 Use of Color](https://www.w3.org/TR/WCAG22/#use-of-color) | Colour must not be "the only visual means of conveying information". Two lines that differ in hue alone fail it (`bad-colour-only`). Understanding 1.4.1 counts a difference in lightness of 3:1 or more as a second means, so the red and the green here are under 3:1 apart, and each is 3:1 or more on the page so that 1.4.11 is not failed as well |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | A chart has a text alternative; a drawing alone gives assistive technology nothing | [Understanding 1.1.1](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html), [MDN canvas](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas) |
| R2 | Each data point has a meaningful label and value | [iOS: Charts](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Charts.md) |
| R3 | Colour is not the only cue: shapes, patterns or text tell series and statuses apart as well | iOS Charts, [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [G111](https://www.w3.org/WAI/WCAG22/Techniques/general/G111) |
| R4 | The alternative says what a colour means for each item, and not only that some are red | [F13](https://www.w3.org/WAI/WCAG22/Techniques/failures/F13) |
| R5 | A brief description, and the full data in the app's text nearby, or on a screen that a control nearby opens | [G95](https://www.w3.org/WAI/WCAG22/Techniques/general/G95), [G92](https://www.w3.org/WAI/WCAG22/Techniques/general/G92), [Android Compose: Text Alternatives](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/content/TextAlternatives.md) |
| R6 | The alternative changes with the chart | [F20](https://www.w3.org/WAI/WCAG22/Techniques/failures/F20) |

Neither Android repository has a chart document, and the APG has no chart
pattern.

Flutter references for the mechanisms used:

- [`CustomPainter.semanticsBuilder`](https://api.flutter.dev/flutter/rendering/CustomPainter/semanticsBuilder.html),
  [`CustomPainterSemantics`](https://api.flutter.dev/flutter/rendering/CustomPainterSemantics-class.html),
  [`CustomPainter.shouldRebuildSemantics`](https://api.flutter.dev/flutter/rendering/CustomPainter/shouldRebuildSemantics.html)
- [`CustomPaint`](https://api.flutter.dev/flutter/widgets/CustomPaint-class.html),
  [`ExcludeSemantics`](https://api.flutter.dev/flutter/widgets/ExcludeSemantics-class.html),
  [`TextButton`](https://api.flutter.dev/flutter/material/TextButton-class.html)

Radix comparison bar: none; Radix has no chart. The nearest HTML is an
inline `svg` whose marks have names; it is not built or measured here.

## 5. Examples

The bar chart shows made-up orders in four quarters, with a dashed line at
a target of 40. A bar below the target is hatched as well as red; the text
under the chart says so, and says that the target is 40 orders. The line
chart shows this year and last year. The title, and under the bar charts'
title one sentence more, are the brief description.

The full data is on the screen as `Text` (R5), for people who use no screen
reader, and follows the user's text size: a number over each bar, the
target's in the text under the chart, and under the line chart a row of
four numbers for each line. The numbers and quarters are in
`ExcludeSemantics`, because the points say them, and they would otherwise
be read twice.

Two details keep a bad example's defect:

- **The target's number.** "The dashed line is the target, 40 orders. Red,
  hatched bars are below it." is under every bar chart but
  `bad-colour-in-alternative`'s, which leaves the number out: with it, and
  the points' numbers, a listener could work out which bars are below the
  target. So this example also leaves a part of the data out of the text
  (R5); the two are one defect and cannot be separated.
- **The rows of numbers under the line charts** begin with their line's
  mark and have no name. `bad-colour-only` has the same card, and a row
  named "This year" would tell its two lines apart without colour. The rows
  stand in the other order from the key on purpose, last year's first: in
  the key's order their places would tell the years apart.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-data-points` | Widgets layer | A bar chart with one node for each bar: "Q1, 20 orders, below target". A title, a sentence that says the chart's point, and a button that shows the other year; the points follow | `CustomPainter.semanticsBuilder`, one `CustomPainterSemantics(label:)` a quarter wide and the chart's full height for each bar; a new painter through `setState` | R1 to R6 |
| `good-series-shapes` | Widgets layer | Two lines told apart by shape: solid with round markers, dashed with square ones, both in the key and before each line's row of numbers. One node for each quarter names both: "Q1, this year 20, last year 45 orders" | The same; dashes and squares drawn on the `Canvas` | R1, R2, R3, R5 |

Neither is a custom solution
([custom-solutions.md](../custom-solutions.md#c27-charts)): Flutter has no
chart widget ([FL-870](../flutter-limitations.md#fl-870)), and a documented
accessibility property is applied the way its documentation describes.
There is no Material or Cupertino variant: neither library has a chart, and
`CustomPaint` is the same widget in both.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-nothing-exposed` | No `semanticsBuilder`, so the chart has no points, and the numbers and quarters round it are hidden from assistive technology, as in the good chart: a screen reader goes from the text above the chart to the text under it, and no quarter's number of orders is read | R1, R5 | 1.1.1, on all three |
| `bad-bare-values` | Each point says its number and never its quarter | R2 | 1.1.1, on all three |
| `bad-colour-only` | Both lines are solid with round markers, in the chart and in the key: only red and green tell the years apart. The points are right | R3 | 1.4.1, on all three |
| `bad-colour-in-alternative` | The text says that red bars are below the target, and no point says that it is one; nor does the text say how many orders the target is | R4, R5 | 1.1.1 and 1.3.3 (F13), on all three |
| `bad-stale-points` | After the button the title and the bars are the other year's, and the points still say the first year's numbers | R6 | 1.1.1 (F20), on all three |

`bad-nothing-exposed` has two causes and one defect. They are not
separated, because readable numbers and quarters round the chart would
themselves be its text alternative.

What separates them from their neighbours: S02 `bad-no-label` is a picture
with no name at all; here the picture is a set of numbers, and what is
missing is every one of them. S10 `bad-stale` and S14 `bad-stale-value` are
a fixed string; here the words are worked out from the data and Flutter
does not ask for them again (FL-871). V01 `bad-colour-only` is a control's
state; here it is two series in a drawing.

Not built:

- **Points only as big as their marks** (probe p09 to p11, p21). Points
  that share no height are read top to bottom, so a rising line is read
  from Q4 to Q1. Each point still says its quarter. Dropped by the
  principal; the doc says how to avoid it.
- **A label and a value apart** (probe p01, p04). TalkBack says the value
  first ([FL-039](../flutter-limitations.md#fl-039)); section 7.
- **A named group round the points** (probe p12, p13): an extra stop on
  Android and iOS, and no group ([FL-320](../flutter-limitations.md#fl-320)).
- **A right-to-left locale** (probe p19, p20): in the doc, not an example.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The four guidelines on the good examples, light and dark. The whole list of nodes after the "Example" heading for every example. Each point: a label that starts with its quarter, no value, no role, no action, no focus. The button by tap, tap action, Enter and Space: each bar's own height, read from pixels, and the points are the other year's. Every number, the target's included, is visible text: in both years of the bar chart, and in both line charts, whose rows of numbers have a mark and no name. Tab stops. The button's focus outline, from pixels before and after focus: 2 pixels wide, 3:1 or more on the page. From pixels, light and dark: a bar below the target is hatched and one on it solid; every mark is 3:1 or more on the page; the two lines' shapes; red and green under 3:1 apart. 200% text at 320 by 640. Each bad example's defect. The SDK alone: FL-871, FL-872, the order of small points, and a right-to-left locale |
| L3 web | Chromium's accessibility tree after the "Example" heading, whole, for every example, and again after the button by a click, Enter and Space. Points have no role, name attribute or tab stop, and lie side by side. Each bar's own height, measured from pixels, before and after the button. `bad-stale-points`: the title and the bars are 2024's and the points 2025's, with `good-data-points` as the control. The pixel checks of the widget tests, light and dark |
| L3 Android | The named nodes after the "Example" heading, whole, for every example, and after the click action, a tap, and Tab then Enter. Points are `View`s with no action, and Tab goes round Back and the button and to no point. The stale points against each bar's height in pixels, with the control. The pixel checks, in the mode the emulator is in |
| L3 iOS | Each point a static text with its label and no value, side by side; after a tap, and after two Tabs and Return, the other year's. The screen's texts, each as many times as it is there, are the expected ones and no other, for every example. In `bad-nothing-exposed` those are the texts round the chart, and there is no image, with a control. The stale points against each bar's height in pixels, with the control. The pixel checks, in the mode the simulator is in |
| L4 TalkBack | Focus moved to each point by action, each row judged as whole utterances: a point is one utterance, its label, with no role and no usage hint. After the click action: the title and the points again, right in `good-data-points` and stale in `bad-stale-points` |
| L4 VoiceOver iOS | Every utterance of the screen, from its title to its end, as a whole list, for every example but `bad-colour-only`, and again after a tap for `good-data-points` and `bad-stale-points`. A stop read twice in a row fails, but for the last one, which cannot be told from the end of the walk; the tree test counts it |
| L4 VoiceOver web | One move for each stop from the Back button to the last text, each judged whole as it is heard, with the chart's title in the page read after it, for the same examples, in Chromium and WebKit. `bad-stale-points` is walked only after the button |

`bad-colour-only` has no screen reader row: its defect is for the eye, its
points say what `good-series-shapes`' do, and the tree tests check that.

What the web VoiceOver judge requires, and what it lets by
(`web_tests/vo/c27_vo_walks.js`, tested by
`tool/test_voiceover_web_c27.py`):

| At a row | Required | Allowed beside it, never in its place |
| --- | --- | --- |
| Every row | The row's one text, as one phrase and nothing else; the chart's title in the page | VoiceOver's help, where it names the role of the row's own stop and no other ("You are currently on a …", also with a place, ", 3 of 5", and "inside of web content"), or names no role ("To exit this web area, …"; "Press Control-Option-Command-Slash …"); a macOS notification alone. Help that names any other role makes the row wrong, after the row's words, in one phrase with them, or late, and so does a sentence that names one by how to act on it ("To move between items in this list, …"). The help that is right for the stop before is shown and not judged when it is the first thing heard: it can come after the wait for it has ended. A whole notification before that help, or in it, changes nothing. A row where only allowed help was heard is incomplete and recorded again. A notification read together with page speech, during the row or after it, spoils the row, unless what was heard clean is wrong: a wrong phrase, one said twice, or one out of order |
| A plain text | The same | "You are currently on a selectable text", as F04's, F11's, F17's and F18's recordings heard on their texts, and C27's second, which failed |
| A heading or the button | The same; the button in one form, "Show the other year button", as S10's recordings heard a last button after texts, and not "… button group" | A heading's help with its own level; the button's, and "To click this button, press Control-Option-Space". Before the title it is the Back button's help that is left out when it is the first thing heard; the words "Back button" there make the row wrong |

VoiceOver's last phrase is read from before the first move until after the last
row, whatever the walk awaits
([`listener.js`](../../web_tests/vo/listener.js)). A row is what is said from
its move until 3 seconds after it; what comes later, before the next move, is
late, and can make the row worse and never better. The next move, and the end
of the walk, wait until VoiceOver has given its help for the row, or until that
is well overdue: 3 seconds and 75 ms a character after the row's words
([`speech_end.js`](../../web_tests/vo/speech_end.js)). The second recording
moved on after the 3 seconds and lost the words of four rows; that moving on
too early was the cause is a guess until a recording with the wait has passed
([evidence/probes/c27](../evidence/probes/c27/README.md#the-lost-words-on-the-web)).
Silence is wrong once that wait is over, but for one case: when the last thing
heard before the move was a hint that this stop gives too, its words can have
been missed and its hint cannot be told from the one before, so the row is
incomplete. So is a row where only a hint that is right for its stop was
heard, and a row that heard nothing in its time, or only a whole notification,
and then, late, a hint of any role: with no words heard, nothing shows which
stop it is about. Once a row is wrong, nothing later makes it anything else; a row whose move failed is wrong
only if what was heard is. The same words after an empty read were said again;
said again with no empty read between, they cannot be told from silence. A stop
too many is heard only before the last row: the walk does not move past it, and
the tree tests read what is after it (on the web, in Chromium).

"end of group" is not allowed anywhere: no C27 recording has heard it.

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c27](../evidence/probes/c27/README.md): twenty-five
fixtures.

- **One node for each point, on every platform** (p01, p02). On the web a
  text with no role, on Android a `View`, on iOS a static text.
- **One label, not a label and a value.** The plan was the label "Q1" and
  the value "20 orders, below target", as the iOS reference has them.
  TalkBack said the value first, "20 orders, below target", then "Q1", for
  a painted point and for a `Semantics` widget alike (p01, p04;
  [FL-039](../flutter-limitations.md#fl-039)). Going from point to point,
  "Q1" is then heard just before the second quarter's number. As one label
  it was "Q1, 20 orders, below target" (p02). VoiceOver on iOS said the
  name first either way, "Q1 20 orders, below target" (p01). R2 asks that a point says its
  name and its value; the label says both, in the same order on every
  platform.
- **`repaint:` does not bring the points up to date, and often seems to**
  ([FL-871](../flutter-limitations.md#fl-871), new; p05 to p08, p23, p24).
  The scoping brief expected the points to stay old. They do when nothing
  else changes; when a text beside the chart is laid out again in the same
  frame, the points can be built again with it, and are then right. A text
  changed inside a box of fixed size did not do it (widget test).
  `bad-stale-points` changes its title, so its chart is in a
  `Semantics(container: true)`, a node of its
  own, which keeps the defect. The container is not the defect: with a new
  painter in the same container the points follow (p24).
- **A painted node drops the attributed strings and custom actions**
  ([FL-872](../flutter-limitations.md#fl-872), new; p16, p17, p22).
- **The nodes of one painter are a flat list**
  ([FL-873](../flutter-limitations.md#fl-873), new; source read), so each
  point names both series. Not tried: a painter for each series, each in a
  labelled container of its own, and `traversalParentIdentifier` with
  `traversalChildIdentifier` on the points; no screen reader was heard on a
  series built either way. A labelled container round one painter is a
  named group on the web (p12).
- **The order of the points** is by place on the screen (p09 to p11, p21):
  full-height points are one row, read left to right. Points as small as
  their marks are read by height, a rising line backwards; a `sortKey` on
  each puts it right. In a right-to-left locale a chart that is drawn left
  to right is read from Q4 to Q1, unless each point has a `sortKey` (p19,
  p20; the widget tests and all three platforms).
- **Colours** (asserted by the widget tests): light, red 6.22:1 and green 4.88:1 on the
  page, 1.27:1 to each other; dark, 7.77:1, 9.47:1 and 1.22:1.

Skips and what they give up, in the tests:

- On Android and iOS the pixels are read in the mode the device is in;
  light and dark are both read in the widget tests and in Chromium, which
  run the same painter.
- XCUITest cannot read traits: that a point has no control's trait is
  heard in VoiceOver's walk, which says no role after it.
- The web VoiceOver walk has not been recorded yet: its expectations are
  the page's own texts, and the forms this Mac's VoiceOver gives headings
  and buttons in other techniques' recordings.

## 8. Open questions

None.

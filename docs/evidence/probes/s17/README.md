# S17 probe: text direction and right-to-left layout

Run on 2026-11-27, Flutter 3.47.5, before the S17 examples were settled;
the examples and their tests were written from what it found. The fixture
is `probe.dart.txt`, a second entry point and not part of the app: fourteen
fixtures, one per route (`/o1` ... `/b7`), and `/lang`. Each fixture sits
between an English "Before <id>" text and an English "After <id>" text.

The probe needs an Arabic locale, which the SDK gives only through
flutter_localizations (`GlobalMaterialLocalizations`,
`GlobalWidgetsLocalizations`): the framework's own
`DefaultWidgetsLocalizations` is left to right for every locale (read in
the source, `widgets/localizations.dart`), and `DefaultMaterialLocalizations`
supports English only. flutter_localizations is part of the SDK
(`sdk: flutter` in `pubspec.yaml`), not a plugin; it brings `intl` from
pub.dev with it.

Order fixtures hold three steps, "١ اختر", "٢ ادفع", "٣ استلم" (1 choose, 2
pay, 3 collect), meant to be read in that order, which in a right-to-left
layout is right to left, and two `TextButton`s, "السابق" (previous) at the
start of the row and "التالي" (next) at its end. The "After" line counts
the presses. Bidi fixtures hold one line of Arabic with a phone number,
"+1 555 0100", or a product code, "12-AB", in it.

| # | Fixture |
| --- | --- |
| o1 | Arabic locale through `Localizations.override` with `GlobalMaterialLocalizations.delegates`: a `Row` of the three steps (`spaceBetween`) and a `Row` of the two buttons |
| o2 | o1 with `Directionality(textDirection: TextDirection.rtl)` alone, the locale left English |
| o3 | o1 with each `Row` given `textDirection: TextDirection.ltr` (a direction fixed on the row) |
| o4 | Arabic locale, the steps in a `Stack`, a third of the width apart, placed with `Positioned(left:)` |
| o5 | o4 with `PositionedDirectional(start:)` |
| o6 | o2 with `Semantics(container: true, explicitChildNodes: true, textDirection: TextDirection.rtl)` round it |
| o7 | Arabic locale, the steps one under the other, each with `Alignment.centerLeft` and `EdgeInsets.only(left: 24)` (fixed sides that move nothing in the order) |
| b1 | Arabic locale: `Text('للمساعدة اتصل على +1 555 0100')` (for help call ...), no isolation |
| b2 | b1 with the number between U+2066 LEFT-TO-RIGHT ISOLATE and U+2069 POP DIRECTIONAL ISOLATE |
| b3 | b1 with the number between U+202A LEFT-TO-RIGHT EMBEDDING and U+202C POP DIRECTIONAL FORMATTING |
| b4 | Arabic locale: the text and the number as two `Text`s in a `Wrap`, the number `Text(textDirection: TextDirection.ltr)` |
| b5 | b4 inside `MergeSemantics` |
| b6 | Arabic locale: `Text('رمز المنتج 12-AB')` (product code ...), no isolation |
| b7 | b6 with the code between U+2066 and U+2069 |
| lang | An English screen ("Language check") with a button that opens `/o1`: the language the platform is given before and after an Arabic `Localizations.override` has been shown |

How each platform was looked at, and the raw output (control characters in
labels are written `<U+xxxx>` in every file):

- Widget tests: `probe_test.dart.txt` under `flutter test` (as Android,
  with the test font), at 412 by 915 and 320 by 640: each fixture's
  labelled nodes in traversal order, with each node's text direction and
  the direction its parent sorts its children in (the node's own, or the
  nearest ancestor's: `SemanticsNode._childrenInTraversalOrder`, read in
  the source); where each step and button is; five Tabs and five
  Shift+Tabs; and for the bidi fixtures where the parts of the text are
  drawn. Then an app whose own locale is Arabic, and the chain of text
  directions above a step in o1 and o2. Output: `flutter_test.txt`.
- Web: Chromium, Playwright, `s17_probe.spec.js.txt` with
  `s17probe.config.js.txt`, against `flutter build web -t lib/probe.dart`:
  each fixture's elements with text in the document's order, with their
  position and any `dir` or `lang` on them or above them; every element
  with a `dir`; the `html` element's `dir` and `lang`; Chromium's
  accessibility tree; six Tabs and six Shift+Tabs for the order fixtures; a
  screenshot of each fixture (`web-<id>.png`); the page's `lang` on `/lang`,
  on `/o1` opened from it, and after Back; and plain HTML pages with `dir`,
  `bdi`, and `bdo` for comparison (`html-<name>.png`, and the "html" lines).
  Output: `web.txt`.

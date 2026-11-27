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
  Output: `web.txt`. In the first web run the probe's `/` route built
  every fixture, and a deep link builds `/` under the fixture, so every
  page had Arabic overrides in it; `/` was then changed to name the
  fixtures only, and the web run, the widget tests, Android, and iOS were
  all run with that version (`probe.dart.txt`).
- Android: Pixel emulator, Android 17, 1080 by 2424 at 420 dpi, TalkBack
  17.0. `ProbeS17Test.kt.txt`, run by `probe_android.py.txt` with `am
  instrument`. `probe()`: each fixture's nodes in the tree's order, with
  their bounds, their text and content description, and the locales of
  any `LocaleSpan` on them; five Tabs and five Shift+Tabs from a keyboard
  registered with the shell's `uinput` tool. `lang()`: the locale of the
  English "Language check" text on `/lang`, then of a step and of "Before
  o1" on `/o1` opened from it, then of "Language check" after Back.
  Output: `android-tree.txt`. `talkBackOrder()`, with TalkBack on:
  TalkBack's focus put on "Before <id>" by action, then TalkBack's own
  "next" (Search and Right on that keyboard) to the "After" line, with
  the node TalkBack's focus was on after each press
  (`android-talkback-order.txt`) and what it said
  (`android-talkback.md`). Screenshots, by `android_shots.sh.txt`:
  `android-<id>.png` (scaled down).
- iOS: iPhone 17 simulator, iOS 27.0, text size "large".
  `ProbeS17UITests.swift.txt`, run by `ios_probe.sh.txt` in two rounds.
  Round 1 (`ios-round1.txt`): `testTree` stopped at its first fixture
  (it listed only the elements up to the "After" line, and Space after
  one Tab, which is on Back, closed the fixture); `testVoiceOver`, a walk
  with `moveForward()` from the top of the screen to the "After" line,
  ran for every fixture. Round 2 (`ios.txt`): `testTree` again, every
  element with a label in XCUITest's order, and one to three Tabs then
  Space from a fresh launch each; `testShots`, a screenshot of each
  fixture (`ios-<id>.png`, scaled down); `testLang`, VoiceOver's walk of
  `/lang`, then of `/o1` opened from it, then of `/lang` after Back.

After the examples were built, S17's Android suite was run at CI's
screen size, 320 by 640 at 160 dpi, by `android_320x640.sh.txt`, which
sets the size and density back afterwards. The first run passed. After
the note was added above the Arabic examples (the review), the second
failed one test, `tabGoesRightToLeftInEveryPagerAndShiftTabGoesBack`:
with keyboard focus on `bad-directionality-only`'s Next, a second node
with an empty identifier and no name was focused too
(`android_320x640_round2_fail.txt`). The test now leaves out a focused
node with neither a name nor an identifier, an empty identifier counting
as none, as S06's does; the third run passed, `talkBackWalk` skipped
(TalkBack off) (`android_320x640.txt`). What that node was was not
found.

## What was found

Steps are written 1, 2, 3 for "١ اختر", "٢ ادفع", "٣ استلم"; P is
"السابق" (Previous) and N "التالي" (Next).

| # | Order a screen reader is given | Drawn | Tab |
| --- | --- | --- | --- |
| o1 | 1, 2, 3, P, N | mirrored: 1 and P on the right | P, N |
| o2 | 3, 2, 1, N, P | mirrored | P, N |
| o3 | 3, 2, 1, N, P | not mirrored: 1 and P on the left | N, P |
| o4 | 3, 2, 1, P, N | steps not mirrored, buttons mirrored | P, N |
| o5 | 1, 2, 3, P, N | mirrored | P, N |
| o6 | 1, 2, 3, P, N | mirrored | P, N |
| o7 | 1, 2, 3, P, N | steps one under the other, on the left; buttons mirrored | P, N |

- **The order is the framework's, the same on every layer.** For every
  order fixture the widget tests' traversal order (`flutter_test.txt`, at
  both sizes), the web document's order and Chromium's tree (`web.txt`,
  "dom order" and "ax order", at both sizes), the Android tree
  (`android-tree.txt`, "tree order"), the stops TalkBack's own "next"
  moved to (`android-talkback-order.txt`, `android-talkback.md`), and the
  stops VoiceOver's `moveForward()` moved to on iOS (`ios-round1.txt`,
  "VO" lines) were the order in the table. XCUITest's own list
  (`ios.txt`, "element order") gave the fixture's parts after its "After"
  line where they are inside a container node: the override's (o1, o3,
  o4, o5, o7, and every b fixture) or o6's `Semantics(container: true)`,
  as S11 found for containers; o2, with neither, was listed in order.
  Within that, the parts were in the table's order.
- **The direction the order is sorted in is the locale's, not
  `Directionality`'s** (FL-370). In the widget tests (`flutter_test.txt`,
  "parent sorts", and the "chain" lines) every step is a right-to-left
  node in o1 and in o2; in o1 its parent, the override's node, is right
  to left, and in o2 the nearest node above with a direction is one of
  the app's own, left to right. In an app whose own locale is Arabic
  ("app-ar") the order is 1, 2, 3, P, N. `Semantics(textDirection: rtl)`
  round o2's content (o6) gives 1, 2, 3, P, N.
- **Tab follows `Directionality`**: P before N in o2, whose reading order
  has N first, on every layer (widget tests; the web, after Back;
  Android, where the first Tab reached no node or the frame, as in S11;
  iOS, by which press the "After" line counted after two and three Tabs
  then Space). In o3, where the row of buttons is fixed left to right, N
  first. On iOS Space after one Tab closed the fixture ("the fixture is
  no longer shown"), as Space on Back would; that the first Tab is on
  Back is S11's finding, not seen here. On the web, in o2, Tab after
  N went to P and round the two for ever (`web.txt`, o2 "Tab stops"),
  because P is the document's last control and Flutter's is N (FL-421);
  Shift+Tab left the page.
- **Fixed sides**: `Positioned(left:)` (o4) puts step 1 on the left, and
  it is read last; `PositionedDirectional(start:)` (o5) on the right, read
  first. A `Row` fixed left to right (o3) is read 3, 2, 1. `Alignment` and
  `EdgeInsets` fixed to the left on parts one under the other (o7) move
  nothing in the order.
- **What each screen reader says of a button in the Arabic locale**:
  TalkBack "السابق" then "Button", in English, in every fixture, then
  its usage hint while a keyboard is attached, "Press select to activate"
  (`android-talkback.md`; one button row of fourteen, `s17-o1-3`, had no hint).
  VoiceOver on iOS "السابق زر", the role in Arabic, inside an Arabic
  locale (o1, o3, o4, o5, o7), and "السابق Button" where there is none
  (o2, o6) (`ios-round1.txt`).
- **Locales** (S16's FL-360). Android (`android-tree.txt`): every node's
  content description carries a `LocaleSpan`; inside the override, `ar`;
  in o2, which has none, `en` on the Arabic steps too. The English
  "Before o1" outside the override is `ar` as well, and on `/lang` the
  English "Language check" is `en` at first and `ar` after `/o1` has been
  opened and closed ("lang" lines). Web (`web.txt`): the override's
  element has `lang="ar"`, and the `html` element's `lang` is `ar` on
  every page that has an override and `en` on those that do not (o2, o6);
  on `/lang` it is `en` at first, `ar` on `/o1`, and still `ar` after
  Back. iOS (`ios.txt`, "LANG"): VoiceOver read the English button on
  `/lang` "Open o1 Button" at first, and "Open o1 زر" after `/o1` had
  been opened and closed.
- **No direction reaches the page** (FL-371): no element in any fixture
  has `dir`, `html` included (`web.txt`, "elements with dir").
- **Mixed-direction text.** Drawn (screenshots on every platform, and the
  plain HTML pages): the number inside the Arabic text with nothing round
  it (b1) is "0100 555 1+", as in plain HTML with no markup; between
  isolates (b2), between embedding marks (b3), or as a `Text` of its own
  with `textDirection: TextDirection.ltr` (b4), "+1 555 0100", as in HTML
  with `bdi`, `dir="ltr"`, or `bdo`. The code "12-AB" (b6) is drawn
  "AB-12", and between isolates (b7) "12-AB". The widget tests' boxes for
  these texts are not reliable with the test font (its Arabic letters'
  boxes overlap the digits'), and only the screenshots are cited for
  them. Read: every layer is given the text in its logical order, with
  the control characters in it where the string has them (b2, b3, b7),
  and b5, two texts merged, joined with a line break and U+202A ... U+202C
  round the number. TalkBack's speech log has the characters in the
  text it spoke, and VoiceOver's utterance on iOS has them too
  (`android-talkback.md`, `ios-round1.txt`); whether either voice makes a
  sound for them was not measured. b4 is two stops on every layer: the
  sentence, then the number.
- **Plain HTML**: a flex row in a `dir="rtl"` page is drawn mirrored and
  read in the document's order, first item first; Chromium's tree has a
  number in `bdi`, `span dir="ltr"`, or `bdo` as a text of its own after
  the sentence, and a plain one inside it (`web.txt`, "html" lines).

## Extension of FL-360, to add when S16 is on main

PLACEHOLDER: S16's FL-360 (`Localizations.override` sets the whole app's
language for assistive technology, and nothing restores it; branch
`s16-language-page-parts`) is not on main yet. It is the same finding as
the one below, so S17 adds no entry of its own (the principal's decision,
2026-11-27). When S16 is on main, merging main into S17 adds this text to
FL-360, under its own "What happens" or as a paragraph headed "Seen again
in S17", and the S17 spec, doc, and code then link to `#fl-360` where they
now say "S16's FL-360". Until then nothing links to it.

Text to add:

- Seen again in S17, Flutter 3.47.5, and measured on iOS as well
  (`docs/evidence/probes/s17/`, `/lang` and every fixture; asserted by
  S17's web tree spec, "opening good-locale makes the whole page
  lang="ar", and it stays after Back", with a control, an example with no
  override; by its Android tree test,
  `theOverrideGivesItsLocaleToTheWholeScreen`, with the same control; and
  by its iOS VoiceOver test, which requires the Arabic role words).
  Framework source read: `_LocalizationsState.locale`
  (`widgets/localizations.dart`) calls
  `PlatformDispatcher.setApplicationLocale` for every `Localizations` that
  loads a locale, at application level or not. Engine source read: the
  web's `FullPageEmbeddingStrategy.setLocale` (the `html` element's
  `lang`); Android's `FlutterJNI.setApplicationLocale`,
  `AccessibilityBridge.setLocale` and `getEffectiveLocale` (the locale of
  every node with none of its own); iOS's
  `PlatformViewIOS::SetApplicationLocale`,
  `FlutterViewController.applicationLocale`, and
  `SemanticsObject.accessibilityLanguage` (the same).
  - Web, Chromium (`web.txt`): `html lang="en"` on the English `/lang`
    screen; `lang="ar"` once `/o1`, with its override, had been opened;
    still `lang="ar"` after Back. Every probe page with an override had
    `html lang="ar"`; the two without (o2, o6), `en`.
  - Android 17 emulator (`android-tree.txt`): every node's content
    description has a `LocaleSpan`. On `/lang` "Language check" was `en`;
    on `/o1` the Arabic steps and the English "Before o1", outside the
    override, were `ar`; after Back "Language check" was `ar`. Which voice
    TalkBack chooses for a `LocaleSpan` was not measured; its log shows the
    text only.
  - iOS 27.0 simulator (`ios.txt`, "LANG"): VoiceOver read the English
    button of `/lang` "Open o1 Button" at first, and "Open o1 زر"
    ("button" in Arabic) after `/o1` had been opened and closed. Inside
    the override VoiceOver says a button's role in Arabic ("السابق زر",
    `ios-round1.txt`). On S17's example screens with the override it read
    the screen's own English title and "Example" heading with "عنوان",
    Arabic for heading, where the screen with no override has "Heading"
    (`docs/evidence/S17/voiceover-ios.md`). VoiceOver on the web
    (macOS, Chromium and WebKit, recorded 2026-11-27,
    `docs/evidence/S17/voiceover-web.md`) said the role words in English
    on the same screens, although the page is `lang="ar"`; which voice it
    used was not measured.
  - In the catalog: opening S17's `good-locale`, `good-number`,
    `bad-fixed-direction`, or `bad-number-mixed` does this to the screens
    shown after it (measured for the screen under it after Back; nothing
    in the source sets it back before the app is restarted). Each of them
    says so on screen: "Once opened, the app is marked as Arabic until
    restarted."

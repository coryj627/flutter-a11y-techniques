# Spec: S17 Text direction and RTL layout

Status: Draft 1 (2026-11-27), written with the build. Wave 3, structure
and order. Flutter pin: 3.47.5 (`.fvmrc`).

A screen in a language written right to left, such as Arabic or Hebrew:
its layout mirrored, the order a screen reader moves through it, the order
of keyboard focus, and a left-to-right fragment, a phone number or a
product code, inside right-to-left text. The source material is Flutter's
own: the locale and the text direction it gives
(`Localizations`, `Localizations.override`, and the SDK's
flutter_localizations, whose `GlobalWidgetsLocalizations` is right to left
for Arabic, Hebrew, Persian, Urdu, and the other right-to-left languages),
`Directionality`, the directional layout classes
(`EdgeInsetsDirectional`, `AlignmentDirectional`, `PositionedDirectional`)
against their fixed-side versions, `Row(textDirection:)`,
`Text(textDirection:)`, `Semantics(textDirection:)`, and Unicode's own
bidirectional controls in a string. By the owner's rule of 2026-11-21
every good example is the framework's widget through its documented
parameters.

Not this technique: the order of side-by-side parts and sort keys in a
left-to-right screen ([S11](S11-reading-traversal-order.md), merged in
pull request 216, whose findings are cited here and not repeated: FL-340,
FL-341, FL-420, FL-421);
the language of a page and of its parts, which a screen reader uses to
choose its voice ([S16](S16-language-page-parts.md), whose [FL-360](../flutter-limitations.md#fl-360) is the override finding below); the keyboard's order
on its own ([I02](I02-focus-order.md)).

## 1. Rule

In a right-to-left locale the layout is mirrored, and a screen reader and
the keyboard both move through it from right to left, so that what comes
first in the language comes first; a left-to-right fragment inside
right-to-left text is shown in its own order.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Every good example is Flutter's own widgets through their documented
parameters; none is a custom solution
([custom-solutions.md](../custom-solutions.md#s17-text-direction-and-rtl-layout)).

An Arabic locale needs flutter_localizations, an SDK package
(`sdk: flutter`), which this change adds to `pubspec.yaml` (section 8):
the framework's own `DefaultWidgetsLocalizations` is left to right for
every locale, and `DefaultMaterialLocalizations` is English only (read in
the source, `widgets/localizations.dart` and
`material/material_localizations.dart`).

Every platform meets S17's requirements with the good examples, as
measured (section 7). The Arabic override has a cost outside S17's
requirements on every platform: it gives its locale to the whole app for
assistive technology (S16's [FL-360](../flutter-limitations.md#fl-360), section 8); that is S16's
subject.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.2 Meaningful Sequence](https://www.w3.org/TR/WCAG22/#meaningful-sequence) | The steps are a sequence whose order is their meaning; in Arabic it runs right to left, and the order a screen reader is given must run the same way |

1.3.2, as written: "When the sequence in which content is presented
affects its meaning, a correct reading sequence can be programmatically
determined." Its sufficient techniques include C27 (the DOM order matching
the visual order) and, for text in two directions, H34 (Unicode
right-to-left and left-to-right marks "to override the HTML bidirectional
algorithm when it produces undesirable results") and H56 (the `dir`
attribute "to resolve problems with nested directional runs")
([Understanding 1.3.2](https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html),
[H34](https://www.w3.org/WAI/WCAG22/Techniques/html/H34),
[H56](https://www.w3.org/WAI/WCAG22/Techniques/html/H56), read
2026-11-27). Its intent says nothing about right-to-left text, and H34's
problem is the order the text is drawn in: its example shows the
"visually-ordered" text, and it says nothing of what a screen reader
reads.

- `bad-directionality-only` is mirrored, step 1 on the right, and is read
  from the left: 3, 2, 1, and "Next" before "Previous". The reading
  sequence that can be determined is the steps backwards. It fails 1.3.2
  as written, on every platform where it was measured (section 7).
- `bad-fixed-direction` draws the steps left to right in a right-to-left
  locale, and the screen reader, which goes right to left, reads 3, 2, 1.
  The order shown and the order read agree with each other, and both are
  the steps backwards for someone reading Arabic: the correct reading
  sequence, 1, 2, 3, cannot be determined. It fails 1.3.2 as written, on
  every platform where it was measured.
- `bad-number-mixed` draws the phone number "0100 555 1+" (its groups
  right to left), and gives assistive technology the text in its logical
  order, "+1 555 0100", which is what a screen reader reads (section 7).
  The reading sequence that can be programmatically determined is
  correct, so it does **not** fail 1.3.2 as written. What is wrong is the
  order it is drawn in, which a sighted reader sees: H34 and H56,
  sufficient techniques for 1.3.2, are written for exactly that. No other
  criterion's text reaches it either: nothing is lost from the text, its
  language and structure are what they are, and the order is wrong only
  in the drawing. So it is not a shown failure of a success criterion; it
  is shown for how it is drawn and read (the principal's decision,
  section 8).

No example fails 2.4.3 Focus Order as written: Tab reaches "Previous" and
then "Next" in every pager, which is the order that keeps their meaning
(section 6). In `bad-directionality-only` that is the other way round from
the screen reader's order; the keyboard's order is not the failure there.
On the web, Tab in `bad-directionality-only` goes round the two buttons
for ever ([FL-421](../flutter-limitations.md#fl-421), extended); Shift+Tab
leaves, so it is not a keyboard trap under 2.1.2 as written, which needs
only that focus "can be moved away" with the keyboard.

## 4. Source requirements

There are no reference-repository techniques for this entry (the coverage
inventory, S17), and no APG pattern. The sources are WCAG's, the HTML
standard's, Unicode's, and Flutter's own.

| # | Requirement | Source |
| --- | --- | --- |
| R1 | In a right-to-left language the layout is mirrored: what comes first is on the right | [HTML: the `dir` attribute](https://html.spec.whatwg.org/multipage/dom.html#the-dir-attribute), [Flutter: Internationalizing Flutter apps](https://docs.flutter.dev/ui/internationalization) |
| R2 | The order a screen reader is given runs the same way as the layout: the first step first | [Understanding 1.3.2](https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html), C27 |
| R3 | Keyboard focus moves in the same order | [Understanding 2.4.3](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html); [S11](S11-reading-traversal-order.md) R5 |
| R4 | A left-to-right fragment inside right-to-left text is kept in its own order, isolated from the text round it | [H34](https://www.w3.org/WAI/WCAG22/Techniques/html/H34), [H56](https://www.w3.org/WAI/WCAG22/Techniques/html/H56), [HTML: `bdi`](https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-bdi-element) ("a span of text that is to be isolated from its surroundings", for bidirectional formatting), [UAX #9](https://www.unicode.org/reports/tr9/) |

Flutter references for the mechanisms used:

- [`Localizations.override`](https://api.flutter.dev/flutter/widgets/Localizations/Localizations.override.html), [`GlobalMaterialLocalizations.delegates`](https://api.flutter.dev/flutter/flutter_localizations/GlobalMaterialLocalizations/delegates-constant.html), [`WidgetsLocalizations.textDirection`](https://api.flutter.dev/flutter/widgets/WidgetsLocalizations/textDirection.html)
- [`Directionality`](https://api.flutter.dev/flutter/widgets/Directionality-class.html), [`Flex.textDirection`](https://api.flutter.dev/flutter/widgets/Flex/textDirection.html)
- [`Text.textDirection`](https://api.flutter.dev/flutter/widgets/Text/textDirection.html)

The set of direction parameters found in the framework (read in the
source, `widgets/localizations.dart`, `widgets/basic.dart`,
`semantics/semantics.dart`, `painting/edge_insets.dart`,
`painting/alignment.dart`):

| Parameter | What it sets | Used here |
| --- | --- | --- |
| The locale, through `Localizations` (`MaterialApp.locale`, `Localizations.override`), with flutter_localizations' `GlobalWidgetsLocalizations` | The ambient `Directionality` below it, and the `textDirection` of its own semantics node, which the order a screen reader is given is sorted by (`Localizations` build; `SemanticsNode._childrenInTraversalOrder`) | `good-locale`, `good-number`, `bad-fixed-direction`, `bad-number-mixed` |
| `Directionality(textDirection:)` alone | The layout, the text, and the keyboard's order below it; not the order a screen reader is given (FL-370) | the defect of `bad-directionality-only` |
| `Row`, `Flex`, `Wrap`, `Stack` `textDirection:` | That widget's own layout only | the defect of `bad-fixed-direction` |
| `EdgeInsetsDirectional`, `AlignmentDirectional`, `PositionedDirectional` against `EdgeInsets.only(left:)`, `Alignment.centerLeft`, `Positioned(left:)` | Where a part goes; a fixed side does not mirror | probe only (o4, o5, o7) and the SDK-alone widget test |
| `Text(textDirection:)` | One text's own direction, its paragraph laid out apart from the text round it | `good-number` |
| Unicode controls in the string: U+2066 to U+2069 isolates, U+202A to U+202E embeddings and overrides, U+200E and U+200F marks | The bidirectional algorithm, inside one text | probe only: the left-to-right isolate (b2, b7) and embedding (b3); the marks and the overrides were not probed |
| `Semantics(textDirection:)` | Documented as the reading direction of a node's label, value, and hint; read in the source, it is also the direction its children are sorted in | probe only (o6) |
| `IconData.matchTextDirection`, `Image(matchTextDirection:)` | Whether an icon or an image is drawn mirrored | not used: drawing only |
| `MergeSemantics` of texts in two directions | Joins their labels with U+202A or U+202B and U+202C round the part in the other direction (`_concatAttributedString`, read in the source) | probe only (b5) and the SDK-alone widget test |

Comparison bar: HTML, where `dir` on an element sets its direction (on
the `html` element, the page's), `bdi` is "a span of text that is to be
isolated from its surroundings" for bidirectional formatting, its `dir`
defaulting to `auto` and never inherited, and `bdo` gives an explicit
direction that overrides the algorithm, its `dir` required (the HTML
standard, read 2026-11-27). What a screen reader does with `dir` is not
claimed here and was not measured. In the
probe's plain HTML pages (`web.txt`, the "html" lines, and `html-*.png`),
a phone number in Arabic text with no markup is drawn "0100 555 1+", as
Flutter draws it; in `bdi`, in a `span dir="ltr"`, or in `bdo dir="ltr"`,
"+1 555 0100", and Chromium's tree has it as a text of its own after the
sentence.

## 5. Examples

The pager examples are three steps of an order, side by side in a row,
each in a third of the width: "١ اختر", "٢ ادفع", "٣ استلم" (1 choose, 2
pay, 3 collect); under them two `TextButton`s, "السابق" (Previous) at the
start of the row and "التالي" (Next) at its end; then two counts in
English, "Previous: 0" and "Next: 0", which say which button ran. Each
button has a 2 pixel outline in the text colour while it has keyboard
focus, from its own `style` ([FL-430](../flutter-limitations.md#fl-430)),
as in C18 and S11. The number examples are one line of Arabic, "للمساعدة
اتصل على" (for help call), and the phone number "+1 555 0100".

The rest of the app is in English, so each example gives only its own part
an Arabic locale, with `Localizations.override`. That is how this catalog
shows a right-to-left locale on one screen. The good pattern for a real
app in Arabic is its own locale, set once in `MaterialApp(locale:,
localizationsDelegates:, supportedLocales:)`, which the SDK-alone widget
test reads in the same order. The override has a cost, S16's [FL-360](../flutter-limitations.md#fl-360),
which S16 shows as a 3.1.1 failure (its `bad-override`): it gives its
locale to the whole app for assistive technology and keeps it, so opening
`good-locale`, or any example here but `bad-directionality-only`, leaves
the app marked Arabic for assistive technology until it is restarted
(section 8, item 2). Each of those examples says so on screen, above it:
"Once opened, the app is marked as Arabic until restarted."

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-locale` | Material | The steps and the buttons mirrored, read and reached right to left | `Localizations.override(locale: Locale('ar'), delegates: GlobalMaterialLocalizations.delegates)` round a `Row` of `Expanded` texts and a `Row` of `TextButton`s, under the note | R1, R2, R3 |
| `good-number` | Widgets layer | A phone number in Arabic text, drawn in its own order | The text and the number as two `Text`s in a `Wrap`, in the Arabic locale; the number `Text(textDirection: TextDirection.ltr)` | R4 |

No good example is a custom solution. The register's rows are in
[custom-solutions.md](../custom-solutions.md#s17-text-direction-and-rtl-layout).

Cupertino: there is no Cupertino example. The direction is set by the
widgets layer, the locale and `Directionality`, the same for Material and
Cupertino content (`GlobalMaterialLocalizations.delegates` holds
`GlobalCupertinoLocalizations.delegate` too), and Cupertino's button would
need an `Actions` of the project's own for Enter on the web
([FL-002](../flutter-limitations.md#fl-002)), which would make the example
a custom solution for a reason that is not this technique's.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-directionality-only` | `good-locale` made right to left with `Directionality(textDirection: TextDirection.rtl)` alone, the locale left English. The layout is mirrored and Tab goes right to left, but a screen reader reads from the left: the steps 3, 2, 1, and "Next" before "Previous" ([FL-370](../flutter-limitations.md#fl-370)) | R2 | 1.3.2 |
| `bad-fixed-direction` | `good-locale` with the row of steps given `textDirection: TextDirection.ltr`. Step 1 is drawn on the left, and a screen reader, going right to left, reads it last: 3, 2, 1 | R1, R2 | 1.3.2 |
| `bad-number-mixed` | `good-number` with the number inside the Arabic text, one `Text`. The bidirectional algorithm lays its groups out right to left: "0100 555 1+" | R4 | not a shown failure of a success criterion; shown for how it is drawn and read (section 3) |

Not built:

- A fixed side, `Positioned(left:)`, for the steps (probe o4): the same
  defect as `bad-fixed-direction` by another route, asserted in the
  SDK-alone widget test with `PositionedDirectional(start:)` as its
  control.
- A fixed side that moves nothing in the order, `EdgeInsets.only(left:)`
  or `Alignment.centerLeft` on parts one under the other (probe o7): the
  layout is not mirrored, which a sighted reader sees, but the reading
  order is right; no criterion is failed as written.
- An icon that is not mirrored (`IconData.matchTextDirection`): drawing
  only; nothing reaches assistive technology.
- `Directionality` with `Semantics(textDirection:)` round it (probe o6),
  which reads right to left: it would use a property documented as the
  reading direction of a label for the order of its children, a
  mechanism of the project's own (section 8).

## 6. Assertions by layer

Every order is read stop by stop and compared as a whole list, from the
first stop after the "Example" heading to the end of the screen, the two
counts included, so a stop missing, added, or out of its place fails. In
every example but `bad-directionality-only` the first stop after the
heading is the note, "Once opened, the app is marked as Arabic until
restarted.", and every order below holds it in that place (in the widget
tests, the web, Android, TalkBack, and VoiceOver on iOS);
`bad-directionality-only` has none.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good, in light and dark: the four guidelines; for `good-locale` the text contrast guideline again with keyboard focus on each button, and each button's style draws a 2 pixel outline in the text colour, 3:1 or more on the page, only while it has focus. Every example: at 200% text on a 320 by 640 screen, no layout overflow, no text that hits its line limit, none taller than its box, none past either edge of the screen. The labelled nodes in traversal order, the order the framework gives every platform, at 412 by 915, 320 by 640, and 800 by 600, each at 100% and 200% text: `good-locale` exactly 1, 2, 3, Previous, Next, the counts, mirrored (step 1 right of step 2, step 2 right of step 3, Previous right of Next); `bad-directionality-only` exactly 3, 2, 1, Next, Previous, the counts, mirrored; `bad-fixed-direction` exactly 3, 2, 1, Previous, Next, the counts. `good-locale`'s steps are right to left and their parent sorts right to left; `bad-directionality-only`'s are right to left and their parent sorts left to right (FL-370). Tab from the screen as it opens: Back, Previous, Next, Back in `good-locale` and in `bad-directionality-only` (whose reading order has Next first); Shift+Tab the same backwards in `good-locale`. For each button of each pager: a tap and the tap action, and Tab then Enter, and Tab then Space, each add one to its own count and to no other. `good-number`: two nodes, the sentence (right to left) and the number (left to right), the number drawn with "+1" left of "555" left of "0100" (from the text layout's boxes), and left of the sentence; `bad-number-mixed`: one node holding the text in its logical order, "0100" drawn left of "555". The SDK alone: an app whose own locale is Arabic, and `Localizations.override`, read a row right to left; `Directionality` alone reads it left to right; with `Semantics(textDirection: rtl)` round it, right to left; in an Arabic app `Positioned(left:)` reads 3, 2, 1 and `PositionedDirectional(start:)` 1, 2, 3; a `Row` fixed left to right reads 3, 2, 1; two texts of different directions merged into one node join with U+202A and U+202C round the number |
| L3 web | Every example: its elements in the document's order after the "Example" heading, at 1280 by 720 and at 320 by 640, compared whole with the order measured; Chromium's own accessibility tree in the same order; no `aria-owns` or `aria-flowto`. `good-locale` is the order meant, the two bad pagers are not, with every part there and step 1 after step 2. Where the parts are on the screen: mirrored in `good-locale` and `bad-directionality-only`, steps left to right in `bad-fixed-direction`, Previous right of Next in all three. Three buttons (Back, Previous, Next) with their names. Tab: Back, Previous, Next, then out of Flutter's elements in `good-locale` and `bad-fixed-direction`, and in `bad-directionality-only` Previous, Next, Previous, Next, round the two for ever (FL-421); Shift+Tab back, and out. For each button a click, a DOM click with no pointer events, and Tab then Enter, and then Space, each from a fresh load, add one to its own count and to no other. `good-number`: the sentence and the number two elements, the number left of the sentence; `bad-number-mixed`: one element with the whole text, none with the number alone. No element has `dir`, `html` included, in any example (FL-371). `good-locale`'s steps and buttons are under `lang="ar"`; opening `good-locale` from the technique's page makes `html lang="ar"`, and it stays after Back (S16's FL-360), with a control: `bad-directionality-only`, which has no override, leaves `html lang` English. The VoiceOver judge (`judgeWalk` in `web_tests/vo/s17_vo_walks.js`, built from S08's) is tested on made-up walks, in tests that name every case; each screen is checked to show the title and lines the judge expects above its heading, and each expected list is checked to be the page's order |
| L3 Android | Every pager: the named nodes after the "Example" heading in the tree's order, to the last count (scrolling a step at a time where the end is below the view, each node kept once), with "button" where they are: `good-locale` exactly 1, 2, 3, Previous, Next, the counts; `bad-directionality-only` exactly 3, 2, 1, Next, Previous, the counts; `bad-fixed-direction` 3, 2, 1, Previous, Next, the counts; and where each is drawn (mirrored, or steps left to right in `bad-fixed-direction`). `good-number` the sentence and then the number, the number left of the sentence; `bad-number-mixed` one node with the whole text, none with the number alone. S16's FL-360: in a fresh launch of `bad-directionality-only`, which has no override, the "Example" heading's name has no Arabic `LocaleSpan`; in `good-locale` a step's and the English "Example" heading's are both `ar`. Tab, from a keyboard registered with the shell's `uinput` tool, stop by stop: Back, Previous, Next, Back, and Shift+Tab back the same way, in every pager, each key sent once with a bounded wait for focus to settle. For each button, from a fresh launch each: `ACTION_CLICK` (what TalkBack's double tap performs), a tap at its centre, and Tab then Enter, and then Space, each add one to its own count and to no other. Run once at CI's 320 by 640 at 160 dpi as well |
| L3 iOS | Every step and button an element of its own, once, the buttons buttons with their names and no other button but Back; where each is drawn (mirrored, or steps left to right in `bad-fixed-direction`). `good-number`: the sentence and the number two elements, the number left of the sentence; `bad-number-mixed`: one element, none with the number alone. XCUITest's own list of elements is not checked for order: it gives an element's children after the elements beside it (S11's probe, and S17's, `ios.txt`, where the fixture's parts came after its "After" line), so the order is checked in the VoiceOver walk. For each button a tap adds one to its own count and to no other; two Tabs then Space add one to Previous's count, three to Next's, each key sent once from a fresh launch, in every pager. Shift+Tab is not sent on iOS (wave 4: keys with a modifier were unreliable on CI's iOS 26.5) |
| L4 TalkBack | TalkBack's own order: its focus put on the "Example" heading by action, then TalkBack's "next" pressed once per row, Search and Right on the `uinput` keyboard, with a marker logged before each press and five seconds after it; each row is what TalkBack said after that press and is judged by whole utterances (`== A / B / C`, `talkback.said`): exactly the part's utterances, in order, and nothing more: a step its text; a button its text, "Button", and the keyboard's usage hint "Press select to activate", written into the row because the form lets through only "Double-tap to activate"; a count its text. So a walk in another order, a duplicated utterance, a role word a part does not have, a missing or doubled hint, or another step's number is a wrong reading (the mutation cases in `S17WholeUtterances`, `tool/test_talkback.py`). The good examples' rows are the order meant, the bad ones' the order measured. Each walk is judged whole (`walk_strictly`; S17 is in `STRICT`): a wrong reading fails for good, and only a walk shown to be incomplete is walked again, up to three walks, each in the transcript. The committed transcript is judged again in `tool/test_talkback.py` (`S17WholeUtterances`, S17's own reading, after Codex's first review of pull request 224, which found that the earlier reading kept the first row of each element across every walk, so that three incomplete walks, each missing another row, passed together): walk by walk, never taking a row from another walk; exactly one result line, "Result: PASS"; the walks listed 1 to N, at most three, each with its own section under the verdict it is listed with, and no Failures section; the last walk judged again on its own (`judge_walk`) right, with every expected row and nothing else; every earlier walk judged again incomplete, neither right nor wrong. Regressions: the review's three incomplete walks (failing, and failing too with its result made a pass), a failed result with every row right, a wrong walk then a right one, a right walk then another, no result line, two, a row missing or twice in the last walk, a walk section missing, four walks; an incomplete walk (never focused, silent, or cut off) then a right one passes. S17 has no test that reads the committed iOS VoiceOver transcript again: on iOS the walk is judged in the XCTest (`testVoiceOverSpeech`), one walk per example, no retry, and the transcript's result is that test's; the web transcript's test re-judges every walk and requires the one result line (L4 VoiceOver web) |
| L4 VoiceOver iOS | VoiceOver's own order: every stop from the top of the screen to its end, moving with `moveForward()` (S17's own walk, `S17Walk`, which keeps every reading and ends only at three equal readings in a row with one move back reading the stop before the last; skips below). The walk starts on Back, so its first move reads the title. The stops before the "Example" heading must be exactly this example's own screen (the title read as a heading, the line saying which kind of example it is, and a bad example's defect line), and the heading itself must be read with this screen's role word: "Heading" in `bad-directionality-only`, and "عنوان", Arabic, in every example with the Arabic override, whose locale VoiceOver gives the whole screen (S16's FL-360; measured in the first run, `docs/evidence/probes/s17/voiceover-ios-round1-fail.md.txt`, which refused every walk because the check expected "Back Button" first and "Heading" everywhere, every example's content being right), so that a walk of another screen, or one with a missing, empty, or cut-off stop there, is not taken (the made-up walks of `testAWalkIsTakenOnlyFromItsOwnScreen`); the stops after it are compared as a whole list: `good-locale` 1, 2, 3, "السابق زر", "التالي زر", the counts; `good-number` the sentence, then the number; `bad-directionality-only` 3, 2, 1, "التالي Button", "السابق Button", the counts; `bad-fixed-direction` 3, 2, 1, "السابق زر", "التالي زر", the counts; `bad-number-mixed` the whole text. Every expected utterance is under the service's 64 characters, and the test refuses a longer one. VoiceOver's state is read (`isEnabled`) before each walk, turned on, checked, and put back to what was found after the walk, checked, whether the walk passed or threw; a failed change or restore fails the test and is never swallowed (`S17VoiceOverState`, V12's `V12VoiceOverState` pattern, with S17's names), tested on doubles in the same class |
| L4 VoiceOver web | VoiceOver's own order with `voiceOver.next()`, in Chromium and WebKit, collected by `collectWalk` (built from S12's (`web_tests/vo/s12_vo_walks.js`, merged in #219, specified in `docs/specs/S12-hiding-content.md`), with the start captured before the first move, below): two moves that change neither the cursor's position nor the phrase look like the end, and are accepted as the end only with a witness, one move back that must read the stop before the last at another position and one move forward again that must read the last stop at its position, so that a capture that froze after a right prefix, while VoiceOver went on to elements nobody read, cannot pass; a failed witness fails the walk for good, and both readings are logged as the walk's end row. An unchanged read in the middle of a walk, one move that changed neither and then a move that did, is kept as unresolved, logged on the walk's own `<slug>-walk-<n>-unresolved` row ("none" when there are none): the move may have reached an element whose capture came back stale or empty, a failed capture. The judge (`judgeWalk`, `web_tests/vo/s17_vo_walks.js`, one function for the live walk and for the transcript) has this rule, after S12's fourth review and S16's third, which found that an unresolved read made the walk incomplete before any stop was judged, so that a wrong title before it was walked again and a clean second walk passed: (1) a wrong reading always wins, and the stops are judged whether or not there are unresolved reads; (2) each unresolved read is a gap after the stops captured before it, and the stops before the first gap must be the expected ones exactly; (3) across a gap after the stop that matched expected stop i, the next stop must be expected stop i + 1 (the lost read was an element read twice or one the screen should not have, which cannot be told) or i + 2 (the lost read was i + 1), either incomplete, and anything else is wrong for good, as are a stop past the last expected one, empty or not, a walk that reached the end with an expected stop not read (unless the only stops missing are at the end, after a gap there), and a walk that ran out of moves without an end; (4) a failed end witness is wrong for good, and only a walk with nothing wrong and at least one gap, or a stop read as an empty phrase in an expected place, is incomplete, walked again, at most three walks, and never passes; (5) a wrong walk ends the example as wrong, and a later clean walk cannot make up for it; (6) `judgeTranscript` judges every recorded walk again with the same function, every walk before the last must judge incomplete and the last complete, so a wrong earlier walk fails the transcript; (7) the walk captures its start, the phrase and the position before the first move, so that the first move is compared as every other is, and a new non-empty phrase is a stop even at unchanged bounds; an unresolved read never hides words: one whose phrase is not empty and not the phrase before it is judged as a stop, not a gap, and `judgeTranscript` fails a recorded unresolved read with such words, as S16's judge does (`web_tests/vo/s16_vo_walks.js`, merged in pull request 220), and one away from the position before it, and every recorded position must be cursor bounds, four whole numbers, as in S16's (S16's fourth review: with no phrase before the first move, a wrong title read at Back's stale bounds went to the unresolved reads, the walk judged incomplete, and a clean retry passed). Made-up screens with injected captures and moves test it: a frozen capture with elements after it, empty phrases with frozen bounds, a wrong witness, a last element read twice, a stale read and an empty read at an unexpected element mid-walk (incomplete), a lost step (incomplete, three walks, never passing), an unchanged read followed by the true end (still the end, by the witness), and, each wrong for good in the collector, in the retry loop with a clean walk after it, and in the transcript judge: a wrong title then one stale read, a wrong title then one empty read, an extra stop before the lost read, a wrong stop after the gap, a walk exhausted at the move limit, a wrong title read at the start's bounds (as a stop, and as the old collector recorded it, an unresolved read with its words), and an unresolved read with words other than the stop before it; a right prefix, one lost read, then expected stop i + 1, and the same then i + 2, stay incomplete. Every walk must read the whole screen, each stop in its place: the screen's title and description, the "Example" heading, then exactly the expected list, to the end of the screen, every try logged; the cursor's position is kept at every stop, and VoiceOver's own help message ("You are currently on ...") is left out only when it is at the position of the stop before it, that stop is a real reading, and the role it names is the role that reading was spoken with, read from where VoiceOver puts it ("heading level 1" first, "button" last; a text or a count has none), never a word of its label. That rule is tested only on made-up walks. No runner retries. Every walk is logged whole and as it was captured, the title, its lines, the heading, and any help message included, with the browser, the example, and the attempt, so that the transcript can be judged again from what was captured and not from the judge's own decision: the walk's stops (`<slug>-walk-<n>`), what was captured before the first move (`<slug>-walk-<n>-start`), the cursor's position at each stop (`<slug>-walk-<n>-positions`), its end witness when one was read (`<slug>-walk-<n>-end`), and its unresolved reads; `judgeTranscript` (in the same file) judges the committed transcript again from those rows with `judgeWalk`, a help message left out again by its recorded position as in the walk: every browser and example exactly once (walks 1 to at most 3, no gap, no row twice), every walk but the last recorded and judging incomplete, the last recorded and judging complete; a walk with no end row did not reach its end, and one whose end row is not a witness (the move back on the stop before the last at another position than the last stop's, the move forward on the last stop at its recorded position) failed it, both wrong. A malformed row, an unknown example or browser, a duplicate, a missing pair, a missing or wrong end row, a missing start row, a missing positions row or one without a position for every stop, a missing unresolved-reads row, an unresolved read away from the position before it or after a stop the walk does not have, an empty transcript, one with every end row removed, and one with every unresolved-reads row removed each fail (S12's cases, carried over), as do the regressions above as first walks followed by a complete one. The transcript must also have exactly one overall result line, a pass in the form `tool/voiceover_web.py` writes, counting every browser and example pair once; a failed run, a flaky, skipped, or failed test, no result line, two, or another count fails (V12's check). The end witness's move back may instead read VoiceOver's help about the stop before the last, of that stop's role, at exactly its recorded position (`witnessBackHolds`, main's `s12_vo_walks.js` after pull request 222); no S17 screen has a role on the stop before its last, so on S17's screens only the stop's own words can hold. A "/" in a stop is escaped in its row (`stopsText`), as main's judges do since S10's "3.4 / 5"; no stop S17 expects has one. The Mac's VoiceOver state is read with `pgrep -x VoiceOver` before each test and put back after it, checked; a failed start, stop, or restore fails the test (`web_tests/vo/s17_vo_state.js`, V12's fixture, in place of Guidepup's, which swallows a failed stop), tested on doubles in the web tree spec. One final "end of group" after the expected list is recorded and not judged, on the examples whose last element is inside a group on the web, with its own end witness (section 8, decision 10): it came in 0 of 10 walks of each of the first five recordings, 2 of 10 in the sixth, and 3 of 10 in the seventh, every time in Chromium. The test of the committed transcript always runs. The positions row is new with this rule (2026-11-27), and the start row with S16's fourth review; the committed transcript, the principal's seventh recording, of 2026-12-03, has both on every walk, and judges complete (section 7). A position is the cursor's bounds, "318, 411, 1011, 431"; the first form of the judge took a position for one word, and read every recorded end row as malformed until it was fixed, and the made-up rows now use positions of that form. The expected lists were written as predictions from the document's order before any recording; the principal's recording of 2026-11-27 read them exactly (section 7) |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/s17](../evidence/probes/s17/README.md): fourteen fixtures
and an English screen opened before and after an Arabic override, on the
web, Android, and iOS, with TalkBack and VoiceOver, and plain HTML pages
with `dir`, `bdi`, and `bdo`.

What was measured, by fixture and platform (the probe's raw files; the
examples' tests and transcripts agree with them, section 6):

| Fixture, and the example built from it | Widget tests | Web: document, Chromium's tree | Android: tree, TalkBack | iOS: VoiceOver |
| --- | --- | --- | --- | --- |
| o1, Arabic locale: `good-locale` | 1, 2, 3, P, N | 1, 2, 3, P, N | 1, 2, 3, P, N; buttons "Button" | 1, 2, 3, "P زر", "N زر" |
| o2, `Directionality` alone: `bad-directionality-only` | 3, 2, 1, N, P | 3, 2, 1, N, P | 3, 2, 1, N, P; "Button" | 3, 2, 1, "N Button", "P Button" |
| o3, rows fixed left to right (`bad-fixed-direction` fixes the steps only) | 3, 2, 1, N, P | 3, 2, 1, N, P | 3, 2, 1, N, P | 3, 2, 1, "N زر", "P زر" |
| o4, `Positioned(left:)` | 3, 2, 1, P, N | the same | the same | the same, "زر" |
| o5, `PositionedDirectional(start:)` | 1, 2, 3, P, N | the same | the same | the same, "زر" |
| o6, `Directionality` and `Semantics(textDirection:)` | 1, 2, 3, P, N | the same | the same | the same, "Button" |
| b1, the number in the text: `bad-number-mixed` | one node, logical order | one element | one node; TalkBack read the text | one element; read the text |
| b4, the number a `Text` of its own: `good-number` | two nodes | two elements | two nodes; two stops | two stops |

(1, 2, 3 are the steps; P "السابق", Previous; N "التالي", Next.)

- **The order a screen reader is given is the framework's, the same on
  every platform**, and in a row it runs in the locale's direction, not
  `Directionality`'s ([FL-370](../flutter-limitations.md#fl-370), new).
  With an Arabic locale it is right to left: in the widget tests, the web
  document and Chromium's tree, the Android tree, TalkBack's own "next"
  (Search and Right on a `uinput` keyboard, S11's method), and VoiceOver's
  `moveForward()` on iOS. With `Directionality` alone the layout is
  mirrored and the order left to right on every one of them. The
  framework sorts a node's children in its own text direction or the
  nearest ancestor's, and the locale's `Localizations` gives its node one
  where `Directionality` gives none (read in the source; the widget
  tests' "parent sorts" lines).
- **Tab follows `Directionality`**: Previous, then Next, in o1, o2, and
  every example, on every platform (S17's tests; the probe's o2 on the
  web, Android, and iOS). So in `bad-directionality-only` the keyboard
  and the screen reader go opposite ways. On the web, Tab there goes round
  the two buttons for ever, because the document's last control is
  Previous and Flutter's is Next
  ([FL-421](../flutter-limitations.md#fl-421), extended); Shift+Tab
  leaves.
- **A row or a position fixed to one side** keeps its parts where they are
  and the screen reader, going right to left, reads them by where they
  are: a `Row` fixed left to right (o3, `bad-fixed-direction`) and
  `Positioned(left:)` (o4) read 3, 2, 1; `PositionedDirectional(start:)`
  (o5) reads 1, 2, 3. Fixed padding and alignment on parts one under the
  other (o7) move nothing in the order.
- **What a button is called**: TalkBack said "Button" in English, the
  device's language, inside the Arabic locale and out, then, with the
  keyboard attached, "Press select to activate". VoiceOver on iOS said
  the role in Arabic, "زر", for every button whose element has the Arabic
  locale, and "Button" where it has English (o2, o6). The iOS VoiceOver
  test and the TalkBack walk assert each.
- **On iOS the examples' own English headings take the Arabic role too**:
  in every example with the override VoiceOver read the screen's title
  and its "Example" heading with "عنوان", Arabic for heading, and in
  `bad-directionality-only` with "Heading"
  (`docs/evidence/S17/voiceover-ios.md`). That is S16's [FL-360](../flutter-limitations.md#fl-360) on the example's
  own screen.
- **The override's locale is the whole app's**
  (S16's [FL-360](../flutter-limitations.md#fl-360); S17's measurements are its extension, "Seen again in S17"): once a
  `Localizations.override` has loaded, the web page's `lang` is `ar`, every
  Android node without its own locale is `ar`, and VoiceOver on iOS said
  an English button's role in Arabic, also after the override's screen
  had closed. In this app, opening an S17 example with the Arabic locale
  does that to the screens shown after it: measured for the screen under
  it after Back (the probe on every platform; the web tree spec in the
  app), and nothing in the source sets it back before the app is started
  again. The web and Android tests assert it. It is S16's subject, and S17's examples
  are judged without it (section 8).
- **No direction reaches any platform** ([FL-371](../flutter-limitations.md#fl-371),
  new): no `dir` on the web, in any fixture or example; Android's and
  iOS's bridges read the direction and use it for nothing (engine source).
- **Mixed-direction text is laid out by the Unicode algorithm, as a
  browser lays it out**: the number inside the Arabic text is drawn "0100
  555 1+" on Android, iOS, and the web, as plain HTML draws it with no
  markup; isolated (U+2066 ... U+2069), embedded (U+202A ... U+202C), or a
  `Text` of its own with `textDirection: TextDirection.ltr`, "+1 555
  0100", as HTML draws it in `bdi`, `span dir="ltr"`, or `bdo`
  (screenshots in the probe folder). Every platform is given the text in
  its logical order, and every screen reader read it so: TalkBack and
  VoiceOver on iOS read "للمساعدة اتصل على +1 555 0100", the number in
  its own order. The isolates and the embedding marks are in what each
  platform is given and in what each screen reader's speech capture
  holds; whether a voice makes a sound for them was not measured, which is
  why `good-number` uses a `Text` of its own and not the isolates.
  `TextSpan` has no direction of its own, so a number cannot be isolated
  inside one `Text` without those characters; a `Text` of its own is two
  stops for a screen reader, the sentence and the number.
- **Merging texts of two directions** (`MergeSemantics` round the
  sentence and the number, b5) joins their labels with a line break and
  U+202A ... U+202C round the number (read in the source,
  `_concatAttributedString`; the SDK-alone widget test).
- **VoiceOver on the web read every example in the document's order**
  (`docs/evidence/S17/voiceover-web.md`, recorded by the principal on
  2026-11-27, in Chromium and Playwright's WebKit): `good-locale` 1, 2, 3,
  "السابق button", "التالي button", the counts; `bad-directionality-only`
  3, 2, 1, "التالي button", "السابق button"; `bad-fixed-direction` 3, 2, 1,
  then Previous and Next; `good-number` the sentence, then the number;
  `bad-number-mixed` the whole text, "+1 555 0100" in it. Each walk was
  complete on its first try, in both browsers, with no help message and no
  stop read as an empty phrase, so the rule for help is still tested only
  on made-up walks. The role words were English ("button", "heading level
  1", "heading level 2") on every screen, although the page is
  `lang="ar"` after the override (S16's [FL-360](../flutter-limitations.md#fl-360)), where VoiceOver on iOS
  said them in Arabic. That is what VoiceOver's last phrase held; which
  voice spoke it was not measured. The note was read before the Arabic
  part on every screen with the override. That recording was made before
  the walk's end was witnessed (section 8, item 6); the principal recorded
  again the same day with the end witness, and it read the same, every
  pair once and complete on its first walk, with no help message and no
  empty stop. Each walk's end row shows the move back reading the stop
  before the last at another position, and the move forward the last stop
  at its own: "Previous: 0" then "Next: 0" for the pagers, the sentence
  then the number for `good-number`, and the note then the whole text for
  `bad-number-mixed`, in both browsers.
- **The third web VoiceOver recording** (2026-11-27, Chromium and
  Playwright's WebKit, the present walk and note) read the same stops in
  the same order as the first two, every pair once and complete on its
  first walk. Every walk had its end row, the move back reading the stop
  before the last at another position and the move forward the last stop,
  and its unresolved-reads row "none": no unchanged read was left
  unresolved. No help message and no empty stop came. The role words were
  English, as before.
- **The fourth web VoiceOver recording** (2026-11-27, Chromium and
  Playwright's WebKit, 187 s), the first in the present format, with the
  judge across unresolved reads (section 8, decision 7), read the same
  stops in the same order, every pair once and complete on its first walk.
  Every walk has its positions row, one position per stop, its end row
  (the move back on the stop before the last at another position, the
  move forward on the last stop at its recorded position), and its
  unresolved-reads row "none". No help message and no empty stop came, so
  no stop was left out by the help rule. `judgeTranscript` judged it
  complete from its rows alone. It had no start rows (section 8, decision
  8), and was replaced by the fifth recording.
- **The fifth web VoiceOver recording** (2026-11-27, Chromium and
  Playwright's WebKit, 179 s), the first with a
  start row on every walk, read the same stops in the same order, every
  pair once and complete on its first walk, each with its start,
  positions, end, and unresolved-reads rows ("none" on every walk), no help
  message and no empty stop; the web tree spec passed, 78 tests of 78,
  `judgeTranscript` judging it complete. The start capture, on Back before
  the first move, read an empty phrase on every walk, at Back's bounds
  ("30, 147, 70, 187" in Chromium, "238, 112, 278, 152" in WebKit), as
  S16's recording found: VoiceOver's last phrase was empty there. So the
  first move's reading was compared with an empty phrase, and any words it
  had made it a stop, as every title was. It was replaced by the seventh.
- **The sixth web VoiceOver recording** (2026-12-03, macOS 27.2.1, the
  first with the VoiceOver-state fixture) failed: two Chromium walks read
  "end of group" after the whole list (section 8, decision 10). It is kept
  as `docs/evidence/probes/s17/voiceover-web-round6-fail.md.txt`, with its
  log.
- **The seventh web VoiceOver recording** (2026-12-03, macOS 27.2.1,
  Chromium and Playwright's WebKit, 156 s, "Result: PASS (10 passed
  (2.6m))"), the committed transcript, with the fixture, the present
  method text, and the "end of group" rule, read the same stops in the
  same order, every pair once and complete on its first walk, each with
  its start (an empty phrase on Back, as before), positions, end, and
  unresolved-reads rows ("none" on every walk), no help message and no
  empty stop; VoiceOver was off afterwards, as it was found. "end of group"
  was the final stop of three Chromium walks, `good-locale`,
  `good-number`, and `bad-fixed-direction`, at 22, 139, 1302, 859, each
  with its witness (back the last expected stop at its recorded position,
  forward "end of group"), and of no WebKit walk: on examples without a
  pager too, and on other examples than in the sixth. The web tree spec
  passed, 87 tests of 87, `judgeTranscript` judging it complete.
- **The Android suite passed at CI's size** (320 by 640 at 160 dpi), at
  the third run: the second, after the note was added, failed the Tab test
  once, with a node with an empty identifier and no name focused beside
  Next; the test now leaves such a node out, as S06's does
  (`docs/evidence/probes/s17/android_320x640_round2_fail.txt`,
  `android_320x640.txt`). What that node was was not found.
- **The widget tests' text boxes are not reliable for Arabic with the
  test font**: its Arabic letters' boxes overlapped the digits' in the
  probe, so the probe cites the screenshots for how the text is drawn.
  The examples' widget tests compare only the number's own groups, whose
  boxes are in the order the screenshots show.

Skips and what they give up, in the tests:

- The widget tests and the Android tree test compare only nodes with a
  name; the override's node and the rows have none and are left out.
- The web order is every element after the "Example" heading with a role,
  a name, or text of its own; Chromium's tree is compared for headings,
  buttons, and text not inside a heading or a button.
- On Android the screen is read from the top and scrolled a step at a time
  until the example's last node is in the tree, each node kept once: two
  nodes with the same name, class, and identifier would count as one; no
  example has two.
- On Android a Tab stop is the one focused node with a name or an
  identifier; a focused node with neither (an empty identifier counting as
  none) is left out. So a second control with no name and no identifier
  taking focus with the first would not be seen; none of the examples has
  such a control.
- The TalkBack walk makes one press per part and stops at the example's
  last part (the tree test reads to the end): a stop added or missing
  before the end shifts every later row and fails, but one more stop
  after the last would not be seen.
- XCUITest's own list of elements is not checked for order (S11; and the
  override's node is a container); the order is checked in the
  VoiceOver walk. Shift+Tab is not sent on iOS.
- The iOS VoiceOver walk is S17's own (`S17Walk`): it keeps every
  reading, so a stop read twice in the middle is a stop too many and fails.
  Its end is three equal readings in a row with a witness, one move back
  that reads the stop before the last; `XCUIVoiceOverService` gives no
  cursor position, so that move is the only witness of movement. It shows
  that the cursor was just past the stop before the last, which a cursor
  gone further with stale speech would not be. It gives up two last
  elements that VoiceOver reads alike (the walk then does not end, and
  fails; no example has two), and shows nothing about elements after the
  last one VoiceOver reaches. Its cases, a duplicate title, a duplicate
  step, stale speech at the end, and a move back with no speech among
  them, are made-up readings in
  `testTheCollectorKeepsEveryReadingAndNeedsAWitnessForTheEnd`.
- The web VoiceOver walk's end witness (collectWalk) cannot show that
  the last stop is the screen's last element: if the capture froze exactly
  at the real last element, or VoiceOver stops moving early with elements
  after it, the witness reads true stops and the walk ends there, and the
  judge fails it only if a missing stop was expected. An element VoiceOver
  never moves to is not seen.
- How the number is drawn is checked in the widget tests only (the
  number's groups' boxes); the device layers see the text, not its
  drawing, and the probe's screenshots are the evidence there.

**Not done yet.** an app whose whole locale is right to left, set in `MaterialApp`, on a
device (widget tests only); Hebrew and the other right-to-left languages;
text fields, where the caret and the selection move in the text's
direction; scrolling and lists in right-to-left, and a `PageView`, whose
scroll actions the engines do not turn by direction (the TODOs in
FL-371); what a voice makes of the isolate and embedding characters;
Switch Access, Switch Control, and Full Keyboard Access; dark mode on a
device (widget tests only); and text scaling on the web.

## 8. Decisions

Decisions of the principal, from the review of 2026-11-27 and the
reviews after it, and two decisions of the owner, labelled as such.

1. **flutter_localizations in `pubspec.yaml`** (the owner's decision,
   answered in this session, recorded 2026-12-03: yes). An Arabic locale
   needs it (section 2). It is an SDK package, not a plugin, and it brings
   `intl` from pub.dev with it; the owner allowed it as a shared
   dependency. The change is its own commit. Without it there is no
   framework way to give any part of an app a right-to-left locale, and
   S17 would be left with `Directionality`, which is
   `bad-directionality-only`'s defect, or a delegate of the project's
   own.
2. **The override's cost is S16's FL-360, and `good-locale` has it.**
   (The principal.) What S17 measured of it is the same finding as S16's
   FL-360 (`Localizations.override` sets the whole app's language for
   assistive technology and nothing restores it, measured there on the
   web and Android, after Back too), so S17 adds no entry of its own.
   S17's measurements, iOS after Back among them, which S16 did not
   measure, are in that entry as its extension ([FL-360](../flutter-limitations.md#fl-360), "Seen again in
   S17"), added when S16 was merged (pull request 220).

   `good-locale` itself uses `Localizations.override`, which S16 shows as
   a 3.1.1 failure (its `bad-override`). So opening `good-locale`, or any
   S17 example but `bad-directionality-only`, leaves the app marked Arabic
   for assistive technology until it is restarted: measured on the web
   (`html lang="ar"`), on Android (every node's `LocaleSpan` `ar`), and on
   iOS (VoiceOver says the roles of English headings and buttons in
   Arabic), on the example's own screen and on the screen under it after
   Back; nothing in the source sets it back. The good pattern for a real
   app in a right-to-left language is the app's own locale,
   `MaterialApp(locale:, localizationsDelegates:, supportedLocales:)`,
   which the SDK-alone widget test reads in the same order; the override
   is how this catalog shows a right-to-left locale on one screen of an
   English app. Each example with the override says so on screen, above
   it: "Once opened, the app is marked as Arabic until restarted." S17's
   requirements (sections 1 and 4) are met by `good-locale` on every
   platform, so its platforms stay "applies". That the catalog ships
   `good-locale` with `Localizations.override` and its on-screen warning
   is the owner's decision (answered in this session, recorded
   2026-12-03: yes).
3. **`bad-number-mixed` stays** (the principal): not a shown failure of a
   success criterion; shown for how it is drawn and read (section 3).
4. **TalkBack's button rows keep the keyboard's usage hint** (the
   principal), and `tool/talkback.py` is not changed. A recording in which
   TalkBack does not say the hint after a button, or says it twice, fails
   for good: the row is not that part's utterances exactly. In the probe
   one button row of fourteen had no hint, with 2.5 seconds between
   presses; the walk waits five. Follow-up, not done here: let the
   whole-utterance form accept the keyboard's hint, "Press select to
   activate", as it accepts "Double-tap to activate" (S11 has the same
   need).
5. **No `Semantics(textDirection:)` example** (the principal, agreeing):
   it sorts a part right to left without a locale (o6), but it is
   documented as the reading direction of a label, so using it for an
   order would be a mechanism of the project's own. FL-370 records it.
6. **The web VoiceOver recording** was made by the principal on
   2026-11-27 (`docs/evidence/S17/voiceover-web.md`), with the expected
   lists as written before it, as predictions; it passed (section 7). It
   was made before the walk had its end witness (S12's second review: two
   unchanged reads were taken as the end with no liveness control), so the
   principal recorded again on 2026-11-27 with the end witness; that
   recording passed, every walk with its end row. Since then, after S12's
   third review, the walk keeps unresolved unchanged reads, and, after
   S16's, the note says what was measured ("Once opened, the app is
   marked as Arabic until restarted."), so the principal recorded a third
   time on 2026-11-27, with the present walk and note. That recording
   passed, 10 walks of 10, each on its first walk, every walk with its end
   row and its unresolved-reads row "none", no help message and no empty
   stop (section 7). It was replaced by the fourth recording (decision 7).
7. **The judge across unresolved reads** (S12's fourth review, S16's
   third; the principal's rule of 2026-11-27): an unresolved read is a gap
   in the walk, every stop is judged across it (section 6, L4 VoiceOver
   web), and a wrong walk is never rescued by a later one. A help message
   is kept in the walk's row as it was captured, with each stop's position
   on a row of its own, so that `judgeTranscript` applies the help rule as
   the walk judge did, rather than reading a row from which the judge had
   already taken it out. That adds the `-positions` row to the transcript,
   and an end row to every walk that reached its end: the third recording
   had neither, so the principal recorded a fourth time on 2026-11-27. It
   passed, 10 walks of 10, each on its first walk (section 7), and was
   replaced by the fifth recording (decision 8).
8. **The start of the walk** (S16's fourth review, found in S17's copy
   too): the walk captures the phrase and position before its first move,
   so a first reading at Back's bounds with new words is a stop, and an
   unresolved read with words other than the phrase before it is judged
   as a stop (section 6, L4 VoiceOver web, rule 7). The transcript gets a
   `-start` row per walk; the fourth recording had none, so the principal
   recorded a fifth time on 2026-11-27. It passed, 10 walks of 10, each on
   its first walk, the start an empty phrase on Back in every walk
   (section 7), and was replaced by the seventh (decision 9).
9. **The web walk after the judge update of pull request 222 and V12's
   fixture** (the principal, 2026-12-03): the shared `VO_HELP` with both
   of VoiceOver's wordings, read by `helpRole`; the end witness's move back
   by `witnessBackHolds`; a "/" escaped in a stop's row; exactly one
   passing result line counting every pair; and the VoiceOver-state
   fixture (section 6, L4 VoiceOver web). On iOS every walk reads and puts
   back VoiceOver's state, checked (L4 VoiceOver iOS); the iOS tree and
   VoiceOver layers passed with it on 2026-12-03 (iOS 27.2 simulator,
   Xcode 27.2), every walk reading what it read before
   (`docs/evidence/S17/voiceover-ios.md`). The transcript's
   rows are unchanged for S17's stops, and the fifth recording still judged
   complete, but the method text the transcript carries had changed, so
   the principal recorded the web VoiceOver transcript again: the sixth
   recording (decision 10) and the seventh, the committed one (section 7).
10. **"end of group" after the last expected stop** (the principal,
    2026-12-03). The sixth web recording (2026-12-03, macOS 27.2.1, kept
    as `docs/evidence/probes/s17/voiceover-web-round6-fail.md.txt` with
    its log) failed: in Chromium, `good-locale` and
    `bad-directionality-only` each read every expected stop and then one
    more, "end of group", at 22, 139, 1302, 859, the page's own bounds
    (the web area, not an element), and were judged "read after the last
    expected stop"; their end rows read back "Next: 0" at its recorded
    position and forward "end of group". The other three Chromium walks
    and all five WebKit walks read as before. Counts: 0 of 10 walks in
    each of the five recordings before (macOS 27.2.1 for the fifth as for
    the sixth), 2 of 10 in the sixth (2 of 5 in Chromium, 0 of 5 in
    WebKit), and, after this decision, 3 of 10 in the seventh (3 of 5 in
    Chromium: `good-locale`, `good-number`, and `bad-fixed-direction`; 0
    of 5 in WebKit), so on examples without a pager too, and on other
    examples than in the sixth. The tree (web tree spec, "the last element of each example
    marked for "end of group" is inside a group") shows every example's
    last element inside a `role="group"` element: each example screen's
    content is one group (`PageScaffold`, `lib/app/screens.dart`), so all
    five examples are marked (`GROUP_END_EXAMPLES`). No other technique's
    committed transcript has "end of group"; F06's probe heard it after a
    group's last field (`docs/evidence/probes/f06/voiceover-web.md`), and
    S08's expected lists hold "end of list" as a stop of their own. The
    decision: "end of group" after the last expected stop, spoken at the
    page's own bounds as VoiceOver leaves a group, is VoiceOver's own
    navigation announcement and varied between recordings, so it is
    recorded and not judged. The judge (`judgeWalk`, and `judgeTranscript`
    with it) accepts the expected list, or the expected list followed by
    exactly one final stop whose phrase is exactly "end of group", on a
    marked example only; with that stop the end witness must read, back,
    the last expected stop at exactly its recorded position and, forward,
    "end of group" at its own. Anything else after the last expected stop
    stays wrong for good: another phrase, "end of group" twice, "end of
    group" mid-walk, a lost read after it, or a witness other than that.
    What the row no longer proves: whether VoiceOver announces leaving the
    group. A walk with the announcement and one without both pass, so the
    transcript does not show that VoiceOver says the end of the screen's
    group, only, where it does, that it says it once and last. With this
    rule the sixth recording's two walks judge complete; it still fails
    for its failed run and for the two walks it recorded wrong (a test of
    the probe file says so). The principal recorded again: the seventh
    recording passed under this rule, its three walks with "end of group"
    each with the witness the rule asks for (section 7).

## 9. What is handed on

- To S16 Language of page and parts: the extension of its [FL-360](../flutter-limitations.md#fl-360)
  ("Seen again in S17"), the override's locale given to the whole app,
  measured on every platform, iOS after Back included; and that VoiceOver
  on iOS says roles in the element's language.
- To the test tools: let the whole-utterance form accept TalkBack's
  keyboard hint (section 8, item 4).
- To I14 and the scrolling techniques: scroll actions are not turned by
  direction in the Android and iOS engines (FL-371's TODOs), not measured.
- To whoever builds text fields in a right-to-left locale: the caret,
  selection, and the order of a field's label and value.

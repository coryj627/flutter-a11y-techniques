# Spec: C04 Links inline with text

Status: Draft 1 (2026-11-21), written with the build. Wave 2, links and
simple components. Flutter pin: 3.47.5.

Links inside a sentence. A link on its own is
[C03 Stand-alone link](C03-stand-alone-link.md), which this entry builds
on: the same addresses in the app, the same `linkUrl`, and the same note on
`url_launcher` (D30). How big a link must be is V13 (a link in a sentence is
exempt from 2.5.8); how its focus is shown, V14.

## 1. Rule

Each link in a sentence is a stop of its own, with the link role where the
platform has one and a name that, with its sentence, says where it goes. It
is read in its place in the sentence, is reached and followed by touch, by
the keyboard, and by a screen reader, and is told from the words round it
by more than colour.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

Android has no link role that a node can declare, and TalkBack says no role
for a Flutter link ([FL-220](../flutter-limitations.md#fl-220)); the links
say what they are in their double-tap hint, as in C03.

iOS applies, with [FL-246](../flutter-limitations.md#fl-246): on the
iPhone 17 screen the good examples' sentence takes two lines, and the node
of its last words, " first.", covers both lines whole, over the links. A
VoiceOver user who explores by touch and puts a finger on either link
hears "first." and not the link. Moving the cursor by swiping reaches
each link, in order, and it is read as a link; a tap at the link's place,
with VoiceOver on, opens it; the keyboard reaches each link too.
VoiceOver's own activation of the focused link is not measured by this
harness: XCUITest's taps act on what is under them, and XCUIVoiceOverService
has no activation (probe round 3, `docs/evidence/probes/c04/ios_round3.txt`).
No workaround was found. No WCAG failure is claimed.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.4.4 Link Purpose (In Context)](https://www.w3.org/TR/WCAG22/#link-purpose-in-context) | The link's name, alone or with its sentence, says where it goes |
| [1.4.1 Use of Color](https://www.w3.org/TR/WCAG22/#use-of-color) | A link in running text is told from the text round it by more than colour |

For 2.4.4, a link's purpose must be determinable from its text alone or
from its text "together with its programmatically determined link context",
which WCAG defines as information "programmatically determined from
relationships with a link"; in HTML, text in the same paragraph, list item,
or table cell, and the Understanding document adds that screen readers "can
also provide the context from the current sentence". So the sentence round
an inline link is its context ([G53](https://www.w3.org/WAI/WCAG22/Techniques/general/G53),
link text with the text of the enclosing sentence) wherever the platform
relates the two, and context that is only seen and not related fails
([F63](https://www.w3.org/WAI/WCAG22/Techniques/failures/F63)). The
criterion's exception, "ambiguous to users in general", which 2.4.9 Link
Purpose (Link Only), Level AAA, has as well, covers a link whose purpose
cannot be determined from the link and all the information presented with
it. So a vague link with nothing shown with it that gives its purpose fails
neither 2.4.4 nor 2.4.9. A vague inline link whose sentence gives its
purpose passes 2.4.4 through that context and fails 2.4.9
([F84](https://www.w3.org/WAI/WCAG22/Techniques/failures/F84), a
non-specific link whose purpose the text round it gives). A 2.4.4 failure
needs purpose-giving context that is shown but not related to the link in
the accessibility tree (F63). The exception applies to no example here.

Whether a Flutter sentence is related to its links, by platform, as
measured:

- Web: with FL-413's workaround the words and the links are sibling
  elements of one element, in the sentence's order (the tree test). Without
  it (`bad-out-of-order`) the links are children of a `group` named by the
  words alone, so the words stay related to the links but not in their
  place.
- Android: the same, as nodes: siblings of one node in order with the
  workaround; children of the node named by the words without it (the tree
  test).
- iOS: VoiceOver reads the words and the links one after the other, in the
  sentence's order with the workaround and words first without it (the
  transcript). Which element holds which was not read: XCUITest gives no
  hierarchy. On iOS the relation rests on that order alone.

Every link here, `bad-out-of-order`'s included, has text that says where
it goes on its own ("links in text", "stand-alone links"), so 2.4.4 is met
from the link text alone and no example fails it: `bad-out-of-order` loses
the sentence's order (1.3.2), not its links' purpose. Under F63's logic as
well: without the workaround the links are read apart from their sentence,
but each link's own text gives its purpose, so nothing that gives the
purpose is left unrelated to the link, and 2.4.4 does not fail.

For 1.4.1, the Understanding document lists
[G183](https://www.w3.org/WAI/WCAG22/Techniques/general/G183) (a 3:1
contrast between the link's colour and the text round it) as sufficient,
and [F73](https://www.w3.org/WAI/WCAG22/Techniques/failures/F73) as the
failure: a link in body text "visually evident" by colour alone. Read
against both on 2026-11-21: F73 passes a hue difference with 3:1 or more
in lightness, and says a cue that comes only on hover or focus does not
count; G183's procedure is the contrast check alone and asks for no hover
or focus cue (it suggests an underline as advice). An underline passes
F73 whatever the colour. The good links are underlined; `bad-colour-only`
has no underline and a colour under 3:1 against the words.

Other criteria the examples touch are named where they fail: 2.1.1
Keyboard (`bad-text-span`), 1.3.2 Meaningful Sequence (`bad-out-of-order`),
and 4.1.2 Name, Role, Value (`bad-merged`).

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Each link has the link role and is exposed on its own, with its name | [Android View: Links Inline with Text](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/LinksInlineWithText.md) and [Android Compose: Links Inline with Text](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/LinksInlineWithText.md) (4.1.2: name, role, and value exposed), [APG Link](https://www.w3.org/WAI/ARIA/apg/patterns/link/), [MDN `a`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a) (`href` needed for the link role) |
| R2 | The link's name, with its sentence, says where it goes | [iOS Links](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Links.md) ("unique and specific label"), [G53](https://www.w3.org/WAI/WCAG22/Techniques/general/G53) |
| R3 | A keyboard reaches each link, and Enter follows it | Android Compose (inline links "focusable and selectable with a keyboard"; `ClickableText` avoided for its keyboard handling), iOS Links (Markdown and `AttributedString` links are not reached by Full Keyboard Access; avoid inline links until that is fixed), APG Link (Enter) |
| R4 | The link is read in its place in the sentence | Android Compose (without merging, links take focus before the app bar, against 1.3.2 and 2.4.3) |
| R5 | A link in text is told from the text round it by more than colour | iOS Links (underline inline links), Android Compose (primary colour with an underline), F73, G183 |
| R6 | The link's colour meets text contrast in light and dark | iOS Links (the default link colour is under 4.5:1; use one with enough), Android Compose (TalkBack's links menu shows the app's link style, so both themes must have enough contrast) |
| R7 | Following a link has one result | C03 R7; MDN `a` |

How the reference repositories expose inline links differs from what is
built here, and the difference is recorded, not copied:

- Android View puts the links in one `TextView` with `URLSpan`s and
  `LinkMovementMethod`; TalkBack reads the text as one stop and offers its
  links in its links menu. Android Compose merges the text into one node
  for the same reason. A Flutter sentence has no such menu: its links are
  nodes of their own (section 7), and merging them (`bad-merged`) loses the
  second link.
- iOS says SwiftUI's inline links cannot be reached by the keyboard. The
  Flutter good examples can.

Flutter references for the mechanisms used:

- [`WidgetSpan`](https://api.flutter.dev/flutter/widgets/WidgetSpan-class.html), [`TextSpan.semanticsIdentifier`](https://api.flutter.dev/flutter/painting/TextSpan/semanticsIdentifier.html), [`TextSpan.recognizer`](https://api.flutter.dev/flutter/painting/TextSpan/recognizer.html)
- [`OrdinalSortKey`](https://api.flutter.dev/flutter/semantics/OrdinalSortKey-class.html), [`SemanticsProperties.link`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/link.html), [`linkUrl`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/linkUrl.html)
- [`MediaQuery.withNoTextScaling`](https://api.flutter.dev/flutter/widgets/MediaQuery/MediaQuery.withNoTextScaling.html)
- [`InkWell`](https://api.flutter.dev/flutter/material/InkWell-class.html), [`FocusableActionDetector`](https://api.flutter.dev/flutter/widgets/FocusableActionDetector-class.html), [`DoNothingAndStopPropagationIntent`](https://api.flutter.dev/flutter/widgets/DoNothingAndStopPropagationIntent-class.html) (C03's `BrowserKeys`)
- [`CupertinoColors.systemBlue`](https://api.flutter.dev/flutter/cupertino/CupertinoColors/systemBlue-constant.html)

Radix comparison bar: Radix has no link primitive; the bar is the native
`<a href>` inside a `<p>`, as MDN and APG describe it.

### Where the links go

As in C03: the SDK cannot open an address in the browser app off the web
(that takes a plugin, D30), so every link goes to a page of the app. The
first link, "links in text", goes to this technique's page, `/t/C04`; the
second, "stand-alone links", to C03's, `/t/C03`. Off the web the app opens
the page with `Navigator`; on the web the link's `href` is `#/t/C04` or
`#/t/C03`, and the browser follows it while the app does nothing
(`followLink`, C03's `BrowserKeys`).

## 5. Examples

Every good example is the sentence "Read about [links in text] and
[stand-alone links] first." built by `LinkSentence`: each link a
`WidgetSpan`, with FL-413's workaround (an identifier on the first words,
and a sort key between the runs round each link), the link's text in
`MediaQuery.withNoTextScaling` (FL-241), underlined.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | Links in the theme's primary colour | `Semantics(link: true, linkUrl:, onTapHint: 'open link')` round an `InkWell` (`MaterialInlineLink`); C03's `BrowserKeys`; a 2 pixel ring outside the link when it has keyboard focus | R1 to R7 |
| `good-cupertino` | Cupertino | Links in Cupertino's blue | `KeyboardInlineLink`: `FocusableActionDetector` (Enter and Space off the web only) round `Semantics(link: true, linkUrl:, onTapHint:)` and a `GestureDetector`; the high-contrast variant of `CupertinoColors.systemBlue`, as the plain one is 4.02:1 on white (FL-242) | R1 to R7 |
| `good-custom` | Widgets layer | Links with no Material widget | `KeyboardInlineLink` in the theme's primary colour | R1 to R7 |

Cupertino has no link widget, inline or not, and `CupertinoButton` stays a
button inside `Semantics(link: true)` (FL-221). So `good-cupertino` is the
widgets-layer link in Cupertino's colour; what makes it Cupertino is the
colour, and the spec says so rather than claim more.

### Custom solutions

**Custom solution: not vetted by a real-world example.** `good-material`,
`good-cupertino` and `good-custom` are custom solutions. Each is tested here
in isolation, with screen-reader transcripts, but has not been built into a
real app and tested in a user journey. Do not treat them as vetted
techniques.

The table is this technique's part of the register of custom solutions,
[custom-solutions.md](../custom-solutions.md).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | `MaterialInlineLink`: `Semantics(link: true, linkUrl:, onTapHint:)` round an `InkWell` in a `WidgetSpan`; C03's `BrowserKeys`; a focus ring; a sort key and an identifier that keep it in its sentence | A `TextSpan` with a tap recognizer, which takes no keyboard focus ([FL-240](../flutter-limitations.md#fl-240)); no link widget ([FL-221](../flutter-limitations.md#fl-221)) | [FL-240](../flutter-limitations.md#fl-240); [FL-413](../flutter-limitations.md#fl-413) (read after its sentence); [FL-241](../flutter-limitations.md#fl-241) (scaled twice); [FL-013](../flutter-limitations.md#fl-013); [FL-221](../flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |
| `good-cupertino` | `KeyboardInlineLink`: `FocusableActionDetector` round `Semantics(link: true, linkUrl:, onTapHint:)` and a `GestureDetector` in a `WidgetSpan`; the high-contrast `systemBlue` | As `good-material`; Cupertino has no link widget either | [FL-240](../flutter-limitations.md#fl-240); [FL-413](../flutter-limitations.md#fl-413); [FL-241](../flutter-limitations.md#fl-241); [FL-242](../flutter-limitations.md#fl-242) (link colour under 4.5:1); [FL-221](../flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |
| `good-custom` | `KeyboardInlineLink` in the theme's primary colour | As `good-material` | [FL-240](../flutter-limitations.md#fl-240); [FL-413](../flutter-limitations.md#fl-413); [FL-241](../flutter-limitations.md#fl-241); [FL-221](../flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |

### Bad

| Slug | Defect | Violates |
| --- | --- | --- |
| `bad-text-span` | A `TextSpan` with a `TapGestureRecognizer`, the SDK's own link in text: a keyboard cannot reach it. It opens a page of its own, `TextSpanPage`, which nothing else opens | R3 (and R1 on Android and the web: no address, FL-032) |
| `bad-out-of-order` | The links as `WidgetSpan`s with no workaround: the sentence is read without its links, then the links ([FL-413](../flutter-limitations.md#fl-413)) | R4 |
| `bad-colour-only` | No underline; the links' colour, the theme's primary, is under 3:1 against the words round them | R5 |
| `bad-merged` | `MergeSemantics` round the sentence, which `TestId` also is: the sentence and both links are one link, with the first link's address and action | R1 |

What each fails, by platform, as the criteria are written (section 7 has
the measurements):

| Example | Android | iOS | Web |
| --- | --- | --- | --- |
| `bad-text-span` | 2.1.1: Tab never reaches the link, and no key opens its page, which nothing else opens | 2.1.1: no key opened its page (one Tab, then Enter or Space; in the probe one to three Tabs, then Enter) | 2.1.1: Tab never reaches it, and no key opens its page |
| `bad-out-of-order` | 1.3.2: the sentence node is "Read about and first.", its links after it | 1.3.2: VoiceOver reads "Read about and first." and then the links | 1.3.2: a group named "Read about and first." holding the links |
| `bad-colour-only` | 1.4.1 (F73): told from the words by colour alone, with no underline and the same weight and style, and under 3:1 against them | 1.4.1 (F73), as on Android | 1.4.1 (F73), as on Android |
| `bad-merged` | 4.1.2: the second link is not exposed as a link of its own; TalkBack's double tap follows the first | 4.1.2: the second link is not exposed as a link of its own; VoiceOver reads one link | 4.1.2: one `<a href="#/t/C04">`; a click on either link's words or on the first words, and Enter after two or three Tabs, follow the first link |

F73 fails a link only when colour alone tells it from the words round it
and the colour has no lightness difference of 3:1 or more with them; an
underline, or 3:1, would pass. `bad-colour-only`'s links are in the theme's
primary colour of each mode, measured against the sentence's words: 2.66:1
in light and 1.32:1 in dark (asserted to two places by the widget test
"bad-colour-only: no underline, and under 3:1 against the words round it",
and in `docs/evidence/probes/c04/flutter_test.txt`, "contrast"), with no
underline and the words' own weight and style. Against the page they are
6.12:1 and 10.90:1, so its one defect is the missing cue. The good links
are underlined, which passes F73 at any ratio.

No example has vague link text, for three reasons. A vague link in a
sentence that says where it goes ("Read about links in text [here]") meets
2.4.4 through that sentence, which Flutter relates to it (section 3); it
fails only 2.4.9 Link Purpose (Link Only) (F84), Level AAA and out of
scope. A
vague link whose purpose is given only by content shown but not related to
it in the accessibility tree fails 2.4.4 (F63), but that is a matter of
what sits round the sentence, not of a link in a sentence. And a vague link
with nothing shown with it that gives its purpose is C03's
`bad-vague-text`, which fails neither 2.4.4 nor 2.4.9: the "ambiguous to
users in general" exception that both share covers it, and C03 keeps it as
poor practice, not a failure. An
example that could not be shown to fail 2.4.4 as this technique's own
defect was not built.

`bad-merged` has no `TestId`: it is the defect. Its sentence carries a
plain `Semantics(identifier:)` under the `MergeSemantics`. The good
examples' links carry their identifiers on the container that has the sort
key, because `TestId`'s `MergeSemantics` drops the sort key (FL-413).

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Every example, good and bad: at 200% text on a 320 by 640 screen, no layout overflow, no text that hits its line limit, no text-only paragraph shorter than its lines, and nothing wider than the screen. Good, in light and dark: the four guidelines, and the text contrast guideline again with keyboard focus on each link (its focus tint and ring drawn); each link underlined, with 4.5:1 against the page. Good: each link a node of its own with the link flag, its address, its name, no button flag, a tap action, the tap hint, and the sort key `n - 0.5`; exactly two link nodes; the sentence read "Read about ", the first link, " and ", the second link, " first." at 800 by 640 and 320 by 640 at 100% and 200% text; a tap and the tap action each open the link's page, and one Back brings the example back; Tab goes Back, first link, second link; Tab to each link, then Enter or Space, opens its page; the focus ring shows on the focused link only, in the page's text colour (3:1 or more on the page), in light and dark, and goes when focus leaves; at 100% and 200% text the links' line height on screen is the words' (FL-241's fix), with the same font size. Bad: `bad-text-span`'s link has the link flag, no address, no focus, and is read in its place; four Tabs never focus it; its tap action and a tap on its words open `TextSpanPage`; Tab stops only on Back, and Enter, then Space, there open the technique's page and not `TextSpanPage`. `bad-out-of-order`: the sentence's label without the links, then the two links. `bad-colour-only`, light and dark: no underline, the same weight and style as the words, under 3:1 against them (2.66:1 in light and 1.32:1 in dark, to two places) and 4.5:1 or more against the page. `bad-merged`: one link node, the whole sentence, the first link's address; its tap action opens the first link's page; the keyboard still reaches the second link (positive control). On the SDK alone: FL-241 (a `Text` in a `WidgetSpan` at 200% is twice the height of the words, and `withNoTextScaling` makes it the same) and FL-242 (`CupertinoColors.link` and `systemBlue` between 4:1 and 4.5:1 on white). The tests run as Android, so the web-only code (`followLink` doing nothing, `BrowserKeys`, `KeyboardInlineLink`'s empty actions) is not run here |
| L3 web | Good: two `<a href>` with names, `#/t/C04` and `#/t/C03`, nothing inside them a button; two links and one button (Back) on the screen; the sentence's elements in the page's order: words, link, words, link, words; Tab goes Back, first link, second link; for each link: a click, a DOM click with no pointer events, and Tab then Enter each open its page once in this tab; Space does not follow it, with Enter in the same load as the positive control; Command- or Ctrl-click opens it in a new tab and leaves this one. Bad: `bad-text-span` an `<a>` with no `href` and no `tabindex`, no link found by role, skipped by Tab with Back reached as the positive control, a click opening `TextSpanPage`; Tab stops only on Back, and Enter, then Space, there open the technique's page and not `TextSpanPage`. `bad-out-of-order`: a group named "Read about and first." holding the two links. `bad-merged`: one link, named by the whole sentence, `href="#/t/C04"`; a click where the first link's words, the second link's, and the first words are drawn each lands on the one element and opens C04's page; after two Tabs and after three, focus is on the one element (Back, then it, once for each link's focus node), and Enter opens C04's page. How the VoiceOver spec judges its walks (`web_tests/vo/c04_vo_walks.js`) is tested here on made-up walks: right walks; wrong stops before and after the heading; walks that reached the end without a link, the last words, the title, the description, or the heading, which fail; walks cut short with every stop right, which may be walked again; and that a wrong walk is never followed by another try, so a later right walk cannot erase it; and each screen is checked to show the title and lines the judge expects above its heading. `bad-colour-only` cannot be seen here (drawn on the canvas) |
| L3 Android | Good: each link an `android.view.View` with its name, its address in a `URLSpan`, a click action labelled "open link", clickable and focusable; the sentence's node holds "Read about ", the first link, " and ", the second link, " first.", in that order; two clickable nodes but Back; for each link, `ACTION_CLICK`, a tap, and Tab then Enter (the second link one Tab after the first) each open its page, and one Back brings the example back. Bad: `bad-text-span` a `Button` with no address, in its place, never focused by six Tabs with Back focused as the positive control, its click action opening `TextSpanPage`; Tab to Back and Enter, then Space, open the technique's page and not `TextSpanPage`. `bad-out-of-order`: the sentence's node named "Read about \n and \n first.", holding the two links. `bad-merged`: one `View` named by the whole sentence, with one `URLSpan`, the first link's, no children, the only clickable node but Back; its click action opens C04's page. `bad-colour-only` cannot be seen here |
| L3 iOS | Good: each link of element type link with its name; two links and no button but Back; the words as text; a tap on each link, and two or three Tabs then Enter, open its page once. Bad: `bad-text-span` a link that a tap follows to `TextSpanPage`; one Tab then Enter, and one Tab then Space, each take the example off the screen (Back acted) and do not open `TextSpanPage`. `bad-merged`: one link, named by the whole sentence, and no link named "stand-alone links". `bad-colour-only` cannot be seen here; `bad-out-of-order`'s order is in the VoiceOver walk, as XCUITest gives no order |
| L4 TalkBack | What is read with focus moved to each part of each sentence: each word run, and each link with "Double-tap to open link" and no "Button"; `bad-text-span`'s link with "Button"; `bad-out-of-order`'s sentence node without the links' names; `bad-merged`'s one node with the whole sentence |
| L4 VoiceOver iOS | Every utterance after the "Example" heading to the end of the screen, compared as a whole list; for each good link, that the cursor moved forward reaches it and reads it as a link, and that XCUITest's double tap at the link's place, with VoiceOver on, opens its page once (`tap-at-link-` rows); this is a tap at the link's place, not VoiceOver's activation of the focused link, which this harness does not measure (probe round 3); for `good-material`, that a tap at each link's centre puts the cursor on "first.", with one move back reaching the second link as the positive control (FL-246) |
| L4 VoiceOver web | Every walk must read the whole screen, each stop in its place (`judgeExampleWalk` in `web_tests/vo/c04_vo_walks.js`): the screen's title and description, the "Example" heading, then exactly the expected list, to the end of the screen. A wrong stop, an empty one, a skipped one, or a walk that reached the end with any expected stop not read fails the test for good; only a walk cut short before the end with every stop right so far is walked again, up to three walks, and every walk is logged in the transcript, with its attempt and its judge's status (`[attempt <n>]`, `[verdict <status>]`); a test that stops before its walk is judged, a throw in the walk or in a fixture, leaves an aborted record (`keepAttempts` in `web_tests/vo/vo_attempts.js`, `abortedRecord` in `web_tests/vo/c04_vo_walks.js`), as C08's, C09's, C10's, C11's and C14's do, and `tool/voiceover_web.py` fails the run on any walk judged wrong. No exception for an empty first stop, which C02 allows for WebKit: no C04 walk has shown it. On every walk, one final "end of group" straight after the whole expected list is recorded and not judged, but only with its own end witness (one move back to the last expected stop at its recorded position, one forward to "end of group" at its own), which the row shows; anything else after the last expected stop stays wrong: another phrase, "end of group" twice, mid-walk, after a wrong stop, or with a failed witness (the principal's decision of 2026-12-03; `judgeWalk` and `judgeOptions` in `web_tests/vo/c04_vo_walks.js`, the shared `groupEndOf`). The rule applies on every walk, not only where the tree puts a group around the last element, which does not predict where VoiceOver says "end of group" (the owner's decision of 2026-12-15, choice A). The tree spec still measures, as a record, which examples' last element after the heading is inside an unnamed `role="group"` (`GROUP_END_EXAMPLES`): every C04 example, each one's last element inside the screen's column group. No runner retries. In Chromium and WebKit |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in [evidence/probes/c04](../evidence/probes/c04/),
with a native comparison on Android.

- **The SDK's own link in text cannot be reached by the keyboard**
  ([FL-240](../flutter-limitations.md#fl-240), new; `bad-text-span`). A
  `TextSpan` with a `TapGestureRecognizer` is read in its place, with the
  link role on iOS, and a tap and the tap action follow it (the widget
  tests' tap action, Android's click action; VoiceOver's activation on iOS
  is not measured, probe round 3).
  The source gives it the link flag and the tap action and nothing else: no
  focus node, and no address, so it is a `Button` on Android ("… / Button /
  Double-tap to activate") and an `<a>` with no `href` on the web
  ([FL-032](../flutter-limitations.md#fl-032)). `SelectableText.rich` is
  the same on Android and iOS.
- **A `WidgetSpan` link can be reached, and needs three things.** FL-413's
  workaround, now tested with two links (sort keys 0.5 and 1.5) on every
  layer; without the keys, the probe's widget test shows the order resting
  on where the links land, though C04's own sentence came out right without
  them, so the widget tests check each link's key as well as the order. The
  run counting has a trap: the span with the identifier is a run of its
  own ([FL-413](../flutter-limitations.md#fl-413), extended). And the
  link's text in `MediaQuery.withNoTextScaling`, as a `WidgetSpan` scales
  its widget and the `Text` inside scales again: at font scale 2.0 on the
  emulator the links were 180 pixels tall in 102 pixel lines, and at the
  simulator's accessibility-large 75.7 points in 41
  ([FL-241](../flutter-limitations.md#fl-241), new).
- **A `WidgetSpan` link is one box in the line**
  ([FL-244](../flutter-limitations.md#fl-244), new): a link that does not
  fit moves to the next line, and a long one wraps inside its own box. The
  same words as a `TextSpan` flow on with the text, but its node then
  covers both lines whole, and XCUITest's tap at its centre missed it on
  iOS (probe r09). The examples keep their links short; at 200% on a 320
  pixel screen nothing is cut short or overflows.
- **Merging a sentence loses its second link**
  ([FL-243](../flutter-limitations.md#fl-243), new; `bad-merged`). One
  node, the whole sentence, the first link's address and action, on all
  three platforms. On the web a click on either link's words or on the
  first words, and Enter after two Tabs or three, follow the first link; off the web a tap on the second link's
  words still opens it (Flutter's hit test is not merged), so the defect
  there is the screen reader's.
- **VoiceOver on the web read every example as expected, in Chromium and
  WebKit, on the first walk** (`docs/evidence/C04/voiceover-web.md`, 14
  walks). The good sentences: "Read about", "link links in text", "and",
  "link stand-alone links", "first.". `bad-text-span`: "Read about", "link
  links in text", "first.", one link, as its sentence has one, and read as
  a link though its `<a>` has no `href` (as C03's `bad-no-address`); its
  defect on the web is the keyboard. `bad-out-of-order`: "Read about and
  first. group", "link links in text", "link stand-alone links", "end of
  Read about and first. group". `bad-merged`: one stop, "link Read about
  links in text and stand-alone links first.". `bad-colour-only` reads as
  the good ones; its defect is in what is drawn.
- **On iOS a VoiceOver touch on a link can find the words instead**
  ([FL-246](../flutter-limitations.md#fl-246), new). On the iPhone 17
  screen the good sentences take two lines, and the last run, " first.",
  has one node over both whole lines, over the links. With VoiceOver on, a
  tap at either link's centre put the cursor on "first."; the first
  transcript run, which placed the cursor that way, failed on it, and the
  second probe round (`ios_round2.txt`) found why. The test now moves the
  cursor forward to each link, which reaches it, and a test of its own
  asserts what a touch finds. No WCAG failure is claimed: swiping and the
  keyboard reach every link. No workaround was found.
- **This harness cannot activate what VoiceOver's cursor is on** (probe
  round 3, `docs/evidence/probes/c04/ios_round3.txt`). Codex asked for the
  activation to be made at an inert place, away from the links. With the
  cursor on either link, or on the Back button, XCUITest's double tap there
  opened nothing; on an element's own place it acts on that element,
  wherever the cursor is (a double tap on the second link with the cursor
  on "Read about" opened it). The failing run is kept as
  `docs/evidence/probes/c04/voiceover-ios-inert-double-tap-fail.md.txt`.
  XCUIVoiceOverService in the Xcode 27.1 SDK has `enable`, `disable`,
  `isEnabled`, `moveForward`, `moveBackward`, `moveIn`, `moveOut`, and
  `currentSpeech`, and no activation. So what is measured on iOS is that
  the cursor reaches each link and reads it as a link, and that a tap at the
  link's place opens it with VoiceOver on; VoiceOver's own activation of a
  focused link is not measured, for the good links or for `bad-merged`.
- **Native Android text is one TalkBack stop with a links menu** (the
  probe's `TextView` with two `URLSpan`s: "… Double-tap to open link.
  Actions available"), which is what both Android reference repositories
  build. A Flutter sentence is a stop per run of words and per link, and
  offers no menu. Neither is a failure as written; the difference is
  recorded, and the good examples follow the web's model, where each link
  is its own element.
- **Cupertino's link colours are under 4.5:1 on white**
  ([FL-242](../flutter-limitations.md#fl-242), new): `CupertinoColors.link`
  and `systemBlue` are 4.02:1. `good-cupertino` uses `systemBlue`'s
  high-contrast variant, 7.56:1 in light.
- **The theme's primary colour is too close to the text to carry a link
  alone**: 2.66:1 against the body text in light and 1.32:1 in dark, though
  6.12:1 and 10.90:1 against the page. That is `bad-colour-only`.
- **`SelectableText` on the web is an empty, disabled text field**
  ([FL-245](../flutter-limitations.md#fl-245), probe only): its words and
  links are not in the page. No example uses it.
- **`semanticsLabel` on a paragraph with links replaces the links** (probe
  r08): one text node and no link on any platform. Not an example: the
  label is the developer's own choice, and the result is what its
  documentation says it does.
- **UI Automator's swipe is not a TalkBack gesture**: the probe's swipes
  did not move TalkBack's focus. The TalkBack walk moves focus to each part
  by action, and the Android tree test checks the parts' order.
- **The inline-link question of the doc renderer** has an answer: inline
  links can be made reachable on every platform with the SDK, as above, but
  not with the `TextSpan`s the renderer uses. The technique doc says what
  the renderer would need; the renderer, a shared file, is not changed.

Skips and what they give up, in the tests:

- The widget tests run as Android (`kIsWeb` false), so the web-only branch
  of `followLink`, `BrowserKeys`, and `KeyboardInlineLink` runs only in the
  web tests.
- The 200% check measures again only paragraphs with no `WidgetSpan` (a
  paragraph with one needs its placeholders' sizes to be laid out again);
  for the sentences it gives up the "taller than its box" check and keeps
  the line limit, the overflow check, and the right edge.
- The iOS VoiceOver walk is C03's (`C03Walk`): it ends where moving on
  gives the last utterance again, twice, and so gives up two neighbouring
  elements that VoiceOver reads alike, which it would count as one; no
  example has two. Utterances are cut at 64 characters; the longest here,
  `bad-merged`'s, is 58.
- The iOS key tests cannot see Flutter's focus. Which link Enter followed
  is told by the page that opens (the two links go to different pages).
  For `bad-text-span` the test relies on Back being the only control that
  takes focus, which the widget tests, Android, and the web show and the
  probe agrees with (one to three Tabs and Enter never ran a text span
  link's handler): one Tab, then Enter or Space, sent once; the example
  leaving the screen is the positive control. That the link takes no focus
  is not seen directly on iOS.
- The web test of `bad-text-span`'s Tab stops leaves out stops outside
  Flutter's semantics tree (FL-421), which no key can act on in the app.
- TalkBack's walk moves focus to each part by action and does not see a
  stop it was not told of; the Android tree test counts the clickable
  nodes and checks the sentence's parts and their order instead.
- `bad-merged`'s TalkBack check does not require the double-tap hint: in
  the probe TalkBack read the long sentence and no hint within the dwell.
- `talkback.py` walks an element again, up to three walks, when its speech
  fails its checks (a shared tool, unchanged); the transcript lists every
  element that needed it.
- VoiceOver's own activation on iOS is not measured (above): the iOS
  test asserts a tap at each good link's place with VoiceOver on, which
  XCUITest makes on what is under it, and nothing for `bad-merged` but the
  one link and its name.
- The web's "Space does not follow it" waits one second; Enter in the same
  load is the positive control.
- `bad-colour-only`'s defect is checked in the widget tests only: no tree
  carries a link's colour or underline.

**Not done yet.** Where a TalkBack swipe goes (not automatable here);
TalkBack's links menu, which a Flutter sentence does not offer; a link's
hover cue and visited state; links out of the app (the SDK cannot open
them off the web); a link at the start of a sentence, or two links with
nothing between them; right-to-left text; text scaling on the web;
what VoiceOver on the web sends when it activates a link (the web tests
send a DOM click in its place); and VoiceOver's own activation of a
focused link on iOS, which XCUITest cannot make (probe round 3).

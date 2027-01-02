# Spec: S19 Inline text semantics

Status: Draft 1 (2027-01-02), a limitation entry. Flutter pin: 3.47.5.

A meaning that a part of a text has from its style. Block text (quotations,
preformatted text, rules) is S20; a part in another language is S16; how a part
is pronounced is S18; links in a text are C04.

## 1. Rule

Where the style of a part of a text means something, the meaning is also in
words that a screen reader gets.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation, not run yet | Limitation |

Flutter has not added semantics for a part of a text
([FL-021](../flutter-limitations.md#fl-021)). What `Semantics`, `SemanticsRole`
and `TextSpan` can give a part is a language, spelling out, an identifier and
other words (read in the SDK); none says deleted, inserted, emphasised, raised,
code or marked.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | What the presentation conveys can be programmatically determined or is available in text. The first is not possible here, so each good example meets it by the second |

`good-label` and `good-span-label` have the words in the semantics tree and not on
the screen. Text that only assistive technology gets is text that can be
programmatically determined.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Information conveyed by a change in how text looks is also in the text | [WCAG technique G117](https://www.w3.org/WAI/WCAG22/Techniques/general/G117) |
| R2 | A change in how text looks is not the only thing that conveys information | [WCAG failure F2](https://www.w3.org/WAI/WCAG22/Techniques/failures/F2) |
| R3 | Where the formatting of a string means something, its accessibility label says it | [iOS Attributed Strings](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AttributedStrings.md) |
| R4 | On the web: `del`, `ins`, `em` and the other elements have roles of their own | [MDN `del`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/del), [MDN `em`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/em) |

Flutter references for the mechanisms used:

- [`Text.semanticsLabel`](https://api.flutter.dev/flutter/widgets/Text/semanticsLabel.html)
- [`TextSpan.semanticsLabel`](https://api.flutter.dev/flutter/painting/TextSpan/semanticsLabel.html)

Radix comparison bar: the native elements; Radix has no primitive for them.

## 5. Examples

Three meanings were chosen of the many that HTML has elements for, because a
person who misses them is misled: which price holds, what is an allergen, and
how large a number is. The doc names the other elements.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-words` | Widgets layer | An old and a new price with "Was" and "now" on the screen | `Text.rich`; the styles add to the words | R1 |
| `good-label` | Widgets layer | The two prices only, with the words in a label | `Text.rich(semanticsLabel:)` | R3 |
| `good-span-label` | Widgets layer | 10⁶, with a label on the raised 6 | `TextSpan(semanticsLabel:)` | R3 |
| `good-allergens` | Widgets layer | Ingredients with the allergens in bold, and a line that names them | `Text` | R1 |

None is a custom solution.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-line-through` | Nothing but the line says which price is the old one | R1, R2 | 1.3.1 |
| `bad-bold` | Nothing but the bold says which are the allergens | R1, R2 | 1.3.1 |
| `bad-raised` | Nothing but its place says that the 6 is a power | R1, R2 | 1.3.1 |

`Text` and `TextSpan` are in the widgets layer, and Material and Cupertino have
no text widget of their own for this, so there is one variant.

### Dropped

- **A workaround in HTML for the web.** See 7.2.
- **A figure raised by `FontFeature.superscripts()`**, planned as a bad example.
  In the web app's font it raises nothing, so the 6 is lost for everyone, which
  is another defect. `bad-raised` uses a `WidgetSpan`.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | What each example shows and the one string its text is in the semantics tree, with no role, attribute, value or hint beside it; the same styles in the good and the bad example of a pair; the 6 of `bad-raised` is smaller and higher; the guidelines in light and dark; 200% text at 320 by 640 |
| L3 web | Each text's words, in an element with nothing round any part of it, in Chromium and WebKit; the whole of Chromium's tree below the "Example" heading. Control: the same reader finds deletion, insertion, superscript and strong in plain HTML |
| L3 Android | Each text's description, its class, and no span, state, hint or role description. Control: the same reader finds the span of a struck-through native `TextView` |
| L3 iOS | Written, not run: each text's type, label and value |
| L4 TalkBack | Each text as a whole utterance |
| L4 VoiceOver iOS, web | Written, not run: the whole screen on iOS; from the title to the last text on the web |

Nothing can be operated, so there are no keyboard tests. Each defect is an exact
comparison, written to fail if Flutter adds something for the style.

## 7. What the build found (Flutter 3.47.5)

The probe and its output are in
[evidence/probes/s19](../evidence/probes/s19/README.md).

### 7.1 Words and labels

- Every style tried reached Android and the web as plain words, and TalkBack
  said the words alone. So did a native `TextView` with Android's own spans, with
  TalkBack's settings as they come.
- `semanticsLabel` on one `TextSpan` does reach the merged string, in the span's
  place and with no space added round it. `semanticsLabel` on the whole text
  replaces everything, the labels of its spans too.
- A `WidgetSpan` with a text in it puts a line break before and after that text
  in the string.

### 7.2 The workaround that was tried

A sentence with `del`, `ins` and `em` in an `HtmlElementView` inside
`ExcludeFocus` was built as an example. In Chromium the three roles were in the
accessibility tree, in the sentence. The text grew with the browser's text size,
fitted a 320 pixel wide screen at 200%, and followed light and dark.

It failed on the keyboard. The example's page has one control, Back, before the
HTML and none after it. Tab from Back went to an element of Flutter's with no
name and no role, then back to Back, and so on, and never left the page. None
of the four widgets that Flutter documents for keeping the keyboard out took
the stop away ([FL-070](../flutter-limitations.md#fl-070)). With a Flutter
control after the HTML there was no stop. A workaround must take no keyboard
focus ([the guide](../technique-guide.md#workarounds)), so it was left out. No
screen reader was run on it.

### 7.3 Limitations

[FL-021](../flutter-limitations.md#fl-021) was extended for inline text and is
now confirmed for it. [FL-070](../flutter-limitations.md#fl-070) was corrected:
it said that no Tab press landed on the element that `ExcludeFocus` leaves.

**Not done yet.** iOS: the test class has not been compiled or run. VoiceOver on
the web: the walk is written and was not run, and its expected words are taken
from the tree and from other techniques' recordings.

# Spec: S18 Pronunciation

Status: Draft 1 (2027-01-02), written with the build. Wave 9, batch 10.
Flutter pin: 3.47.5. Android and the web are measured. **No iOS layer and no
VoiceOver walk has been run**: see section 8.

How a code or an abbreviation is read, and how a word's pronunciation is
given. The language of a page, a passage or a phrase, and the voice that
comes with it, are [S16](S16-language-page-parts.md)'s, cited here and not
built again. What a control is called is [S01](S01-accessible-names.md)'s.

## 1. Rule

A part of a text that people read character by character is marked so, and its
words are left as they are. Where a word's meaning is unclear without its
pronunciation, the pronunciation is in the text.

The two halves are kept apart. The first is about a speech engine's guess and
fails no WCAG criterion. The second is 3.1.6, which is about people, with or
without a screen reader, who need the pronunciation to know the meaning.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Limitation (proposed) | Limitation (proposed) |

- **Android.** R1 is met: TalkBack passes the mark to the speech engine, and
  the one engine measured makes a different sound of it (section 7). R2 is
  not asked of Android (section 4).
- **iOS.** R2, which is iOS's own, cannot be met: nothing in Flutter says that
  punctuation is always spoken
  ([FL-970](../flutter-limitations.md#fl-970)). For the owner: if R2 is set
  aside, iOS is "applies, not verified". R1 rests on the
  engine's source, which sets
  `UIAccessibilitySpeechAttributeSpellOut` on the label, and on S16's
  recordings, where VoiceOver took a part with another attribute, the
  language, apart from its sentence. Not verified.
- **Web.** R1 cannot be met
  ([FL-020](../flutter-limitations.md#fl-020)). R3 and R4 can.

`good-spelled-code` and `good-card-tile` are therefore good on Android and
iOS only, as S16's `good-phrase` is.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [3.1.6 Pronunciation](https://www.w3.org/TR/WCAG22/#pronunciation) (AAA) | A note only: the project aims for A and AA. A way to find a word's pronunciation is needed where its meaning in context is unclear without it, and nothing is needed where the context settles it. `bad-ambiguous` fails it |

`bad-unmarked` and `bad-respelled` fail a source and no criterion, and their
texts in the app claim none.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Text that a screen reader says as a word or a number and that should be read letter by letter is marked to be spelled out | [iOS: VoiceOver Pronunciation](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/VoiceOverPronunciation.md), whose examples are a stock symbol, a number and the last digits of a card |
| R2 (iOS) | Code, and text about grammar, has its punctuation spoken always | iOS VoiceOver Pronunciation |
| R3 | Where the pronunciation decides the meaning, it follows the word at once, at least at its first use, and at each use where one spelling has several pronunciations | [G120](https://www.w3.org/WAI/WCAG22/Techniques/general/G120), [Understanding 3.1.6](https://www.w3.org/WAI/WCAG22/Understanding/pronunciation.html) |
| R4 | A pronunciation for speech does not take the place of the text, because a braille display shows it too | [W3C: Pronunciation Gap Analysis and Use Cases](https://www.w3.org/TR/pronunciation-gap-analysis-and-use-cases/), of `aria-label` |

R1 is for every platform: Flutter's documentation of `spellOut` names
VoiceOver and TalkBack, Android has a kind of span for it, and nothing in the
need is iOS's own.

R2 is iOS's own. Its one source is the iOS reference, and the mechanism that
source uses, `speechAlwaysIncludesPunctuation`, is iOS's. Android has no
counterpart and no source that asks for it: neither Android reference
repository mentions spoken punctuation, `TtsSpan` has fourteen kinds and none
of them is punctuation (read in the SDK, API 36), and TalkBack leaves it to a
setting of the person's ("all", "most" or "some", read in its source). The
nearest kind, `TYPE_TEXT`, puts other words in the place of a part, and Flutter
cannot set it. So on Android too nothing in Flutter makes punctuation be
spoken. The one engine measured named it only as part of spelling out, which
reads the words letter by letter as well. No source that S18 found asks for it
on the web.

What the sources do not settle:

- **Respelling.** R4's source is a First Public Working Draft of 2020, and no
  later standard settles it: the W3C's Spoken Presentation in HTML is a
  Working Draft of 2021. The iOS reference, WAI's page on the subject and the
  APG's page on names say nothing for or against a respelling. Flutter's
  documentation of `TextSpan.semanticsLabel` suggests it for a full text in
  place of an abbreviation or shorthand, where the words stay true.
- **Android.** Neither Android reference repository has a page on this. The
  platform has the mechanism,
  [`TtsSpan`](https://developer.android.com/reference/android/text/style/TtsSpan).
- **Other ways to meet 3.1.6**, not built: a link to the pronunciation (G121),
  a glossary (G62), marks that can be switched on (G163) and `ruby` (H62,
  which notes that it is uncommon in English). Flutter has no ruby
  annotation; the parentheses say the same.

Flutter references for the mechanisms used:

- [`TextSpan.spellOut`](https://api.flutter.dev/flutter/painting/TextSpan/spellOut.html),
  whose documentation names passwords and verification codes
- [`TextSpan.semanticsLabel`](https://api.flutter.dev/flutter/painting/TextSpan/semanticsLabel.html),
  [`Text.semanticsLabel`](https://api.flutter.dev/flutter/widgets/Text/semanticsLabel.html)
- [`SpellOutStringAttribute`](https://api.flutter.dev/flutter/dart-ui/SpellOutStringAttribute-class.html),
  [`AttributedString`](https://api.flutter.dev/flutter/semantics/AttributedString-class.html)

Radix comparison bar: none; Radix has nothing for this. HTML has `ruby` and
`abbr`; neither is in Flutter.

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-spelled-code` | Widgets layer | "Your code is 2525.", the code marked | `TextSpan(spellOut: true)` | R1, R4 |
| `good-card-tile` | Material | A `ListTile`, "Payment card" and "Ending in 2525": the mark is kept where a widget merges its texts | The same, in the subtitle | R1, R4 |
| `good-pronunciation` | Widgets layer | "Bass (pronounced “base”) workshop" | `Text` | R3, R4 |

None is a custom solution
([custom-solutions.md](../custom-solutions.md#s18-pronunciation)).

There is no Cupertino variant: a `CupertinoListTile` does not merge its two
texts, so the subtitle is a text of its own, with its mark (probe p33), and
would show what `good-spelled-code` shows.

The digits are 2525, one of the iOS reference's. Its other, 0001, was tried
and is a poor example: Google's engine makes "zero zero zero one" of it with
the mark and without (section 7).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unmarked` | The code has no mark. The words are `good-spelled-code`'s | R1 | No criterion |
| `bad-respelled` | The label says "Jason" where the screen says "JSON" | R4 | No criterion |
| `bad-ambiguous` | "Bass workshop", a fish or a low sound, with no pronunciation and no context | R3 | 3.1.6 (AAA) |

`bad-respelled` uses a word whose meaning does not hang on its
pronunciation, so that it does not fail R3 as well.

On the web `good-spelled-code` has `bad-unmarked`'s defect. That is the
limitation, and the web test asserts it.

Not built:

- **A mark lost in `Text`'s own `semanticsLabel`** (probe p11), a second way
  to `bad-unmarked`'s defect: [FL-972](../flutter-limitations.md#fl-972) and
  the doc say it.
- **A piece of code.** Spelling it out gives its punctuation and spells its
  words too, so it meets R2 by failing its purpose
  ([FL-970](../flutter-limitations.md#fl-970)).
- **A workaround in HTML (D32).** `ruby` would say what the parentheses say,
  and no HTML spells out in both Chromium and Safari.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The four guidelines on the good examples, light and dark. Every example's nodes after the "Example" heading, whole, with each mark and its range, and the words drawn. 200% text at 320 by 640. The SDK alone: where the mark is kept (Material 2 and 3), FL-970, FL-971's input and FL-972 |
| L3 web | Every example's elements after the heading, whole, and Chromium's accessibility tree. FL-020: the marked code's elements, attributes, styles and computed `speak-as` are the unmarked one's, with three controls |
| L3 Android | Every example's nodes after the heading, whole, each with its `TtsSpan`s and their ranges |
| L3 iOS (never run) | Every example's texts. XCUITest cannot read the mark |
| L4 TalkBack | One whole utterance for each example. Words only |
| L4 VoiceOver, iOS and web (never run) | The whole walk of each screen. Words only |

The mark of `good-spelled-code` is told from `bad-unmarked` by the widget
tests and the Android tree, and by nothing else here.

## 7. What the build found (Flutter 3.47.5)

The probe is in [evidence/probes/s18](../evidence/probes/s18/README.md):
thirty-five fixtures in Chromium, in WebKit and on Android with and without
TalkBack, and one more, an opened tooltip, on Android with TalkBack.

- **What could be captured of the sound.** TalkBack's log shows the `TtsSpan`
  of each fragment it speaks. That is a mark and no sound. So the probe made
  a small speech engine the emulator's own for one run: it logs the text and
  spans TalkBack sends, has Google's engine write exactly that text to a
  file, and plays it. The files were compared by length and by a distance
  between their spectra; nobody listened to them.
- **The mark changes the sound, to the digits.** What the engine made of
  TalkBack's marked "Your code is 2525." is, by that measure, "Your code is
  two five two five." (0.07), and not what it made of the unmarked sentence
  (3.51), which is "Your code is two thousand five hundred twenty five."
  (0.07). The tile's text was compared with the engine alone: marked, it is the
  digits said one by one (0.07), and unmarked the number (0.08). "GOOG" marked
  is its letters (0.08). Every pair compared was at 0.18 or less, or at 1.80 or
  more ([sound.md](../evidence/probes/s18/sound.md)).
- **Without the mark the engine guesses, and sometimes guesses the digits.**
  "0001" is "zero zero zero one" marked and unmarked (0.11 each), and "Code
  2525" is "Code two five two five" both ways (0.04 each).
- **"JSON" and "Jason", each by itself, came out alike** (0.10), where "Mason"
  was far from "JSON" (2.27). The two sentences of `bad-respelled`, the one on
  the screen and the one in its label, were not compared, and the words round
  a word can change how it is read.
- **One engine, one voice.** Google's engine, its US English voice on the
  emulator. Another engine may ignore the mark, the more so because Flutter's
  span lacks an argument that Android's reference calls required (FL-020).
- **Where the mark is kept and where it is lost**, in Android's tree and in
  what came to the recording engine from TalkBack: kept in a `ListTile` with
  and without `onTap`, a `CupertinoListTile`, `MergeSemantics`, a
  `FilledButton`, a link, a heading,
  `SelectableText.rich`, a `TextField` whose controller marks its text, a
  value, a hint, a live region and an opened tooltip; over the whole of a
  `TextSpan.semanticsLabel` longer than its text; and on two parts side by
  side, which stay two. Lost as FL-972 says. A live region on iOS keeps it on
  its node and not in its announcement (source read, FL-972).
- **Other characters.** "É😀ß", Hebrew with digits, and Japanese reached
  TalkBack's utterance with the mark over the right range. How "É😀ß" and the
  rest should sound was not judged. An empty part gives no mark and no error.
- **"Bass".** Google's engine says "Bass workshop" and "Base workshop" alike
  (0.09), and "Pass" and "Boss workshop" otherwise (2.74 or more), so this voice
  says the low sound, whichever was meant. Another engine may choose the
  other. `bad-ambiguous` is about the reader, and its defect is in the text.

Skips and what they give up, in the tests:

- TalkBack's transcript keeps words, so it cannot tell the marked code from
  the unmarked one. The probe's run was not made a test: it changes the
  device's speech engine and installs another app.

## 8. Open questions

- **iOS.** Run the tree test and the VoiceOver walk. The walk prints each
  example's utterance with its own white space (`S18VORAW`): if the marked
  code differs there from the unmarked one, as a language did in S16, assert
  it and say so here.
- **VoiceOver on the web.** Record the walk. The tile's two lines are the
  least certain of the expected phrases.
- **The two limitations** of section 2 are proposals until the owner confirms
  them.

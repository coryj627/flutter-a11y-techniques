# S19 probe: what reaches a screen reader of a part of a text

Run on 2027-01-02, Flutter 3.47.5: the Android emulator (Android 17, TalkBack
17.0, its settings as they come) under the device lock, and Playwright's
headless Chromium and WebKit against release builds. Nothing was run on iOS, and
no screen reader on the web.

## What was measured

| Fixture | Chromium's tree, WebKit's elements, and the Android description | TalkBack |
| --- | --- | --- |
| p01: $20 struck through, $15 bold | `$20 $15` | "$20 $15" |
| p02: the same, `Text.rich(semanticsLabel:)` | the label, in place of the text | the label |
| p03: the same, `semanticsLabel` on the struck span only | the label in the span's place: `Old price $20, new price $15` | the same |
| p04: a label on a span and one on the whole text | the whole text's label only | the same |
| p05: "Was 20 dollars, now 15 dollars", styled | the words | the words |
| p06: two words in bold | the words | the words |
| p07: a 6 with `FontFeature.superscripts()` | `106 cells` | "106 cells" |
| p08: a small 6, raised in a `WidgetSpan` | one text, `10`, `6` and ` cells` on lines of their own | "10 6 cells" |
| p09: the character ⁶ | `10⁶ cells` | `10⁶ cells` was sent to the voice; how it sounds is not in the log |
| p10: p07 with a label on the 6 | `10 to the power of 6 cells` | the same |
| p11: a lowered 2 | `H2O` | "H2O" |
| p12: a part in a monospace font | the words | the words |
| p13: a word with a yellow background | the words | the words |
| p14: a word in italics, and two underlined | the words | the words |

- On Android the only span on each description was a `LocaleSpan`, the app's
  language. No text had an element or a role of its own round a part of it on
  the web.
- **The controls.** The same sentence in plain HTML, read by the same code,
  has `deletion`, `insertion`, `emphasis`, `superscript`, `code`, `mark` and
  `strong` in Chromium's tree. Native `TextView`s over the Flutter app had
  `StrikethroughSpan`, `StyleSpan`, `SuperscriptSpan` and
  `BackgroundColorSpan` on their text. TalkBack said nothing of those either:
  "$20 $15", "106 cells", "Water the fern weekly".
- `FontFeature.superscripts()` and `subscripts()` changed nothing that can be
  seen on the web, where the app's font is the engine's own Roboto
  (`web-chromium.png`, `web-webkit.png`): the figures are not raised or lowered
  for anyone. How they are drawn on Android was not looked at.

In `android-talkback.md` the first text of each fixture ("Before pNN") has
nothing beside it. Why was not looked into; the texts after it were all spoken.

## The empty Tab stop of embedded HTML

`probe_tab.*`, output `tab.txt`. The same HTML sentence (`del`, `ins`, `em`) in
an `HtmlElementView` after a Flutter button, bare and in each widget that
Flutter documents for keeping the keyboard out: `ExcludeFocus`,
`Focus(canRequestFocus: false, descendantsAreFocusable: false)`,
`FocusScope(canRequestFocus: false)` and
`FocusTraversalGroup(descendantsAreFocusable: false)`. Chromium and WebKit gave
the same.

| | A Flutter button after the HTML | Nothing after it |
| --- | --- | --- |
| Bare | Tab: Before, the empty element, After, out of the page | Before, the empty element, out |
| In any of the four | Before, After, out | **Before, the empty element, Before, the empty element**, and so on |

With Shift+Tab from "Before", with nothing after the HTML, the page's `body` and
then the empty element came next.

The empty element is Flutter's own, round the one that points at the HTML. It
has `tabindex="0"` and no name or role in every case. The cause, from the
source: `PlatformViewLink` makes a `Focus` for the view, and `Focus` reads
whether its node can take focus once, before the node is put under the
`ExcludeFocus` (`_FocusState._initNode`, `widgets/focus_scope.dart`). Nothing
makes it read again, so its semantics stay focusable. Where Flutter has a next
control it moves the focus itself and passes the element by; where it has none
the browser moves it, and stops there.

The first probe of embedded HTML (`../html-view/`) always had a button after the
HTML, and so did not see this.

## The workaround that was built and left out

Kept for the next entry that tries HTML (S20, C25, C31). `dart:js_interop` does
not compile for Android or for `flutter test`, so the code that uses it is
behind a conditional export:

- `native_html.dart.txt`, `native_html_stub.dart.txt`,
  `native_html_web.dart.txt`: `lib/catalog/native_html.dart` and the two files
  it chooses between. An `examples.dart` imports the first only.
- `doc_code.diff.txt`: `tool/doc_code.dart` sees that import and shows the code
  of the first and the last in the doc, under "Shared code"; with its test.
- `workaround.dart.txt`: the example.

With these in place `flutter test` passed for S19, and a debug APK was built
that had the stub in it and not the web file's code. iOS was not built.

## Files

- `probe.dart.txt`; `probe_s19.spec.js.txt`, `probe_s19.config.js.txt`, output
  `web-chromium.txt`, `web-webkit.txt` and the two pictures of all fixtures in
  order; `ProbeS19Test.kt.txt`, `probe_android.py.txt`, output
  `android-tree.txt`, `android-talkback.md`, `android-talkback-markers.txt`.
- `probe_tab.dart.txt`, `probe_tab.spec.js.txt`, output `tab.txt`; its config is
  `probe_s19.config.js.txt` with the spec's name changed.

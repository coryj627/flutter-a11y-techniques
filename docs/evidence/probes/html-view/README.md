# Embedded HTML probe (issue 48, D32)

Run on 2027-01-02, Flutter 3.47.5, Playwright 1.65.0 with its own headless
Chromium 158.0.8127.18 and WebKit 27.2 (build 2388), on macOS 27.2.1, against
release builds. The question: can native HTML embedded with `HtmlElementView`
be reached and used by keyboard and assistive technology with no plugin?

## Answer

- **HTML that is only read: yes in Chromium, by its accessibility tree.**
  Text with `del`, `ins` and `em`, `blockquote`, `hr`, `pre`, `math` and
  `meter` are in the tree with the roles they have in plain HTML, between the
  two Flutter buttons. The view adds an empty Tab stop, which Flutter's
  `ExcludeFocus` round it takes away; neither Tab nor Shift+Tab then stopped
  on the view or the HTML. Two limits come with it: the HTML stays in the tree
  behind an open modal dialog, and it follows neither dark mode nor, unless
  sized in `rem`, the text size.
- **HTML that is operated: no.** Button, field, link, separator, grid and
  tree are in the tree, and a click reaches them. Tab from the button before
  them does not: it stops on an empty element where the view is, and their
  keys do nothing there. Shift+Tab from the first Flutter button does land on
  them, out of order, with `ExcludeFocus` too (all six in Chromium; all but
  the link in WebKit, which does not stop on links in plain HTML either).
  While a Flutter button has Flutter's focus, Enter and Space press that
  button and not the HTML that was clicked or focused by a script.
- About 50 lines of hand-written focus code (`Glue` in the probe) gave all
  six their Tab stop and their keys, in both browsers, but left Shift+Tab
  going round between the first button and the HTML. It is a mechanism put
  together by hand, not something Flutter offers or documents, and a
  workaround may not have it (decided on 2027-01-02, in the
  [guide](../../../technique-guide.md#workarounds)).
- **No screen reader was run**, and WebKit's accessibility tree was not read.

## Results by element

Chromium and WebKit gave the same result in every cell but those that say
otherwise. "Tree" is Chromium's only; each element's part of it is the same
as in the plain HTML page. In the plain page Tab reached all six operated
elements in Chromium, and all but the link in WebKit.

| Element | Tree, and place between the buttons | Tab, `HtmlElementView` alone | Its keys after Tab | Click, no Flutter button focused | Click, "Before" focused | With the hand-written code |
| --- | --- | --- | --- | --- | --- | --- |
| `button` | button "Native 0", in order | An empty stop instead of it | Enter, Space: nothing | Pressed; then Enter and Space work. In WebKit they do nothing: a click does not focus the button, in plain HTML either | Pressed; then Enter and Space press "Before" | Tab, Enter, Space work |
| `input` | textbox "Native field", in order | The same | a, Space, b, ArrowLeft, c: nothing | Focused; then all five work | Focused; then a, b and c are typed, Space is lost and presses "Before", and ArrowLeft does nothing on a page that scrolls | Tab and all five keys work |
| `a href` | link "Native link", in order | The same | Enter: nothing | Opens. No key could be tried after it: the page has gone | The same | Tab, Enter work |
| `role=separator`, focusable | separator, name, value 50 of 0 to 100, in order | The same | Left and Right: nothing | Focused; then Left and Right work | Focused; then they work, but do nothing on a page that scrolls | Tab, Left, Right work |
| `role=grid` | grid, rows, column headers, cells, in order | The same | Right, Down, Left: nothing | Focused; then all three work | As the separator | Tab and the three keys work |
| `role=tree` | tree, items, level, expanded, in order | The same | Right, Down, Up, Left: nothing | Focused; then all four work | As the separator | Tab and the four keys work |
| `del`, `ins`, `em` | deletion, insertion, emphasis, in order | One empty stop; none with `ExcludeFocus` | None needed | None needed | None needed | Not run |
| `blockquote`, `hr`, `pre` | blockquote, separator; the `pre` is text with its line break | The same | None needed | None needed | None needed | Not run |
| `math` | MathMLMath, with fraction, identifier, operator, in order | The same | None needed | None needed | None needed | Not run |
| `meter` | meter "Disk used", value 60 of 0 to 100, in order | The same | None needed | None needed | None needed | Not run |

Each operated element was pressed with exactly the keys named in its row,
after Tab, after focus by a script, and after both kinds of click.

## Results in detail

**In the DOM.** The HTML is in the document, not in a shadow root:
`#native < flt-platform-view#flt-pv-0 < flt-glass-pane < flutter-view`. It is
drawn through a slot in the glass pane's shadow root. The semantics tree has
an empty `flt-semantics` with `aria-owns="flt-pv-0"`; the id is found in the
document and holds the HTML. In the DOM the HTML comes before the whole
semantics tree, so a browser that ignored `aria-owns` would read it before
the page's title.

**With the semantics tree off** (`sem=0`, run for the button and the text) the
HTML is `aria-hidden="true"`. After a click on the engine's own "enable
accessibility" element it is not, and `aria-owns` is there. The project's app
turns the tree on at the start.

**Keys** (`OWN KEYS` in the files). The engine listens for keys on the window
and gives each to whatever has Flutter's focus (`keyboard_binding.dart`,
`raw_keyboard.dart`, read). So what the HTML's keys do depends on that:

- "Before" has Flutter's focus, and the HTML was focused by a script or
  clicked: the page's focus goes to the HTML and Flutter's stays on "Before".
  Enter and Space pressed "Before" and not the HTML button, and Enter not the
  link (focused by a script). A space typed into the field was lost. The
  arrows of the field, separator, grid and tree worked on a page that does not
  scroll and did nothing in a `SingleChildScrollView`, as every example page
  of the app is.
- No Flutter control has it, and the HTML was clicked: the keys worked on both
  kinds of page, but for the button in WebKit, which a click does not focus.

Tab from HTML focused by a script went to "Before" and Shift+Tab to "After":
not its neighbours in order.

**`ExcludeFocus`** round the view takes away Flutter's empty stop: Tab goes
from "Before" to "After" and back with no stop between. It does not take the
HTML out of the page's own Tab order. Shift+Tab from "Before", where Flutter
has no stop left, lands on HTML that is operated, out of order (`TAB, then
SHIFT+TAB x3`), with `ExcludeFocus` and without. HTML that is only read has
nothing that takes focus: for text, quote, math and meter the same press went
to the page's `body`, in both browsers. The element round the view
(`flt-semantic-node-5` in the files, where the page does not scroll) keeps
`tabindex="0"` and no name with `ExcludeFocus` too; no Tab or Shift+Tab press
landed on it then. Why it is left was not looked into here. (Added later:
S19's probe found why, and that Tab does land on it where no Flutter control
comes after the view, a case this probe did not have:
[the record](../s19/README.md#the-empty-tab-stop-of-embedded-html).)

**The hand-written code** (`glue=1`): Tab stops on the HTML in order, its keys
work after Tab, after focus by a script and after a click, and Tab and
Shift+Tab leave to the right neighbour, on a page that scrolls and on one that
does not. Two things it does not mend. A click on the button in WebKit focuses
nothing, so Enter and Space then do nothing, or press "Before" if that had
Flutter's focus. And Shift+Tab goes round: three presses from "Before" went to
the HTML, "Before" and the HTML again (all six in Chromium, all but the link
in WebKit). The code waits 50 ms and moves the focus again, since the engine
first focuses its own empty element; what a screen reader says of that was not
measured. By its code it lets Tab stop only once in the HTML, so with several
controls in one view Tab would leave after the first. That case was not run.

**Flutter controls over the HTML** (`*-overlays.txt`): an open menu, a dialog,
and a button in a `Stack`.

| | Semantics on | Semantics off |
| --- | --- | --- |
| Click on the Flutter control, over the HTML button | Flutter's control only | Both: the HTML button is pressed as well |
| The same, with an empty `HtmlElementView` between them | Flutter's control only | Flutter's control only |

Both browsers alike; the last row was run for the button in the `Stack` only.
With semantics on, the control's own element in the semantics tree is on top
and takes the click. Parts of an overlay with no such element (a dialog's text
or margin, the barrier) were not clicked. The empty view between them is from
the SDK alone.

**Behind a modal dialog** the HTML, text included, stays in Chromium's
accessibility tree, before the dialog. In both browsers Shift+Tab from the
dialog lands on the HTML button behind it; six presses of Tab did not.
Flutter's own controls behind the dialog are gone from the tree. The
`aria-owns` goes; nothing sets `aria-hidden` again
(`semantics/platform_view.dart`, read). The dialog has `aria-modal="true"`,
which a screen reader may or may not apply to it. With another page over it
the HTML is not drawn and not in the tree. Both end well: after closing,
`aria-owns` is back.

**Beside an open menu** Tab goes from the menu's button to the HTML view and
"After" before it gets to the items.

**Below the fold** of a page that scrolls, the HTML is not in Chromium's tree
until it is scrolled to (it is `aria-hidden="true"`), while the Flutter button
after it is. Tab to the view scrolls it into view, and so does the wheel; the
HTML is then in the tree, between the two buttons.

**`ExcludeSemantics`** round the view keeps the HTML out of the tree.

**Text size and dark mode.** The HTML came out at 14 px in black. With the
page's root font at 32 px, where Flutter's own text grows
(`chromium-text-32-px-light.png`), text with no size of its own stayed 14 px
and text at `1rem` went from 16 to 32 px. In dark mode it stayed black on
Flutter's dark page (`chromium-text-16-px-dark.png`). The view kept the 400 by
130 that the probe's `SizedBox` gives it at both sizes. So a workaround must
set its size in `rem`, its colours, and a box that has room for it.

**The app** (`probe_kind.dart.txt`, `workaround-in-the-app.png`): one
workaround of the new kind, run by the app on the web. The list, the label
and the embedded `del` and `ins` are in Chromium's tree, with no page error
(`kind.txt`).

**`dart:js_interop`**, which sets the HTML's content and attributes, does not
compile with `dart run`, with `flutter test`, or for Android
(`js-interop.txt`). iOS was not tried. An example needs a conditional import.

## Read, not measured

- The engine's comment that Safari does not support `aria-owns` points at
  WebKit bug 223798. That was closed as a duplicate of
  [bug 151498](https://bugs.webkit.org/show_bug.cgi?id=151498), which was
  fixed on 2023-04-03 (262566@main). Safari may therefore follow it by now.

## Not measured

- Any screen reader. VoiceOver walks still needed, in Chromium and WebKit:
  1. text, quote, math and meter with `ExcludeFocus`: what is said, and in
     what order with the Flutter buttons (WebKit's `aria-owns`);
  2. text behind an open dialog: can VoiceOver move to it;
  3. HTML below the fold: does VoiceOver get to it, or pass it by.

  A walk of the operated elements with the hand-written code is not needed: no
  workaround may have that code.
- The HTML's keys after Shift+Tab had landed on it.
- WebKit's accessibility tree: Playwright gives no way to read it. The WebKit
  lines are the DOM, focus, keys and clicks.
- Firefox, Safari itself, any browser on a phone, touch, Windows screen
  readers, `pointer-events: none` on HTML that is only read (which
  `HtmlElementView`'s documentation names), forced colours, and zoom.

## Files

- `probe.dart.txt`, `html_probe.spec.js.txt`, `htmlprobe.config.js.txt`: the
  fixtures and what reads them. The control is the same markup in a plain
  HTML page between two HTML buttons, made by the spec.
- `chromium.txt`, `webkit.txt`: every element, each as the control, in
  Flutter, and with `ExcludeFocus`. The six that are operated also on a page
  that scrolls and with the hand-written code, and button and text with the
  semantics tree off. In braces, what had Flutter's focus. The spec leaves
  nameless `generic` nodes that cannot be focused out of Chromium's trees.
  The files are the spec's per-test outputs joined, in one run on 2027-01-02.
- `chromium-overlays.txt`, `webkit-overlays.txt`: the overlays, the fold,
  `ExcludeSemantics`, and the text's size and colour.
- `probe_kind.dart.txt`, `kind_probe.mjs.txt`, `kind.txt`,
  `workaround-in-the-app.png`: the new kind in the app.
- `js-interop.txt`: the three compilers on a file that imports
  `dart:js_interop` and calls `'compiled'.toJS`.

In the grid and tree fixtures the rows' names run together ("1A1B") and the
items have a bullet: that is the fixtures' own markup, in the control too.

Recorded in [FL-026](../../../flutter-limitations.md#fl-026) and FL-070 to
FL-072 of the limitations log.

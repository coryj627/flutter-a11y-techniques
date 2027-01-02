# Embedded HTML probe (issue 48, D32)

Run on 2027-01-02, Flutter 3.47.5, Playwright 1.65.0 with its own headless
Chromium 158.0.8127.18 and WebKit (build 2388), on macOS 27.2.1, against release
builds. The question: can native HTML embedded with `HtmlElementView` be
reached and used by keyboard and assistive technology with no plugin?

## Answer

- **HTML that is only read: yes in Chromium, by its accessibility tree.**
  Text with `del`, `ins` and `em`, `blockquote`, `hr`, `pre`, `math` and
  `meter` are in the tree with the roles they have in plain HTML, between the
  two Flutter buttons. The view adds an empty Tab stop, which Flutter's
  `ExcludeFocus` round it takes away. Two limits come with it: the HTML stays
  in the tree behind an open modal dialog, and it follows neither dark mode
  nor, unless sized in `rem`, the text size.
- **HTML that is operated: no.** Button, field, link, separator, grid and
  tree are in the tree, and a click reaches them, but Tab does not: it stops
  on an empty element where the view is, and their keys do nothing there.
  (Only Shift+Tab from the first Flutter button, where Flutter has no stop
  left, went to the HTML, out of order.)
  Focus put on them by a script leaves Flutter's focus where it was, so Enter
  and Space press the Flutter button that had it.
- About 40 lines of hand-written focus code (`Glue` in the probe) gave all
  six their Tab stop and their keys, in both browsers. That is a mechanism
  put together by hand, not something Flutter offers or documents, and
  whether a workaround may have it is not decided here.
- **No screen reader was run**, and WebKit's accessibility tree was not read.

## Results by element

Chromium and WebKit gave the same result in every cell but those that say
otherwise. "Tree" is Chromium's only; each element's part of it is the same
as in the plain HTML page. In the plain page Tab reached all six operated
elements in Chromium, and all but the link in WebKit.

| Element | Tree, and place between the buttons | Tab, `HtmlElementView` alone | Its keys after Tab | Click, then its keys | With the hand-written code |
| --- | --- | --- | --- | --- | --- |
| `button` | button "Native 0", in order | An empty stop instead of it | Nothing | Works; in WebKit the click does not focus it, in plain HTML either, so the keys do nothing | Tab, Enter, Space work |
| `input` | textbox "Native field", in order | The same | Nothing | Works | Works, Space and arrows too |
| `a href` | link "Native link", in order | The same | Nothing | Opens | Tab, Enter work |
| `role=separator`, focusable | separator, name, value 50 of 0 to 100, in order | The same | Nothing | Works | Tab, arrows work |
| `role=grid` | grid, rows, column headers, cells, in order | The same | Nothing | Works | Tab, arrows work |
| `role=tree` | tree, items, level, expanded, in order | The same | Nothing | Works | Tab, arrows work |
| `del`, `ins`, `em` | deletion, insertion, emphasis, in order | One empty stop; none with `ExcludeFocus` | None needed | None needed | Not needed |
| `blockquote`, `hr`, `pre` | blockquote, separator; the `pre` is text with its line break | The same | None needed | None needed | Not needed |
| `math` | MathMLMath, with fraction, identifier, operator, in order | The same | None needed | None needed | Not needed |
| `meter` | meter "Disk used", value 60 of 0 to 100, in order | The same | None needed | None needed | Not needed |

## Results in detail

**In the DOM.** The HTML is in the document, not in a shadow root:
`#native < flt-platform-view#flt-pv-0 < flt-glass-pane < flutter-view`. It is
drawn through a slot in the glass pane's shadow root. The semantics tree has
an empty `flt-semantics` with `aria-owns="flt-pv-0"`; the id is found in the
document and holds the HTML. In the DOM the HTML comes before the whole
semantics tree, so a browser that ignored `aria-owns` would read it before
the page's title.

**With the semantics tree off** (`sem=0`) the HTML is `aria-hidden`, as the
engine's source says, until a user turns accessibility on. The project's app
turns it on at the start.

**Keys** (`OWN KEYS` in the files). The engine listens for keys on the window
and gives each to whatever has Flutter's focus (`keyboard_binding.dart`,
`raw_keyboard.dart`, read). With focus put on the HTML by a script while the
Flutter button "Before" had Flutter's: Enter and Space pressed "Before" and
not the HTML button or link; a space typed into the field was lost and
pressed "Before"; the arrows of the separator, grid and tree worked on a page
that does not scroll and did nothing in a `SingleChildScrollView`, as every
example page of the app is. After a mouse click on the HTML Flutter's focus
was on no button, and the keys worked on both kinds of page. Tab from the
HTML went to "Before" and Shift+Tab to "After": not its neighbours in order.

**`ExcludeFocus`** round the view: Tab goes from "Before" to "After" and back
with no stop between. An element with `tabindex="0"` and no name is still in
the page round the view (`flt-semantic-node-5`); no Tab press landed on it.
Why it is left was not looked into. HTML that is operated is then out of
Tab's reach altogether.

**The hand-written code** (`glue=1`): Tab and Shift+Tab stop on the HTML in
order, its keys work after Tab, after focus by a script, and after a click
(but for the button in WebKit, which a click does not focus), and Tab leaves to the right neighbour, on a page that scrolls and on one that
does not. It waits 50 ms and moves the focus again, since the engine first
focuses its own empty element; what a screen reader says of that was not
measured. It lets Tab stop only once in the HTML: with several controls in
one view, Tab would leave after the first, by its code. That case was not
run.

**Flutter controls over the HTML** (`*-overlays.txt`): an open menu, a dialog,
and a button in a `Stack`.

| | Semantics on | Semantics off |
| --- | --- | --- |
| Click on the Flutter control, over the HTML button | Flutter's control only | Both: the HTML button is pressed as well |
| The same, with an empty `HtmlElementView` between them | Flutter's control only | Flutter's control only |

Both browsers alike. With semantics on, the control's own element in the
semantics tree is on top and takes the click. Parts of an overlay with no
such element (a dialog's text or margin, the barrier) were not clicked. The
empty view between them is from the SDK alone.

**Behind a modal dialog** the HTML, text included, stays in Chromium's
accessibility tree, before the dialog, and Shift+Tab from the dialog lands on
the HTML button behind it, in both browsers. Flutter's own controls behind
the dialog are gone from the tree. The `aria-owns` goes; nothing sets
`aria-hidden` again (`semantics/platform_view.dart`, read). The dialog has
`aria-modal="true"`, which a screen reader may or may not apply to it. With
another page over it the HTML is not drawn and not in the tree. Both end well:
after closing, `aria-owns` is back.

**Beside an open menu** Tab goes from the menu's button to the HTML view and
"After" before it gets to the items.

**Below the fold** of a page that scrolls, the HTML is not in Chromium's tree
until it is scrolled to, while the Flutter button after it is. Tab to the
view scrolls it into view.

**`ExcludeSemantics`** round the view keeps the HTML out of the tree.

**Text size and dark mode.** The engine gives the HTML a fixed 14 px in
black. With the page's root font at 32 px, which Flutter takes as 200%, text
in no unit of its own stayed 14 px and text at `1rem` went from 16 to 32 px.
In dark mode it stayed black on Flutter's dark page
(`chromium-text-16-px-dark.png`). A workaround must set its size in `rem`, its
colours, and a box that has room for it: the view has the size Flutter gives
it, and does not grow with its content.

**The app** (`probe_kind.dart.txt`, `workaround-in-the-app.png`): one
workaround of the new kind, run by the app on the web. The list, the label
and the embedded `del` and `ins` are in Chromium's tree, with no page error.

## Read, not measured

- The engine's comment that Safari does not support `aria-owns` points at
  WebKit bug 223798. That was closed as a duplicate of
  [bug 151498](https://bugs.webkit.org/show_bug.cgi?id=151498), which was
  fixed on 2023-04-03 (262566@main). Safari may therefore follow it by now.
- `dart:js_interop`, which sets the HTML's content and attributes, does not
  compile for the Dart VM, so neither for Android, iOS or `flutter test`
  (checked with `dart run`). An example needs a conditional import.

## Not measured

- Any screen reader. VoiceOver walks still needed, in Chromium and WebKit:
  1. text, quote, math and meter with `ExcludeFocus`: what is said, and in
     what order with the Flutter buttons (WebKit's `aria-owns`);
  2. text behind an open dialog: can VoiceOver move to it;
  3. HTML below the fold: does VoiceOver get to it, or pass it by;
  4. if the hand-written code is allowed: separator, grid and tree, entered
     by VoiceOver's own cursor and by Tab, and then their keys.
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
  Flutter, in Flutter on a page that scrolls, with `ExcludeFocus`, and with
  the hand-written code. In braces, what had Flutter's focus. Nameless
  `generic` nodes that cannot be focused were cut from Chromium's trees.
- `chromium-overlays.txt`, `webkit-overlays.txt`: the overlays, the fold,
  `ExcludeSemantics`, and the text's size and colour.
- `probe_kind.dart.txt`, `kind_probe.mjs.txt`, `workaround-in-the-app.png`:
  the new kind in the app.

In the grid and tree fixtures the rows' names run together ("1A1B") and the
items have a bullet: that is the fixtures' own markup, in the control too.

Recorded in [FL-026](../../../flutter-limitations.md#fl-026) and FL-070 to
FL-072 of the limitations log.

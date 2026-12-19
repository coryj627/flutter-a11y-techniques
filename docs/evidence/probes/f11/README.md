# F11 probe: what Flutter's RangeSlider gives assistive technology, and what the keyboard and the pointer do with it

Run on 2026-12-18, Flutter 3.47.5, before any F11 example was written.
The fixture is `probe.dart.txt`, a second entry point and not part of the
app. Each fixture screen has its title "rNN: …", a button "Before rNN",
the fixture, a button "After rNN", then three lines: "rNN values: …" (the
two values as the screen shows them), "rNN changes: N" (how many times
`onChanged` gave new values) and "rNN focus: …" (what has Flutter's
keyboard focus: Before, After, "start thumb" or "end thumb" for one of
the range slider's own focus nodes, "single slider", or another node;
updated on every change and printed with `debugPrint`). Each line is a
`Semantics(identifier:, container: true)` of its own.

| # | Fixture |
| --- | --- |
| r01 | `Text('r01 Price')` above a `RangeSlider`, 0.2 to 0.6, `divisions: 10`, not joined |
| r02 | `Semantics(container: true, label: 'r02 Price')` round the text, excluded, and the slider |
| r03 | `MergeSemantics` round the text and the slider |
| r04 | r01 in dollars: `max: 1000`, `divisions: 20`, 200 to 600, `semanticFormatterCallback: (v) => '\$${v.round()}'` |
| r05 | r04 with `RangeLabels` |
| r06 | r01 disabled (`onChanged: null`) |
| r07 | r01 at 0.4 to 0.5, the thumbs one step apart |
| r08 | `Semantics(identifier: 'r08-range', container: true)` round the text and the slider |
| r09 | r08 with `label:` and `explicitChildNodes: true`, the text excluded |
| r10 | r01 with no `divisions` |
| r11 | r01 in a right-to-left `Directionality` |
| r12 | a Material `Slider` merged with its text, with an identifier: the control for the keys |

How each platform was looked at, and the raw output:

- Widget tests, as Android and as iOS: `probe_test.dart.txt`
  (`flutter_test.txt`): every semantics node of each fixture; Tab from
  Before and each key on each thumb, with the three lines after each key;
  a tap on the track at 5%, 45% and 95%, a drag, and the increase and
  decrease actions.
- Web: Chromium, Playwright, `f11_probe.spec.js.txt` with
  `f11probe.config.js.txt`, against `flutter build web -t lib/probe.dart`
  (`web.txt`, and `web2.txt` for a second run of the keys and the home
  page after the focus line was fixed): every attribute of the thumbs'
  elements and the elements round them, Chromium's accessibility tree for
  them, the empty full-page elements, the keys, and mouse clicks on the
  track; and a plain HTML control, a group "Price" with two labelled
  range inputs. The pointer test of r06 failed in the probe itself: a
  disabled `RangeSlider` has no input on the web, so the probe found no
  box to click (that is a finding, below).
- Android: the emulator (Android 17), UI Automator, `ProbeF11Test.kt.txt`
  run by `probe_android.py.txt` under the device lock
  (`android-tree.txt`): every node of each fixture; the scroll actions on
  each `SeekBar`; taps on the track; Tab and keys with `input keyevent`.
  With TalkBack on, TalkBack focus on each node in turn and the scroll
  action on each thumb (`android-talkback.md`, as parsed by
  tool/talkback.py, and the probe's own lines in
  `android-talkback-markers.txt`). In the TalkBack table each thumb's
  focus for its scroll action was made before that row's marker, so a row
  `-node3` or `-thumb0-forward` ends with the next thumb's reading: the
  probe's order, not TalkBack moving on its own.
- iOS: the iPhone 17 simulator, XCUITest, `ProbeF11UITests.swift.txt` run
  by `ios_probe.sh.txt` under the device lock (`ios.txt`): the elements
  of each fixture, taps on the track, Tab and keys with a hardware
  keyboard (`typeKey`), and with `XCUIVoiceOverService` VoiceOver's
  cursor on Before and its moves forward to After.

## What was found

### Each thumb is a slider of its own, with no name

| Platform | A thumb | Round the thumbs |
| --- | --- | --- |
| Widget tree (both) | slider flag, label "", value "20%" or "$200", next and previous values, increase and decrease, focused flag; no `SemanticsAction.focus` | the visible text's node ("r01 Price") holds the slider's node, which holds the two thumbs |
| Android | `android.widget.SeekBar`, description "20%" or "$200" alone, no `RangeInfo`, actions click, scroll forward and backward | an `android.view.View` described "r01 Price", focusable |
| iOS | an element of type Other, label "", value "20%" or "$200", a 48-point square round the thumb | an element labelled "r08 Price" where there is a container (r02, r08, r09) |
| Web | `<input type="range" role="slider">`, accessible name "", `aria-valuetext` "20%" or "$200", `aria-valuemin` 0, `aria-valuenow` 1, `aria-valuemax` 2 | `role="group"` with `aria-label` "r01 Price" |

The plain HTML control in Chromium: the two inputs are named "Minimum
price" and "Maximum price" from their labels, with their own limits.

Heard: TalkBack "$200 / Slider" (with its usage hint) for each thumb and
"r04 Price" for the text; VoiceOver on iOS "r04 Price", "$200 adjustable
…", "$600 adjustable …", in swipe order.

### Merged (r03): one slider, the start thumb's value

Android: one `SeekBar` described "20%, r03 Price"; TalkBack "20%, …
r03 Price / Slider". iOS: one element "r03 Price" with the value 20%,
read "r03 Price 20% adjustable", then After. Web: one input, 20%, under
the element labelled "r03 Price". Widget tree: one node, value "20%",
increase moves the start thumb.

### Values and limits

- `semanticFormatterCallback` gives both thumbs the dollars (r04);
  `RangeLabels` are painted only and are in no node (r05).
- Increasing the start thumb stops at the end thumb's value: r01 reaches
  60% to 60%, r04 $600 to $600, r07 50% to 50% after one step; further
  increases change nothing and are not counted. With no divisions (r10)
  the step is 5% on Android and 10% in the widget test as iOS, and the
  start thumb stops one step short of the end thumb (55% to 60%).
- No platform is told a thumb's limits: Android has no `RangeInfo`, the
  web has the stand-ins 0, 1, 2.

### The keyboard

| Platform | Tab | Arrow keys on a thumb | Home, End | Page Up, Page Down |
| --- | --- | --- | --- | --- |
| Widget tests, Android, iOS | Before, start thumb, end thumb, After; Shift+Tab back | no value change; Right and Up move focus to Before, Down to After, Left leaves it (r01) | nothing | nothing |
| Web | start thumb, end thumb, After; Shift+Tab back; the same order in right to left | nothing | one step down and up (end thumb 60% to 50% and to 70%; r07's end thumb 50% to 40%, meeting the start) | nothing |

The control, a Material `Slider` (r12): the arrow keys move it a step on
every platform; Home and End do nothing off the web ([FL-122](../../../flutter-limitations.md#fl-122)).

### The pointer

A tap on the track moves the nearer thumb there and gives it Flutter's
keyboard focus (the focus line): at 95% the end thumb goes to 100%, at 5% the start thumb to 0%, at 45%
in r01 the end thumb to 40% (Android, widget tests, web mouse click). A
drag moves a thumb. In right to left (r11) the taps are mirrored. On the
iOS simulator the probe's taps at 95% moved the end thumb in r01 and r04;
its other taps (5%, and every tap in r07 and r11) changed nothing, and
the probe placed them from the window's width, not from the slider's
element, so where they landed was not established; F11's own iOS test
taps relative to the slider. A disabled range slider (r06) ignores taps
and drags.

### Found on the way

- Disabled (r06): Android, each thumb an `android.view.View`, not
  enabled, read "20% / disabled"; iOS, "20% dimmed", no "adjustable"; web,
  no element for either thumb at all ([FL-124](../../../flutter-limitations.md#fl-124)).
- Right to left (r11): each thumb's rectangle is the other thumb's, in
  the widget tree and in XCUITest's frames
  ([FL-622](../../../flutter-limitations.md#fl-622)). VoiceOver's swipe
  order read the end thumb first.
- The empty node the size of the screen: on the web one empty element
  with `pointer-events: auto` on every fixture with a range slider, none
  on the home page ([FL-029](../../../flutter-limitations.md#fl-029)); on
  Android an `android.view.View` of the screen's size, not important for
  accessibility, among each fixture's nodes; on iOS an element with no
  label the size of the screen in r02, r08 and r09. TalkBack and
  VoiceOver did not stop on them.

## The web VoiceOver hint on a text element (after the build)

`voiceover-web-full-run-fail.md.txt` is the web VoiceOver transcript of
F11's first full `tool/evidence.py F11` run (2026-12-18), kept because it
changed the judge. In two attempts, `bad-merged` and the plain HTML
control `plain-flutter-shape`, one move heard only VoiceOver's hint "You
are currently on a selectable text, inside of web content", and the next
move read the count; the retry of each read the count straight away. The
judge's hint pattern, copied from C11, left "text, inside of web content"
as speech, and judged the move wrong. It now takes that hint out, as
C16's does, and a move that heard only it makes the walk incomplete, not
right: the text's own words were not captured. That it happened on the
plain HTML control shows it is VoiceOver's capture and not Flutter.

## VoiceOver's adjust gesture on iOS (after the build)

`ProbeVoiceOverSwipeAdjust.swift.txt`, run on the iPhone 17 simulator
under the device lock, printed `ios-adjust.txt` (2026-12-18). With
VoiceOver on and its cursor on good-material's start thumb ("$200
adjustable"), XCUITest's `app.swipeUp()` moved the start thumb to $250
and left the end thumb at $600, and `app.swipeDown()` moved it back: the
synthesized swipe reaches VoiceOver as its adjust gesture. A short press
and drag upward did nothing. After an adjust, a move forward returned the
count's live announcement ("Changes: 2") and did not reach the end
thumb, so the kept test (`testVoiceOverSpeech`) opens the example again
for each thumb. `XCUIVoiceOverService` has no adjust command, and
`XCUIElement.adjust(toNormalizedSliderPosition:)` drags the UI of an
element of type slider only; the thumbs are type Other.

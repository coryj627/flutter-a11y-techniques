# Spec: I14 Scrolling regions

Status: Draft 1 (2026-12-24), written with the build. Wave 8. Flutter
pin: 3.47.5.

A part of the screen that scrolls holds more than it shows. This spec
covers whether everything in it can be brought into view without touch or
a mouse: which keys scroll what, whether the keyboard can get into the
part at all, and, for a part that scrolls sideways, whether it can be
moved with a single tap and whether it should scroll sideways at all.

It leaves to others: text and tables that must not need two directions of
scrolling, [V06](V06-reflow-adaptive-layout.md) (its `bad-scroll-row` is a row of tags
that ought to wrap); what a list says about itself,
[S08](S08-list-semantics.md); pages turned one at a time with `PageView`
or `CarouselView`, C17 Carousel; dragging as an input, I13; and a focused
control hidden under something drawn over the list,
[V14](V14-focus-indicators.md).

## 1. Rule

Everything in a part of the screen that scrolls can be brought into view
with a keyboard. Text that fills a screen is the screen's primary scroll
view, so its scroll keys work wherever focus is. A part of a page that
scrolls on its own has controls in it that take focus. A part that
scrolls sideways is made of pieces that each fit the screen, and moves
with a single tap as well as a swipe.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Applies, with a note | Limitation |

- **All three.** No Flutter scroll view takes focus and none has a
  parameter for it ([FL-820](../flutter-limitations.md#fl-820)). The good
  examples meet R1 in two ways: a screen of text, and a box with controls
  in it.
- **Android.** A part that scrolls should be a keyboard stop of its own,
  with controls in it or not (R2). No scroll view is one: that is the
  limitation.
- **Android and iOS, a box of text alone.** A read-only `TextField` with
  `maxLines` meets R1 and both its conditions (section 4), and on Android
  is a stop of its own. All of its text is one stop and one utterance, with
  nothing inside it to stop at, and it holds plain text only, no headings
  and no controls. Its controller needs a `selection` at the start of the
  text, or the first arrow key goes to the end. A widget test and the probe
  check it (section 7); it is not an example.
- **Web, a box of text alone.** Each widget that takes focus with text in
  it lacks at least one of R1's two conditions (section 4). A `SelectionArea` in
  the scroll view has its text in the page and the page keys scroll it;
  it shows no focus and does not tell the page that it has it (FL-820). A
  read-only `TextField` shows its focus and scrolls; its text is not in
  the page until it is first focused
  ([FL-632](../flutter-limitations.md#fl-632)), so what serves on the
  phones does not serve here. A `SelectableText` with a `focusNode`
  scrolls; it is an empty, disabled field that shows no focus
  ([FL-245](../flutter-limitations.md#fl-245)).
- **All three.** A scroll key goes to the nearest scroll view round the
  focused control and no further
  ([FL-821](../flutter-limitations.md#fl-821)): with focus on a card of a
  sideways row, Page Down moves neither the row nor the page.
- **All three.** Tab scrolls only towards the end of a view and Shift+Tab
  only towards its start, so after a wheel or Page Down focus can go to a
  control out of sight ([FL-826](../flutter-limitations.md#fl-826)). The
  box and the row work round it in their own `FocusTraversalGroup`s, and
  the page round them, which is the app's, in its own, for focus that comes
  into a scrolled box from outside.
- **iOS.** Apple's Full Keyboard Access is not part of the claim: what the
  examples do there was not verified
  ([FL-824](../flutter-limitations.md#fl-824)). Tested with a hardware
  keyboard and Full Keyboard Access off.
  In the simulator VoiceOver's move forward, sent through XCTest, left out
  what was out of view ([FL-823](../flutter-limitations.md#fl-823)); a
  person's swipe on a device was not checked. It also made one stop with
  no speech before the first part
  ([FL-855](../flutter-limitations.md#fl-855), recorded by C07).
  In `good-cupertino` the navigation bar's own Back is two buttons, and
  the one that takes the tap has no name
  ([FL-303](../flutter-limitations.md#fl-303)).
- **Android.** In `good-cupertino` the bar's unnamed outer Back is the one
  that takes keyboard focus (FL-303): a defect met, not called a failure of
  4.1.2 there.
- **Web.** In Chromium VoiceOver's reading of the text takes focus off Back
  in `good-material` and `good-cupertino`
  ([FL-827](../flutter-limitations.md#fl-827)), and focus is then on the
  page's body. With focus put there by script and VoiceOver off, no key
  scrolls the text until the next Tab. That the same happens to someone who
  listens with VoiceOver and then uses the scroll keys is expected, not
  measured. Both stay good examples: someone who uses only a keyboard is
  not touched while they read, and VoiceOver reads the text.
- **Web.** The browser tab keeps the title of the screen that
  `good-material` and `good-cupertino` open after it closes
  ([FL-300](../flutter-limitations.md#fl-300)). In `good-cupertino` Enter
  does not press Done, a `CupertinoButton`; Space does
  ([FL-002](../flutter-limitations.md#fl-002)). C01's workaround is not
  added here, as in C14: it is a fill outside the widget's own parameters.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Reading what is out of view is functionality; it must work from a keyboard |
| [1.4.10 Reflow](https://www.w3.org/TR/WCAG22/#reflow) | At 320 CSS pixels wide, content that is read down the page must not also need sideways scrolling |
| [2.5.7 Dragging Movements](https://www.w3.org/TR/WCAG22/#dragging-movements) | A row moved by a swipe needs a way to move it with a single pointer and no drag |

How each applies:

- **2.1.1.** [ACT rule 0ssw9k](https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/)
  maps it: an element that scrolls passes when it, or
  something inside it, takes keyboard focus. `bad-text-box` fails it: a
  box of text with nothing focusable. A box with controls in it passes.
  The Compose reference goes further and wants the region to be a stop of
  its own even with a control in it, citing 2.4.3; that is R2, asked on
  Android alone, recorded as a limitation there and not claimed as a
  failure of a criterion.
- **`bad-own-controller`** fails 2.1.1 on a whole screen: the text cannot
  be scrolled from any stop.
- **1.4.10.** [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
  allows a part of a page to scroll sideways when each piece in it fits
  320 pixels, as cards in a row do. `good-sideways-cards` is such a row:
  its cards are 200 wide and nothing else on the page scrolls sideways.
- **2.4.7 Focus Visible** is [V14](V14-focus-indicators.md)'s. It is met
  here as a condition on R1: focus has to be on the screen, also after the
  view was scrolled away from it (FL-826).
- **2.5.7.** The criterion excepts dragging "determined by the user agent
  and not modified by the author", and
  [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
  gives the browser's own scrolling as the example. Flutter does its own
  scrolling, in code the author ships with the app, so this spec takes
  the exception not to cover it, as [V14](V14-focus-indicators.md) does
  for focus indicators. The iOS reference asks for the same thing, a
  single tap alternative, and cites 2.5.1 Pointer Gestures for it; a
  scroll view follows the finger and does not depend on the path, so
  2.5.7 is the closer fit. The claim is made for the sideways row only,
  because the iOS reference asks it of sideways scrolling. The sources do
  not settle whether the exception for a user agent's scrolling covers a
  toolkit that draws its own. Understanding 2.5.7 applies the criterion to
  content that does its own scrolling, whichever way it goes: read
  strictly, `good-material`, `good-cupertino` and `good-controls-inside`
  have no tap alternative on Android and iOS, and 2.5.7 is not claimed for
  them.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The part that scrolls, or something in it, takes keyboard focus, and keys then bring all of it into view. Two conditions: its text stays readable to a screen reader, and focus on it can be seen | [ACT 0ssw9k](https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/), [iOS: Scroll Views](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ScrollViews.md) (with Full Keyboard Access a scroll view needs a control in or after it), [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html); the conditions: WCAG [4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value) and [1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships), and [2.4.7](https://www.w3.org/TR/WCAG22/#focus-visible). In Chromium VoiceOver's reading of a screen of text takes focus to the page's body. With focus put there by script and VoiceOver off, no key scrolls until the next Tab; with VoiceOver on that is expected, not measured (FL-827) |
| R2 (Android) | The part is a focus stop of its own, with an indicator that can be seen, also when a control is in it | [Android Compose: Scrolling Columns](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/ScrollingColumns.md) (2.1.1, 2.4.3, 2.4.7), and no other source: ACT 0ssw9k passes a part with a control in it, and iOS: Scroll Views asks for a control in or after the part and warns that one made focusable keeps focus from the controls in it. Not met: FL-820 |
| R3 | Sideways scrolling only for content that needs two dimensions, or for pieces that each fit 320 pixels | [iOS: Horizontal Scroll Views](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/HorizontalScrollViews.md) (1.4.10), [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) |
| R4 | What scrolls sideways can also be moved with single taps | iOS: Horizontal Scroll Views (2.5.1), [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) |
| R5 | A region that takes focus on the web has a role and a name | [MDN: overflow, accessibility](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow#accessibility). Does not arise in the examples: no region takes focus (FL-820) |

What a screen reader does with a scroll view has no requirement in the
sources; it is measured in section 7 and not claimed.

Flutter references for the mechanisms used:
[`ScrollView.primary`](https://api.flutter.dev/flutter/widgets/ScrollView/primary.html),
[`PrimaryScrollController`](https://api.flutter.dev/flutter/widgets/PrimaryScrollController-class.html),
[`ScrollAction`](https://api.flutter.dev/flutter/widgets/ScrollAction-class.html),
[`RawScrollbar`](https://api.flutter.dev/flutter/widgets/RawScrollbar-class.html),
[`FocusTraversalGroup`](https://api.flutter.dev/flutter/widgets/FocusTraversalGroup-class.html),
[`FocusTraversalPolicy.requestFocusCallback`](https://api.flutter.dev/flutter/widgets/FocusTraversalPolicy/requestFocusCallback.html).

## 5. Examples

The text is the terms of a made-up ferry: twelve short named parts on a
screen, six in a box.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A button opens a screen of text with a Done button under it. The scroll keys move the text with focus nowhere, on Back, or on Done | `SingleChildScrollView(primary: true)` | R1 |
| `good-cupertino` | Cupertino | The same screen in a `CupertinoPageScaffold` | The same | R1 |
| `good-controls-inside` | Widgets layer | A box 240 pixels high on a page, with a Save button at the end of each of its six parts. Tab goes from button to button, bringing each into view, and with focus on one the scroll keys move the box | Nothing but the buttons; a `FocusTraversalGroup` keeps Tab in order as the box scrolls (FL-422), and its policy's `requestFocusCallback` keeps what Tab reaches in view (FL-826) | R1 |
| `good-sideways-cards` | Widgets layer | Six cards, each a button 200 pixels wide, in a sideways row with a scrollbar that is always shown. Tab brings each card into view; one tap on the track moves the row by most of its width | `RawScrollbar(thumbVisibility: true, trackVisibility: true, interactive: true)` with colours of 3:1 or more; the same `requestFocusCallback` (FL-826) | R1, R3, R4 |

`primary: true` is said because the default differs: a vertical scroll
view with no controller is the route's primary one on Android and iOS and
not in a desktop browser (`ScrollView.primary`), where the keys then do
nothing until focus is inside it.

The screen examples open a screen of their own because a technique's page
in this app scrolls itself: a scroll view inside it cannot be the route's
primary one.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-text-box` | `good-controls-inside` without the buttons: Tab goes past the box and no key scrolls it | R1 | 2.1.1 |
| `bad-own-controller` | `good-material` with a `ScrollController` of its own in place of `primary: true`: the scroll keys do nothing | R1 | 2.1.1 |

Not built:

- **A box of text that takes focus.** No scroll widget can be told to.
  `SelectionArea`, a read-only `TextField` and `SelectableText` take focus
  and the keys move their text; what each lacks is in section 7 and
  FL-820. A `Focus` with a ring drawn by hand, or a border drawn from the
  `SelectionArea`'s `focusNode`, is a hand-built control, which this
  project does not present as a technique.
- **A bad sideways row.** A row of plain images that Tab passes is
  `bad-text-box` on the other axis; a row of text that ought to wrap is
  V06 `bad-scroll-row`.
- **"Scroll left" and "Scroll right" buttons**, as the iOS reference has.
  A tap on a `RawScrollbar`'s track pages on every platform, so the
  framework's own part does it.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark for each example and the screen it opens; no overflow at 200% text at 320 by 640. Semantics, at the start of each scroll view: its scroll action, no name and no focus (FL-820), with named buttons inside in the box and the row, and text with no control in `bad-text-box` and on the screens of text. R1: Page Down and Page Up (Android and iOS key maps) and Command with Down and Up (iOS) bring every part into view and go back, with focus nowhere, on Back and on Done; none does on `bad-own-controller`, where a drag does. Tab through `good-controls-inside`, each button in view; past `bad-text-box`, where a drag moves the box. Each card wholly in view at 320, and one tap on the track moves the row and back; the scrollbar's colours. After the wheel, and in the box after the scroll keys, Tab and Shift+Tab bring each control into view; which groups need the callback, that a control taller than the view shows its start, and, at 320 by 568 with 200% text, that focus is in the page's view as well as the box's (FL-826). The other three limitations, each written to fail when the framework changes: ten scroll widgets passed by Tab, with the text widgets that are not as the control, and a read-only `TextField` scrolled to its last line and back with its text in the semantics (FL-820), a sideways view and a box at its end keeping Page Down (FL-821), track taps on the three scrollbars on iOS and Android (FL-822). |
| L3, a screen of text | On the web and iOS: the first key moves the text, all of the last part comes into view, and the way back. That every part between them is shown is checked by L1, and on Android here too. |
| L3 web | The keys, Tab and taps of L1 with real keys in Chromium, reading the browser's own scroll offset, with the wheel as the control where no key moves anything; the box's element is an unnamed group with no `tabindex`; one click on the track at 390 and 768 pixels; at 320 pixels only the row of cards is wider than its view, and it is the only view that scrolls sideways. Tab and Shift+Tab after the scroll keys and after the wheel (FL-826). From the page's body, put there by script in two ways, no key moves the text of either good screen until the next Tab or Shift+Tab (FL-827). "All of it is in view" is a size as well as a place: the element is cut to its view, so a piece of it also ends inside. Both its width and its height are compared with a table of the controls' full sizes, inside every element that clips it and the viewport; one test holds the table to the pages at 320x420, 320x568, 768x640 and 1280x720, and one shows that pieces, and what is outside a view or the viewport, are rejected. "Scrolled away" is about the box or the row: it is at its end, itself all in the viewport, and the control is outside it. Space presses Done on both good screens; Enter does on `good-material` and not on `good-cupertino` (FL-002). |
| L3 Android | The keys, Tab and taps of L1 with a hardware keyboard made with `uinput`, reading where the parts are on the screen, with a swipe as the control; each part is a scroll view with a scroll action. Tab and Shift+Tab after Page Down and Page Up in the box, and after taps on the track in the row (FL-826). "In view" is by the rule under this table. |
| L3 iOS | The keys, Tab and taps of L1 with Command and the arrow keys, which is what XCUITest can deliver (section 7), reading the elements' frames, with a swipe as the control, "in view" by the same rule; Tab and Shift+Tab after the box was scrolled with them and the row with taps on its track (FL-826). On the screens of text the rounds are after no Tab, one and two: which button has focus after each is checked by L1 and not here, as XCUITest does not see focus and both buttons close the screen. |
| L4 TalkBack | The button that opens a screen, then the screen's name and Back as it opens; its first two parts and Done; the first part, its button and Continue in the boxes; a card and the line after the row. Whole utterances (STRICT). |
| L4 VoiceOver iOS | Each walk forward from the title or the heading to the line after the text: a stop with no speech, then every part in view when it opened, in order and whole, then what follows. That the walk leaves out parts out of view is asserted too, as FL-823's measurement, so that a change is noticed. |
| L4 VoiceOver web | Section 6.1. |

**What "in view" means in every layer.** All of a control is in view when
it is as wide and as high as its full size, to 1 or 2 pixels, inside every
scroll view round it and the screen. Android, iOS and the browser give a
control that an edge cuts the rectangle of what is left of it, so its place
alone proves nothing: its full size comes from a table measured where the
control was clear of every edge (Android at 411 and 320 dp wide, iOS at 402
points, the web at four windows), and a control larger than its entry fails
too. In the widget tests the rectangle is never cut, and its place is the
proof.

One control has a rectangle larger than what is drawn. A Save button is
drawn 40 dp high in a touch target of 48 (Material's `TextButton` and
`MaterialTapTargetSize.padded`), with 4 dp of empty room above it and below.
`focusInView` brings what has focus into view, which is the drawn button
with its ring, flush with the edge of the box, so up to 4 dp of the empty
room can stay out: 44 of the 48 were left on both phones. That is what the
phone tests accept, past the upper or the lower edge of the box alone, and
half a dp more for rounding; they also check that an uncut Save button is 48
high. On the web the button is 32 high with no room round it.

A control is "scrolled away" when it has no piece in its scroll view,
and that view is there and all on the screen: a control that is not found
proves nothing by itself. "Every part comes into view" adds up the pieces
seen at each stop, so a part cut at one stop has to go on at the next. Each
layer runs these checks on rectangles with known answers as well: cut from
each side, past each edge, off the screen, and whole.

The defects are the keyboard's, so a screen reader reads the bad examples
as it does the good ones; their transcripts are there to show that, and
are compared whole like the others.

### 6.1 Web VoiceOver rows: required and allowed

Each row is one action: VoiceOver's activation (`opened`), or one VO-Right
from the row before. Its speech is compared whole with `EXPECTED`
(`web_tests/vo/i14_vo_walks.js`) after VoiceOver's hints are taken out,
and after it two readings of the page, one browser call each, are compared
with `STATE`: what has DOM focus (a control by its name, or "body",
"flutter-view" or "a scroller"), and whether the part VoiceOver came to
is in sight: `inView: yes` means at least 16 pixels of its height and 40
of its width inside the view that scrolls, everything round it that clips,
and the browser's viewport. That does not say that the move brought it
there. Only `fern`, `hazel` and `save-luggage` start with less in view;
`elm` starts with 64 of its 200 pixels.

`web_tests/vo/listener.js` reads VoiceOver from the click that starts the
walk to its end, beside whatever the walk awaits. Each command waits for
VoiceOver's hint on what the one before made it say, or for a limit
(`web_tests/vo/speech_end.js`), and the walk ends after the same wait. A row lasts from its
command until 3 seconds after it ended (6 for `opened`), and a closing
read; what comes after that, up to the next row's command, is late, and is
wrong if it is page speech. Every phrase is judged as it is heard, a wrong
one is final, and speech that is missing is judged when the row has
closed. Silence is wrong once the wait after the row is over, but for two
cases, which are incomplete: a hint came in that wait, or the last phrase
before the command was a hint that the row's stop gives too, so that its
own hint is no new phrase and its words can have fallen between two reads.
A row whose command failed never closes, so it is incomplete
and not silent.

| Example | Row | Required (whole), both browsers | Allowed besides |
| --- | --- | --- | --- |
| `good-material`, `good-cupertino`, `bad-own-controller` | `opened` | Phrases with nothing in them but Back, its role and the words for unnamed groups round it, the last naming Back | Help for a button, a "button, group" or a group; before it, that of the button that opens the screen |
| the same | `title` | "heading level 1 Ferry terms" | Help for a heading level 1; before it, a button's or a group's |
| the same | `booking`, `boarding` | the part's name and text in one phrase ("Booking Book at least one hour before the boat leaves, …"). Focus: on Back in WebKit, on the page's body in Chromium, because VoiceOver's move to the text takes it there (FL-827) | Help for selectable text; before it, that of the row before |
| `good-controls-inside` | from Save Booking: `boarding`, `save-boarding`, `luggage`, `save-luggage` | each part, then "Save Boarding button" and "Save Luggage button" | On a button, help for a button, a "button, group" or a group; on a part, for selectable text; before either, that of the row before |
| `good-sideways-cards` | from Alder: `birch` … `hazel`, `chosen` | "Birch button" and so on, "Chosen boat: none" | The same: a card is a button, the last row is text |
| `bad-text-box` | from Back: `title`, `kind`, `defect`, `example`, `booking`, `boarding` | "heading level 1 Scrolling box of text alone", the page's own lines, "heading level 2 Example", then each part. Focus on `booking` and `boarding`: as in the screens of text | Help for the heading's own level, or for selectable text; before it, that of the row before |

VoiceOver's help is where the cursor is ("You are currently on a button"),
with or without "inside of web content", and how to act ("To click this
button, press Control-Option-Space"). It is left out of the row's speech,
and help of either kind for a role that the table does not allow there,
after the row's own speech, in its time or late, is wrong: "Fern button"
and then "You are currently on a slider". "To exit this web area", "To exit this group"
and "To interact with items in this group" name what is round the stop and
are allowed on every row. The help of the row before counts only in
phrases of its own before the row's own speech. A row where only help or a
notification was heard, in its time or late, whatever role the help names,
is incomplete and never right; one where nothing was heard is wrong, but
for the second case above.

Focus on the page's body is expected in those rows, of those four examples,
in Chromium, and there nothing else is right, Back neither. Everywhere else
it is wrong. Focus was off Back in all 16 attempts of the two recordings.
The second read the body on both rows of each example; the first could name
it on `boarding` alone.

`luggage` is the one row that goes to text that starts out of view and
takes no focus. Its speech is expected because S08 `bad-lazy-list` read
such text (Orders 7 to 13) in Chromium and WebKit
(`docs/evidence/S08/voiceover-web.md`). How far the box scrolls varied
between S08's recordings (FL-011): it is not claimed, and the part's place
is not judged.

What `opened` must show is that the cursor is on the new screen's Back.
Chromium has read that stop in many forms: "Back button group"; "group",
"Back button"; "empty group", "Back Back", "Back"; "Back and 2 more items
group", "Back button, group"; "Back button, group group". "group" before
"Back button" was heard in WebKit too, in four of the seven openings of the
two recordings, one of four and three of three; the other three were "Back
button" alone, and no other form was heard there. So the row is judged
by its words, in both browsers. All 30 Chromium openings committed for S06 and F05
are right by it (`docs/evidence/S06/voiceover-web.md`,
`docs/evidence/F05/voiceover-web.md`, the three
`docs/evidence/probes/s06/voiceover-web-*.md.txt` and
`docs/evidence/probes/f05/voiceover-web-opening.md`), and any other word,
as the name of the button that opened the screen, is wrong. No "group" is
allowed on any other row. A macOS notification alone is left out; read
together with page speech, during the row or late, it makes a row that is
not wrong incomplete, to record again. Words said again after VoiceOver's
last phrase was empty are new speech. Every command is sent with Guidepup's
own capture off. `tool/test_voiceover_web_i14.py` runs this walk with a wrong
phrase at every moment of it, and with every await slow and failing.

The phrases in the table were predictions from the web tree and from what
other techniques recorded. Both recordings of I14 heard every one of them,
in both browsers. The first
([kept](../evidence/probes/i14/web-voiceover-first-recording.md)) failed on
where focus was and on WebKit's "group"; the second
([transcript](../evidence/I14/voiceover-web.md)) passed with no attempt
repeated.

## 7. What the build found (Flutter 3.47.5)

The probe, its fixtures and its raw output are in
[`docs/evidence/probes/i14/`](../evidence/probes/i14/README.md).

**The keys.** What a scroll key moves, by where focus is:

| Focus | Web (Chromium) | Android | iOS (Command with Down) |
| --- | --- | --- | --- |
| Nowhere, or on Back; the text in a plain scroll view | nothing | the text | the text |
| The same; `primary: true` | the text | the text | the text |
| The same; a controller of its own | nothing | nothing | nothing |
| A control in a box | the box | the box | the box |
| A control in a sideways row, a key for up or down | nothing with Flutter's keys | nothing | nothing |
| Beside a box of text | the page, never the box | the page, never the box | the page, never the box |

- **Which keys.** Android: Page Down and Page Up, and Control with an arrow
  key; Home and End arrived and moved nothing. The web: Page Down, Page Up
  and the arrow keys alone, and Space while no control has focus (on a
  button it presses). In Chromium Home and End are not Flutter's keys: the
  browser handles them and moves the nearest view round the focused
  control that scrolls up and down, so from a sideways row the page moves;
  with focus outside the view, as on Back in `good-material`, they move
  nothing (`web1.txt`). iOS: Command with an arrow key. XCUITest's Page
  Down never reached the app on iOS, so the widget tests, with iOS's key
  map, are the only check of it there.
- **`good-material` needs `primary: true` for the web only.** A vertical
  scroll view is primary by default on Android and iOS.
- **A native Android `ScrollView`** with text alone took focus on Tab and
  scrolled with the keys, on the same emulator: FL-820 is Flutter's gap
  there and not Android's.
- **Widgets that are not scroll views, on the phones** (FL-820). The arrow
  keys brought every line of a read-only `TextField` into view and back,
  its focus shows, and TalkBack and VoiceOver read its label and all of its
  text in one stop. `SelectableText` and a read-only `CupertinoTextField`
  did the same with nothing to show their focus.
- **The same on the web** (Chromium and WebKit). `SelectionArea`, a
  read-only `TextField` and `SelectableText` with a `focusNode` take focus,
  and Page Down and Page Up brought every line into view and back; Tab passed the same text in a scroll view. In
  the page at rest, with nothing focused, only the `SelectionArea`'s text
  was there. Only the `TextField` showed that it had focus.
  `SelectionArea` and a hand-built `Focus` came after the button that
  follows the box, on every platform, and threw the box to its end.
- **Tab in and out of a box.** With no `FocusTraversalGroup`, Tab went from
  the box's first button to the button after the box and back into the box,
  over and over, on all three platforms (FL-422). `good-controls-inside`
  has the group.
- **Tab after scrolling** (FL-826). With the default policy Tab from Save
  Booking, with the box scrolled to its end, gave focus to three buttons in
  turn that were above the view, in Chromium and WebKit, after Page Down
  and after the wheel; Shift+Tab from the other end did the same, and so
  did the cards after the wheel (`web7.txt`). The examples had this fault until the Android test at
  320 by 640 found it.
- **V06 `good-scrolling-table`** without buttons, as merged in wave 5: no
  key moved it on Android at 320 by 640, nor in WebKit at 360 by 740;
  Chromium stopped on it by itself because it ended the page (FL-820). On
  an iPhone 17 it fitted.
- **The app's own pages** set no `primary: true` when they were probed, so
  in a desktop browser Page Down did nothing until focus was inside the
  page. They set it now, but for the page round an example, which keeps
  Flutter's default. On the web `primary: true` takes the arrow keys from a
  control that has the browser's focus and none of Flutter's, such as a
  `CupertinoSlider` ([FL-890](../flutter-limitations.md#fl-890)); Back and
  Done are not such controls.
- **The scrollbar.** One tap on a `RawScrollbar`'s track pages the row on
  all three platforms. On iOS a `Scrollbar` and a `CupertinoScrollbar` do
  not (FL-822).
- **VoiceOver on iOS**, moved forward through XCTest, reads what is in view
  and goes past the rest; a UIKit view was read to its end (FL-823). Before
  the first part there is a stop with no speech, the scroll view itself,
  which C07 records as [FL-855](../flutter-limitations.md#fl-855). V14 had
  seen the first half of this and handed it here.
- **Focus after VoiceOver has read the text, in Chromium** (FL-827). It is
  on the page's body on both parts the walk goes to. With focus put there by
  script and VoiceOver off, Down, Page Down, Space and End moved nothing on
  `good-material` and `good-cupertino`; after one Tab or Shift+Tab, Page
  Down went to the end (`focus_off_back.txt`). The keys were not pressed
  with VoiceOver on. From Back, `flutter-view`
  and the scroll view's own element Page Down went to the end.
- **A card cut by the edge on the web** has text that hangs out of its
  element and takes clicks meant for the scrollbar (FL-825). The cards have
  one-word names and room under them, and the web tests check both.
- **Full Keyboard Access on iOS** was not turned on (FL-824).
- **TalkBack** (probe, `android-talkback.md`). Its "next" command, sent
  with its keyboard shortcut, went through every part of a screen of text,
  of a box, and of a sideways row, and scrolled each as it went, as it did
  through native views on the same emulator. No difference to record.

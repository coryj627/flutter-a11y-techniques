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
| Limitation | Limitation | Limitation |

- **All three.** A part that scrolls should be a keyboard stop of its own
  (R2), and must be one when it holds text and nothing else (R1). No
  Flutter scroll view takes focus and none has a parameter for it
  ([FL-820](../flutter-limitations.md#fl-820)), so a box of text alone on
  a page cannot be scrolled with a keyboard. The good examples stay
  within what works: a screen of text, and a box with controls in it.
- **All three.** A scroll key goes to the nearest scroll view round the
  focused control and no further
  ([FL-821](../flutter-limitations.md#fl-821)): with focus on a card of a
  sideways row, Page Down moves neither the row nor the page.
- **iOS.** Apple's Full Keyboard Access is not part of the claim: what the
  examples do there was not verified
  ([FL-824](../flutter-limitations.md#fl-824)). Tested with a hardware
  keyboard and Full Keyboard Access off.
  In the simulator VoiceOver's move forward, sent through XCTest, left out
  what was out of view ([FL-823](../flutter-limitations.md#fl-823)); a
  person's swipe on a device was not checked. It also made one stop with
  no speech before the first part (FL-855, recorded by C07).
  In `good-cupertino` the navigation bar's own Back is two buttons, and
  the one that takes the tap has no name
  ([FL-303](../flutter-limitations.md#fl-303)).
- **Web.** In `good-cupertino` Enter does not press Done, a
  `CupertinoButton`; Space does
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
  (proposed) maps it: an element that scrolls passes when it, or
  something inside it, takes keyboard focus. `bad-text-box` fails it: a
  box of text with nothing focusable. A box with controls in it passes.
  The Compose reference goes further and wants the region to be a stop of
  its own even with a control in it, citing 2.4.3; that is R2, recorded as
  a limitation and not claimed as a failure of a criterion.
- **`bad-own-controller`** fails 2.1.1 on a whole screen: the text cannot
  be scrolled from any stop.
- **1.4.10.** [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)
  allows a part of a page to scroll sideways when each piece in it fits
  320 pixels, as cards in a row do. `good-sideways-cards` is such a row:
  its cards are 200 wide and nothing else on the page scrolls sideways.
- **2.5.7.** The criterion excepts dragging "determined by the user agent
  and not modified by the author", and
  [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)
  gives the browser's own scrolling as the example. Flutter does its own
  scrolling, in code the author ships with the app, so this spec takes
  the exception not to cover it, as [V14](V14-focus-indicators.md) does
  for focus indicators. The iOS reference asks for the same thing, a
  single tap alternative, and cites 2.5.1 Pointer Gestures for it; a
  scroll view follows the finger and does not depend on the path, so
  2.5.7 is the closer fit. The claim is made for the sideways row only.
  Read as strictly, a page or a box that scrolls down by a swipe would
  need a tap alternative too; no source asks for one, and none is built.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The part that scrolls, or something in it, takes keyboard focus, and keys then bring all of it into view | [ACT 0ssw9k](https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/), [iOS: Scroll Views](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ScrollViews.md) (with Full Keyboard Access a scroll view needs a control in or after it), [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) |
| R2 | The part is a focus stop of its own, with an indicator that can be seen | [Android Compose: Scrolling Columns](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/ScrollingColumns.md) (2.1.1, 2.4.3, 2.4.7). Not met: FL-820 |
| R3 | Sideways scrolling only for content that needs two dimensions, or for pieces that each fit 320 pixels | [iOS: Horizontal Scroll Views](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/HorizontalScrollViews.md) (1.4.10), [Understanding 1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) |
| R4 | What scrolls sideways can also be moved with single taps | iOS: Horizontal Scroll Views (2.5.1), [Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) |
| R5 | A region that takes focus on the web has a role and a name | [MDN: overflow, accessibility](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow#accessibility). Does not arise: no region takes focus (FL-820) |

What a screen reader does with a scroll view has no requirement in the
sources; it is measured in section 7 and not claimed.

Flutter references for the mechanisms used:
[`ScrollView.primary`](https://api.flutter.dev/flutter/widgets/ScrollView/primary.html),
[`PrimaryScrollController`](https://api.flutter.dev/flutter/widgets/PrimaryScrollController-class.html),
[`ScrollAction`](https://api.flutter.dev/flutter/widgets/ScrollAction-class.html),
[`RawScrollbar`](https://api.flutter.dev/flutter/widgets/RawScrollbar-class.html),
[`FocusTraversalGroup`](https://api.flutter.dev/flutter/widgets/FocusTraversalGroup-class.html).

## 5. Examples

The text is the terms of a made-up ferry: twelve short named parts on a
screen, six in a box.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A button opens a screen of text with a Done button under it. The scroll keys move the text with focus nowhere, on Back, or on Done | `SingleChildScrollView(primary: true)` | R1 |
| `good-cupertino` | Cupertino | The same screen in a `CupertinoPageScaffold` | The same | R1 |
| `good-controls-inside` | Widgets layer | A box 240 pixels high on a page, with a Save button at the end of each of its six parts. Tab goes from button to button, bringing each into view, and with focus on one the scroll keys move the box | Nothing but the buttons; a `FocusTraversalGroup` keeps Tab in order as the box scrolls (FL-422) | R1 |
| `good-sideways-cards` | Widgets layer | Six cards, each a button 200 pixels wide, in a sideways row with a scrollbar that is always shown. Tab brings each card into view; one tap on the track moves the row by most of its width | `RawScrollbar(thumbVisibility: true, trackVisibility: true, interactive: true)` with colours of 3:1 or more | R1, R3, R4 |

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
  `SelectionArea` round the text and a `Focus` with a ring drawn by hand
  both make a stop, and both fell short in the probe (section 7), and the
  second is a hand-built control, which this project does not present as
  a technique. FL-820 has the detail.
- **A bad sideways row.** A row of plain images that Tab passes is
  `bad-text-box` on the other axis; a row of text that ought to wrap is
  V06 `bad-scroll-row`.
- **"Scroll left" and "Scroll right" buttons**, as the iOS reference has.
  A tap on a `RawScrollbar`'s track pages on every platform, so the
  framework's own part does it.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark for each example and the screen it opens; no overflow at 200% text at 320 by 640. R1: Page Down and Page Up (Android and iOS key maps) and Command with Down and Up (iOS) bring every part into view and go back, with focus nowhere, on Back and on Done; none does on `bad-own-controller`, where a drag does. Tab through `good-controls-inside`, each button in view; past `bad-text-box`, where a drag moves the box. Each card wholly in view at 320, and one tap on the track moves the row and back; the scrollbar's colours. The three limitations, each written to fail when the framework changes: six scroll widgets passed by Tab (FL-820), a sideways view and a box at its end keeping Page Down (FL-821), track taps on the three scrollbars on iOS and Android (FL-822). |
| L3 web | The same with real keys in Chromium, reading the browser's own scroll offset, with the wheel as the control where no key moves anything; the box's element is an unnamed group with no `tabindex`; one click on the track at 390 and 768 pixels; at 320 pixels only the row of cards is wider than its view. Space presses Done on both good screens; Enter does on `good-material` and not on `good-cupertino` (FL-002). |
| L3 Android | The same with a hardware keyboard made with `uinput`, reading where the parts are on the screen, with a swipe as the control; each part is a scroll view with a scroll action. |
| L3 iOS | The same with Command and the arrow keys, which is what XCUITest can deliver (section 7), reading the elements' frames, with a swipe as the control. |
| L4 TalkBack | The button that opens a screen, then the screen's name and Back as it opens; its first two parts and Done; the first part, its button and Continue in the boxes; a card and the line after the row. Whole utterances (STRICT). |
| L4 VoiceOver iOS | Each walk forward from the title or the heading to the line after the text: a stop with no speech, then every part in view when it opened, in order and whole, then what follows. That the walk leaves out parts out of view is asserted too, as FL-823's measurement, so that a change is noticed. |
| L4 VoiceOver web | Section 6.1. |

The defects are the keyboard's, so a screen reader reads the bad examples
as it does the good ones; their transcripts are there to show that, and
are compared whole like the others.

### 6.1 Web VoiceOver rows: required and allowed

Each row is one action: VoiceOver's activation (`opened`), or one VO-Right
from the row before. Its speech is compared whole with `EXPECTED`
(`web_tests/vo/i14_vo_walks.js`) after VoiceOver's hints are taken out,
and after it two readings of the page, one browser call each, are compared
with `STATE`: what has DOM focus, and whether the part VoiceOver came to
is in the view that scrolls. The walk is F05's: every phrase is judged as
it is heard, a wrong one is final, and speech that is missing is judged
when the row's capture ends.

| Example | Row | Required (whole), both browsers | Allowed besides |
| --- | --- | --- | --- |
| `good-material`, `good-cupertino`, `bad-own-controller` | `opened` | "Back button"; in Chromium also "Back button group", or "group" then "Back button"; in Chromium for `good-cupertino` also "Back button, group" | Hints: where the cursor is, with or without "inside of web content", and how to act |
| the same | `title` | "heading level 1 Ferry terms" | the same |
| the same | `booking`, `boarding` | the part's name and text in one phrase ("Booking Book at least one hour before the boat leaves, …") | the same |
| `good-controls-inside` | from Save Booking: `boarding`, `save-boarding`, `luggage`, `save-luggage` | each part, then "Save Boarding button" and "Save Luggage button" | the same |
| `good-sideways-cards` | from Alder: `birch` … `hazel`, `chosen` | "Birch button" and so on, "Chosen boat: none" | the same |
| `bad-text-box` | from Back: `title`, `kind`, `defect`, `example`, `booking`, `boarding` | "heading level 1 Scrolling box of text alone", the page's own lines, "heading level 2 Example", then each part | the same |

No row goes to text that starts out of view: how far VoiceOver's moves
scroll a view on the web varied between recordings in S08 (FL-011), and
nothing here claims it. `luggage` comes after a button whose focus scrolled
the box, and whether it is in view is not judged.

The forms of `opened` are those Chromium recordings of S06 and F05 hold for
the first stop of a screen that opens; "Back button, group" was heard for
Cupertino's Back alone (FL-303). No other form of "group", and no "end of
group", is allowed on any row. A macOS notification alone is left out; read
together with page speech it makes the row incomplete, to record again.
A row where only a hint was heard is incomplete too, and never right. Every
command is sent with Guidepup's own capture off, and the walk's reads start
with the command and not after it, so that nothing said while it runs is
missed; and a row that was wrong when its capture
ended stays wrong whatever is said after it.

The phrases in the table are predictions from the web tree and from what
other techniques recorded. No web VoiceOver recording of I14 exists yet.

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
| A control in a sideways row, a key for up or down | nothing | nothing | nothing |
| Beside a box of text | the page, never the box | the page, never the box | the page, never the box |

- **Which keys.** Android: Page Down and Page Up, and Control with an arrow
  key; Home and End arrived and moved nothing. The web: Page Down, Page Up
  and the arrow keys alone. iOS: Command with an arrow key. XCUITest's Page
  Down never reached the app on iOS, so the widget tests, with iOS's key
  map, are the only check of it there.
- **`good-material` needs `primary: true` for the web only.** A vertical
  scroll view is primary by default on Android and iOS.
- **A native Android `ScrollView`** with text alone took focus on Tab and
  scrolled with the keys, on the same emulator: FL-820 is Flutter's gap
  there and not Android's.
- **`SelectionArea` and a hand-built `Focus`** made the box a stop, on
  every platform after the button that follows the box, and threw the box
  to its end (FL-820).
- **Tab in and out of a box.** With no `FocusTraversalGroup`, Tab went from
  the box's first button to the button after the box and back into the box,
  over and over, on all three platforms (FL-422). `good-controls-inside`
  has the group.
- **V06 `good-scrolling-table`**, before it got its "Scroll left" and
  "Scroll right" buttons, at 320 by 640: no key moved it on Android, nor in
  WebKit; Chromium stopped on it by itself because it ended the page
  (FL-820). On an iPhone 17 it fitted.
- **The app's own pages** set no `primary: true` when they were probed, so
  in a desktop browser Page Down did nothing until focus was inside the
  page.
- **The scrollbar.** One tap on a `RawScrollbar`'s track pages the row on
  all three platforms. On iOS a `Scrollbar` and a `CupertinoScrollbar` do
  not (FL-822).
- **VoiceOver on iOS**, moved forward through XCTest, reads what is in view
  and goes past the rest; a UIKit view was read to its end (FL-823). Before
  the first part there is a stop with no speech, the scroll view itself,
  which C07 records as FL-855. V14
  had seen the first half of this and handed it here.
- **A card cut by the edge on the web** has text that hangs out of its
  element and takes clicks meant for the scrollbar (FL-825). The cards have
  one-word names and room under them, and the web tests check both.
- **Full Keyboard Access on iOS** was not turned on (FL-824).
- **2.5.7 read strictly** would ask for a tap alternative for the vertical
  views too. Flutter draws and handles its own scrolling, so the browser's
  or system's own scrolling does not cover it. This technique claims the
  sideways row only.
- **TalkBack** (probe, `android-talkback.md`). Its "next" command, sent
  with its keyboard shortcut, went through every part of a screen of text,
  of a box, and of a sideways row, and scrolled each as it went, as it did
  through native views on the same emulator. No difference to record.

# Spec: I16 Breadcrumb

Status: Draft 1 (2026-12-24), written with the build. Wave 8. Flutter
pin: 3.47.5. VoiceOver on the web was recorded on 2026-12-25, in Chromium
only, and passed (section 6.1).

A breadcrumb trail shows the way down to the current page and is a short way
up. This technique is about the trail as a whole: what says that it is one,
its order, and which page is the current one.

Related techniques own the parts: a link by itself is
[C03](C03-stand-alone-link.md); a list is [S08](S08-list-semantics.md);
separators read aloud are [S12](S12-hiding-content.md); the page's
title is [S06](S06-screen-titles.md); the app's main destinations are
[I15](I15-navigation-structure.md), whose widgets give no links either
([FL-831](../flutter-limitations.md#fl-831)); the other landmarks are [S07](S07-landmarks-regions.md).

## 1. Rule

A breadcrumb trail is a landmark with a name. It holds a list: the pages
above the current one, from the top down, each of which opens its page, and
the current page last. The current page is not one more page to go to. The
signs between the names are not read.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Limitation | Limitation |

- **Web.** The crumbs have to be links (R3). No Flutter widget makes a link
  ([FL-221](../flutter-limitations.md#fl-221)), and there is no breadcrumb
  widget ([FL-840](../flutter-limitations.md#fl-840)), so the crumbs are
  buttons. A link can be made by hand with `Semantics(link: true, linkUrl:)`,
  as C03 does (section 4.1). [C03](C03-stand-alone-link.md) applies on the web
  because its good links are kept as flagged custom solutions
  ([the register](../custom-solutions.md#c03-stand-alone-link)), and I16 has
  no custom example, so here the shortfall of Flutter's own widgets is a
  limitation. The status rests on this one requirement. It is heard:
  VoiceOver says "Home button 1 of 3" and "Garden button 2 of 3", and "link"
  nowhere ([the recording](../evidence/I16/voiceover-web.md)). The rest works:
  it says "Breadcrumb navigation", "list 3 items", "Watering cans 3 of 3" for
  the current page, "end of list" and "end of Breadcrumb navigation", in that
  order, and the Tab key works. All of this was measured in Chromium only.
  `good-cupertino` also meets a limitation of its buttons: Enter does nothing
  ([FL-002](../flutter-limitations.md#fl-002)).
- **Android.** Every requirement counted there is met (section 4). TalkBack
  reads the name "Breadcrumb", "In list", each crumb as a button and the
  current page as text, in order. The good examples also meet three smaller
  limitations: nothing says that the trail is a landmark
  ([FL-019](../flutter-limitations.md#fl-019)), its name is a stop of its own
  before the crumbs ([FL-320](../flutter-limitations.md#fl-320)), and the list
  has no size ([FL-311](../flutter-limitations.md#fl-311)).
- **iOS.** The trail's name is not heard on its first crumb (R7). Flutter has
  no group that VoiceOver names: "Breadcrumb" is a stop of its own, and then
  comes "Home Button" ([FL-320](../flutter-limitations.md#fl-320)). There is
  no workaround. The status rests on this one requirement. Each crumb is read
  as a button and the current page as text, in order. The good examples also
  meet two smaller limitations: nothing says that the trail is a landmark
  ([FL-019](../flutter-limitations.md#fl-019)) or that the crumbs are a list
  ([FL-310](../flutter-limitations.md#fl-310)).

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example: the two examples called good are right on Android, and on iOS and
the web they meet every requirement but those marked "no" in section 4.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | The row of names with chevrons between them, under the title, shows that they are a trail. That has to be in the tree or in text |
| [2.4.8 Location](https://www.w3.org/TR/WCAG22/#location) (AAA) | The user can find out where they are in a set of pages. A breadcrumb trail is a sufficient technique, [G65](https://www.w3.org/WAI/WCAG22/Techniques/general/G65) |

G65's test also asks that the crumbs above the current page are links. These
are buttons, so the examples do not pass that test on any platform, and 2.4.8
is not claimed through it. WCAG techniques are not required.

No failure of 2.4.8 is claimed for any example: a trail is one way of
several, and both bad examples still show the way.

A crumb that is a button fails nothing. WCAG technique
[ARIA11](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11) speaks of
"navigational elements (usually links)", and a button that opens a page has
a name and a role. What is not met is the pattern.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The trail is in a navigation landmark with a label | [APG: Breadcrumb](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/); [G65](https://www.w3.org/WAI/WCAG22/Techniques/general/G65), example 1; [MDN: nav](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav) |
| R2 | The crumbs are a list, in order from the top down | [APG: Breadcrumb example](https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/examples/breadcrumb/); G65; [MDN: ol](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/ol) |
| R3 | The pages above are links: the trail "consists of a list of links to the parent pages of the current page in hierarchical order" | APG: Breadcrumb; G65; [MDN: breadcrumb recipe](https://developer.mozilla.org/en-US/docs/Web/CSS/How_to/Layout_cookbook/Breadcrumb_navigation) |
| R4 | The current page is last and can be told from the pages above: a link to it has `aria-current="page"`. "If the element representing the current page is not a link, aria-current is optional" | APG: Breadcrumb; G65; [ARIA26](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA26); [MDN: aria-current](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current) |
| R5 | Each page above is reached and opened with the keyboard. The APG adds no keys of its own ("Not applicable") | 2.1.1; APG: Breadcrumb |
| R6 | The separators are not read | 1.1.1, as [S12](S12-hiding-content.md) reads it for decoration; APG: Breadcrumb example |
| R7 | The screen reader says the trail's name when focus first comes to a crumb | [iOS SwiftUI: Grouping Controls](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/GroupingControls.md), for the name of any group of related controls |

The Android and iOS reference repositories of this project have no
breadcrumb page. Every source above but R7's is a web document, but the parts
are not all asked by the web alone:

- **Counted on every platform**, because WCAG asks for them of any content:
  that the trail can be known for what it is (the name in R1; 1.3.1), the
  order (R2; 1.3.1), the keyboard (R5; 2.1.1), and that separators are not
  read (R6; 1.1.1).
- **Met on every platform**, so that no status depends on whether it is
  counted: that the current page is last and is no control (R4). It comes
  from the APG and G65.
- **Counted on iOS**, because an iOS document asks for it: the name on entry
  (R7).
- **Not counted on Android and iOS**, because for a breadcrumb trail only a
  web document asks for them: the landmark role (R1), the list (R2) and links
  (R3). They are recorded here and give no limitation status there. F17 set
  this (its section 2) and [C07](C07-tabs.md) follows it (its section 2).

The list is the closest of the three. The Android reference repositories ask
that content shown as a list be one, with its size
([S08](S08-list-semantics.md), R2 and R3), and S08 is a limitation on both
platforms for it. A trail is not shown as a list: it is a path, one line with
arrows. That it should be a list as well comes from the APG and G65 alone.
UIKit does have a landmark container type, which Flutter does not set
([FL-019](../flutter-limitations.md#fl-019)); no source of this project asks
for it.

**The name on entry (R7).** The iOS page names no kind of control, and the
crumbs are related controls in a named group.
[S09](S09-content-grouping.md) has the same requirement (its R4) for the same
construct and is a limitation on iOS for it, and [C07](C07-tabs.md) counts it
there too (its R5), among its reasons. On Android it is not counted here: the
page is an iOS document. S09 does count it on Android, from its own
measurement of a native group in TalkBack; C07 does not. On the web nothing asks for it. Other merged
techniques have a named group of controls and do not count this on iOS, among
them [F07](F07-checkbox.md), [F08](F08-radio-group.md), [F09](F09-switch.md),
[F14](F14-multi-selection-list.md), [F17](F17-segmented-control.md),
[F18](F18-rating-control.md) (`good-radio`) and [C16](C16-toolbar.md). F17's
own R1 asks for it, from an iOS page. Whether F07 and F09 should has been open
for the owner since wave 3; the others are not in that question. F07, F08,
F14, F17 and C16 are limitations on iOS already, for other reasons; F09 and
F18 are "applies" there.

Met by the good examples:

| | Web | Android | iOS |
| --- | --- | --- | --- |
| R1 the name | yes | yes, a stop of its own ([FL-320](../flutter-limitations.md#fl-320)) | the same |
| R1 the landmark | yes | not counted: no ([FL-019](../flutter-limitations.md#fl-019)) | not counted: no |
| R2 the order | yes | yes | yes |
| R2 the list | yes | not counted: yes, with no size ([FL-311](../flutter-limitations.md#fl-311)) | not counted: no ([FL-310](../flutter-limitations.md#fl-310)) |
| R3 links | **no**: buttons ([FL-221](../flutter-limitations.md#fl-221)) | not counted: buttons | not counted: buttons |
| R4 the current page | yes: last, text, no control | yes | yes |
| R5 keyboard | `good-material` yes; `good-cupertino` with Space, not Enter ([FL-002](../flutter-limitations.md#fl-002)) | yes | yes |
| R6 separators | yes | yes | yes |
| R7 the name on entry | not counted | not counted: no | **no**: a stop of its own, and the first crumb is read without it ([FL-320](../flutter-limitations.md#fl-320)) |

**R4 and `aria-current`.** The current page is text, so nothing more is
required, and the examples give nothing more. MDN's page on `nav` has the same
form. G65's first example and MDN's recipe do set `aria-current="page"` on a
current page that is plain text. The APG makes it optional there, G65's test
does not ask for it, and Flutter has no way to give "page". The nearest
property of `Semantics` is `selected`, and on the web it is
`aria-current="true"`, not `"page"`
([FL-201](../flutter-limitations.md#fl-201)).

### 4.1 What in the SDK could make a crumb a link on the web

Flutter 3.47.5. "Tried" is a run in Chromium in I16's probe: p10 to p16
([web.txt](../evidence/probes/i16/web.txt)) and q01 to q12
([web-links.txt](../evidence/probes/i16/web-links.txt)). Each control was
clicked, clicked with no pointer events, pressed with Enter and with Space,
and, for q01 to q12, clicked with Command held. "Does nothing" of a handler
means that it opens no page: on the web the browser follows the address, and
an app would open the page itself elsewhere.

How the list was made: the SDK's source was searched for a class with "Link"
or "Breadcrumb" in its name, and for every place that sets the link flag.
Material, Cupertino and the widgets layer have no such widget for a hyperlink
(`LayerLink` is for overlays, `PlatformViewLink` embeds a platform view). The
flag is set by `Semantics(link:)` and its sliver form `SliverSemantics(link:)`,
by `CustomPaint`'s semantics, and by a `TextSpan` with a recognizer, and
nowhere else.

| Candidate | Tried | Result |
| --- | --- | --- |
| `TextButton` | p10 | A button |
| `TextButton(isSemanticButton: null)` | p11 | A button: the engine gives the role ([FL-006](../flutter-limitations.md#fl-006)) |
| `Semantics(link: true, linkUrl:)` merged with a `TextButton` that opens the page | p12, p15 | One `<a href>`. A click ends where it began, a DOM click keeps the old address, Enter and Space are the app's |
| The same, not merged | p14 | A button inside the link; opens the same |
| `Semantics(link: true)` with no address, merged with a `TextButton` | p13 | An `<a>` with no `href` |
| `Semantics(link:, linkUrl:)` merged with a `TextButton` whose handler does nothing | q03 | One `<a href>`. A click follows it once; Enter does not follow it |
| The same round an `InkWell`, or a `ListTile` | q04, q05 | As q03 |
| C03's `MaterialLink`: q04 with key bindings | p16 | A link that works: a click and Enter each follow it once, Space does nothing |
| `Semantics(link:, linkUrl:)` round a `CupertinoButton` that opens the page | q02 | A click and Enter end where they began, as p12's click |
| **`Semantics(link:, linkUrl:)` round a `CupertinoButton` whose handler does nothing** | q01 | **A link that works, with no key bindings:** one `<a href>`; a click, a DOM click and Enter each follow it once, Command-click opens a tab, Space opens nothing |
| The same round a `CupertinoListTile`, a `GestureDetector`, a `FocusableActionDetector`, a `Focus`, or a `Text` alone | q06 to q10 | As q01. Whether keyboard focus shows on them was not looked at |
| `TextSpan` with a recognizer | q11 | An `<a>` with no `href`; Tab does not reach it ([FL-240](../flutter-limitations.md#fl-240)) |
| `Semantics(link: true)` round an `IconButton`, no address, not merged | q12 | A button |
| `ElevatedButton`, `FilledButton`, `OutlinedButton` | no | Not tried. They share `TextButton`'s base class (`ButtonStyleButton`, source read) |
| `CustomPaint` with a `semanticsBuilder` | no | Not tried. It draws; focus and keys would be built by hand |
| `HtmlElementView` with an `<a>` | no | Not tried. Ruled out by D31: it is for embedding content |
| `Link` of `url_launcher` | no | Not tried here. A plugin, ruled out by D30. C03 read its source: `Semantics(link:, linkUrl:)` and a platform view with an `<a>` over it ([FL-013](../flutter-limitations.md#fl-013)) |

**A whole trail of q01 crumbs** was tried in an app whose pages follow the
address (`MaterialApp.router`, the router lines of the same file). From the
deepest page, a click, a DOM click and Enter on "Home" each showed Home with
no page under it, and a click on "Garden" showed Garden with Home under it:
no second copy. The browser's Back returned to the deepest page. With
`Navigator` and named routes, as in the probe's other pages, the browser's
new address puts a new page on top.

Not covered for any of these: what a screen reader says, how keyboard focus
looks, Android and iOS, and the Widgetbook. (C03 has a `CupertinoButton` in a
link on the phones: "Button Link" in VoiceOver,
[FL-221](../flutter-limitations.md#fl-221).)

So no Flutter widget makes a link, and one can be made by hand with
documented parameters. The examples do not use q01, for the reason in
section 8; [C03](C03-stand-alone-link.md) shows links made by hand.

Flutter references for the mechanisms used:

- [`SemanticsRole`](https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html): `navigation`, `list`, `listItem`
- [`TextButton`](https://api.flutter.dev/flutter/material/TextButton-class.html), [`CupertinoButton`](https://api.flutter.dev/flutter/cupertino/CupertinoButton-class.html)
- [`Navigator.popUntil`](https://api.flutter.dev/flutter/widgets/Navigator/popUntil.html)

Comparison bar: a plain HTML trail, in the probe and in the web spec.

## 5. Examples

Each example is a button that opens a small shop at its deepest page,
Watering cans, with Garden and Home under it in the route history. Each page
has a title (a level 1 heading), its trail and a line of text. Home is the
top page and has no trail.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | Home and Garden as text buttons, Watering cans as text | `TextButton` and `Text` in a `Wrap`; `Semantics` with the navigation role and a label, the list role, and the list item role with `explicitChildNodes`; `Icons.chevron_right` with no label; a focus outline from the button's own `style` ([FL-430](../flutter-limitations.md#fl-430)) | R1, R2, R4, R5, R6; R3 on no platform (the crumbs are buttons); R7 not on Android or iOS (counted on iOS only) |
| `good-cupertino` | Cupertino | The same with Cupertino's button and icon | `CupertinoButton`, `CupertinoIcons.forward`; `focusColor` for a focus ring that shows ([FL-431](../flutter-limitations.md#fl-431)) | the same, Enter on the web left out |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-current-looks-only` | Only weight and colour tell the current page from the pages above it: it is one more button | R4 | none claimed |
| `bad-no-landmark` | Nothing says that the crumbs are a breadcrumb trail: no landmark and no name | R1 | 1.3.1, on every platform: on the web the landmark and its name are missing, on Android and iOS the name, which TalkBack and VoiceOver read in the good examples |

**`bad-current-looks-only`.** Bold type and another colour say "this is
where you are", and the tree has a button like the others. Whether that
fails 1.3.1 is not settled. The crumb is the last item of the list, and the
page's level 1 heading has the same name, so the current page can be found
out from the tree. VoiceOver in Chromium says "Watering cans button 3 of 3"
for it, and then how to click the button. In the good examples it says
"Watering cans 3 of 3", and then "You are currently on a selectable list
item." C03 argues its unsettled cases the same way. What it does
break is the pattern: the APG and G65 both want the current page marked where
it is a control. Pressing it does nothing, since it goes to the page it is
on.

**`bad-no-landmark`** keeps the list and everything else. A list of two
buttons and a word does not say what it is a list of: VoiceOver in Chromium
goes from the title to "list 3 items". The chevrons and the place under the
title do, to someone who sees them.

### Not built

- **Crumbs that are links.** The link role would be given by hand, which is
  a custom solution: the principal's decision of 2026-12-24. The probe found
  one that needs no key bindings (section 4.1, q01).
- **A widgets-layer example.** The widgets layer has no button; a crumb there
  would be built by hand. C03 has the hand-built link.
- **Separators that are read.** [S12](S12-hiding-content.md) and
  [S08](S08-list-semantics.md) have that defect.
- **A trail from the app's own pages.** The technique's own route is not
  there in the Widgetbook, so a crumb to it would empty the Widgetbook's
  navigator. The examples bring their own three pages, and work in both.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark on the example and all three pages; at 200% text at 320 by 640 no overflow, the trail on more lines and the same reading order. The trail's whole tree on each page, as Android and as iOS: landmark, name, list, items, buttons, text. What a screen reader comes to, in order. Each crumb, then Back, and the current page's crumb where it is a button, then Back: no second copy of a page. Tab, Enter, Space; the focus line, there with focus and not without. Right to left: the trail runs from the right, and its separators are turned round and have no label. The SDK alone: `isSemanticButton`, two landmarks. |
| L3 web | Each page in the order of Chromium's accessibility tree, whole: the scroll view's group, landmark and name, list, items, buttons, text; no separator, no link, no `aria-current`, and no other role, name or state: the helper leaves out only what is known to say nothing, which made-up trees with a dialog, a named plain element and an unknown role round the trail check. The tree is checked with the browser reporting a Mac and reporting Linux, where the route round each page is described by the page's title ([FL-304](../flutter-limitations.md#fl-304)). The landmark is no Tab stop. The current page is text in its item. Each crumb, then Back, as in L1. Tab and Shift+Tab, to the end of the page and out of it, Enter, Space; Enter does nothing in `good-cupertino` (written to fail when FL-002 is fixed). The trail at 280 pixels. A plain HTML trail read by the same helper. |
| L3 Android | Each page's nodes in the order of the tree, the trail's list (a `ListView`) included, and which can be clicked. Each crumb, then Back, as in L1. Tab the whole round, Enter and Space. |
| L3 iOS | The same but for the list, which iOS does not have ([FL-310](../flutter-limitations.md#fl-310)), with the keyboard shown by what opens. |
| L4 TalkBack | On the deepest page: title, the landmark's name, each crumb, the current page, the text. Whole utterances (STRICT); no "Double-tap to activate" on a current page that is text. |
| L4 VoiceOver iOS | The deepest page, every stop from the title to the end, whole. |
| L4 VoiceOver web (Chromium only) | The deepest page, every stop from the title to the page's line of text, whole: section 6.1. |

### 6.1 Web VoiceOver rows: required and allowed

**Recorded on 2026-12-25, in Chromium only, and passed:**
[the transcript](../evidence/I16/voiceover-web.md). All 34 rows of the four
examples were right at the first attempt.

A [first recording](../evidence/probes/i16/web-voiceover-first-recording.md)
of the same day failed. In both VoiceOver said the same at every row, hints
included. Every required phrase below was heard in all six walks of the first
one, and every other form that had been expected is gone. It failed for two
things:

- **A hint that was not allowed**, "You are currently on a selectable list
  item.", on the current page where it is text. It is now, there and nowhere
  else.
- **Three attempts that stopped before their first row.** Back's tooltip was
  open, Chromium then names the button "Back" twice, and the test waited for a
  button named exactly "Back" until its three minutes were up; the attempts
  that walked took 44 to 53 seconds, VoiceOver's start included. The pointer
  is now moved off Back before the start, and Back is looked for by a name
  that holds with the tooltip open, for ten seconds.

The web's status rests on the crumbs being buttons (section 2). The web spec
holds that in Chromium's tree, and this recording has it in speech.

Chromium only. The walk starts with DOM focus on Back and moves with
`voiceOver.next({ capture: false })` from stop to stop, one move a row, to the
page's line of text. VoiceOver is read from before the shop opens to the end
of the walk, whatever else the walk is doing (`web_tests/vo/listener.js`).
After the click that opens the shop, each command waits for VoiceOver's hint
on the stop before, or for a limit made from the length of what was said
(`web_tests/vo/speech_end.js`). A row closes three seconds after its move, and
then the page the shop shows is read. What is said later, up to the next move
or the walk's end, for which the walk waits in the same way, is still that
row's, shown as "[late]": it can make the row worse and never supplies what
the row missed. What is said before the first move is no row's.
Every phrase is compared whole with `EXPECTED` (`web_tests/vo/i16_vo_walks.js`)
as it comes, after VoiceOver's hints are taken out.

A hint after the row's own words is judged by four claims, each against what
that stop is in that example's own tree (`treeOf`, to which the web spec holds
Chromium's tree): the role it names, its place in the list, what it is inside
of, and what it says can be done. One that is not true of the row is wrong, so
"inside of a navigation" is wrong in `bad-no-landmark`. Every row may be inside
of the web content or the web area, and be told how to exit the web area. The
scroll view round the page's body is a group with no name in Chromium's tree:
every row but `title` may also be inside of a group, and be told how to exit it
or interact with it. Not judged: the keys a hint names; the sentence about the
"more content" menu, which makes none of the four claims; a hint before the
row's own words, which can be the row before's; and a phrase in which a
notification was read together with page speech, after which the row is
recorded again.

A row that heard only a hint or a notification is incomplete and is recorded
again, also where the hint came after the row had closed in silence. One that
heard nothing at all is wrong, with one exception: if the last phrase read
before its move is a hint that its own stop would give too, as Home's is for
Garden, the stop's words and the empty phrase after them can have fallen
between two reads, and its hint then looks like no change. Such a row is
incomplete, never right. The record of a silent row shows what was read last
before its move, as "[before]". The landmark's name is required on the way in
and on the way out.

Every role a hint may name is one that a recording has: those of I16's own
two recordings, and for a button "button, group" (S06) and "group" (C11).
"selectable text" on the current page is what VoiceOver says of any other text.
What a hint may say the stop is in, and what may be left or moved in, follows
from the tree. Of these, recordings hold "inside of web content", leaving the
web area or a group, interacting with a group, and moving in a list.

| Example | Row | Required (whole) | A hint after it may name |
| --- | --- | --- | --- |
| all | `title` | "heading level 1 Watering cans" | "heading level 1" |
| all but `bad-no-landmark` | `landmark` | "Breadcrumb navigation" | "navigation"; exiting it or interacting with it |
| all | `list` | "list 3 items" | "list"; exiting it, interacting with it or moving in it; the landmark, where there is one: exiting it, interacting with it, being inside of it |
| all | `home`, `garden` | "Home button 1 of 3", "Garden button 2 of 3" | "button", "button, group" or "group"; its own place; clicking it; the list, and the landmark where there is one: exiting it, interacting with it, being inside of it |
| all but `bad-current-looks-only` | `current` | "Watering cans 3 of 3" | "selectable list item" or "selectable text", never "group" (FL-315); its own place; the list, and the landmark where there is one: exiting it, interacting with it, being inside of it; moving in the list |
| `bad-current-looks-only` | `current` | "Watering cans button 3 of 3" | as `home` |
| all | `list-end` | "end of list" | as `list` |
| all but `bad-no-landmark` | `landmark-end` | "end of Breadcrumb navigation" | as `landmark` |
| all | `text` | "Three cans are in stock." | "selectable text" |

## 7. What the build found (Flutter 3.47.5)

The probe is in
[evidence/probes/i16](../evidence/probes/i16/README.md).

- **`explicitChildNodes` on every item.** Without it the current page's text
  is only the `aria-label` of an empty `listitem` (p02), the shape VoiceOver
  read as "empty group" in S08
  ([FL-315](../flutter-limitations.md#fl-315)). With it the text is an
  element inside the item (p01), and VoiceOver in Chromium says "Watering
  cans 3 of 3" and no "group". TalkBack and VoiceOver on iOS read both the
  same.
- **`isSemanticButton`** ([FL-221](../flutter-limitations.md#fl-221)).
  `TextButton` has a documented parameter that takes its button flag away.
  Alone it changes nothing on the web, which gives any node that can be
  tapped the button role (p11). With a link merged round it, it is one
  `<a href>` (p12), which a mouse click follows twice, ending where it began
  ([FL-013](../flutter-limitations.md#fl-013)). Other ways to a link are in
  section 4.1.
- **The name with no role** is a `group` on the web (p09); **the role with no
  name** is a landmark called nothing (p08). On Android and iOS the role adds
  nothing, and the name is one more stop, "Breadcrumb"
  ([FL-320](../flutter-limitations.md#fl-320)).
- **`selected` on the current page** (p03, p04) makes TalkBack say "selected. /
  Watering cans" and VoiceOver on iOS "selected Watering cans": no empty group
  and no extra stop, and a word for a choice, which this is not. It is left
  out. On the web only its attribute was read.
- **The list**, on the phones, is heard in TalkBack alone: "In list" on the
  first crumb and "Out of list" after the last (p01), and neither without it
  (p21). On the web VoiceOver says "list 3 items", each crumb's place in it
  and "end of list".
- **A second navigation landmark** must have a name as well: Flutter's debug
  check fails if one has none. A release build shows both (p22).
- **While Back's tooltip shows**, Back's name in Chromium is "Back" twice. It
  is the app bar's button, not part of the trail; the tests move the mouse
  away.

**Not done yet.** VoiceOver on the web in a browser other than Chromium. A
long trail that is shortened in the middle. How well keyboard focus shows on a
crumb (V14 has the measure).

## 8. Decisions

The principal's, 2026-12-24, unless marked:

- The crumbs are the framework's own buttons. No role is given to a control
  by hand.
- What only a web document asks for is not counted on Android and iOS
  (section 4). So Android is "applies".
- After the review: iOS is a limitation, for the name on entry (R7, FL-320),
  as S09 is. Android stays "applies" and the list stays not counted on both.
  The owner has confirmed all three statuses (2026-12-25): a limitation on
  iOS and on the web, applies on Android.
- `isSemanticButton` is a measurement for the log, and in no example.
- `aria-current="true"` where the APG has `"page"` is no unmet requirement,
  since the current page is not a link. FL-201 records it.
- `bad-no-landmark` loses the landmark and its name only. The list stays.
  (The brief called it `bad-no-structure`; the builder renamed it, since the
  list is structure.)
- The name stays on Android and iOS although it is an extra stop there
  (FL-320): it is the only thing there that says what the crumbs are.
- The builder's: the examples have their own three pages; the top page has no
  trail; the document's title is not set (S06).

## 9. Custom solutions

None. Every example is Flutter's own widgets through their documented
parameters, and documented roles on containers
([custom-solutions.md](../custom-solutions.md#i16-breadcrumb)).

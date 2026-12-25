# Spec: I16 Breadcrumb

Status: Draft 1 (2026-12-24), written with the build. Wave 8. Flutter
pin: 3.47.5. Android, iOS and all speech are not measured yet: what this
spec says of them is marked "expected".

A breadcrumb trail shows the way down to the current page and is a short way
up. This technique is about the trail as a whole: what says that it is one,
its order, and which page is the current one.

Related techniques own the parts: a link by itself is
[C03](C03-stand-alone-link.md); a list is [S08](S08-list-semantics.md);
separators read aloud are [S12](S12-hiding-content.md); the page's
title is [S06](S06-screen-titles.md); the app's main destinations are I15;
the other landmarks are S07.

I15 is built at the same time and is not on `main` yet. Its limitation entry
FL-831 is named here by number, without a link.

## 1. Rule

A breadcrumb trail is a landmark with a name. It holds a list: the pages
above the current one, from the top down, each of which opens its page, and
the current page last. The current page is not one more page to go to. The
signs between the names are not read.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation | Limitation |

- **Web.** The crumbs have to be links (R3). Flutter has no link widget
  ([FL-221](../flutter-limitations.md#fl-221)) and no breadcrumb widget
  ([FL-840](../flutter-limitations.md#fl-840)), so they are buttons. The
  status rests on this one requirement. The landmark, its name, the list,
  the order and the Tab key work. `good-cupertino` also meets a limitation of
  its buttons: Enter does nothing
  ([FL-002](../flutter-limitations.md#fl-002)).
- **Android.** Nothing says that the trail is a landmark (R1;
  [FL-019](../flutter-limitations.md#fl-019)): its name is a stop of its own
  before the crumbs ([FL-320](../flutter-limitations.md#fl-320)). The list
  has no size ([FL-311](../flutter-limitations.md#fl-311)). Expected.
- **iOS.** Nothing says that the trail is a landmark (R1;
  [FL-019](../flutter-limitations.md#fl-019)) or that the crumbs are a list
  (R2; [FL-310](../flutter-limitations.md#fl-310)): its name is a stop of its
  own before the crumbs ([FL-320](../flutter-limitations.md#fl-320)).
  Expected.

**The two mobile statuses are not final.** Every source for this pattern is
a web document. Whether a requirement found only in a web document counts
against Android and iOS is a decision the owner has not made (C17 asks the
same). If it does not count, both platforms are "applies" once the
measurements are in.

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example: the two examples called good meet every requirement but those marked
"no" in section 4.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | The row of names with chevrons between them, under the title, shows that they are a trail. That has to be in the tree or in text |
| [2.4.8 Location](https://www.w3.org/TR/WCAG22/#location) (AAA) | The user can find out where they are in a set of pages. A breadcrumb trail is a sufficient technique, [G65](https://www.w3.org/WAI/WCAG22/Techniques/general/G65) |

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
| R6 | The separators are not read | APG: Breadcrumb example |

The Android and iOS reference repositories of this project have no
breadcrumb page, so no requirement comes from them.

Met by the good examples:

| | Web | Android (expected) | iOS (expected) |
| --- | --- | --- | --- |
| R1 landmark and name | yes | the name yes, the landmark **no** ([FL-019](../flutter-limitations.md#fl-019)) | the same |
| R2 list, order | yes | yes, with no size ([FL-311](../flutter-limitations.md#fl-311)) | the order yes, the list **no** ([FL-310](../flutter-limitations.md#fl-310)) |
| R3 links | **no**: buttons ([FL-221](../flutter-limitations.md#fl-221)) | buttons | buttons |
| R4 the current page | yes: last, text, no control | yes | yes |
| R5 keyboard | `good-material` yes; `good-cupertino` with Space, not Enter ([FL-002](../flutter-limitations.md#fl-002)) | yes | yes |
| R6 separators | yes | yes | yes |

**R4 and `aria-current`.** The current page is text, so nothing more is
asked, and the examples give nothing more. MDN's page on `nav` has the same
form. `Semantics(selected: true)` is all that Flutter offers here, and on the
web it is `aria-current="true"`, not `"page"`
([FL-201](../flutter-limitations.md#fl-201)).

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
| `good-material` | Material | Home and Garden as text buttons, Watering cans as text | `TextButton` and `Text` in a `Wrap`; `Semantics` with the navigation role and a label, the list role, and the list item role with `explicitChildNodes`; `Icons.chevron_right` with no label | R1, R2, R4, R5, R6; R3 not on the web |
| `good-cupertino` | Cupertino | The same with Cupertino's button and icon | `CupertinoButton`, `CupertinoIcons.forward` | the same, Enter on the web left out |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-current-looks-only` | Only weight and colour tell the current page from the pages above it: it is one more button | R4 | none claimed |
| `bad-no-landmark` | Nothing says that the crumbs are a breadcrumb trail: no landmark and no name | R1 | 1.3.1, on the web; expected on Android and iOS, where the good examples' name is what is missing |

**`bad-current-looks-only`.** Bold type and another colour say "this is
where you are", and the tree has a button like the others. Whether that
fails 1.3.1 is not settled. The crumb is the last item of the list, and the
page's level 1 heading has the same name, so the current page can be found
out from the tree. C03 argues its unsettled cases the same way. What it does
break is the pattern: the APG and G65 both want the current page marked where
it is a control. Pressing it does nothing, since it goes to the page it is
on.

**`bad-no-landmark`** keeps the list and everything else. A list of two
buttons and a word does not say what it is a list of. The chevrons and the
place under the title do, to someone who sees them.

### Not built

- **Crumbs that are links.** A link needs its own handling of Enter and Space
  on the web (C03's `BrowserKeys`), which is a custom solution. The
  principal's decision of 2026-12-24. The probe looked for a way without it
  and found none (section 7).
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
| L1 widget tests | Guidelines in light and dark on the example and all three pages; at 200% text at 320 by 640 no overflow, the trail on more lines and the same reading order. The trail's whole tree on each page, as Android and as iOS: landmark, name, list, items, buttons, text. What a screen reader comes to, in order. Each crumb, then Back: no second copy of a page. Tab, Enter, Space; the focus line. Separators that turn round and have no label. The SDK alone: `isSemanticButton`, two landmarks. |
| L3 web | Each page in the order of Chromium's accessibility tree, whole: landmark and name, list, items, buttons, text; no separator, no link, no `aria-current`. The landmark is no Tab stop. The current page is text in its item. Each crumb, then Back. Tab, Shift+Tab, Enter, Space; Enter does nothing in `good-cupertino` (written to fail when FL-002 is fixed). The trail at 280 pixels. A plain HTML trail read by the same helper. |
| L3 Android (not run yet) | Each page's nodes in the order of the tree. Each crumb, then Back. Tab the whole round, Enter and Space. |
| L3 iOS (not run yet) | The same, with the keyboard shown by what opens. |
| L4 TalkBack (not run yet) | On the deepest page: title, the landmark's name, each crumb, the current page, the text. Whole utterances (STRICT). |
| L4 VoiceOver iOS (not run yet) | The deepest page, every stop from the title to the end, whole. |
| L4 VoiceOver web (not run yet) | Section 6.1. |

### 6.1 Web VoiceOver rows: required and allowed

**Not recorded yet.** Web VoiceOver is run when the principal says so. The
required speech is written from what VoiceOver said of the same roles in
S08's and S09's recordings. The rows marked "expected" have no such
recording. The first recording decides them all, and no claim in this
technique rests on this table.

Chromium only. The walk starts with DOM focus on Back and moves with
`voiceOver.next({ capture: false })`, one move a row. VoiceOver is read beside
the move, from its start until three seconds after its end, so nothing said
while the command runs is lost. Each row's speech is compared whole with
`EXPECTED` (`web_tests/vo/i16_vo_walks.js`), after VoiceOver's hints are taken
out, and the page the shop shows is read after it. What is said after a row's
capture is read before the next move, shown as "[late]", and judged with that
row: it can make the row worse and never supplies what the row missed. A
capture that ended wrong stays wrong whatever is said after it. A row that
heard only a hint or a notification is incomplete, and is recorded again; the
hint can be the one of the row before, read late. One that heard nothing is
wrong. No shorter form of a row that leaves
out the name "Breadcrumb" is accepted.

| Example | Row | Required (whole) | Allowed besides |
| --- | --- | --- | --- |
| all | `title` | "heading level 1 Watering cans" | Hints with a Control-Option command |
| all but `bad-no-landmark` | `landmark` | "Breadcrumb navigation" (expected) | the same |
| all | `list` | "list 3 items" | the same |
| all | `home`, `garden` | "Home button 1 of 3", "Garden button 2 of 3" | the same |
| all but `bad-current-looks-only` | `current` | "Watering cans 3 of 3" (expected) | the same |
| `bad-current-looks-only` | `current` | "Watering cans button 3 of 3" | the same |
| all | `list-end` | "end of list" | the same |
| all but `bad-no-landmark` | `landmark-end` | "end of Breadcrumb navigation" (expected) | the same |
| all | `text` | "Three cans are in stock." | the same |

## 7. What the build found (Flutter 3.47.5)

The probe is in
[evidence/probes/i16](../evidence/probes/i16/README.md). So far it has run on
the web only.

- **`explicitChildNodes` on every item.** Without it the current page's text
  is only the `aria-label` of an empty `listitem` (p02), the shape VoiceOver
  read as "empty group" in S08
  ([FL-315](../flutter-limitations.md#fl-315)). With it the text is an
  element inside the item (p01).
- **`isSemanticButton`** ([FL-221](../flutter-limitations.md#fl-221)).
  `TextButton` has a documented parameter that takes its button flag away.
  Alone it changes nothing on the web, which gives any node that can be
  tapped the button role (p11). With a link merged round it, it is one
  `<a href>` (p12), which a mouse click follows twice, ending where it began
  ([FL-013](../flutter-limitations.md#fl-013)). So Flutter's own widgets give
  no crumb that is a link and works.
- **The name with no role** is a `group` (p09); **the role with no name** is a
  landmark called nothing (p08).
- **A second navigation landmark** must have a name as well: Flutter's debug
  check fails if one has none. A release build shows both (p22).
- **While Back's tooltip shows**, Back's name in Chromium is "Back" twice. It
  is the app bar's button, not part of the trail; the tests move the mouse
  away.

**Not done yet.** Android and iOS: the tree, the keyboard, TalkBack and
VoiceOver. Web VoiceOver. What a screen reader says for `selected` on the
current page (p03, p04), which would decide whether it is worth having. A
long trail that is shortened in the middle. How well keyboard focus shows on
a crumb (V14 has the measure).

## 8. Decisions

The principal's, 2026-12-24, unless marked:

- The crumbs are the framework's own buttons. No role is given to a control
  by hand.
- `isSemanticButton` is a measurement for the log, and in no example.
- `aria-current="true"` where the APG has `"page"` is no unmet requirement,
  since the current page is not a link. FL-201 records it.
- `bad-no-landmark` loses the landmark and its name only. The list stays.
  (The brief called it `bad-no-structure`; the builder renamed it, since the
  list is structure.)
- The name stays on Android and iOS although it is an extra stop there
  (FL-320): it is the only thing that says what the crumbs are.
- The builder's: the examples have their own three pages; the top page has no
  trail; the document's title is not set (S06).

## 9. Custom solutions

None. Every example is Flutter's own widgets through their documented
parameters, and documented roles on containers
([custom-solutions.md](../custom-solutions.md#i16-breadcrumb)).

# Spec: C14 Menu and menu button

Status: Draft 1 (2026-12-09), written with the build. Wave 7, dialogs and
overlays. Flutter pin: 3.47.5.

A menu button is a button that opens a menu: a short list of commands or
choices, shown over the screen next to the button, that closes when one is
chosen. Left to others:

| Left out | Owner |
| --- | --- |
| A popover of content, which is not a menu | C11 Popover |
| A menu bar, and the menus of a desktop app | C16 |
| An editable list of choices (`DropdownMenu`), the APG Combobox pattern | F-series select and combobox techniques |
| A context menu, opened by a long press | Not built (section 5) |
| What closes something shown over the screen, in general | [I08 Dismiss and escape](I08-dismiss-and-escape.md) |
| How focus looks | V14 Focus indicators |

## 1. Rule

A menu button is a button that says it opens a menu, and whether the menu
is open. Enter and Space open the menu with focus on its first item; the
menu and its items say what they are; the arrow keys move between the
items; Enter and Space choose one; Escape closes the menu; and after a
choice or Escape focus goes back to the button. When the menu opens, a
screen reader goes into it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: no widget says its button opens a menu ([FL-775](../flutter-limitations.md#fl-775)); `MenuAnchor` and `CupertinoMenuAnchor` give no expanded state and no menu roles ([FL-776](../flutter-limitations.md#fl-776)), and Back pops the screen with their menu open ([FL-481](../flutter-limitations.md#fl-481)); TalkBack stays on a `CupertinoMenuAnchor`'s button ([FL-783](../flutter-limitations.md#fl-783)); `PopupMenuButton`'s button leaves the tree while its menu is open ([FL-777](../flutter-limitations.md#fl-777)) and Enter opens it on no item ([FL-780](../flutter-limitations.md#fl-780)) | Limitation: FL-775; no expanded state on iOS at all ([FL-260](../flutter-limitations.md#fl-260)); nothing says menu or menu item, and an anchor's items are not even buttons (FL-776); VoiceOver stays on an anchor's button (FL-783) | Limitation: no `aria-haspopup` (FL-775); an anchor's button has no `aria-expanded` and its items are buttons (FL-776); the browser's Back pops the screen with an anchor's menu open (FL-481); `PopupMenuButton`'s button leaves the page while its menu is open (FL-777), and the arrow keys do nothing in its menu ([FL-779](../flutter-limitations.md#fl-779)); Enter does not open a `CupertinoMenuAnchor`'s button ([FL-002](../flutter-limitations.md#fl-002)) |

The three good examples are Flutter's own menus, through their own
documented parameters, and nothing more: `MenuAnchor` and
`CupertinoMenuAnchor` with `autofocus` on the first item, and
`PopupMenuButton` with an icon. With those parameters the keyboard part
of the pattern is met as below, per widget and platform; "yes" is
asserted by the widget test, and by the Android test, the iOS test or
the web spec on its platform. On every platform and with every widget,
Tab moves between the items and the menu stays open, where the APG
pattern has Tab close it ([FL-781](../flutter-limitations.md#fl-781)).

| Requirement | `MenuAnchor` (`good-anchor`) | `CupertinoMenuAnchor` (`good-cupertino`) | `PopupMenuButton` (`good-popup`) |
| --- | --- | --- | --- |
| R4: Enter and Space open the menu on its first item | Yes, on all three | Android and iOS: yes. Web: Space only; Enter does nothing ([FL-002](../flutter-limitations.md#fl-002)) | No, on all three: both keys open it with focus on no item ([FL-780](../flutter-limitations.md#fl-780)); Down (on the web Tab) then reaches the first |
| R5: Down and Up move | Yes, on all three | Yes, on all three | Android and iOS: yes. Web: no, they do nothing; Tab moves instead ([FL-779](../flutter-limitations.md#fl-779)) |
| R5: Home and End go to the first and last item | No, on all three ([FL-782](../flutter-limitations.md#fl-782)) | Yes: widget test on Android and iOS, and the web spec (the probe's m12 measured End) | No, on all three (FL-782; on the web no arrow key does anything either, FL-779) |
| R6: Enter and Space choose, Escape closes, and focus goes back to Sort | Yes, on all three | Yes, on all three | Yes, on all three |
| R7: a screen reader goes into the menu | TalkBack yes; VoiceOver on iOS no ([FL-783](../flutter-limitations.md#fl-783)); VoiceOver in Chromium yes, it reads Name | TalkBack no, VoiceOver on iOS no (FL-783); VoiceOver in Chromium yes, it reads Name | TalkBack yes, VoiceOver on iOS yes; VoiceOver in Chromium no: it lands on the menu's barrier, "Dismiss menu" (FL-780) |

What no widget gives, on any platform, is R1: that the button opens a
menu (FL-775). R2 and R3 are met by `PopupMenuButton`
only in part (its button is collapsed, never expanded, FL-777; off the
web on iOS nothing is said, FL-260), and by the anchors not at all
(FL-776). There is no documented parameter that fills these gaps, so no
platform applies, and no example adds a hand-built fill: a fill would be
a custom solution, and a fill never makes a platform apply.

## 3. WCAG 2.2 success criteria

- **4.1.2 Name, Role, Value**: the button's role and state, and the
  menu's and items' roles. Failed on every platform by every widget in
  part (section 2). `bad-popup-child` fails it in a way the good examples
  do not: its button is not a button on Android and iOS
  ([FL-401](../flutter-limitations.md#fl-401)).
- **2.1.1 Keyboard**: the items must be reachable and usable with a
  keyboard. A `MenuAnchor` without `autofocus` fails it on Android and
  iOS wherever a control is nearer below its button than the menu: Tab
  never enters the menu and the arrow keys go to that control
  ([FL-778](../flutter-limitations.md#fl-778), the probe's m01). In
  `bad-no-autofocus` the menu is nearest, so Down reaches Name; its
  defect is R4, focus left on Sort. On the web the browser's Tab reaches
  the items.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The button says it opens a menu | [APG: Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) (`aria-haspopup`); [MDN: aria-haspopup](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-haspopup); [iOS: Menus](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Menus.md) (a `Menu` is a button VoiceOver reads as opening one) |
| R2 | The button says whether the menu is open | APG: Menu Button (`aria-expanded`); [Android: Dropdown menus](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/DropdownMenus.md) (collapsed and expanded) |
| R3 | The menu and its items have their roles | APG: Menu Button and [APG: Menu and Menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/) (`menu`, `menuitem`); Android: Dropdown menus |
| R4 | Enter and Space open the menu, with focus on its first item | APG: Menu Button, Menu |
| R5 | Down and Up move between the items; Home and End go to the first and last | APG: Menu |
| R6 | Enter and Space choose an item, close the menu, and put focus back on the button; Escape closes it the same way | APG: Menu Button, Menu |
| R7 | When the menu opens, a screen reader goes into it | iOS: Menus; Android: Dropdown menus |
| R8 | Tab leaves the menu and closes it | APG: Menu |

Flutter references for the mechanisms used:

- [`MenuAnchor`](https://api.flutter.dev/flutter/material/MenuAnchor-class.html), [`MenuItemButton.autofocus`](https://api.flutter.dev/flutter/material/MenuItemButton/autofocus.html), with `childFocusNode` as Flutter's own sample uses it
- [`PopupMenuButton`](https://api.flutter.dev/flutter/material/PopupMenuButton-class.html), with `icon:` and `tooltip:`
- [`CupertinoMenuAnchor`](https://api.flutter.dev/flutter/cupertino/CupertinoMenuAnchor-class.html), with `CupertinoMenuItem.autofocus`

## 5. Examples

Every example is the same card: a title, Trip photos; a status line,
"Sorted by: Name", so that a test can see which item was chosen; a
button, Share; and the menu's button, Sort, which opens a menu of three
items, Name, Date and Size. Choosing one sorts by it. No example is a custom
solution: each good example is a Flutter widget through its own
documented parameters, and the register,
[custom-solutions.md](../custom-solutions.md#c14-menu-and-menu-button),
lists each as not custom.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs met |
| --- | --- | --- | --- | --- |
| `good-anchor` | Material | `MenuAnchor` with focus on its first item | `MenuAnchor` with Sort's focus node as `childFocusNode`, three `MenuItemButton`s, `autofocus: true` on the first | R4, R5 (not Home and End, FL-782), R6, on all three; R7 with TalkBack and VoiceOver in Chromium |
| `good-popup` | Material | `PopupMenuButton` with an icon | `PopupMenuButton(icon:, tooltip: 'Sort')`, three `PopupMenuItem`s | R2 in part (collapsed only, not on iOS), R3 on Android and the web, R4 in part (focus on the menu, not the item, FL-780), R5 on Android and iOS (not Home and End, FL-782; on the web only Tab moves, FL-779), R6, R7 with TalkBack and VoiceOver on iOS, not VoiceOver in Chromium (FL-780) |
| `good-cupertino` | Cupertino | `CupertinoMenuAnchor` with focus on its first item | `CupertinoMenuAnchor` with Sort's focus node as `childFocusNode`, three `CupertinoMenuItem`s, `autofocus: true` on the first | R4 (on the web Space only, FL-002), R5 with Home and End, R6, on all three; R7 with VoiceOver in Chromium only (FL-783) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-autofocus` | `good-anchor` without `autofocus`, as `MenuAnchor`'s own sample is. Enter and Space open the menu and leave focus on Sort; on Android and iOS Tab never enters the menu, Up goes to Share, and Down reaches Name only because the menu is what is nearest below Sort on this screen (with a control between, as in the probe, no key reaches an item); Escape closes the menu only from Sort. On the web Tab and Down reach the items, and Escape from one leaves DOM focus on nothing of the page | R4, R5 | — (R4; 2.1.1 on Android and iOS wherever a control is nearer below Sort than the menu, FL-778) |
| `bad-popup-child` | `good-popup` with a `child:` instead of an icon. Its button is an `InkWell` in a `Tooltip` ("Show menu"), not a button, on Android and iOS (FL-401) | R1, R2 (the button's role) | 4.1.2 on Android and iOS |

Not built:

- **`DropdownMenu`.** A text field with a button: an editable combo box
  (probe m08), the APG Combobox pattern.
- **`MenuBar`.** A menu bar (probe m09); Tab goes past it on the web.
  The APG Menubar pattern, next to C16.
- **`CupertinoContextMenu`.** Opens on a long press; takes no keyboard
  focus on the web, and VoiceOver's double tap did not open it on the iOS
  simulator ([FL-784](../flutter-limitations.md#fl-784));
  a context menu, not a menu button.
- **A widgets-layer menu.** `RawMenuAnchor` has no item widgets: the
  items, their roles and their keys would be hand-built.
- **A submenu** (`SubmenuButton`). Measured in the probe (m06); its item
  is the only Flutter node that gets `aria-haspopup`, as a `menuitem` on
  the web.
- **Hand-built fills** for R1 to R3 or R7: `Semantics(expanded:)` round
  the button (probe m10, a state with no name for TalkBack), roles added
  by hand, or a `FocusSemanticEvent` to the first item. They would be
  custom solutions, and the platforms would stay limitations.

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by what Space does there (iOS). Each test that says a key does nothing
reads the menu and the stop again a second later, and shows in the same
test that keys arrive. The menu is identified by its three items, the
example's screen by its status line, the technique's own screen by its
title.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, closed and open; 200% text at 320 by 640, the last item chosen. Every example, as Android and as iOS: the card's nodes in order, then Sort; Sort a button (not in `bad-popup-child`, which has the tap action and no button flag, against `good-popup`); no expanded state on an anchor's Sort, open or closed, false on a PopupMenuButton's; when open, an anchor's items with no role and no button flag after Sort, a PopupMenuButton's menu `SemanticsRole.menu` ("Popup menu" on Android) with `menuItem` buttons and its barrier, and Sort out of the tree. The keyboard, as Android and as iOS: in the anchors with `autofocus`, Enter and Space open on Name, and Down and Up move; in a PopupMenuButton's, Enter opens on no item and Down goes to Name; Enter and Space on an item choose it with focus back on Sort; Escape closes with focus on Sort; Tab stays in the menu; Home and End do nothing (`good-anchor`, `good-popup`); in `bad-no-autofocus` focus stays on Sort, ten Tabs never reach an item, Up goes to Share, Escape from Share leaves the menu open and from Sort closes it, and Down reaches Name exactly when the menu is below Sort, read from the items' places. A tap on an item chooses it. `popRoute`: closes a PopupMenuButton's menu on the example's screen; leaves an anchor's screen with the menu open, after Escape has closed it once |
| L3 web | Sort a button named "Sort" ("Show menu Sort" in `bad-popup-child`), with no `aria-haspopup`, `aria-expanded` false on a PopupMenuButton's, none on an anchor's; when open, an anchor's items `role=button` and no menu, a PopupMenuButton's `role=menu` and `menuitem`, and Sort gone. Keys as on L1, with the web's differences: `good-cupertino`'s Enter does nothing and Space opens it (FL-002); a PopupMenuButton's menu opens with DOM focus on no element, the arrow keys do nothing, and Tab reaches the items (FL-779); in `bad-no-autofocus` focus stays on Sort and Escape from there closes the menu; then Down and Tab reach the items, and Escape from one leaves DOM focus on nothing of the page. A click on an item chooses it. The browser's Back closes a PopupMenuButton's menu and keeps the screen, and leaves an anchor's screen. The web VoiceOver judges, on made-up phrases: every phrase compared whole against the forms of the element it must be (Sort, an item in its example's role, a PopupMenuButton's menu), C11's hint and notification helpers, and a capture mixed with a notification refused. After Escape the judge takes where DOM focus is with what was said, and VoiceOver's cursor is then put on Share, which must give fresh speech, so a stopped capture cannot pass for silence. In `bad-no-autofocus` silence is accepted only with DOM focus off the page; the recording found focus back on Sort, read as "Sort button". A PopupMenuButton's readings are the recording's, exactly: Sort then its text again ("Sort", or "Show menu" in `bad-popup-child`, FL-401); as the menu opens, its barrier "Dismiss menu" (FL-780, the measured gap; the judge fails if VoiceOver reads the menu or Name there); "Name menu item menu" on the first Tab only; and after Escape the barrier, then Sort |
| L3 Android | Sort by class and name (`Button`; `View` in `bad-popup-child`, with its tooltip "Show menu"), `canOpenPopup` false, the expanded state by `getExpandedState()` on Android 16 and later; when open, the items `View` or `MenuItem`, the menu a `Spinner` that can open a popup, Sort gone from a PopupMenuButton's tree; Enter, Space, Down, Up, Tab, Home, End and Escape by `isFocused`, as L1; `bad-no-autofocus` with ten Tabs, Up, and Down read against the items' places; the Back key and the global Back action close a PopupMenuButton's menu, and leave an anchor's screen, after Escape has closed it once |
| L3 iOS | Sort a button named "Sort" (static text "Sort, Show menu" in `bad-popup-child`) with no value; when open, a PopupMenuButton's items buttons and the page gone, an anchor's items static text; Enter, Down to Size and Up back to Date, then Enter, choose Date; two Tabs and Space choose Size; Escape (Command+period) closes, and after a choice or Escape, Space on Sort opens the menu again and Escape closes it; every Escape is judged only once the app's test-only key log (`?keylog=1`) has counted it, a launch where it did not arrive set aside and the example opened again, up to three launches (before iOS 27 Command+period does not arrive every time, I08); in `bad-no-autofocus` Space after Enter closes the menu (focus on Sort), and after Up chooses nothing |
| L4 TalkBack | Whole utterances (`== A / B`), judged whole (`STRICT`): Sort closed ("Sort / Button"; "collapsed. Sort. Button"; "collapsed. / Sort / Show menu"); activated ("Name" in `good-anchor`; "Popup menu / Name"; one space in `good-cupertino`; silence in `bad-no-autofocus`), where TalkBack's focus ends being read; Date and Size; an anchor's Sort with the menu open, and Size again; the Back gesture: a PopupMenuButton's menu closes, TalkBack says "collapsed" and the screen's title, and never "expanded"; where its focus goes next varied between walks, so `good-popup`'s row is judged whole against the two measured readings as alternatives (`== A || == B`), `bad-popup-child`'s against its one, and the Android test checks separately where TalkBack's focus settled and that it was on no item (FL-777); an anchor's screen is left |
| L4 VoiceOver iOS | Sort, then a double tap: a PopupMenuButton's menu takes VoiceOver to "Name Button", and on to Date, Size and the barrier; an anchor's leaves it on Sort, and moves forward read Name, Date and Size with no role |
| L4 VoiceOver web | Judged in `web_tests/vo/c14_vo_walks.js`, each phrase alone, VoiceOver's hints left out, the screen told apart by a list of its texts: on Sort, its name and role, "collapsed" on a PopupMenuButton's, nothing that says pop-up; VoiceOver's activation opens the menu: in `good-anchor` and `good-cupertino` DOM focus on Name and VoiceOver reads Name as a button; in a PopupMenuButton's DOM focus on no item and VoiceOver reads the barrier, "Dismiss menu", not the menu or Name (FL-780); in `bad-no-autofocus` DOM focus stays on Sort and nothing of the menu is read; two moves, each judged alone, read one item each with its role (VO-Right in an anchor's menu, Tab in a PopupMenuButton's), and in a PopupMenuButton's menu any place said the one Chromium's tree gives, read by the walk before and after its moves, since which items the menu owns depends on frame timing (FL-776; the places and aria-owns are recorded, and a tree that changed during the walk is wrong); Escape closes the menu with nothing chosen, DOM focus back on Sort and VoiceOver reading Sort, in a PopupMenuButton's after the barrier, "Dismiss menu" (FL-780); in `bad-no-autofocus` DOM focus may instead leave the page, with nothing read, accepted as provisional (FL-778). Recorded: [transcript](../evidence/C14/voiceover-web.md), in Chromium |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c14](../evidence/probes/c14/README.md), with the raw
output of each platform, a table per requirement, and the SDK source read
for each cause.

- **No widget says its button opens a menu** (FL-775), on any platform.
- **The anchors expose nothing of a menu** (FL-776): no state on the
  button, no menu node, items that are buttons on the web and plain views
  or text elsewhere. `PopupMenuButton` has the roles, but its button
  leaves the tree while the menu is open (FL-777).
- **`autofocus` on the first item is what makes an anchor's menu work
  with the keyboard** (FL-778). Without it, as in `MenuAnchor`'s own
  sample, focus stays on the button and the arrow keys go past the menu.
- **`PopupMenuButton`'s menu opens on no item** (FL-780), and on the web
  its arrow keys do nothing (FL-779).
- **Tab stays in every menu** (FL-781); **Home and End** do nothing in
  `MenuAnchor`'s and `PopupMenuButton`'s (FL-782).
- **Screen readers follow a route, not an anchor's overlay** (FL-783):
  TalkBack follows keyboard focus into `MenuAnchor`'s menu, not into
  `CupertinoMenuAnchor`'s; VoiceOver on iOS follows neither.
- **Back**: an anchor's menu is not a route, so Back leaves the screen
  with it open (FL-481); a PopupMenuButton's closes.

**Not done yet.** Android before 16; a real Android keyboard;
Switch Access and Switch Control; VoiceOver in WebKit; right-to-left.

## 8. What is handed on

- **C11 Popover**: the anchors' gaps measured here (no expanded state,
  FL-481 for Back, FL-783) are the ones C11 fills by hand.
- **C16**: `MenuBar` and `SubmenuButton` (probe m06, m09).
- **F-series combobox**: `DropdownMenu` (probe m08).
- **V14 Focus indicators**: not checked here.

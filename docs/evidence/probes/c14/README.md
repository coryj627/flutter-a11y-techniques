# C14 probe: what Flutter's menus and menu buttons give assistive technology, and what the keyboard does with them

Run on 2026-12-09, Flutter 3.47.5, before any C14 example was written.
The fixture is `probe.dart.txt`, a second entry point and not part of
the app. Each fixture is a `Scaffold` with a button "Before mNN", the
menu's button ("mNN Sort" where it has a name of its own), 260 pixels of
room for the menu, a button "After mNN", then three lines: "mNN chosen:
…" (the item last chosen), "mNN open: …" (from the widget's own open and
close callbacks, where it has them) and "mNN focus: …" (what has
Flutter's keyboard focus, updated on every change, and printed with
`debugPrint`). The items are "mNN Name", "mNN Date" and "mNN Size".

| # | Fixture |
| --- | --- |
| m01 | `MenuAnchor` with three `MenuItemButton`s; the anchor is a `TextButton` with `childFocusNode`, as in Flutter's own sample (`menu_anchor.0.dart`) |
| m02 | m01 without `childFocusNode` |
| m03 | `PopupMenuButton` with `icon:` and `tooltip: 'm03 Sort'` (an `IconButton`), three `PopupMenuItem`s |
| m04 | `PopupMenuButton` with `child: Text('m04 Sort')` |
| m05 | `CupertinoMenuAnchor` with three `CupertinoMenuItem`s; the anchor is a `CupertinoButton` with `childFocusNode`, as in Flutter's sample (`cupertino/menu_anchor/menu_anchor.0.dart`) |
| m06 | m01 with a `SubmenuButton` "m06 More" of two items added |
| m07 | `CupertinoContextMenu` with three `CupertinoContextMenuAction`s |
| m08 | `DropdownMenu` (a combo box; recorded for the scope) |
| m09 | `MenuBar` with one `SubmenuButton` (a menu bar; recorded for the scope) |
| m10 | m01 with the `TextButton` in `Semantics(expanded: controller.isOpen)` (measured, not a candidate: hand-built) |
| m11 | m01 with `autofocus: true` on the first `MenuItemButton` |
| m12 | m05 with `autofocus: true` on the first `CupertinoMenuItem` |

How each platform was looked at, and the raw output:

- Widget tests, as Android and as iOS: `probe_test.dart.txt`
  (`flutter_test.txt`): the semantics nodes of the button and the menu,
  closed, opened by a tap, and opened by Enter; then, from keyboard focus
  on the button (Tab after "Before mNN"), each key sequence in the table
  below, with the open, focus and chosen lines after each key; then
  `popRoute` (Back) with the menu open.
- Web: Chromium, Playwright, `c14_probe.spec.js.txt` with
  `c14probe.config.js.txt`, against `flutter build web -t
  lib/probe.dart` (`web_round1.txt`): every attribute of the button's and
  the menu's elements, and Chromium's accessibility tree for them, closed,
  opened by a click and by Enter; DOM focus and the app's lines after
  each key; the browser's Back (`page.goBack()`) with the menu open. The
  app's lines are read from what it prints, since a popup menu's route
  takes the page out of the tree.
- Android: Pixel 10a emulator, Android 17, 1080 by 2424 at 420 dpi.
  `ProbeC14Test.kt.txt`, run by `probe_android.py.txt` with `am
  instrument` (`android-tree.txt`): `tree()`, every node of the button and
  the menu, closed and once the click action has opened it, with
  `getExpandedState()` and `canOpenPopup()`; `keys()`, the key sequences
  with `input keyevent`. `talkBack()`, with TalkBack on through the
  project's `tool/talkback.py`: TalkBack focus on the button, the click
  action, what TalkBack said, TalkBack focus on each item and on the
  button with the menu open, the global Back action
  (`android-talkback.md`, markers in `android-talkback-markers.txt`).
- iOS: iPhone 17 simulator, iOS 27. `ProbeC14UITests.swift.txt`, run by
  `ios_probe.sh.txt` (`ios.txt`): `testTree`, the elements closed and
  opened by a tap; `testKeys`, the key sequences, Escape sent as
  Command+period (I08); `testVoiceOver`, VoiceOver's cursor on the
  button, a double tap at it, the speech, then the moves forward.

## Results, per APG Menu Button requirement

"Widget" is the widget test, Android and iOS alike unless marked; "iOS" is the simulator.
"✓" meets the requirement, "✗" does not.

### The button

| Requirement | m11 `MenuAnchor` + `MenuItemButton`, first item `autofocus` | m03 `PopupMenuButton(icon:)` | m12 `CupertinoMenuAnchor`, first item `autofocus` |
| --- | --- | --- | --- |
| Button role | ✓ Android `Button`; web `role=button`; widget ✓ | ✓ Android `Button`; web `role=button`; widget ✓ | ✓ Android `Button`; web `role=button`; widget ✓ |
| Says it opens a menu (`aria-haspopup`; Android `canOpenPopup`) | ✗ all: no API on any widget. The web engine writes `aria-haspopup` only on a `menuitem` with an expanded state; Android's `setCanOpenPopup` goes on the menu node, not the button | ✗ all, same | ✗ all, same |
| Expanded state | ✗ none on any platform. `Semantics(expanded:)` round the button (m10) puts the state on a separate unnamed node; TalkBack read "Button / fully expanded" with no name | Closed: Android `collapsed` (TalkBack "collapsed. m03 Sort. Button"), web `aria-expanded=false`. Open: the button leaves the tree under the menu's route, so "expanded" is never exposed. iOS: none (FL-260) | ✗ none |

### The menu and its items

| Requirement | m11 | m03 | m12 |
| --- | --- | --- | --- |
| Menu role | ✗ none (Android: no container node; web: none; iOS: none) | ✓ Android `android.widget.Spinner` with `canOpenPopup`, TalkBack "Popup menu"; web `role=menu` with `aria-owns` (only the first item while opened by Enter); widget `SemanticsRole.menu` on iOS too, which the iOS engine does not map | ✗ none |
| Menu item role | ✗ Android `android.view.View`; web `role=button`; widget: no role, no button flag, and two nodes per item; iOS: static text, VoiceOver "m11 Date" | ✓ Android `android.view.MenuItem`; web `role=menuitem` (name in `aria-label`); widget `menuItem` + button; iOS: VoiceOver "m03 Date Button", no menu item | ✗ Android `View` with a dismiss action ("Actions available"); web `role=button`; widget no role, no button flag; iOS: static text |
| Screen reader focus moves into the menu when it opens | TalkBack ✓: "m11 Name / Double-tap to activate" after the click. VoiceOver ✗: stayed on the button | ✓ TalkBack: "Popup menu / m03 Name"; VoiceOver: "m03 Name Button" | ✗ TalkBack said nothing and VoiceOver stayed on the button. Keyboard focus was on "m12 Name" |
| Back with the menu open | ✗ Android Back and the browser's Back popped the screen (FL-481); widget `popRoute` too | ✓ closes the menu and keeps the screen (Android key, TalkBack's Back, browser Back, widget `popRoute`); keyboard focus back on the button. With TalkBack, its focus went to the app bar's "Back" for m03 and to the button for m04 | ✗ pops the screen (FL-481) |

### The keyboard

| Requirement | m11 | m03 | m12 |
| --- | --- | --- | --- |
| Enter opens, focus on the first item | ✓ Android, iOS, web, widget | Opens, but focus is on the menu's route scope, not an item (Android, web, widget) | ✓ Android, iOS, widget. Web: Enter does nothing (FL-002, `CupertinoButton`); Space opens and focuses "m12 Name" |
| Space opens, focus on the first item | ✓ all | As Enter | ✓ all |
| Down and Up move between items | ✓ Android, iOS, web, widget; no wrap | Widget and Android: Down goes to the first item, Up to the last, no wrap. **Web: the arrow keys do nothing in the menu** (focus stays on the route scope through Down, Up, Home and End; Tab and Shift+Tab do move) | ✓ Android and widget-Android wrap; widget-iOS does not wrap. Web not measured past Enter |
| Home and End | ✗ nothing | ✗ nothing | End goes to the last item (widget) |
| Escape closes and returns focus to the button | ✓ all | ✓ all | ✓ Android, iOS, widget |
| Enter or Space on an item chooses it, closes the menu, returns focus to the button | ✓ all (chosen line updated) | ✓ all | ✓ Android, iOS, widget |
| Tab leaves the menu | ✗ Tab moves between items and stays in the menu (all) | ✗ stays in the menu (all) | ✗ stays in the menu |

### iOS, on the simulator (`ios.txt`)

- VoiceOver on each button, closed: "m01 Sort Button", "m03 Sort
  Button", "m05 Sort Button", "m11 Sort Button", "m12 Sort Button":
  nothing says that it opens a menu, and nothing says collapsed or
  expanded, for any widget (FL-260). m04 (`PopupMenuButton(child:)`):
  "m04 Sort Show menu", with no button trait.
- A double tap: on `PopupMenuButton` (m03, m04) VoiceOver moved into the
  menu, "m03 Name Button". On `MenuAnchor` (m01, m10, m11) and
  `CupertinoMenuAnchor` (m05, m12) VoiceOver stayed on the button and
  said nothing more, though keyboard focus was on "m11 Name" or "m12
  Name": a VoiceOver user has to find the menu.
- The items: `PopupMenuItem` "m03 Date Button"; `MenuItemButton` and
  `CupertinoMenuItem` "m11 Date", "m12 Date", static text with no
  button trait (XCUI type 48). Nothing says menu or menu item for any
  widget. After the last item VoiceOver's next move stays on it
  (`MenuAnchor`) or goes to "Dismiss menu" (`PopupMenuButton`).
- m07 `CupertinoContextMenu`: VoiceOver's double tap did nothing.
- Keyboard (Enter sent as "\n", Escape as Command+period): as in the
  widget test. m11 and m12: Enter and Space open with focus on the first
  item, Down and Up move without wrapping, Escape and a choice close the
  menu and put focus back on the button, Tab stays in the menu. m01:
  focus stays on the button, Down goes to "After m01", Escape from there
  leaves the menu open. m03 and m04: Escape and a choice put focus back
  on the button (the page's lines are out of the tree while the menu is
  open, so the steps in between were not read). m05: Enter focuses the
  "Menu Scope", Down the first item.

### Without `autofocus` (m01, m02, m06, m10)

Enter and Space open a `MenuAnchor`'s menu and leave focus on the button.
Down from there goes to "After mNN" (Android, web, widget): the items
cannot be reached with the arrow keys at all. Tab reaches them only
after every other control on the screen, since the overlay comes last in
traversal order (web: Tab, Tab from the button gave "After m01", then
"m01 Name"). Escape closes the menu only while focus is on the button;
from "After mNN" it does nothing and the menu stays open. Flutter's own
test "MenuAnchor tab traversal works" says directional traversal "doesn't
work until a menu item is focused". `CupertinoMenuAnchor` without
`autofocus` (m05) puts focus on its "Menu Scope", and Down reaches the
first item from there.

### Out of scope, with the reason

- m07 `CupertinoContextMenu`: opens on a long press; on the web it takes
  no keyboard focus (Tab went past it, and Enter did nothing); a
  keyboard on Android and iOS was not tried. It is a context menu, not
  a menu button.
- m08 `DropdownMenu`: a text field plus a button, an editable combo box
  (web `<input data-semantics-role=text-field>` with an unnamed button).
  That is the APG Combobox pattern, not Menu Button.
- m09 `MenuBar`: a menu bar; Tab goes past it on the web and in the
  widget test (the APG Menubar pattern, next to C16).

## Read in the SDK source (3.47.5), for the causes

- `widgets/app.dart`, `_defaultWebShortcuts`: on the web the four arrow
  keys are `ScrollIntent`, not `DirectionalFocusIntent`. `MenuAnchor`'s
  panel puts its own `_kMenuTraversalShortcuts` (arrows to
  `DirectionalFocusIntent`, Escape to `DismissIntent`) round the items
  (`material/menu_anchor.dart`), and `CupertinoMenuAnchor` does the same
  (`cupertino/menu_anchor.dart`). `PopupMenuButton`'s menu
  (`material/popup_menu.dart`) has no `Shortcuts` at all, so on the web
  its arrow keys scroll and do not move focus: the m03 and m04 web
  result.
- `material/menu_anchor.dart`: `MenuItemButton` builds a
  `TextButton(isSemanticButton: kIsWeb ? true : null)`, a button on the
  web only, with no `SemanticsRole.menuItem`; the panel sets no
  `SemanticsRole.menu`. `RawMenuAnchor.open` focuses `childFocusNode`,
  not an item; `childFocusNode` is documented for traversal "from the
  menu back to the controlling button".
- `cupertino/menu_anchor.dart`: the panel is `Semantics(scopesRoute:
  true, explicitChildNodes: true)` with no role; each `CupertinoMenuItem`
  is `MergeSemantics` with `onDismiss` and no button flag.
- `material/popup_menu.dart`: the menu is `Semantics(role:
  SemanticsRole.menu, scopesRoute, namesRoute)` on a route
  (`showMenu`); `PopupMenuItem` has `SemanticsRole.menuItem` and the
  button flag. `PopupMenuButton(icon:)` builds an `IconButton` in
  `Semantics(expanded: _isMenuExpanded)`; with `child:` it builds
  `Semantics(expanded:)` round `Tooltip(InkWell)`, which is not a
  button (FL-401).
- Web engine `semantics/menus.dart`: `role=menu` with `aria-owns`;
  `role=menuitem`, with `aria-haspopup=menu` only when the menu item has
  an expanded state. No semantics property puts `aria-haspopup` on a
  `role=button` element.
- Android embedding `AccessibilityBridge`: the menu role becomes class
  `android.widget.Spinner` with `setCanOpenPopup(true)` on the menu's own
  node; the menu item role becomes `android.view.MenuItem`.
- iOS engine: no mapping for the menu or menu item roles, and no
  expanded state (FL-260).

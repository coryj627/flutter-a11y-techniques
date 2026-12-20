# F13 probe: what Flutter's selects and pickers give assistive technology, and what the keyboard does with them

Run on 2026-12-18, Flutter 3.47.5, before any F13 device test was
written. The fixture is `probe.dart.txt`, a second entry point and not
part of the app. Each fixture is a `Scaffold` with a button "Before
pNN", the control (choices "pNN Card", "pNN Transfer" and "pNN Voucher",
label "pNN Payment type" where it has one), room for its list, a button
"After pNN", then three lines: "pNN chosen: …", "pNN open: …" (from the
widget's own callbacks, where it has them) and "pNN focus: …" (what has
Flutter's keyboard focus, printed with `debugPrint` on every change).

| # | Fixture |
| --- | --- |
| p01 | `DropdownButton`, as its own sample (no label) |
| p02 | p01 in `Semantics(label: 'p02 Payment type')` |
| p03 | `DropdownButtonFormField` with `InputDecoration(labelText:)` |
| p04 | `DropdownMenu` with `label:`, defaults (editable; F15's) |
| p05 | `DropdownMenu` with `label:` and `selectOnly: true` |
| p06 | p05 with `requestFocusOnTap: true` |
| p07 | `CupertinoPicker` inline, a `Text` label above it |
| p08 | p07 in `Semantics(label:)` |
| p09 | `CupertinoButton` opening a `CupertinoPicker` in `showCupertinoModalPopup` (Flutter's sample) |
| p10 | p03 with the middle item `enabled: false` |
| p11 | p03 with no value and a hint, "Choose one" |
| p12 | p07 as `MergeSemantics(Semantics(label:))` |
| p13 | p03 in `Semantics(role: SemanticsRole.comboBox)` (hand-built; measured, not a candidate) |
| p14 | `DropdownMenu(selectOnly: true)` with its defaults, with `requestFocusOnTap: true`, with `showTrailingIcon: false`, and with both (widget test, as Android and as iOS) |
| p15 | F13 `bad-select-only-menu` with both parameters, on the web (Chromium) |

How each platform was looked at, and the raw output:

- Widget tests, as Android and as iOS: `probe_test.dart.txt`
  (`flutter_test.txt`, lines `F13FT`): the semantics nodes closed, opened
  by a tap and opened by Enter; from keyboard focus on the control, each
  key sequence with the three lines after each key; `popRoute` with the
  list open.
- Web: Chromium, Playwright, `f13_probe.spec.js.txt` with
  `f13probe.config.js.txt`, against `flutter build web -t lib/probe.dart
  -o build/web_probe` (`web.txt`, lines `F13WEB`): every attribute of
  the control's and the list's elements, and Chromium's accessibility
  tree for them; DOM focus and the app's lines after each key; the
  browser's Back.
- Android: Pixel 10a emulator, Android 17, 1080 by 2424 at 420 dpi.
  `ProbeF13Test.kt.txt`, run by `probe_android.py.txt` with `am
  instrument`: `tree` (`android-tree.txt`), every node closed and once
  the click action opened it, with `getExpandedState()` and
  `canOpenPopup()`; `keys`, the key sequences with `input keyevent`;
  `talkBack` (`android-talkback.md`, markers in
  `android-talkback-markers.txt`), with TalkBack on through the
  project's `tool/talkback.py`.
- iOS: iPhone 17 simulator, iOS 27. `ProbeF13UITests.swift.txt`, run by
  `ios_probe.sh.txt` (`ios.txt`): `testTree`, `testKeys` (Escape as
  Command+period, I08) and `testVoiceOver`. `testVoiceOver` stopped at
  p07, where its double tap found no element; the popup (p09) was not
  measured with VoiceOver here, and is in the F13 VoiceOver test.
- Web, VoiceOver: `web-voiceover-first-recording-popup.md`, the popup
  picker's rows of F13's first web VoiceOver recording, kept because the
  walk that made them (Up and Escape passed to the page in the open
  popup) is no longer run: Up did not step the picker, Escape closed the
  popup.
- p14: `p14_dropdownmenu_params_probe_test.dart.txt` (`p14_flutter_test.txt`,
  lines `F13P14`): after two Tabs, the focus node and every semantics node
  marked focused; after Enter and Down, the same; then `popRoute`. With
  both parameters the field is the stop, "Payment type = Card" marked
  focused, and after Down its value is Transfer (FL-643 gone); with the
  defaults or one of them, no node is focused. `popRoute` is never
  handled by the app and the list stays built (FL-481), whatever the
  setting. (With `showTrailingIcon: false` alone, focus stayed on Before
  and Enter pressed it, so the list was not opened there.)
- p15: `f13_p15_probe.spec.js.txt` against `flutter build web` of the
  example with both parameters (`web_p15.txt`, lines `F13P15`): the field
  is still `role=button` with no name and no value (Chromium's tree:
  `button ""`), the second Tab leaves DOM focus on Back, and Enter, Down
  and Enter choose Transfer (FL-642 unchanged).

## Results, per requirement (section 4 of the spec)

"Widget" is the widget test, Android and iOS alike unless marked. "✓"
meets the requirement, "✗" does not.

### The control

| Requirement | p03 `DropdownButtonFormField` | p05 `DropdownMenu(selectOnly:)` | p07 / p12 `CupertinoPicker` |
| --- | --- | --- | --- |
| R1 name | ✓ in part, all: the label is the start of a name that also holds the value: widget label "p03 Payment type\np03 Card"; Android `Button` desc the same; iOS button label the same; web `role=button` "p03 Payment type p03 Card". p01 (no label) is "p01 Card" alone; p02's `Semantics(label:)` gives p03's name | Widget: label "p05 Payment type", value "p05 Card"; Android `Button` text "p05 Card", hint "p05 Payment type"; iOS button "p05 Payment type", value "p05 Card"; **web: `role=button` with no name and no text** (FL-642) | p07: two nodes, the `Text` and the picker (Android `View` "Payment type" and `SeekBar` "Card"; iOS static text and an adjustable element with the value). p12: one node: Android `SeekBar` "p12 Card, p12 Payment type"; iOS label "p12 Payment type" with the value. Web: the label on the `flt-semantics` element, an unnamed `<input type=range>` (FL-028) |
| R2 a list to choose from | ✗ all: a button (FL-640). p13's comboBox role throws "Missing checks for role SemanticsRole.comboBox" in a debug build | ✗ a read-only text field in a button (FL-640) | ✗ an adjustable node, no role (FL-640) |
| R3 value apart from the name | ✗ the value is in the name; value empty | ✓ off the web (Android text, iOS value); ✗ web | ✓ value |
| R4 open or not | Android `collapsed` closed; open, the button leaves the tree under the menu's route. Web `aria-expanded=false` likewise. iOS none (FL-260) | Widget: expanded false, then true when open. iOS: VoiceOver "Collapsed" (a hint). Web: `aria-expanded` on the unnamed button | not applicable |

### The open list

| Requirement | p03 | p05 |
| --- | --- | --- |
| List and item roles | Widget `SemanticsRole.menu` "Popup menu" with `menuItem` buttons; Android `Spinner` (`canOpenPopup` true) of `MenuItem`s; web `role=menu` with `aria-owns`, `menuitem` items; iOS buttons | Widget: items with no role and no button flag, two nodes each; Android `View`s; web `role=button`; iOS static text |
| The chosen item says it is chosen | ✗ all: no selected, checked or toggled state, no `aria-selected` (FL-641). The chosen item has keyboard focus when the list opens; that is all | ✗ all; the highlight is painted, not focus (FL-643) |
| A disabled item (p10) | ✗ menu item and button with no enabled state, no actions; web `menuitem` with no `aria-disabled` (FL-646) | not measured |
| Screen reader goes into the list | TalkBack "Popup menu / p03 Card / 1 of 3. In list. 3 items"; VoiceOver "p03 Card Button", then "p03 Transfer Button", "p03 Voucher Button", "Dismiss" | VoiceOver's double tap did not open it (open line "no"); its moves read "p05 Card", "p05 Transfer", "p05 Voucher" as text |

### The keyboard

| Requirement | p03 (and p01) | p05 | p07 / p09 |
| --- | --- | --- | --- |
| Enter and Space open on the chosen item | ✓ widget, Android, iOS, web | Tab from Before goes to the trailing `IconButton` (no node, FL-643); Enter and Space open; focus stays on the icon or the field | ✗ no stop on the picker (FL-644). p09: Enter and Space press the button off the web; on the web Space only (FL-002) |
| Down and Up move, stop at the ends | ✓ all | the highlight moves, focus does not (FL-643) | ✗ (FL-644). Web p09: the browser's Tab reaches the range input in the popup, and the arrow keys step it |
| Home, End, letters | ✗ nothing (FL-782, FL-645) | ✗ | ✗ |
| Enter or Space chooses, closes, focus back on the control | ✓ all | ✓ Enter chooses the highlighted entry | not applicable |
| Escape closes with nothing chosen | ✓ all (iOS with Command+period) | ✓ | p09: ✓ closes the popup |
| Tab in the open list | moves to the next item; the menu stays (FL-781) | leaves the field | not applicable |
| Back | closes the menu (Android key and global action, browser Back, widget `popRoute`) | ✗ pops the screen with the list open (FL-481) | p09: closes the popup |

### TalkBack (`android-talkback.md`)

- p01 closed: "collapsed. / p01 Card / Button"; p03 closed: "collapsed. /
  p03 Payment type p03 Card", then "Button": nothing says drop-down list.
- Activated: "Popup menu / p01 Card / 1 of 3. In list. 3 items"; the
  items "p01 Transfer / 2 of 3", "p01 Voucher / 3 of 3"; nothing says
  which is chosen.
- Back: "Dismiss / Out of list / collapsed".
- The walk lost its place at p05 (TalkBack's focus went to the app bar);
  p05 to p13 with TalkBack are in the F13 TalkBack walk, not here.

### VoiceOver on iOS (`ios.txt`)

- p01 "p01 Card Button"; p03 "p03 Payment type p03 Card Button": no
  state (FL-260), no pop-up button.
- p05 "p05 Payment type p05 Card Button Collapsed".
- p07 "p07 Card adjustable Swipe up or down with one finger to adjust the
  value."; a swipe up, VoiceOver's increment: "p07 Transfer", and the
  chosen line followed.

## SDK source read

- `material/dropdown.dart`: `DropdownButton` builds
  `Semantics(button: true, expanded: …)` round the chosen item's widget;
  each menu item is `Semantics(role: SemanticsRole.menuItem)` round an
  `InkWell`, `autofocus` on the chosen one; the menu is a `PopupRoute`.
  No state on any item; no `Shortcuts` for Home, End or letters.
- `material/dropdown_menu.dart`: the field is `Semantics(button: true,
  expanded:)` round a read-only `TextField`, in
  `ExcludeSemantics(excluding: isButton && kIsWeb)`; the trailing
  `IconButton` in `ExcludeSemantics`; the list is a `MenuAnchor`
  overlay; the highlight is `currentHighlight`, painted.
- `cupertino/picker.dart`: `_RenderCupertinoPickerSemantics` sets value,
  increased value, decreased value and the increase and decrease
  actions; no `Focus`, no shortcuts.
- `semantics/semantics.dart`: `SemanticsRole.comboBox` exists;
  `_DebugSemanticsRoleChecks` has no check for it and throws.

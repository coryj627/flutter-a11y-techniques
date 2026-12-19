# Spec: F13 Select, picker, and listbox

Status: Draft 1 (2026-12-18), written with the build. Wave 6, remaining
forms. Flutter pin: 3.47.5.

A select is a control for choosing one value from a set: it shows the
value chosen, and opens a list, or turns a wheel, to choose another. Left
to others:

| Left out | Owner |
| --- | --- |
| Choosing several values from a list | F14 Multi-selection list |
| A combo box the user types into, or a list filtered by typing (`DropdownMenu` without `selectOnly`, `Autocomplete`) | F15 Combobox and autocomplete |
| Choosing a date or a time (`CupertinoDatePicker`, `showDatePicker`) | F16 |
| A segmented control (`SegmentedButton`, `CupertinoSlidingSegmentedControl`) | F17 |
| A menu of commands (`MenuAnchor`, `PopupMenuButton`, including `PopupMenuButton.initialValue`) | [C14 Menu and menu button](C14-menu-button.md) |
| A group of radio buttons, the other way to choose one of a few | [F08 Radio group](F08-radio-group.md) |
| What closes a list or a popup, in general | [I08 Dismiss and escape](I08-dismiss-and-escape.md) |

The boundary with F15 is typing: a `DropdownMenu` with `selectOnly: true`
is a select (here); without it, it is an editable combo box (F15). The
boundary with C14 is what a choice does: here it sets a value the control
then shows; in C14 it runs a command.

## 1. Rule

A select has a name, says that it is a list to choose from, says the
value chosen apart from its name, and says whether its list is open. Its
open list and the items in it say what they are, and which item is
chosen. From the keyboard, Enter or Space opens the list on the chosen
item, the arrow keys move, Enter or Space chooses and closes it back on
the control, and Escape closes it with nothing changed. A picker that
turns, as a wheel, is one control that a screen reader can step through,
named by its label, and reachable from the keyboard.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: no widget has the role of a select: a `DropdownButton` is a button whose name holds the value, a picker a seek bar ([FL-640](../flutter-limitations.md#fl-640)); the open list does not say which item is chosen ([FL-641](../flutter-limitations.md#fl-641)); a picker takes no keyboard focus ([FL-644](../flutter-limitations.md#fl-644)) | Limitation: FL-640; no expanded state on iOS at all ([FL-260](../flutter-limitations.md#fl-260)); FL-641; FL-644 | Limitation: FL-640; FL-641; FL-644 on a page; a picker's slider has no name, the label is on the element round it ([FL-028](../flutter-limitations.md#fl-028)), and with VoiceOver on it does not keep DOM focus ([FL-647](../flutter-limitations.md#fl-647)); Enter does not open the popup picker's `CupertinoButton` ([FL-002](../flutter-limitations.md#fl-002)) |

The three good examples are Flutter's own widgets through their own
documented parameters, with a picker merged with its visible label by
`MergeSemantics`. What each meets, per widget and platform; "yes" is
asserted by the widget test, and by the Android test, the iOS test or the
web spec on its platform:

| Requirement | `DropdownButtonFormField` (`good-form-field`) | `CupertinoPicker` (`good-picker`) | Picker in a popup (`good-popup-picker`) |
| --- | --- | --- | --- |
| R1: a name | Yes, on all three, as the start of a name that also holds the value (FL-640) | Android and iOS: yes. Web: on the element round an unnamed slider (FL-028) | Yes, on all three: the button's name is the label and the value; the picker in the popup is named as `good-picker` |
| R2: says it is a list to choose from | No, on all three: a button (FL-640) | No: a seek bar (Android), an adjustable element (iOS), a slider (web) | No: a button, then a picker as `good-picker` |
| R3: the value apart from the name | No: the value is in the name (FL-640) | Yes, on all three: the value | No for the button (FL-640); yes in the popup |
| R4: open or not | Android and web: collapsed only, never expanded, since the button leaves the tree under the menu. iOS: no (FL-260) | Not applicable: nothing opens | No, on all three |
| R5: the list and the chosen item | A menu of menu items on Android and the web, buttons on iOS; nothing says which is chosen, on all three (FL-641) | Not applicable | Not applicable |
| R6: Enter and Space open on the chosen item; Down and Up move; Home, End, type-ahead | Open and move: yes, on all three. Home and End: no ([FL-782](../flutter-limitations.md#fl-782)); type-ahead: no ([FL-645](../flutter-limitations.md#fl-645)). Tab stays in the menu ([FL-781](../flutter-limitations.md#fl-781)) | No key reaches the picker on a page (FL-644) | Android and iOS: Enter and Space open the popup, and no key reaches the picker in it (FL-644). Web: Space opens it, not Enter (FL-002); the browser's Tab reaches the slider and the arrow keys step it |
| R7: choose and close on the control; Escape closes | Yes, on all three; Back closes the menu | Not applicable | Escape and Back close the popup, on all three |
| R8: a picker from the keyboard | Not applicable | No, on all three (FL-644) | Web only, in the popup |

No platform applies: R2 is met by no widget anywhere, and there is no
documented parameter that gives a select role
(`Semantics(role: SemanticsRole.comboBox)` fails the framework's debug
check, FL-640). No example adds a hand-built fill.

## 3. WCAG 2.2 success criteria

- **4.1.2 Name, Role, Value**: the control's name, its role and its
  value, and the list's roles and the chosen item's state. Failed in part
  on every platform by every widget (section 2). `bad-no-label` fails
  the name; `bad-select-only-menu` fails name and value on the web
  ([FL-642](../flutter-limitations.md#fl-642)).
- **2.1.1 Keyboard**: every value must be reachable from the keyboard. A
  `CupertinoPicker` takes no keyboard focus
  ([FL-644](../flutter-limitations.md#fl-644)): on a page no key reaches
  it on any platform, and in a popup none does off the web.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The control has a name, its visible label | [iOS: Pickers](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Pickers.md) (the picker's label, not an `accessibilityLabel` that hides the value); [Android Views: Dropdown selection menus](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/DropdownSelectionMenus.md) (`labelFor`, or a `TextInputLayout` hint); [MDN: select](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select) (`<label>`) |
| R2 | The control says it is a list to choose from | Android Views: Dropdown selection menus ("Drop down list"); MDN: select (role `combobox`); [APG: select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/) |
| R3 | The control says the chosen value, apart from its name | iOS: Pickers; APG: select-only combobox (the combobox's value) |
| R4 | The control says whether its list is open | APG: select-only combobox (`aria-expanded`) |
| R5 | The open list and its items have their roles, and the chosen item says it is chosen; a disabled item says it is disabled | [APG: Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) (`listbox`, `option`, `aria-selected`); [MDN: option](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option) and [MDN: optgroup](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/optgroup) (options, groups, `disabled`) |
| R6 | Enter or Space opens the list on the chosen item; Down and Up move; Home and End go to the first and last item; a typed letter goes to the next item that starts with it | APG: select-only combobox; APG: Listbox (Home, End and type-ahead recommended) |
| R7 | Enter or Space chooses an item and closes the list back on the control; Escape closes it with nothing changed | APG: select-only combobox; iOS: Pickers (focus goes back to the control after a choice) |
| R8 | A picker is reachable and usable from the keyboard | WCAG 2.1.1; iOS: Pickers (a wheel picker's gaps: no keyboard and no Voice Control, measured there in SwiftUI) |

Flutter references for the mechanisms used:

- [`DropdownButtonFormField`](https://api.flutter.dev/flutter/material/DropdownButtonFormField-class.html), with `InputDecoration(labelText:)`
- [`DropdownButton`](https://api.flutter.dev/flutter/material/DropdownButton-class.html), as its own sample (`bad-no-label`)
- [`DropdownMenu.selectOnly`](https://api.flutter.dev/flutter/material/DropdownMenu/selectOnly.html) (`bad-select-only-menu`)
- [`CupertinoPicker`](https://api.flutter.dev/flutter/cupertino/CupertinoPicker-class.html) and its sample's `showCupertinoModalPopup`
- [`MergeSemantics`](https://api.flutter.dev/flutter/widgets/MergeSemantics-class.html), to name a picker by its visible label

## 5. Examples

Every example is the same checkout form: a title, Checkout; a status line,
"Paying by: Card", so that a test can see which value was chosen; the
control, for a payment type of Card, Transfer or Voucher, with Card
chosen at the start; and a button, Pay. No good example is a custom
solution: each is a Flutter widget through its own documented
parameters, and the register,
[custom-solutions.md](../custom-solutions.md#f13-select-picker-and-listbox),
lists `good-form-field` and `good-popup-picker`'s button as not custom,
and the picker, merged with its visible label, as borderline.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs met |
| --- | --- | --- | --- | --- |
| `good-form-field` | Material | `DropdownButtonFormField` with a label | `DropdownButtonFormField(initialValue:, decoration: InputDecoration(labelText: 'Payment type'), items:, onChanged:)` | R1 (the label is the start of a name that holds the value too, FL-640), R4 (not on iOS, FL-260), R6 (not Home, End or type-ahead, FL-782, FL-645), R7, on all three |
| `good-picker` | Cupertino | `CupertinoPicker` named by its label | `CupertinoPicker` in a `MergeSemantics` with the `Text` above it; rows from the text scaler | R1 and R3 on Android and iOS (on the web the label is on the element round the slider, FL-028); not R8 (FL-644) |
| `good-popup-picker` | Cupertino | `CupertinoPicker` in a popup | The sample's `CupertinoButton`, showing the label and then the value, opening the picker of `good-picker` in `showCupertinoModalPopup` | R1 (label and value one name, FL-640), R3 in the popup, R7 (Escape and Back close it); R8 only on the web, in the popup (FL-644); Enter does not open it on the web (FL-002) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-label` | `DropdownButton` as its own sample builds it, with "Payment type" as plain text beside it: the button's name is only the value, "Card" | R1 | 4.1.2, on all three |
| `bad-select-only-menu` | `DropdownMenu(selectOnly: true, label:)`, as its documentation says to make a select, with `requestFocusOnTap: true` and `showTrailingIcon: false`. The defect: on the web the control is a button with no name and no value, and its keyboard focus is on no element (FL-642). A documented exception to one defect: on every platform Back leaves the screen with the list open (FL-481), which comes with the widget, no parameter removes (probe p14), and cannot be separated without a hand-built control. The two parameters remove FL-643 off the web (probe p14): the field is the keyboard stop, a node whose value is the highlighted entry; FL-643 is asserted on a `DropdownMenu` with its defaults in the widget test's limitations group | R1, R3 (web); FL-481 | FL-642: 4.1.2 on the web; FL-481: none on its own, since Escape closes the list (no keyboard trap, 2.1.2) |

Not built:

- **A listbox.** No Flutter widget is a list of options that stays on
  the screen, and no semantics role is `listbox` or `option`
  (`SemanticsRole` has neither). The nearest widget is a `RadioGroup`
  ([F08](F08-radio-group.md)).
- **`DropdownMenu` without `selectOnly`, and `DropdownMenuFormField`.**
  An editable combo box (F15); the form field wraps the same widget
  (probe p04 to p06).
- **`Semantics(role: SemanticsRole.comboBox)` round a dropdown** (probe
  p13): the framework's debug check for the role is not written, and a
  debug build throws ([FL-640](../flutter-limitations.md#fl-640)). It
  would be a hand-built fill in any case.
- **A disabled item** (`DropdownMenuItem(enabled: false)`, probe p10): it
  is not marked disabled ([FL-646](../flutter-limitations.md#fl-646));
  recorded, not an example.
- **A widgets-layer picker** (`ListWheelScrollView`): it has no
  semantics and no keys of its own; the value, the adjust actions and the
  keyboard would all be hand-built.
- **`DropdownButtonFormField` with no value and a hint** (probe p11):
  read as "Payment type Choose one"; it adds nothing the good example
  does not show.

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by what a key does there (iOS). Each test that says a key does nothing
reads again a second later, and shows in the same test that keys arrive.
The open list is identified by its three items, the example's screen by
its status line ("Paying by: …"), the technique's own screen by its
title. "Chosen" means the status line says the new value.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, closed and open; 200% text at 320 by 640 with the last value chosen. As Android and as iOS: a `DropdownButton` a button labelled "Payment type\nCard" (`bad-no-label`: "Card", the label a node of its own) with an empty value, expanded false, no role; open, a `SemanticsRole.menu` "Popup menu" of `menuItem` buttons with no selected, checked or toggled state and no value (FL-641), the control out of the tree; the name follows the choice. A picker one node labelled "Payment type" with the value Card, the increased value Transfer, no role, no button flag, no slider flag; increase and decrease and a drag change the value. The popup picker's button "Payment type\nCard" with no expanded state; the popup's picker named and adjustable; `popRoute` closes it. `DropdownMenu` (off the web): a read-only text field and a button with its label and its value, and "Collapsed" as a hint on iOS; its entries with no role and no state. Keys: Enter and Space open on the chosen item; Down and Enter choose; Down and Up stop at the ends; Escape closes with nothing chosen and focus on the control; End, "v", "t" and Home do nothing (FL-782, FL-645) with Down as the control; Tab moves in the menu and it stays (FL-781); Tab goes from Back past a picker to Pay (FL-644); in the popup Down and Tab do nothing and Escape closes it; `bad-select-only-menu`'s first stop is the field, a node reported focused, whose value follows the highlight as Down moves it, then Enter chooses; with its defaults a `DropdownMenu`'s first stop is the trailing `IconButton`, which no node reports, and Down moves a highlight while no node has focus (FL-643, in the limitations group). `popRoute` closes a `DropdownButton`'s menu, and leaves the screen with a `DropdownMenu`'s list open, after Escape has closed it once (FL-481) |
| L3 web | A `DropdownButton` `role=button` named "Payment type Card" with `aria-expanded=false`, and no `combobox`, `listbox` or `option` in Chromium's tree (FL-640); its menu `menu` of `menuitem` with no `aria-selected`, `aria-checked` or `aria-current` (FL-641). Keys as on L1. A click on an item chooses it; the browser's Back closes the menu. Pickers: the label on the wrapper and an unnamed slider (FL-028); the mouse wheel moves the picker; Tab skips it both ways (FL-644); a programmatic `focus()` on the slider and ArrowUp step it, as a screen reader's cursor does. The popup: Enter on its button does nothing and Space opens it (FL-002); Down does nothing; the browser's Tab reaches the slider and ArrowUp, ArrowRight and ArrowDown step it; Escape and the browser's Back close it. `DropdownMenu`: the field `role=button` with `aria-expanded` and no name, text or `tabindex`, and neither "Payment type" nor "Card" on the page (FL-642); its entries plain buttons; the second Tab leaves DOM focus on Back while Enter, Down and Enter choose Transfer (FL-642); the browser's Back leaves the screen |
| L3 Android | A `DropdownButton` an `android.widget.Button` with the description "Payment type\nCard" (`bad-no-label`: "Card", the label a `View` of its own), no text or hint, `canOpenPopup` false, collapsed on Android 16 and later; open, one `Spinner` that can open a popup, `MenuItem`s none checkable, checked or selected and with no state description, the control gone; a click on Transfer chooses it. The picker a `SeekBar` "Card, Payment type", scroll forward only at the start; the actions change the value. The popup picker a `Button` "Payment type\nCard" with an undefined expanded state; its popup's `SeekBar`; the global Back closes it. `DropdownMenu`: a `Button` with the text Card and the hint "Payment type", not editable, collapsed; the expand action opens it; its entries neither `MenuItem` nor checked. Keys by `isFocused`, as L1; Back key and global Back close a `DropdownButton`'s menu and leave the screen with a `DropdownMenu`'s open (after Escape closed it once) |
| L3 iOS | A `DropdownButton` a button labelled "Payment type\nCard" (`bad-no-label`: "Card", the label static text) with no value; open, buttons none selected, the page gone; a tap on Transfer chooses it. The picker labelled "Payment type" with the value Card, not a button; a drag moves it. The popup picker's button "Payment type\nCard"; its popup's picker. `DropdownMenu`: a button "Payment type" with the value Card. Keys: two Tabs, Enter, Down, Enter choose Transfer, then Space, Up, Space choose Card; Escape (Command+period) closes with nothing chosen, judged only once the app's key log has counted it, up to three launches (I08); in the popup, Down, Tab and Down leave the picker on Card |
| L4 TalkBack | Whole utterances (`== A / B`), each row exactly: the control ("collapsed. / Payment type Card / Button"), opened ("Popup menu / Card / 1 of 3. In list. 3 items", nothing chosen, FL-641), Transfer ("Transfer / 2 of 3") and chosen in each `DropdownButton` example, where the menu closes and TalkBack's focus goes to the app bar's Back, not the control (FL-777); the picker ("Card, / Payment type / Slider") and its change; the popup's button, opened (TalkBack goes into the popup's picker by itself) and its change; the `DropdownMenu`'s field ("Payment type / collapsed. / Card / Button") |
| L4 VoiceOver iOS | The control; a double tap on a `DropdownButton` and the move forward after it; a picker's swipe up, VoiceOver's increment; the popup's button, opened, and its picker's increment; the `DropdownMenu`'s field. Each compared whole |
| L4 VoiceOver web | Judged in `web_tests/vo/f13_vo_walks.js`, each row's phrases as a whole list, in order, VoiceOver's hints taken out: VoiceOver's cursor moved back from Pay onto the control (`control`: "Payment type Card collapsed button", "Card collapsed button", "Payment type Card button", and for `bad-select-only-menu` "collapsed button", FL-642); on `good-picker` DOM focus given to the slider, read "Card slider Payment type group" (FL-028); VoiceOver's activation (`opened`: "Card menu item (2 of 4) menu Popup menu", the wrong places of FL-776 and no state, FL-641; the popup "Payment type"; the `DropdownMenu`'s list "Card button Transfer button Voucher button expanded button, group"); Down and Enter in a `DropdownButton`'s menu (`moved`, `chosen`, where the barrier "Dismiss group" is read, then the control with its new value); Tab into the popup's slider (`picker`). After the speech the page is read, one reading at a time, and judged with it: the status line, menus, list entries, sliders, and what has DOM focus (`STATE`), so a row is right only when its speech and every reading are (the chosen value is the `chosen` row's status). Each row's verdict so far is held on every new phrase and after every reading, so a wrong phrase or reading fails the run even if a later step throws and a retry passes (`tool/test_voiceover_web_f13.py`). No row may be silent: a silent row is wrong, and there is no liveness capture. Under VoiceOver DOM focus is on no element once VoiceOver reads a Flutter picker's slider (`good-picker` after focus is given to it, the popup after Tab), where the keyboard suite without VoiceOver finds it on the slider; `plain-range`, a native range input in a group named "Payment type", walked the same way as the control, keeps it ("slider") both times (FL-647). The pickers are read, not stepped (section 7, "Not done yet") |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/f13](../evidence/probes/f13/README.md), with the raw
output of each platform, a table per requirement, and the SDK source read
for each cause.

- **No select role** (FL-640): a `DropdownButton` is a button whose name
  holds its value; a `DropdownMenu` a read-only text field in a button; a
  `CupertinoPicker` an adjustable node. `SemanticsRole.comboBox` exists
  but no widget uses it, and its debug check throws (probe p13).
- **The open list marks nothing chosen** (FL-641). A `DropdownButton`'s
  menu is a route with the menu role ("Popup menu" to TalkBack) and menu
  items; keyboard focus on the chosen one is all that tells it apart.
- **`DropdownMenu` with `selectOnly`, the documented way to make a
  select from it, is worse on the web** (FL-642): no name, no value, no
  focusable element. With its default focus settings its list also moves
  a highlight, not focus, from a first stop with no node (FL-643);
  `requestFocusOnTap: true` and `showTrailingIcon: false` put keyboard
  focus on the field off the web, a node whose value is the highlighted
  entry (probe p14), and `bad-select-only-menu` uses them. Back still
  leaves the screen with the list open (FL-481): no parameter changes
  that.
- **`CupertinoPicker` takes no keyboard focus** (FL-644). On the web, in
  a popup with nothing else to focus, Flutter leaves Tab to the browser,
  which reaches the range input, and the arrow keys step it.
- **`DropdownButton`'s keys**: Enter and Space open on the chosen item,
  Down and Up move and stop at the ends, Enter and Space choose, Escape
  closes; focus goes back to the control. Home, End and letters do
  nothing (FL-782, FL-645); Tab stays in the menu (FL-781).
- **Back**: a `DropdownButton`'s menu and `showCupertinoModalPopup` are
  routes, and Back closes them; a `DropdownMenu`'s list is an overlay,
  and Back leaves the screen (FL-481).
- **A `DropdownMenu`'s field has an expanded state that follows its
  list** (false, then true while open, in the widget test; "expanded
  button" to VoiceOver in Chromium), where a `DropdownButton`'s button
  leaves the tree under its menu and is never expanded (FL-777). On iOS
  the field's state reaches VoiceOver only as a hint, "Collapsed"
  (probe p05), not as a state (FL-260).
- **TalkBack after a choice**: its focus goes to the app bar's Back, not
  the control, since the control was out of the tree under the menu
  (FL-777). VoiceOver on iOS goes into the menu on its chosen item.
- **On the web the menu's items have the wrong places**, "2 of 4" for
  the first of three (FL-776).
- **A disabled item** is not marked disabled (FL-646, probe p10).
- **Labels**: `InputDecoration(labelText:)` names a
  `DropdownButtonFormField`; `Semantics(label:)` round a `DropdownButton`
  (p02) gives the same name. A `CupertinoPicker` with a `Text` above it
  is two nodes (p07); `MergeSemantics` makes one, named by the label
  with the value as its value (p12, and the examples).

**Not done yet.** Android before 16; a real Android keyboard; Switch
Access, Switch Control and Voice Control; VoiceOver in WebKit;
right-to-left; `optgroup`-like groups (no Flutter widget has them).
Stepping a picker with VoiceOver on the web: in the first web recording,
with the popup open, VoiceOver's cursor on its group ("Payment type
group") and DOM focus on no element, Up passed to the page did not step
the picker, in all three attempts, and Escape then closed the popup
(`docs/evidence/probes/f13/web-voiceover-first-recording-popup.md`). The
inline picker was not reached that way, and VoiceOver's own commands for
a slider were not tried; nothing was compared with a native range input,
so this is not a limitation entry, and the walk now reads the pickers
without stepping them.

## 8. What is handed on

- **F14 Multi-selection list**: no widget marks an item of a list as
  chosen (FL-641), and `SemanticsRole` has no `listbox` or `option`. A
  `DropdownButton`'s menu items carry no state at all; a list of
  `CheckboxListTile`s is the likely source material.
- **F15 Combobox and autocomplete**: `DropdownMenu` without `selectOnly`
  (probe p04) is an editable text field in a button, with its label and
  its value off the web; with `selectOnly` on the web it loses both
  (FL-642). Its list is a `MenuAnchor` overlay: the highlight is not
  focus and nothing says which entry is highlighted (FL-643), its first
  keyboard stop is the trailing icon, which has no node (off the web
  `requestFocusOnTap: true` and `showTrailingIcon: false` fix both,
  probe p14), Back pops the
  screen under it (FL-481), and its entries are plain buttons with no
  state. `SemanticsRole.comboBox` cannot be used (FL-640).
- **F16 Date and time**: `CupertinoDatePicker` is built from the same
  wheel as `CupertinoPicker`, so expect FL-644 and FL-028 there.
- **I08**: the routes here close on Escape and Back; the overlay does not
  close on Back.

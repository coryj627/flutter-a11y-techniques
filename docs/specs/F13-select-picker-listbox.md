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

SECTION2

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
lists `good-form-field` as not custom and the two pickers, merged with
their visible label, as borderline.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs met |
| --- | --- | --- | --- | --- |
| `good-form-field` | Material | `DropdownButtonFormField` with a label | `DropdownButtonFormField(initialValue:, decoration: InputDecoration(labelText: 'Payment type'), items:, onChanged:)` | R1 (the label is the start of a name that holds the value too, FL-640), R4 (not on iOS, FL-260), R6 (not Home, End or type-ahead, FL-782, FL-645), R7, on all three |
| `good-picker` | Cupertino | `CupertinoPicker` named by its label | `CupertinoPicker` in a `MergeSemantics` with the `Text` above it; rows from the text scaler | R1 and R3 on Android and iOS (on the web the label is on the element round the slider, FL-028); not R8 (FL-644) |
| `good-popup-picker` | Cupertino | `CupertinoPicker` in a popup | The sample's `CupertinoButton` showing the value, in a `MergeSemantics` with its label, opening the picker of `good-picker` in `showCupertinoModalPopup` | R1 (label and value one name, FL-640), R3 in the popup, R7 (Escape and Back close it); R8 only on the web, in the popup (FL-644); Enter does not open it on the web (FL-002) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-label` | `DropdownButton` as its own sample builds it, with "Payment type" as plain text beside it: the button's name is only the value, "Card" | R1 | 4.1.2, on all three |
| `bad-select-only-menu` | `DropdownMenu(selectOnly: true, label:)`, as its documentation says to make a select. On the web the control is a button with no name and no value (FL-642); its list's highlight is no focus, and its first keyboard stop has no node (FL-643), on all three | R1, R3 (web) | 4.1.2 on the web |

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

SECTION6

## 7. What the build found (Flutter 3.47.5)

SECTION7

## 8. What is handed on

SECTION8

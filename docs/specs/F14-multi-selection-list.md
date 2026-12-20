# Spec: F14 Multi-selection list

Status: Draft 1 (2026-12-19), written with the build. Wave 6, batch 8
([plan](../plan.md)). Flutter pin: 3.47.5.

A list from which several items can be chosen: toppings on a pizza, the
fruits someone likes. This spec covers the list's name, what says that
several items can be chosen, each item's state, choosing with a tap and the
keyboard, and the keys that move in the list. A list from which one item is
chosen (a select, a picker, a single-choice listbox) is F13; a combobox and
autocomplete are F15; a segmented control, with its multi-select toggles,
is F17. A plain list's roles are [S08](S08-list-semantics.md), a single
checkbox [F07](F07-checkbox.md).

## 1. Rule

The list has a name, its visible label, and that label says several items
can be chosen. Assistive technology is told that it is a list from which
several items can be chosen, and of every item whether it is chosen. A tap,
or Space on the item with focus, chooses or unchooses that item and no
other. Tab reaches the list, the arrow keys move between its items, and
moving does not change the choice.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation | Limitation |

What each requirement (section 4) gets with the good example,
`good-checkbox-list`:

| Requirement | Android | iOS | Web |
| --- | --- | --- | --- |
| R1: a name, its visible label | Yes: a list named "Toppings, choose any" | Yes: an element with the label, read before the items | Yes: a list named by the label; VoiceOver says its name and "3 items" on the way in |
| R2: says several can be chosen | No: a list of checkboxes, with no number of items ([FL-650](../flutter-limitations.md#fl-650), [FL-311](../flutter-limitations.md#fl-311)) | No: a container of no kind ([FL-650](../flutter-limitations.md#fl-650), [FL-310](../flutter-limitations.md#fl-310)) | No: a list of list items, no listbox, no option, nothing multiselectable ([FL-650](../flutter-limitations.md#fl-650)) |
| R3: every item's state, both states | Checked: yes. Not checked: no state said ([FL-045](../flutter-limitations.md#fl-045)) | A switch, "on" or "off" ([FL-035](../flutter-limitations.md#fl-035)) | Yes: checked or not checked |
| R4: a choice changes that item only | Yes | Yes | Yes |
| R5: one Tab stop, arrow keys, Space | Each item is a Tab stop; Up and Down move; Space and Enter choose ([FL-791](../flutter-limitations.md#fl-791)) | The same as Android | Each item is a Tab stop; the arrow keys do not move ([FL-791](../flutter-limitations.md#fl-791)); Space and Enter choose |
| R6: moving does not choose | Yes | Yes | Yes (Tab only) |

No platform applies: R2 is met by no widget anywhere, and there is no
workaround with the widgets' own parameters. A listbox would take
hand-written roles and key handling, which this project does not build.

`bad-selected-tiles` is the iOS source's own pattern, a list of buttons
each "selected" or "Not selected": on Android and iOS it says both states,
where `good-checkbox-list` says no state for an unchecked item (Android) or
says "switch" (iOS). It is a bad example because on the web its state is
`aria-current` ([FL-201](../flutter-limitations.md#fl-201)), so it is not
good on every platform.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The list and its items are user interface components: their names, roles and states can be programmatically determined, and a change of state is notified to assistive technology |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | The label belongs to the list, the items belong to it, and which items are chosen is shown visually; each must be programmatically determinable |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The list has a name, its visible label, and the label says that several items can be chosen | [iOS: Multi-selection lists](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/MultiSelectionLists.md) (the container's `accessibilityLabel` matches the visible heading); [APG: Listbox](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/) (a listbox has a label); [MDN: select](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select) ("inform users they can select more than one option") |
| R2 | The list says it is a list from which several items can be chosen | APG: Listbox (role `listbox` with `aria-multiselectable="true"`, options with role `option`); MDN: select (`multiple`, implicit role `listbox`) |
| R3 | Every item says whether it is chosen, in both states | iOS: Multi-selection lists (the selected trait, and the value "Not Selected" on an item that is not); APG: Listbox (`aria-selected` or `aria-checked`, true or false, on every option) |
| R4 | Choosing an item chooses or unchooses that item only, and the new state is exposed | iOS: Multi-selection lists; APG: Listbox (multiple selection) |
| R5 | Tab reaches the list as one stop; Down and Up move between items; Space chooses or unchooses the item with focus; Home and End are recommended | APG: Listbox (keyboard interaction, multiple selection) |
| R6 | Moving focus does not change which items are chosen | APG: Listbox (in a multi-select listbox, focus and selection are separate) |

APG's optional keys for multiple selection (Shift+Up and Down,
Control+Shift+Home and End, Control+A) and type-ahead are not required here;
the tests show that none is given.

Flutter references for the mechanisms used:

- [`CheckboxListTile`](https://api.flutter.dev/flutter/material/CheckboxListTile-class.html)
- [`ListTile.selected`](https://api.flutter.dev/flutter/material/ListTile/selected.html)
- [`SemanticsRole`](https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html) (`list`, `listItem`)

Comparison bar: HTML `select multiple` (a listbox, multiselectable, with
options selected or not), APG's listbox markup, and a `fieldset` of
checkboxes, each measured in Chromium in the probe.

## 5. Examples

Every example is the same order form: its title, "Pizza order", a status
line that says what is chosen ("Chosen: Cheese"), the list of toppings
(Cheese, Olives, Peppers; Cheese chosen at the start), and a button, Order,
after it. The list has the list roles and is named by its visible label,
"Toppings, choose any", which is left out of the semantics so that it is
read once; each item stays a node of its own inside its list item. The
examples differ only in the widget for each item.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-checkbox-list` | Material | Three toppings, each a checkbox, checked or not | `CheckboxListTile(value:, onChanged:, title:)` in the named list | R1, R3, R4, R6 |

Nothing is custom: the register of custom solutions,
[custom-solutions.md](../custom-solutions.md#f14-multi-selection-list),
lists `good-checkbox-list` as not custom.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-selected-tiles` | `ListTile(selected:)` for each item, with the value "Not selected" on an item that is not chosen, as the iOS source builds it. On the web the engine writes `selected` as `aria-current`, so a chosen item is a "current item", not a selected one ([FL-201](../flutter-limitations.md#fl-201)). On Android and iOS it says "selected" and "Not selected" | R3 (web) | 4.1.2 (web) |
| `bad-check-mark-only` | `ListTile(onTap:)` with a check mark drawn beside a chosen item, and nothing else. Which items are chosen is shown by the mark alone: every item is a button that says nothing of the choice | R3 | 4.1.2, 1.3.1 |

`bad-selected-tiles`' defect is on the web only. Its value for a chosen
item is the empty string, not null: a value that goes from text to null
replaces the node, and TalkBack and VoiceOver on iOS then leave the item
for the app bar's Back ([FL-651](../flutter-limitations.md#fl-651)); with
the empty string the node stays, and the widget test asserts it.

Not built, and why:

- **A listbox.** No widget or role makes one ([FL-650](../flutter-limitations.md#fl-650)); a
  hand-built one (roles, `aria-multiselectable`, roving focus, arrow keys)
  would be a custom solution, which this project does not build.
- **Cupertino.** A `CupertinoListTile` with `onTap` takes no focus, has no
  button role and no state ([FL-400](../flutter-limitations.md#fl-400)): in
  the probe (p07) it was no keyboard stop and VoiceOver read each item by
  its name alone. A `CupertinoCheckbox` row would repeat F07's
  `good-cupertino`, assembled by hand (borderline there).
- **The widgets layer.** It has no control that can be chosen; anything
  there would be hand-built.
- **`FilterChip`s.** Chips are not a list, and they are a different control
  on each platform: selected on Android and iOS, a checkbox on the web
  ([FL-561](../flutter-limitations.md#fl-561)); in the probe (p05) Down
  moved by geometry, out of the chips.
- **`MenuAnchor` with `CheckboxMenuButton`s.** A menu of checkable items is
  C14's ground; its items have no role and Space does not open it with
  focus in the menu ([FL-776](../flutter-limitations.md#fl-776),
  [FL-778](../flutter-limitations.md#fl-778)).
- **A `ListView` of the items.** It gives Android the number of items, but
  no list on the web, and list items inside it fail the framework's check
  ([FL-312](../flutter-limitations.md#fl-312) to
  [FL-314](../flutter-limitations.md#fl-314)).
- **A named group instead of a list.** The same as F07's `good-group`; the
  list roles say more.
- **`bad-unnamed-list`.** A list with no name, the label as text beside it,
  is S08's and F07's defect, and adds nothing here.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | `SemanticsRole` has no listbox, option, grid or grid cell (FL-650). Every example, as Android and iOS: the list node with the list role and the label, holding three list items each with its item; the label once. `good-checkbox-list`: each item checked or not, not selected, no toggled state or button; tap and the semantics tap choose. `bad-selected-tiles`: selected true or false, the value "Not selected" on an item not chosen, a button. `bad-check-mark-only`: every item a button that is not selected, a chosen one too, and no checked state; the mark drawn. Every example keeps each item's node across a choice, and a value that goes from text to null replaces the node (FL-651, pinned). Keys: Tab reaches the first item, Space unchooses it, Down moves and chooses nothing, Space chooses, Enter chooses; each item is a Tab stop; Home, End, Control+A and Shift+Down do nothing, Down being the control. Guidelines in light and dark, and 200% text on a phone, for the good example |
| L3 web | Every example: a `list` named by the label, of three `listitem`s, each holding its item; no listbox, option, grid or multiselectable in Chromium's tree; the label not a separate element. `good-checkbox-list`: checkboxes with `aria-checked`, no `aria-selected` or `aria-current`, changed by a click. `bad-selected-tiles`: buttons with `aria-current` true or false and no `aria-selected` (FL-201), "Not selected" in an item's name. `bad-check-mark-only`: buttons with `aria-current="false"` on every item, a chosen one too. Keys: each item a Tab stop, then Order; Space and Enter choose; the arrow keys, Home, End, Control+A and Shift+Down move nothing and choose nothing (FL-791), Tab and Space being the control |
| L3 Android | Every example: an `android.widget.ListView` named by the label, with no collection information, and items with no collection item information; the label once. `good-checkbox-list`: `CheckBox` nodes, checked or not, not selected. `bad-selected-tiles`: `Button` nodes, selected or not, "Not selected" before an unchosen item's name. `bad-check-mark-only`: `Button` nodes, none selected. Keys from `input keyevent`: Tab to the first item, Space, Down, Space, Tab, Enter, Tab to Order |
| L3 iOS | Every example: the label once, as an element that is not static text; no table or collection view. `good-checkbox-list`: switches with the value 1 or 0 (FL-035). `bad-selected-tiles`: buttons, selected or not, the value "Not selected". `bad-check-mark-only`: buttons, none selected, no value. Keys: Tab, Space, Down, Space, Tab, Enter, Tab, Space |
| L4 TalkBack | For each example: the list, Cheese, Olives; Olives chosen with TalkBack's focus on it, and what follows; the status line; Olives again; Order after the list |
| L4 VoiceOver iOS | For each example: Cheese, Olives, the double tap on Olives and what follows, Olives again, each compared whole |
| L4 VoiceOver web | For each example, from DOM focus on Back: Tab into the list, Tab, Space, Shift+Tab, Tab, each row judged by whole utterances and by the page read after it (the status line, the items' role and state, DOM focus) |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in [evidence/probes/f14](../evidence/probes/f14/README.md).

- **No widget or role gives a listbox** ([FL-650](../flutter-limitations.md#fl-650)).
  Of the Flutter widgets that can each be chosen, `CheckboxListTile`,
  `FilterChip` and `CheckboxMenuButton` are checkboxes on the web, and
  `ListTile(selected:)` is a button with `aria-current`. Plain HTML
  `select multiple` and APG's listbox markup are listboxes, multiselectable,
  with options; a `fieldset` of checkboxes is a group. On Android
  `CollectionInfo` is set only on a scrolling node and never says several
  can be chosen (source read).
- **The list roles with a label name the list on all three.** On Android
  TalkBack says the list's name and "List", then "In list" with the name on
  the first item and "Out of list" with it after the last; no number of
  items ([FL-311](../flutter-limitations.md#fl-311)). On iOS the list is an
  element with the label, read before the items, of no particular kind
  ([FL-310](../flutter-limitations.md#fl-310)). On the web it is a `list`
  named by the label.
- **`ListTile(selected:)` is "current" on the web**
  ([FL-201](../flutter-limitations.md#fl-201)), as `IconButton(isSelected:)`
  is: `aria-current` true or false. Off the web it is selected or not, and
  says nothing while not, unless a value says "Not selected".
- **A value that goes from text to null replaces the node**
  ([FL-651](../flutter-limitations.md#fl-651)). In the probe the iOS
  source's pattern, `Semantics(value: chosen ? null : 'Not selected')`,
  sent TalkBack and VoiceOver on iOS to the app bar's Back after each
  choice (p04, p14). In a widget test the tile's node has a new id; with
  the empty string it keeps its id, which `bad-selected-tiles` uses.
- **Each item is a Tab stop of its own, and on the web the arrow keys do
  not move** ([FL-791](../flutter-limitations.md#fl-791)). Off the web Up
  and Down move between the tiles; Space and Enter choose on every
  platform; Home, End, Control+A and Shift+Down do nothing anywhere.
- **TalkBack says no state for an unchecked `CheckboxListTile`**
  ([FL-045](../flutter-limitations.md#fl-045)), and **VoiceOver on iOS
  reads it as a switch** ([FL-035](../flutter-limitations.md#fl-035)).
- **The change of state is announced on Android and the web, not on
  iOS.** After a choice TalkBack says "checked" for a checkbox and "Olives
  / selected" for a selected tile, and VoiceOver on the web "checked
  Olives checkbox" and, for the selected tile, its name alone. On iOS
  VoiceOver's current speech after the double tap is still what it said
  for the item before it, for every example; the new state is heard when
  VoiceOver comes back to the item. `bad-check-mark-only` is silent after
  a choice on Android and the web.
- **On the web VoiceOver gives the list's size**: "Cheese checked checkbox
  list Toppings, choose any 3 items" on the way in. TalkBack says no size
  ([FL-311](../flutter-limitations.md#fl-311)).
- **Shift+Tab sent through VoiceOver lost its Shift** in every attempt of
  the first web recording (focus went on to the next item), so the walk
  sends it by the page's keyboard; the first recording is kept in the
  probe folder.

**Not done yet.** No native Android multiple-choice list was compared, so
whether TalkBack would say anything for a collection whose selection mode
is multiple is not known. APG's optional keys for multiple selection are
shown to do nothing, not built. A disabled item, and a list longer than
the screen, are not examples.

F13, the single-choice list, is not merged yet; its entries are recorded
in F13 and not on this branch. Its FL-641 (an open list marks no item
chosen) is the single-choice counterpart of FL-650, and its FL-640 (no
select role; `SemanticsRole.comboBox` throws in debug) is why no role
from F13's side would help here either. F14 built no menu and no overlay,
so F13's findings on menus (FL-643, FL-776, FL-777) and on an overlay list
(FL-481) do not arise in its examples.

# F14 probe: lists from which several items can be chosen

Run on 2026-12-18, Flutter 3.47.5, before the F14 examples were written.
The fixture is `probe.dart.txt` (a second entry point, not part of the
app); its widget test is `probe_test.dart.txt` (output `flutter-test.txt`),
its web test `f14_probe.spec.js.txt` (output `web.txt`), its Android test
`ProbeF14Test.kt.txt` (output `android-tree.txt`, TalkBack in
`android-talkback.md`), and its iOS test `ProbeF14UITests.swift.txt`
(output `ios.txt`). The shell and Python files are the commands that ran
them under the device lock; they are text, not executables. Every
fixture's labels start with its number ("p13 Apple"); each has three
fruits, Apple chosen at the start, a button before and after.

## The fixtures

| # | Fixture | Web (Chromium) | Android | iOS |
| --- | --- | --- | --- | --- |
| p01 | `CheckboxListTile` ×3, a `Text` label above | checkboxes, `aria-checked` | `CheckBox`, checked or not, not selected | switches, value 1 or 0 |
| p02 | p01 in a named `Semantics` container (F07 `good-group`) | `role="group"` with the label, checkboxes inside | a `View` with the label | an element with the label |
| p03 | `ListTile(selected:, onTap:)` with a check icon | buttons, `aria-current` true or false | `Button`, selected or not | button, selected or not |
| p04 | p03 with `Semantics(value: chosen ? null : 'Not selected')` | "Not selected" in the name | "Not selected" before the name | the value "Not selected"; after a double tap VoiceOver went to Back ([FL-651](../../../flutter-limitations.md#fl-651)) |
| p05 | `FilterChip` ×3 in a `Wrap` | checkboxes ([FL-561](../../../flutter-limitations.md#fl-561)) | `Button`, selected or not | button, selected or not |
| p06 | `MenuAnchor` with `CheckboxMenuButton` ×3 | a button with the label; checkboxes in the open menu | a `Button` with the label | a button; switches in the open menu |
| p07 | `CupertinoListTile(onTap:)` with a check icon | buttons with no `tabindex`: no keyboard stop ([FL-400](../../../flutter-limitations.md#fl-400)) | a `View`, no state | static text, no state |
| p08 | `CupertinoListTile` with a `CupertinoCheckbox` | a group named by the tile, an unnamed checkbox inside | a `View` named by the tile, an unnamed `CheckBox` inside | an element named by the tile |
| p09 | a `ListView` of `CheckboxListTile`s | checkboxes, no list ([FL-312](../../../flutter-limitations.md#fl-312)) | collection information: 3 rows, 1 column, selection mode 0 (none); each item `selected=false` | as p01 |
| p10 | `Semantics(role: list)` of `Semantics(role: listItem)` round each `CheckboxListTile` | `list` of `listitem`s | the label as a `View`, then the `CheckBox`es; no named list | the label as static text, then the switches |
| p11 | a `ListView` of `ListTile(selected:)` | buttons, `aria-current`, no list | as p09: selection mode none, and the collection item `selected=false` on a selected `Button` | as p03 |
| p12 | p03 in a named container | as p02 with buttons | as p02 | as p02 |
| p13 | p10 named by its visible label | `list` named by the label | `ListView` named by the label, no collection information | element with the label, its frame round the items |
| p14 | p04 in p13's named list | as p04 inside the list | as p04; TalkBack went to Back after a choice (FL-651) | as p04 |
| p15 | `ListTile(onTap:)` with a check icon, no `selected`, in the named list | buttons, `aria-current="false"` | `Button`, not selected | button, no state |

The examples are p13 (`good-checkbox-list`), p14 with the empty string
for a chosen item (`bad-selected-tiles`), and p15 (`bad-check-mark-only`).

## The controls

Plain HTML, in Chromium, in the same run:

| # | Markup | Chromium's tree |
| --- | --- | --- |
| n01 | `<label>` and `<select multiple>` | `listbox`, named, `multiselectable`; `option`s, `selected` true or false |
| n02 | `<fieldset>` with `<legend>` and three checkboxes | `group`, named; `checkbox`es, `checked` |
| n03 | APG listbox markup, `aria-multiselectable="true"`, `aria-selected` | `listbox`, `multiselectable`; `option`s, `selected` |
| n04 | APG listbox markup with `aria-checked` | `listbox`, `multiselectable`; `option`s, `checked` |

No Flutter fixture gives `listbox`, `option` or `multiselectable`
([FL-650](../../../flutter-limitations.md#fl-650)).

## Keys

| | Web | Android | iOS |
| --- | --- | --- | --- |
| Tab | each tile is a stop | each tile is a stop | each tile is a stop |
| Down, Up | nothing ([FL-791](../../../flutter-limitations.md#fl-791)) | the next or previous tile | the next or previous tile |
| Space, Enter | choose or unchoose | choose or unchoose | choose or unchoose |
| Home, End, Control+A, Shift+Down | nothing | nothing | nothing |

## Screen readers

TalkBack 17.0 on the Pixel_10a emulator (`android-talkback.md`): the
named list is "p13 Fruits, choose any / List"; the first item adds "In
list" with the name, and the button after it "Out of list". A checked item
is "checked", an unchecked one has no state
([FL-045](../../../flutter-limitations.md#fl-045)). A selected tile is
"selected"; with the value, an unchosen one "Not selected". With p04 and
p14 a choice sent TalkBack to Back.

VoiceOver on the iOS simulator (`ios.txt`): a checkbox tile is "Switch
button on" or "off" ([FL-035](../../../flutter-limitations.md#fl-035)); a
selected tile "selected … Button"; p04's unchosen tile "… Not selected
Button", and after a double tap "Back Button". After a double tap on a
checkbox tile VoiceOver's current speech stayed what it was before.

## The first web VoiceOver recording

`web-voiceover-first-recording.md` is the first run of F14's own web walk
(2026-12-19), kept because the forms of its `first`, `next` and `toggled`
rows are the ones the walk expects. Every row was printed wrong in it,
since no form had been recorded yet. Its `back` and `again` rows are not
the walk's: Shift+Tab, sent through VoiceOver, lost its Shift in every
attempt, and focus went on to Peppers and then Order. The walk now sends
Shift+Tab by the page's keyboard. `web-voiceover-second-recording.md`
is the run after that change, in which the `back` and `again` rows were
first heard as the walk expects them (printed wrong there, with no form
recorded yet); the other rows were right.

## FL-651: the value that went to null

p04 and p14 follow the iOS source, which clears the value of a chosen
item. In Flutter that is `Semantics(value: null)`, and a node whose value
goes from text to null is replaced: in a widget test its id changes, and
with the empty string it does not. TalkBack and VoiceOver on iOS lose the
replaced node and go to the first element of the screen, the app bar's
Back. The example uses the empty string, and its widget test asserts that
the ids stay.

## Source read

`engine/src/flutter/lib/web_ui/lib/src/engine/semantics/checkable.dart`:
a selectable node is `aria-selected` only for the row and tab roles, any
other `aria-current`. The Android embedding sets `CollectionInfo` only
for a scrolling node, with the three-argument constructor, so the
selection mode is always none. `SemanticsRole` has no listbox, option,
grid or grid cell, and `SemanticsProperties` has no multiselectable.

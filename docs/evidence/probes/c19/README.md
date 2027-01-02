# C19 probe: tables from Flutter's own parts

Run on 2027-01-02, Flutter 3.47.5, with Material 3 unless the table says
otherwise. Two fixture apps were run before the C19 examples were written, and
a third after a review of them. Each is a second entry point and not part of
the app, with one route for each fixture: a title, "Before", one table,
"After", and, in the first two, "Pressed", which says what the app was told to
do.

`probe.dart.txt` is about the table. Its data is Fruit, Price and Left, with
the rows Apples, 0.50, 12 and Pears, 0.75, 3.

| # | The table |
| --- | --- |
| p01, p02 | `DataTable`; a plain `Table` of `Text` |
| p03, p04, p05 | p02 with `SemanticsRole.columnHeader` on the headings: round the `Text`; inside a `TableCell`; round a `TableCell` |
| p06, p07 | The column heading role on the first cell of each row: in the plain `Table`; in a `DataTable` |
| p08, p09 | `DataTable` with `header: true`, and with `headingLevel: 3`, on the first cell of each row |
| p10, p11 | `DataTable` with `onSort`; the same with tooltips |
| p12, p13 | p10 with the sort in the heading's `semanticsLabel`; in `Semantics(value:)` |
| p14, p15 | p10 with `Semantics(button: true)` round the label; the same with `container: true` |
| p16, p17 | No `onSort`, and a `TextButton` in the heading; the same with a named arrow |
| p18, p19, p20 | `DataTable` in a named container; in a named region; in `Semantics(label:)` that is no container |
| p21 | A level 2 heading before the `DataTable` |
| p22, p23, p24 | Selectable rows, the second selected; with the second row not selectable; with no checkbox column |
| p25 | A `Checkbox` with a name straight in a `DataCell` |
| p26 | Empty cells: `DataCell.empty`, `Text('')`, "–" with the words "No price", "–" alone |
| p27, p28 | An `IconButton` in a cell; a cell with `onTap` and the edit icon |
| p29 | `DataTable` in 200 pixels, scrolled sideways |
| p30, p31 | `PaginatedDataTable`; the same with no checkbox column, sort or actions. In both the second row is selected and its rows can be pressed |
| p32, p33 | Both headings in the words of each value; the row's only |
| p34 | A plain `Table` with marked headings, a name, and p32's words off the web |

`probe2.dart.txt` is about controls in the third column of a `DataTable`. It
ran on the web only.

| # | The control |
| --- | --- |
| q01, q02 | A `Checkbox` in `Semantics(container: true)`, with a name and with none |
| q03, q04 | The app's `TestId`, which is a `MergeSemantics`, round it; both |
| q05 | A plain `Table` with the `Checkbox` straight in the row |
| q06, q07, q08 | `Switch`; `TextField`; `DropdownButton` |
| q09, q10 | `TextButton`; a link, and a `CupertinoButton` |
| q11, q15, q16 | Where a `TestId` may go: in headings and cells; in a plain `Table`; round the heading role |
| q12 | The title drawn and hidden from semantics, and the group named |
| q13 | Selectable rows |
| q14 | `Slider` |

`probe3.dart.txt` is about the technique's own advice, in other tables than
its examples. It ran on the web only. In r01 to r10 each row of one table has
one control: `IconButton`, `TextButton`, `TextField`, `Slider`, a link,
`Checkbox`, `Switch`, `Radio` (in a `RadioGroup` of its own in the cell, which
keeps it apart), `DropdownButton`, `PopupMenuButton`, `FilterChip`,
`CupertinoButton`.

| # | The table |
| --- | --- |
| r01, r02 | `DataTable`, the controls straight in the cells: Material 3; `useMaterial3: false` |
| r03, r04 | The same, each in `Semantics(container: true)` |
| r05, r06 | The same, each in `MergeSemantics` |
| r07, r08 | A plain `Table`, the controls straight in the row |
| r09, r10 | A plain `Table`, each control in a `TableCell` |
| r11, r12 | Right-to-left: a `DataTable` with a button and an arrow in a heading; a plain `Table` with marked headings |
| r13 | Two named tables |
| r14 | A price missing in two rows, drawn "–", with the words "Pears, no price" |
| r15 | `DataRow(selected: true)` with no `onSelectChanged` |
| r16 | `PaginatedDataTable` with no `header`, in a named group, a row selected |
| r17 | `Semantics(role: SemanticsRole.table, label:)` round a `Table`, in a release build |
| r18 | Two `IconButton`s in one cell, `useMaterial3: false`: bare, a container round both, one round each |
| r19 | `useMaterial3: false`: a button in a heading; `onSort` with `Semantics(button: true)` |

`table_control.html` is a table in plain HTML with a caption, column and row
headings and a sorted column, read beside them.

## How it was run

- **Web**: headless Chromium, release builds, throwaway Playwright specs
  (`c19_probe.spec.js.txt`, `c19_probe2.spec.js.txt`, `c19_probe3.spec.js.txt`,
  `c19probe.config.js.txt`).
  They keep the elements with their roles and `aria-` attributes, Chromium's
  accessibility tree, the Tab stops, and, for what can be pressed, what a mouse
  click, a click with no pointer events ("DOM click"), Enter and Space did.
  Output: `web.txt`, `web-controls.txt` and `web-advice.txt`.
- **Android**: the Pixel_10a emulator, debug builds, `ProbeC19Test.kt.txt` by
  `probe_android.py.txt` under the device lock. Output: `android-tree.txt`,
  every node of each fixture; `android-talkback.md` and
  `android-talkback-more.md`, TalkBack's words with its focus put on each node
  that has a name, in the order of the tree. A node with no name was not
  visited, so the unnamed checkboxes of p22 are in the tree only.
- **iOS and VoiceOver**: not run.

## What to know when reading the output

- **p05 is broken on purpose.** In a debug build Flutter throws ("Incorrect use
  of ParentDataWidget"), so it does not open on Android. In the web's release
  build it opens, and its headings have no name.
- **q08's presses are missing.** The test that pressed the `DropdownButton`
  ran into its two minutes: after the menu had opened there was no cell left to
  look at. Its tree and Tab stops are there.
- **q13 and q10b differ for Enter**: a selectable cell takes it, a
  `CupertinoButton` does not, in a table or out of one
  ([FL-002](../../../flutter-limitations.md#fl-002)).
- On Android the first TalkBack pass was p01 to p34 without p14, p15, p25 and
  p28, and others that differ on the web alone; those four are the second pass.

What came of it is in the spec,
[C19 Data table](../../../specs/C19-data-table.md), sections 5 and 7, and in
FL-024 and FL-930 to FL-936 of the
[limitations log](../../../flutter-limitations.md).

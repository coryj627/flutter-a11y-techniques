# Spec: C19 Data table

Status: Draft 1 (2027-01-02), written with the build. Wave 9 (batch 10).
Flutter pin: 3.47.5. Web tree, Android tree and TalkBack measured. The iOS
tests are written and have not been compiled or run; VoiceOver was not run on
the web or on iOS (section 7, "Not done yet"). The platform statuses are
proposals until the owner confirms them.

A data table shows values whose meaning comes from where they stand: under a
column heading and beside a row heading. This technique is about what has to be
in the semantics tree, or in words, so that the meaning is there without the
sight of the table. It covers tables that are read, with controls in their
cells. A table that is operated cell by cell with the arrow keys is a grid
(C20), one with rows that open is a treegrid (C22).

Related techniques own the parts: how a wide table fits a narrow screen is
[V06](V06-reflow-adaptive-layout.md); a group and its name is
[S09](S09-content-grouping.md); a checkbox is [F07](F07-checkbox.md); a
button is [C01](C01-button.md); a list is [S08](S08-list-semantics.md).

## 1. Rule

Each value in a data table can be told from its column heading and its row
heading. The table has a name. Where it can be sorted, the heading that sorts
is a button, and the sorted column and its direction are said. Each control in
a cell has a name that says which row it is for.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation | Limitation |

- **Web.** Three things the APG asks for have no counterpart in Flutter: the
  role of a row heading (R2, [FL-930](../flutter-limitations.md#fl-930)),
  the sort on a heading (R6, [FL-931](../flutter-limitations.md#fl-931)) and
  a label on the table (R4, [FL-933](../flutter-limitations.md#fl-933)). The
  good examples say all three in words or with a named group, which is what
  1.3.1 allows, and not what the pattern is. The status rests on these. The
  rest works: the table, its rows, its cells and its column headings have
  their roles, and the controls work with a mouse, the keyboard and a click
  with no pointer events. Measured in Chromium's accessibility tree and not
  heard.
- **Android.** Nothing says that it is a table (R3): no collection, no rows
  and columns, no headings ([FL-024](../flutter-limitations.md#fl-024)).
  TalkBack says each cell's words alone. The status rests on that. With the
  headings in the words of each value, TalkBack says "Price, Apples, $2.00".
- **iOS.** The table's name is not said when VoiceOver first comes to a cell
  (R5): Flutter has no group that VoiceOver names
  ([FL-320](../flutter-limitations.md#fl-320)). The status rests on that
  requirement, which [S09](S09-content-grouping.md) and
  [C07](C07-tabs.md) count in the same way. It was measured there, and V06's
  recording has a `DataTable` with each cell's text and nothing more. C19's
  own examples have not run on iOS. Flutter also gives UIKit's table
  container nothing ([FL-024](../flutter-limitations.md#fl-024)), which the
  iOS source does not ask for.

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example. The four examples called good meet every requirement but those marked
"no" in section 4.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | Which headings a value belongs to is shown by its place. That has to be in the tree, or "available in text". The same holds for the arrow that shows the sort |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | A heading that sorts, and a checkbox in a row, are controls: each needs a name and a role |

[F91](https://www.w3.org/WAI/WCAG22/Techniques/failures/F91) is the failure
for headings that are not marked. Its test is passed by a heading that is
marked or otherwise associated with its cells.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Column headings are marked as headings, so that they can be said with each value | [WAI tables tutorial](https://www.w3.org/WAI/tutorials/tables/); [APG: Table](https://www.w3.org/WAI/ARIA/apg/patterns/table/) (`columnheader`); F91 |
| R2 | So are row headings: a cell has the role `rowheader` "if the cell contains title or header information for the row" | APG: Table; WAI tables tutorial, tables with two headers (`scope="row"`) |
| R3 | A collection that is shown as one is marked as one, with the place of each item | [Android Compose: List Semantics](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/content/ListSemantics.md); [Android View: List Semantics](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/grouping/ListSemantics.md); [CollectionItemInfo](https://developer.android.com/reference/android/view/accessibility/AccessibilityNodeInfo.CollectionItemInfo) has the row, the column and their titles |
| R4 | Where the page shows a label for the table, it is the table's label | APG: Table. The WAI tutorial says that a caption is not needed in every case to meet WCAG |
| R5 | VoiceOver says the row heading and the column heading with each value, and the table's name when it first comes to a cell | [iOS SwiftUI: Data Tables](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DataTables.md) |
| R6 | A heading that sorts is a button in the heading, and `aria-sort` is on the heading of the sorted column. Its arrow is not read | [APG: Sortable table](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/) |
| R7 | Each control in the table is a Tab stop of its own, and the table itself and its cells are none | APG: Table |
| R8 | Each control has a name and a role; a control in a row says which row | 4.1.2; [APG: names](https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/) |

The Android reference repositories have no page on data tables. Their pages on
lists are the nearest: both ask for the collection information that Android
has for tables too. The iOS page says that iOS has no native data table
semantics, and asks for words in their place.

**Which count where.** Counted on every platform, because WCAG asks for them of
any content: that a value's headings can be known, by role or in words (R1, R2),
that the sort is said (R6, 1.3.1), and that controls have a name and a role
(R8). Counted where their own source is: R3 on Android, R5 on iOS, and on the
web the roles, `aria-sort` and the label on the table (R1, R2, R4, R6, R7).

Met by the good examples:

| | Web | Android | iOS (not run) |
| --- | --- | --- | --- |
| R1 column headings | yes: `columnheader` | in words; as headings: no ([FL-024](../flutter-limitations.md#fl-024)) | in words |
| R2 row headings | **no role** ([FL-930](../flutter-limitations.md#fl-930)); in words | in words | in words |
| R3 a collection with places | not counted: a table with rows | **no** ([FL-024](../flutter-limitations.md#fl-024)) | not counted |
| R4 the table's label | **no**: a group round it has it ([FL-933](../flutter-limitations.md#fl-933)) | not counted | not counted |
| R5 headings with each value; the name on entry | not counted | not counted | the headings yes; the name **no**, a stop of its own ([FL-320](../flutter-limitations.md#fl-320)) |
| R6 the button; the sort | the button yes; **no `aria-sort`** ([FL-931](../flutter-limitations.md#fl-931)), in words | the button yes; in words | the same |
| R7 Tab stops | yes | yes | expected |
| R8 names and roles of controls | yes | yes | yes, a checkbox as a switch ([FL-035](../flutter-limitations.md#fl-035)) |

**The words of a value.** They hold what the platform leaves out, and no more.
On the web the column's heading is a real one, and a screen reader says it
with the value: VoiceOver said "Price 0.50 column 3 of 4" of V06's `DataTable`
([V06](../evidence/V06/voiceover-web.md)). With "Price" in the words too it
would be said twice. So they are "Apples, $2.00" on the web and "Price,
Apples, $2.00" on Android and iOS, by `kIsWeb`. What is drawn is "$2.00".

**The arrow.** R6's example hides its arrow, because `aria-sort` says the same.
Here nothing else does, so the arrow has a label.

## 5. Examples

One table of three fruits: a price, and how many are left. The prices are
$2.00, $10.00 and $0.75, so that sorting them as text and as numbers gives
two different orders.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-data-table` | Material | A table with a name, its headings and its values | `DataTable`; `Text(semanticsLabel:)` in each value; `Semantics(container:, explicitChildNodes:, label:)` round the table and its title | R1, R8; R2 in words; R5 in part |
| `good-table` | Widgets layer | The same with the plain `Table` | `Semantics(role: SemanticsRole.columnHeader)` as the direct child of the `TableRow` ([FL-024](../flutter-limitations.md#fl-024)); the rest as above | the same |
| `good-sort-buttons` | Material | A table that can be sorted by two columns | `TextButton.icon` in `DataColumn.label`, whose arrow has a `semanticLabel`; no `onSort` ([FL-932](../flutter-limitations.md#fl-932)); the rows sorted by the number of a price; a focus outline from the button's `style` ([FL-430](../flutter-limitations.md#fl-430)) | R6 in words, R7, R8 |
| `good-checkboxes` | Material | A control in each row | `Checkbox(semanticLabel: 'Buy Apples')` in a `DataCell`, in `Semantics(container: true)` ([FL-935](../flutter-limitations.md#fl-935)); a focus ring from a `Focus` that hears the focus change ([FL-430](../flutter-limitations.md#fl-430)); `DataRow.selected` for the row's colour ([FL-934](../flutter-limitations.md#fl-934)) | R7, R8 |

### Custom solutions

**Custom solution: not vetted by a real-world example.** `good-checkboxes` is
a custom solution. It is tested here in isolation, with screen-reader
transcripts, but has not been built into a real app and tested in a user
journey. Do not treat it as a vetted technique.

The table is this technique's part of the register of custom solutions,
[custom-solutions.md](../custom-solutions.md).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-data-table` | A named group: `Semantics(container: true, explicitChildNodes: true, label:)` round the table and its title, the drawn title in `ExcludeSemantics`. The rest is `DataTable`, with `Text(semanticsLabel:)` in each value | `DataTable`, which has no name | No name for a table ([FL-933](../flutter-limitations.md#fl-933)); no row heading ([FL-930](../flutter-limitations.md#fl-930)), and off the web no headings at all ([FL-024](../flutter-limitations.md#fl-024)), filled with words | R1, R2, R4, R5: WAI tables tutorial, APG Table, iOS Data Tables | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |
| `good-table` | The same group. `Semantics(role: SemanticsRole.columnHeader)` on each heading, which is what `DataTable` does and a role that is for this; no control has it | `Table`, `DataTable` | As `good-data-table`; a plain `Table` marks no headings ([FL-024](../flutter-limitations.md#fl-024)) | R1, R2, R4, R5: the same | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |
| `good-sort-buttons` | The same group. A `TextButton.icon` in each `DataColumn.label`, a parameter that takes any widget, in place of `onSort` and the arrow `DataTable` draws; the arrow named with `Icon(semanticLabel:)` | `DataTable(sortColumnIndex:)` with `DataColumn(onSort:)` | `onSort` makes no button ([FL-932](../flutter-limitations.md#fl-932)) and the sort is not said ([FL-931](../flutter-limitations.md#fl-931)); a faint focus tint ([FL-430](../flutter-limitations.md#fl-430)), filled with the button's `style` | R6, R7, R8: APG Sortable table, 4.1.2 | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. The button keeps its own role, focus and keys, but it stands where `DataTable` has a mechanism of its own |
| `good-checkboxes` | The focus ring: a `Focus` that takes no focus hears the `Checkbox`'s focus change and draws a `DecoratedBox`, as V14 `good-material`. The same group. A `Checkbox(semanticLabel:)` in a `DataCell` of each row, in `Semantics(container: true)`, in place of the checkboxes of `DataRow.onSelectChanged`; `DataRow.selected` for the row's colour | `DataTable` with `DataRow(onSelectChanged:)`; `Checkbox`, whose own `side` can draw a line clear of the box, measured in a widget test only | A faint focus tint ([FL-430](../flutter-limitations.md#fl-430)); `DataTable`'s own checkboxes have no name ([FL-934](../flutter-limitations.md#fl-934)); a control merges into its cell on the web ([FL-935](../flutter-limitations.md#fl-935)) | R7, R8: APG Table, 4.1.2 | custom |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-values-alone` | A value is read alone, without the name of its row, and off the web without its column | R2, R5 | 1.3.1 |
| `bad-no-headings` | The headings are only bold: on the web they are cells | R1 | 1.3.1 (F91), on the web |
| `bad-sort-arrow-only` | Only the arrow shows the sorted column and its direction | R6 | 1.3.1 |
| `bad-sort-not-a-button` | A heading that sorts is no button: `DataColumn.onSort` | R6, R8 | 4.1.2 |
| `bad-checkboxes-no-name` | The checkboxes have no name | R8 | 4.1.2 |

**`bad-no-headings` can be told from `good-table` on the web alone.** Android
and iOS get no headings from either, and the words of its values have both, so
the two are read alike there. Its tests on those platforms say so, and are
written to fail when Flutter gives them headings.

**`bad-sort-not-a-button`** has the sort in its words, so that the missing role
is its one defect. It is what `DataTable` gives an app that uses `onSort` as
documented, with better words.

**`bad-checkboxes-no-name`** stands for the checkboxes that
`DataRow.onSelectChanged` adds ([FL-934](../flutter-limitations.md#fl-934)).
Those have a second defect, a Tab stop on every cell, so they are not the
example themselves.

### Not built

- **A Cupertino example.** Cupertino has no table widget.
- **`DataRow.onSelectChanged` and `PaginatedDataTable`.** Each has gaps that no
  parameter fills ([FL-934](../flutter-limitations.md#fl-934),
  [FL-936](../flutter-limitations.md#fl-936)). They were probed.
- **A table that scrolls sideways.** [V06](V06-reflow-adaptive-layout.md) has
  it, with buttons to scroll it.
- **Empty cells.** A value that is missing needs the words of any other value,
  "Price, Apples, no price", or nothing says of what it is missing. The probe's
  `Text('–', semanticsLabel: 'No price')` (p26) was read as "No price" alone.
  With the whole words, in two rows, it is asserted in a widget test and was
  measured on the web (r14). The doc says so.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark; `bad-checkboxes-no-name` fails the one for labels, as its defect. At 200% text on 320 by 640 nothing overflows. The whole tree of each table, as Android and as iOS, in the order it is read. Sorting by a tap, Enter and Space, both ways, with the rows and the words read after each, on prices whose order as text is another. Tab stops, the whole round; in a table with nothing to press there is none. Keyboard focus on every checkbox state and every heading, from pixels, in light and dark. The colour of a chosen row, from pixels. The doc's advice in other tables: a value missing in two rows, right-to-left text, two tables, a `PaginatedDataTable`. The SDK alone: what FL-024, FL-430 and FL-930 to FL-936 say, each written to fail when Flutter changes it; the controls of FL-935 with `useMaterial3` true and false. |
| L3 web | The whole screen as Chromium's accessibility tree has it. No `rowheader`, `aria-sort`, or name on the table, in any example; a table in HTML, read by the same helper, has all three. A mouse click, a click with no pointer events, Enter and Space on a heading, with the order of the rows read after; the second of these does nothing in `bad-sort-not-a-button`. Tab stops, the whole round back to Back, in every example. Names and states of the checkboxes. |
| L3 Android | Every node under the table's name in the order of the tree, with its class, its words, and any collection information or heading, of which there is none. Sorting, the checkboxes, Tab, Enter and Space. |
| L3 iOS (not compiled or run) | Every element from the table's name on that has a label, or a type that is no plain container, with its type: a button, a switch, static text, or a number for another. No element of the types XCUITest has for a table, a row or a cell. A text marked as a heading has another type than a value, so a heading would show. Not read: depth. Sorting, the checkboxes, and the keyboard, shown by what it does. |
| L4 TalkBack | The name, every heading and every cell, whole utterances; in the tables that sort, both headings as they open, and both again after a press on Price. |
| L4 VoiceOver iOS (not run) | Every stop after the "Example" heading, whole. |
| L4 VoiceOver web (not run) | Section 6.1. |

### 6.1 Web VoiceOver rows: predicted, not heard

**There is no recording.** The walk (`web_tests/vo/c19_vo_walks.js`) was
written while VoiceOver could not be run. It goes from the screen's title over
every heading and cell to the end of the named group, one move a row. Its
judge, its hints and its waits are I16's. Each phrase it requires is put
together from a committed recording of the same roles in Chromium:

| Stop | Predicted, in `good-data-table` unless named | From |
| --- | --- | --- |
| The group and its end | "Fruit in stock group", "end of Fruit in stock group" | S09 `good-named-group` |
| The table and its end | "table 3 columns, 4 rows", "end of table" | V06 `good-scrolling-table` |
| A heading | "Price column 2 of 3" | V06 |
| The first cell of a row | "row 2 of 4 Fruit Apples column 1 of 3" | V06 |
| A value | "Price Apples, $2.00 column 2 of 3" | V06 |
| A heading with a button | "Price button column 2 of 2" (`good-sort-buttons`) | recorded nowhere; the likeliest to be wrong |
| A cell with a checkbox | "Buy Buy Apples unchecked checkbox column 3 of 3" (`good-checkboxes`) | F07 for the checkbox; the whole is recorded nowhere |
| A value with no heading over it | "Apples, $2.00 column 2 of 3" (`bad-no-headings`) | recorded nowhere |

V06's walk also heard a help sentence after the table's own words; it is
allowed on the table alone. The first recording should be read for two things
beside the phrases: how "sorted ascending" sounds down the whole column
([FL-931](../flutter-limitations.md#fl-931)), and "Buy Buy Apples", where the
heading and the checkbox's name begin with the same word.

## 7. What the build found (Flutter 3.47.5)

The probe is in [evidence/probes/c19](../evidence/probes/c19/README.md).

- **The web gives a table its structure**, and a `DataTable` needs nothing
  added for its column headings. A plain `Table` needs the role, in the right
  place: inside a `TableCell`, or under a widget that merges, it is a heading
  in a cell, and round a `TableCell` it throws
  ([FL-024](../flutter-limitations.md#fl-024)).
- **Nothing is a row heading** ([FL-930](../flutter-limitations.md#fl-930)),
  and two ways that look like one say something wrong.
- **`onSort`** works for a mouse and the keyboard and says nothing of itself
  ([FL-931](../flutter-limitations.md#fl-931),
  [FL-932](../flutter-limitations.md#fl-932)). A `tooltip` on the heading is
  read before its name on the web, "Sort by Price / Price", and after it in
  TalkBack.
- **`DataTable` merges a control into its cell** unless the control makes a
  node of its own, which for an `IconButton` and a `PopupMenuButton` depends
  on `useMaterial3` ([FL-935](../flutter-limitations.md#fl-935)). The app's
  `TestId` is a `MergeSemantics` and hides this, so `good-checkboxes` has the
  container in its own code.
- **TalkBack says nothing by itself when the order changes.** In the walks of
  C19 the Price heading had TalkBack's focus when it was pressed, its words
  became "Price sorted ascending", and nothing was said in the four seconds
  after. The new words are heard when focus comes back to the heading. The
  sources ask for no announcement, and no example has one.
- **Android has the text and nothing else of the table**, and controls in cells
  keep their own class: a `Checkbox` straight in a `DataCell` is heard as one
  there, and a label with `Semantics(button: true)` makes an `onSort` heading
  a button. Both are lost on the web, which gives an element one role.

**Not done yet.** Everything on iOS: the class has not been compiled.
VoiceOver on the web, in any browser. Moving by row, column or table with a
screen reader's own commands. Whether VoiceOver's press works on a heading with
`onSort`. A screen reader on Windows, which reads row headings in tables.

## 8. Decisions

The builder's, 2027-01-02:

- The words of a value leave out the column's heading on the web (section 4).
- The title names a group, as in S09, and not a landmark.
- The sort is in the arrow's label, so that the words and the picture cannot
  disagree.
- Both checkbox examples have V14's focus ring. Without it each has a second
  defect, a checked `Checkbox` whose focus can hardly be seen
  ([FL-430](../flutter-limitations.md#fl-430)). `Checkbox.side` can draw one with nothing built by
  hand, and was measured in a widget test only.
- `good-sort-buttons` and `good-checkboxes` put Flutter's own controls in
  `DataTable`'s cells in place of its own sorting and selecting. The register
  says so.

For the owner: the three proposed statuses.

## 9. Custom solutions

`good-checkboxes` is flagged, for its focus ring (section 5). The other three
are borderline for the named group round the table, as S09's is.

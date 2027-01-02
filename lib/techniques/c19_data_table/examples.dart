import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// A table says what each value is by where it stands: under which column
// heading, and beside which row heading. Flutter's tables give that to a
// screen reader only on the web, and only the column headings
// (docs/flutter-limitations.md, FL-024 and FL-930). So each value here has,
// in its `semanticsLabel`, the headings that its platform leaves out. The
// tables are Flutter's own `DataTable` and `Table`, used through their
// documented parameters, and the controls in them are its own button and
// checkbox.

// #region shared
/// One row: a fruit, its price in dollars and how many are left.
typedef Fruit = ({String name, double price, int left});

const List<Fruit> fruits = [
  (name: 'Apples', price: 2, left: 12),
  (name: 'Plums', price: 10, left: 40),
  (name: 'Pears', price: 0.75, left: 3),
];

/// A price as it is drawn and read: "$2.00". The tables sort by the number.
/// As text "$10.00" would come before "$2.00".
String dollars(double price) => '\$${price.toStringAsFixed(2)}';

/// What a screen reader says for the value [value] in the row of [row] and
/// under the heading [column]. On the web it gets the column's heading from
/// the table, and only the row's is missing (FL-930). On Android and iOS it
/// gets neither (FL-024).
String cellWords(String row, String column, String value) =>
    kIsWeb ? '$row, $value' : '$column, $row, $value';

/// A value with its headings in words. What is drawn is the value alone. A
/// value that is missing needs the same words, as in "Price, Apples, no
/// price": a dash alone says neither what is missing nor of what.
Widget cellText(String row, String column, String value) =>
    Text(value, semanticsLabel: cellWords(row, column, value));

/// A table under its title. No table has a parameter for a name (FL-933), so
/// the title names a group round it. The drawn title is left out of the
/// semantics tree, so that it is not read twice.
class TitledTable extends StatelessWidget {
  const TitledTable({super.key, required this.title, required this.table});

  final String title;
  final Widget table;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: title,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          ExcludeSemantics(
            child: Text(title, style: Theme.of(context).textTheme.titleMedium),
          ),
          table,
        ],
      ),
    );
  }
}

/// A `DataTable` as every Material example here has it: close columns, so
/// that it fits a screen 320 wide with large text, and rows that grow with
/// their text.
DataTable fruitTable({
  required List<DataColumn> columns,
  required List<DataRow> rows,
  int? sortColumnIndex,
  bool sortAscending = true,
}) => DataTable(
  horizontalMargin: 0,
  columnSpacing: 16,
  dataRowMaxHeight: double.infinity,
  sortColumnIndex: sortColumnIndex,
  sortAscending: sortAscending,
  columns: columns,
  rows: rows,
);

/// The plain `Table` of `good-table` and `bad-no-headings`. [heading] builds
/// a cell of its first row.
Widget plainTable(
  BuildContext context, {
  required Widget Function(Widget text) heading,
}) {
  Widget padded(Widget child) =>
      Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: child);
  final bold = Theme.of(context).textTheme.titleSmall
      ?.copyWith(fontWeight: FontWeight.bold);
  return Table(
    border: TableBorder(
      horizontalInside: BorderSide(
        color: Theme.of(context).colorScheme.outlineVariant,
      ),
    ),
    children: [
      TableRow(
        children: [
          for (final name in ['Fruit', 'Price', 'Left'])
            heading(padded(Text(name, style: bold))),
        ],
      ),
      for (final fruit in fruits)
        TableRow(
          children: [
            padded(Text(fruit.name)),
            padded(cellText(fruit.name, 'Price', dollars(fruit.price))),
            padded(cellText(fruit.name, 'Left', '${fruit.left}')),
          ],
        ),
    ],
  );
}

/// The line that shows keyboard focus, in the colour the theme writes text
/// in. Material's own sign of focus on a checked `Checkbox`, a `TextButton`
/// or an ink well is a tint under 3:1 (FL-430).
BorderSide focusLine(BuildContext context) =>
    BorderSide(color: Theme.of(context).colorScheme.onSurface, width: 2);

/// Draws the focus line round a control that cannot draw one. It hears when
/// the control gets keyboard focus, and takes none itself.
class FocusRing extends StatefulWidget {
  const FocusRing({super.key, required this.child});

  final Widget child;

  @override
  State<FocusRing> createState() => _FocusRingState();
}

class _FocusRingState extends State<FocusRing> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      includeSemantics: false,
      onFocusChange: (value) => setState(() => _focused = value),
      child: DecoratedBox(
        position: DecorationPosition.foreground,
        decoration: BoxDecoration(
          border: _focused ? Border.fromBorderSide(focusLine(context)) : null,
        ),
        child: widget.child,
      ),
    );
  }
}

/// The state of a table that can be sorted by its first two columns. The
/// examples differ only in the headings that [table] gives them.
abstract class SortableState<T extends StatefulWidget> extends State<T> {
  int column = 0;
  bool ascending = true;

  /// Sorts by [index], and the other way round if it is the sorted column.
  void sort(int index) => setState(() {
    ascending = index != column || !ascending;
    column = index;
  });

  /// The order in words, for the sorted column.
  String get order => ascending ? 'sorted ascending' : 'sorted descending';

  List<Fruit> get sorted {
    final up = [...fruits]
      ..sort(
        (a, b) =>
            column == 0 ? a.name.compareTo(b.name) : a.price.compareTo(b.price),
      );
    return ascending ? up : up.reversed.toList();
  }

  List<DataRow> get rows => [
    for (final fruit in sorted)
      DataRow(
        cells: [
          DataCell(Text(fruit.name)),
          DataCell(cellText(fruit.name, 'Price', dollars(fruit.price))),
        ],
      ),
  ];
}

/// A heading that sorts: a `TextButton` with the column's name and, on the
/// sorted column, an arrow. [order] is the arrow's name.
class SortButton extends StatelessWidget {
  const SortButton({
    super.key,
    required this.id,
    required this.name,
    required this.ascending,
    required this.onPressed,
    this.order,
  });

  final String id;
  final String name;

  /// Which way the table is sorted by this column; null if it is not.
  final bool? ascending;
  final VoidCallback onPressed;
  final String? order;

  @override
  Widget build(BuildContext context) {
    return TestId(
      id,
      child: TextButton.icon(
        style: ButtonStyle(
          padding: const WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 4),
          ),
          side: WidgetStateProperty.resolveWith(
            (states) => states.contains(WidgetState.focused)
                ? focusLine(context)
                : null,
          ),
        ),
        onPressed: onPressed,
        iconAlignment: IconAlignment.end,
        icon: switch (ascending) {
          null => null,
          final up => Icon(
            up ? Icons.arrow_upward : Icons.arrow_downward,
            semanticLabel: order,
          ),
        },
        label: Text(name),
      ),
    );
  }
}

/// The table of `good-checkboxes` and `bad-checkboxes-no-name`: a checkbox in
/// each row. [nameOf] gives each its name.
class CheckboxTable extends StatefulWidget {
  const CheckboxTable({super.key, required this.slug, required this.nameOf});

  final String slug;
  final String? Function(Fruit fruit) nameOf;

  @override
  State<CheckboxTable> createState() => _CheckboxTableState();
}

class _CheckboxTableState extends State<CheckboxTable> {
  final _chosen = <String>{};

  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit to buy',
      table: fruitTable(
        columns: const [
          DataColumn(label: Text('Fruit')),
          DataColumn(label: Text('Price')),
          DataColumn(label: Text('Buy')),
        ],
        rows: [
          for (final fruit in fruits)
            DataRow(
              // Gives the row the theme's colour for a selected one. Without
              // `onSelectChanged` it adds no checkbox and no Tab stop, and
              // says nothing: the checkbox has the state.
              selected: _chosen.contains(fruit.name),
              cells: [
                DataCell(Text(fruit.name)),
                DataCell(cellText(fruit.name, 'Price', dollars(fruit.price))),
                DataCell(
                  TestId(
                    'c19-${widget.slug}-${fruit.name.toLowerCase()}',
                    // Keeps the checkbox a node of its own. Merged into its
                    // cell, it is no checkbox on the web (FL-935).
                    child: Semantics(
                      container: true,
                      child: FocusRing(
                        child: Checkbox(
                          semanticLabel: widget.nameOf(fruit),
                          value: _chosen.contains(fruit.name),
                          onChanged: (on) => setState(
                            () => on!
                                ? _chosen.add(fruit.name)
                                : _chosen.remove(fruit.name),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
// #endregion

// #region good-data-table
/// A `DataTable`. It marks its own column headings. Each value has its
/// headings in words, and the table has a name.
class GoodDataTable extends StatelessWidget {
  const GoodDataTable({super.key});

  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit in stock',
      table: fruitTable(
        columns: const [
          DataColumn(label: Text('Fruit')),
          DataColumn(label: Text('Price')),
          DataColumn(label: Text('Left')),
        ],
        rows: [
          for (final fruit in fruits)
            DataRow(
              cells: [
                DataCell(Text(fruit.name)),
                DataCell(cellText(fruit.name, 'Price', dollars(fruit.price))),
                DataCell(cellText(fruit.name, 'Left', '${fruit.left}')),
              ],
            ),
        ],
      ),
    );
  }
}
// #endregion

// #region good-table
/// The same table as a plain `Table`, which does not know which row holds the
/// headings. `SemanticsRole.columnHeader` round each says so. It has to be
/// the cell itself: inside a `TableCell` it would be a heading in a cell
/// (FL-024).
class GoodTable extends StatelessWidget {
  const GoodTable({super.key});

  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit in stock',
      table: plainTable(
        context,
        heading: (text) =>
            Semantics(role: SemanticsRole.columnHeader, child: text),
      ),
    );
  }
}
// #endregion

// #region good-sort-buttons
/// A table that can be sorted. Each heading holds a button, as in the APG's
/// sortable table. `DataColumn.onSort` would make no button of it (FL-932),
/// and nothing in Flutter says how a table is sorted (FL-931), so the arrow
/// of the sorted column says it in words.
class GoodSortButtons extends StatefulWidget {
  const GoodSortButtons({super.key});

  @override
  State<GoodSortButtons> createState() => _GoodSortButtonsState();
}

class _GoodSortButtonsState extends SortableState<GoodSortButtons> {
  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit prices',
      table: fruitTable(
        columns: [
          for (final (i, name) in ['Fruit', 'Price'].indexed)
            DataColumn(
              label: SortButton(
                id: 'c19-good-sort-buttons-${name.toLowerCase()}',
                name: name,
                ascending: i == column ? ascending : null,
                order: order,
                onPressed: () => sort(i),
              ),
            ),
        ],
        rows: rows,
      ),
    );
  }
}
// #endregion

// #region good-checkboxes
/// A checkbox in each row, with a name that says which row it is for. The
/// checkboxes that `DataRow.onSelectChanged` adds have no name and no
/// parameter for one (FL-934).
class GoodCheckboxes extends StatelessWidget {
  const GoodCheckboxes({super.key});

  @override
  Widget build(BuildContext context) => CheckboxTable(
    slug: 'good-checkboxes',
    nameOf: (fruit) => 'Buy ${fruit.name}',
  );
}
// #endregion

// #region bad-values-alone
/// Defect: a screen reader says only the value, "$2.00", and not what it is
/// the price of. On Android and iOS it does not say that it is a price
/// either.
class BadValuesAlone extends StatelessWidget {
  const BadValuesAlone({super.key});

  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit in stock',
      table: fruitTable(
        columns: const [
          DataColumn(label: Text('Fruit')),
          DataColumn(label: Text('Price')),
          DataColumn(label: Text('Left')),
        ],
        rows: [
          for (final fruit in fruits)
            DataRow(
              cells: [
                DataCell(Text(fruit.name)),
                DataCell(Text(dollars(fruit.price))),
                DataCell(Text('${fruit.left}')),
              ],
            ),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-no-headings
/// Defect: the headings are only bold. On the web nothing says that they are
/// headings, so a screen reader has none to read with the values.
class BadNoHeadings extends StatelessWidget {
  const BadNoHeadings({super.key});

  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit in stock',
      table: plainTable(context, heading: (text) => text),
    );
  }
}
// #endregion

// #region bad-sort-arrow-only
/// Defect: only the arrow shows which column the table is sorted by, and
/// which way.
class BadSortArrowOnly extends StatefulWidget {
  const BadSortArrowOnly({super.key});

  @override
  State<BadSortArrowOnly> createState() => _BadSortArrowOnlyState();
}

class _BadSortArrowOnlyState extends SortableState<BadSortArrowOnly> {
  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit prices',
      table: fruitTable(
        columns: [
          for (final (i, name) in ['Fruit', 'Price'].indexed)
            DataColumn(
              label: SortButton(
                id: 'c19-bad-sort-arrow-only-${name.toLowerCase()}',
                name: name,
                ascending: i == column ? ascending : null,
                onPressed: () => sort(i),
              ),
            ),
        ],
        rows: rows,
      ),
    );
  }
}
// #endregion

// #region bad-sort-not-a-button
/// Defect: nothing says that a heading can be pressed. `DataColumn.onSort`
/// sorts, and says nothing of it: the heading is not a button (FL-932). Its
/// keyboard focus is on the ink well round the label, and the label draws the
/// line for it.
class BadSortNotAButton extends StatefulWidget {
  const BadSortNotAButton({super.key});

  @override
  State<BadSortNotAButton> createState() => _BadSortNotAButtonState();
}

class _BadSortNotAButtonState extends SortableState<BadSortNotAButton> {
  @override
  Widget build(BuildContext context) {
    return TitledTable(
      title: 'Fruit prices',
      table: fruitTable(
        sortColumnIndex: column,
        sortAscending: ascending,
        columns: [
          for (final (i, name) in ['Fruit', 'Price'].indexed)
            DataColumn(
              label: Builder(
                builder: (context) => DecoratedBox(
                  decoration: BoxDecoration(
                    border: Focus.of(context).hasFocus
                        ? Border.fromBorderSide(
                            focusLine(context).copyWith(
                              strokeAlign: BorderSide.strokeAlignOutside,
                            ),
                          )
                        : null,
                  ),
                  child: Text(
                    name,
                    semanticsLabel: i == column ? '$name\n$order' : null,
                  ),
                ),
              ),
              onSort: (index, _) => sort(index),
            ),
        ],
        rows: rows,
      ),
    );
  }
}
// #endregion

// #region bad-checkboxes-no-name
/// Defect: the checkboxes have no name, as the ones that
/// `DataRow.onSelectChanged` adds have none. All three sound the same.
class BadCheckboxesNoName extends StatelessWidget {
  const BadCheckboxesNoName({super.key});

  @override
  Widget build(BuildContext context) =>
      CheckboxTable(slug: 'bad-checkboxes-no-name', nameOf: (_) => null);
}
// #endregion

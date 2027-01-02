import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c19_data_table/c19_data_table.dart';
import 'package:flutter_a11y_techniques/techniques/c19_data_table/examples.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';
import '../support/focus_measure.dart';

/// L1 for C19 Data table (docs/specs/C19-data-table.md, section 6): the
/// semantics tree of each table as the framework gives it, what the headings
/// and the checkboxes do, and where the keyboard goes. The tests run as
/// Android and iOS do, so each value has both its headings in words; the web
/// words are read in web_tests/c19_data_table.spec.js.
final _open = exampleOpener(c19DataTable);

const _good = [
  'good-data-table',
  'good-table',
  'good-sort-buttons',
  'good-checkboxes',
];
const _bad = [
  'bad-values-alone',
  'bad-no-headings',
  'bad-sort-arrow-only',
  'bad-sort-not-a-button',
  'bad-checkboxes-no-name',
];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

/// One node as a line: its role, its name, and what it says it is or does.
String _line(SemanticsNode node) {
  final d = node.getSemanticsData();
  final flags = d.flagsCollection;
  return [
    if (d.role != SemanticsRole.none) '[${d.role.name}]',
    if (d.label.isNotEmpty) d.label.replaceAll('\n', ' | '),
    if (d.value.isNotEmpty) 'value ${d.value}',
    if (flags.isButton) '(button)',
    if (flags.isChecked == CheckedState.isTrue) '(checked)',
    if (flags.isChecked == CheckedState.isFalse) '(not checked)',
    if (d.hasAction(SemanticsAction.tap)) '(tap)',
  ].join(' ');
}

SemanticsNode _root(WidgetTester tester) =>
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!;

/// The tree under the node named [title], or, with null, under the table:
/// each node as [_line] writes it, two spaces deeper than its parent, in the
/// order a screen reader goes through them.
List<String> _tree(WidgetTester tester, [String? title]) {
  SemanticsNode? found;
  void find(SemanticsNode node) {
    final d = node.getSemanticsData();
    final wanted = title == null
        ? d.role == SemanticsRole.table
        : d.label == title;
    if (wanted) found ??= node;
    node.visitChildren((child) {
      find(child);
      return true;
    });
  }

  find(_root(tester));
  final out = <String>[];
  void add(SemanticsNode node, int depth) {
    if (node.isMergedIntoParent) return;
    out.add('${'  ' * depth}${_line(node)}');
    for (final child in node.debugListChildrenInOrder(
      DebugSemanticsDumpOrder.traversalOrder,
    )) {
      add(child, depth + 1);
    }
  }

  add(found!, 0);
  return out;
}

/// The names of the rows that are shown, from the top down.
List<String> _order(WidgetTester tester) {
  final names = ['Apples', 'Plums', 'Pears'];
  double top(String name) => tester.getTopLeft(find.text(name)).dy;
  return names..sort((a, b) => top(a).compareTo(top(b)));
}

/// How many sort arrows are drawn. `DataTable` keeps one in each heading that
/// has `onSort`, and fades out the ones that do not apply.
int _arrowsDrawn(WidgetTester tester) => find
    .byIcon(Icons.arrow_upward)
    .evaluate()
    .where(
      (icon) => find
          .ancestor(
            of: find.byElementPredicate((e) => e == icon),
            matching: find.byType(FadeTransition),
          )
          .evaluate()
          .every((e) => (e.widget as FadeTransition).opacity.value > 0),
    )
    .length;

/// The name of what has keyboard focus, from the semantics tree.
String _focus(WidgetTester tester) {
  final focused = [
    for (final d in semanticsNodes(tester))
      if (d.flagsCollection.isFocused == Tristate.isTrue)
        d.label.isEmpty ? d.tooltip : d.label.replaceAll('\n', ' | '),
  ];
  return focused.isEmpty ? 'nothing' : focused.join(' and ');
}

Future<String> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
  return _focus(tester);
}

const _guidelines = [
  androidTapTargetGuideline,
  iOSTapTargetGuideline,
  textContrastGuideline,
];

void main() {
  test('the technique has the examples named in the spec', () {
    expect([
      for (final e in c19DataTable.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect([
      for (final e in c19DataTable.examples)
        if (e.kind == ExampleKind.bad) e.slug,
    ], _bad);
    expect(c19DataTable.examples.where((e) => e.isCustomSolution), isEmpty);
  });

  group('every example', () {
    for (final slug in [..._good, ..._bad]) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          for (final guideline in _guidelines) {
            await expectLater(tester, meetsGuideline(guideline));
          }
          // The one defect of bad-checkboxes-no-name is that it fails this.
          await expectLater(
            tester,
            slug == 'bad-checkboxes-no-name'
                ? doesNotMeetGuideline(labeledTapTargetGuideline)
                : meetsGuideline(labeledTapTargetGuideline),
          );
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen nothing '
          'overflows and the whole table is on the screen', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        final table = tester.getRect(find.byType(Table));
        expect(table.left, greaterThanOrEqualTo(0));
        expect(table.right, lessThanOrEqualTo(320));
      });
    }
  });

  group('the tree', () {
    /// A cell or heading with the role [role] as [_tree] writes it. What is on
    /// the second line of [words] is a node inside it.
    List<String> cell(String role, String words) {
      final [own, ...inside] = words.split('\n');
      return [
        '      ${'[$role] $own'.trimRight()}',
        for (final line in inside) '        $line',
      ];
    }

    /// The tree of a `DataTable` under its title.
    List<String> dataTable(
      String title,
      List<String> headings,
      List<List<String>> rows,
    ) => [
      title,
      '  [table]',
      '    [row]',
      for (final words in headings) ...cell('columnHeader', words),
      for (final row in rows) ...[
        '    [row]',
        for (final words in row) ...cell('cell', words),
      ],
    ];

    testWidgets('good-data-table: a named group, the headings marked, and '
        'both headings in the words of each value', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-data-table');
      expect(
        _tree(tester, 'Fruit in stock'),
        dataTable(
          'Fruit in stock',
          ['Fruit', 'Price', 'Left'],
          [
            ['Apples', r'Price, Apples, $2.00', 'Left, Apples, 12'],
            ['Plums', r'Price, Plums, $10.00', 'Left, Plums, 40'],
            ['Pears', r'Price, Pears, $0.75', 'Left, Pears, 3'],
          ],
        ),
      );
      // The title is drawn once and read once.
      expect(find.text('Fruit in stock'), findsOneWidget);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-values-alone: the same table, with only the values', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-values-alone');
      expect(
        _tree(tester, 'Fruit in stock'),
        dataTable(
          'Fruit in stock',
          ['Fruit', 'Price', 'Left'],
          [
            ['Apples', r'$2.00', '12'],
            ['Plums', r'$10.00', '40'],
            ['Pears', r'$0.75', '3'],
          ],
        ),
      );
      handle.dispose();
    }, variant: _platforms);

    /// The rows of values of the plain `Table`, whose cells hold their text.
    const plainRows = [
      '    [row]',
      '      [cell]',
      '        Apples',
      '      [cell]',
      r'        Price, Apples, $2.00',
      '      [cell]',
      '        Left, Apples, 12',
      '    [row]',
      '      [cell]',
      '        Plums',
      '      [cell]',
      r'        Price, Plums, $10.00',
      '      [cell]',
      '        Left, Plums, 40',
      '    [row]',
      '      [cell]',
      '        Pears',
      '      [cell]',
      r'        Price, Pears, $0.75',
      '      [cell]',
      '        Left, Pears, 3',
    ];

    testWidgets('good-table: the first row is column headings; '
        'bad-no-headings: it is cells, and the rest is the same', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-table');
      expect(_tree(tester, 'Fruit in stock'), [
        'Fruit in stock',
        '  [table]',
        '    [row]',
        for (final name in ['Fruit', 'Price', 'Left'])
          '      [columnHeader] $name',
        ...plainRows,
      ]);

      await tester.pumpWidget(const SizedBox());
      await _open(tester, 'bad-no-headings');
      expect(_tree(tester, 'Fruit in stock'), [
        'Fruit in stock',
        '  [table]',
        '    [row]',
        for (final name in ['Fruit', 'Price', 'Left']) ...[
          '      [cell]',
          '        $name',
        ],
        ...plainRows,
      ]);
      // They look like headings: bolder than the values.
      FontWeight? weight(String text) => tester
          .widget<RichText>(
            find.descendant(
              of: find.text(text),
              matching: find.byType(RichText),
            ),
          )
          .text
          .style!
          .fontWeight;
      expect(weight('Price')!.value, greaterThan(weight(r'$2.00')!.value));
      handle.dispose();
    }, variant: _platforms);

    final byName = [
      ['Apples', r'Price, Apples, $2.00'],
      ['Pears', r'Price, Pears, $0.75'],
      ['Plums', r'Price, Plums, $10.00'],
    ];
    for (final (slug, headings) in [
      (
        'good-sort-buttons',
        ['\nFruit | sorted ascending (button) (tap)', '\nPrice (button) (tap)'],
      ),
      (
        'bad-sort-arrow-only',
        ['\nFruit (button) (tap)', '\nPrice (button) (tap)'],
      ),
      (
        'bad-sort-not-a-button',
        ['Fruit | sorted ascending (tap)', 'Price (tap)'],
      ),
    ]) {
      testWidgets('$slug: what the headings say they are, and how the table '
          'is sorted', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          _tree(tester, 'Fruit prices'),
          dataTable('Fruit prices', headings, byName),
        );
        // All three draw an arrow, so the order can be seen in each.
        expect(_arrowsDrawn(tester), 1);
        handle.dispose();
      }, variant: _platforms);
    }

    for (final (slug, name) in [
      ('good-checkboxes', (String fruit) => 'Buy $fruit '),
      ('bad-checkboxes-no-name', (String fruit) => ''),
    ]) {
      testWidgets('$slug: each checkbox is a node of its own in its cell, '
          'with its state', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tester.tap(byId('c19-$slug-plums'));
        await tester.pumpAndSettle();
        expect(
          _tree(tester, 'Fruit to buy'),
          dataTable(
            'Fruit to buy',
            ['Fruit', 'Price', 'Buy'],
            [
              for (final (fruit, price) in [
                ('Apples', r'$2.00'),
                ('Plums', r'$10.00'),
                ('Pears', r'$0.75'),
              ])
                [
                  fruit,
                  'Price, $fruit, $price',
                  '\n${name(fruit)}'
                      '(${fruit == 'Plums' ? 'checked' : 'not checked'}) (tap)',
                ],
            ],
          ),
        );
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('sorting', () {
    /// The two headings as the tree has them.
    List<String> headings(WidgetTester tester) => [
      for (final line in _tree(tester))
        if (RegExp(r'(Fruit|Price)( \||$| \()').hasMatch(line)) line.trim(),
    ];

    for (final slug in [
      'good-sort-buttons',
      'bad-sort-arrow-only',
      'bad-sort-not-a-button',
    ]) {
      testWidgets('$slug: a press sorts by that column, the next one turns '
          'the order round, and the words follow', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final role = slug == 'bad-sort-not-a-button' ? '[columnHeader] ' : '';
        final button = role.isEmpty ? '(button) ' : '';
        String words(String order) =>
            slug == 'bad-sort-arrow-only' ? '' : '| sorted $order ';
        expect(_order(tester), ['Apples', 'Pears', 'Plums']);

        await tester.tap(find.text('Price'));
        await tester.pumpAndSettle();
        // By the number. As text, $10.00 would come before $2.00.
        expect(_order(tester), ['Pears', 'Apples', 'Plums']);
        expect(headings(tester), [
          '${role}Fruit $button(tap)',
          '${role}Price ${words('ascending')}$button(tap)',
        ]);

        await tester.tap(find.text('Price'));
        await tester.pumpAndSettle();
        expect(_order(tester), ['Plums', 'Apples', 'Pears']);
        expect(headings(tester), [
          '${role}Fruit $button(tap)',
          '${role}Price ${words('descending')}$button(tap)',
        ]);
        handle.dispose();
      });

      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        testWidgets('$slug: Tab stops on the two headings and nothing else in '
            'the table; ${key.debugName} sorts, and focus stays', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          final sorted = slug == 'bad-sort-arrow-only'
              ? ''
              : ' | sorted ascending';
          expect(
            [
              for (var i = 0; i < 4; i++)
                await _key(tester, LogicalKeyboardKey.tab),
            ],
            ['Back', 'Fruit$sorted', 'Price', 'Back'],
          );
          await _key(tester, LogicalKeyboardKey.tab);
          await _key(tester, LogicalKeyboardKey.tab);
          expect(await _key(tester, key), 'Price$sorted');
          expect(_order(tester), ['Pears', 'Apples', 'Plums']);
          handle.dispose();
        }, variant: _platforms);
      }
    }
  });

  group('checkboxes', () {
    for (final slug in ['good-checkboxes', 'bad-checkboxes-no-name']) {
      testWidgets('$slug: Tab stops on the three checkboxes and nothing else '
          'in the table, and Space turns on the one with focus', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final stops = <String>[];
        for (var i = 0; i < 5; i++) {
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.pumpAndSettle();
          stops.addAll([
            for (final d in semanticsNodes(tester))
              if (d.flagsCollection.isFocused == Tristate.isTrue)
                d.identifier.isEmpty ? d.tooltip : d.identifier,
          ]);
        }
        final fruits = ['apples', 'plums', 'pears'];
        expect(stops, [
          'Back',
          for (final fruit in fruits) 'c19-$slug-$fruit',
          'Back',
        ]);
        await tabTo(tester, 'c19-$slug-plums');
        await _key(tester, LogicalKeyboardKey.space);
        expect(
          [
            for (final fruit in fruits)
              dataById('c19-$slug-$fruit').flagsCollection.isChecked,
          ],
          [CheckedState.isFalse, CheckedState.isTrue, CheckedState.isFalse],
        );
        handle.dispose();
      }, variant: _platforms);
    }
  });

  for (final slug in [
    'good-data-table',
    'good-table',
    'bad-values-alone',
    'bad-no-headings',
  ]) {
    testWidgets('$slug: nothing in the table is a Tab stop', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(
        [
          for (var i = 0; i < 3; i++)
            await _key(tester, LogicalKeyboardKey.tab),
        ],
        ['Back', 'Back', 'Back'],
      );
      handle.dispose();
    }, variant: _platforms);
  }

  // Measured from pixels, as V14 does: what focus draws, against what is next
  // to it.
  group('keyboard focus can be seen, at 3:1 or more', () {
    void small(WidgetTester tester) {
      tester.view.physicalSize = const Size(800, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
    }

    /// Presses Tab until the next press puts focus on [control], and gives
    /// what that press draws round it.
    Future<FocusIndicator> measure(
      WidgetTester tester,
      Finder control,
      int tabsBefore,
    ) async {
      for (var i = 0; i < tabsBefore; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
      }
      final region = focusRegion(tester.getRect(control));
      final before = await takeShot(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      final after = await takeShot(tester);
      await tester.pump(const Duration(milliseconds: 700));
      return compareShots(before, after, await takeShot(tester), region);
    }

    for (final brightness in Brightness.values) {
      for (final slug in ['good-checkboxes', 'bad-checkboxes-no-name']) {
        for (final checked in [false, true]) {
          testWidgets('$slug, ${checked ? 'checked' : 'not checked'} '
              '(${brightness.name})', (tester) async {
            small(tester);
            await _open(tester, slug, brightness: brightness);
            final box = find.byType(Checkbox).first;
            if (checked) {
              await tester.tap(box);
              await tester.pumpAndSettle();
            }
            expect(tester.widget<Checkbox>(box).value, checked);
            final seen = await measure(tester, box, 1);
            expect(seen.strong, greaterThan(minimumIndicator), reason: '$seen');
          });
        }
      }
      for (final slug in [
        'good-sort-buttons',
        'bad-sort-arrow-only',
        'bad-sort-not-a-button',
      ]) {
        for (final (i, name) in ['Fruit', 'Price'].indexed) {
          testWidgets('$slug, $name (${brightness.name})', (tester) async {
            small(tester);
            await _open(tester, slug, brightness: brightness);
            // The ink well draws its line round its label.
            final control = slug == 'bad-sort-not-a-button'
                ? find.text(name)
                : find.byType(TextButton).at(i);
            final seen = await measure(tester, control, i + 1);
            expect(seen.strong, greaterThan(minimumIndicator), reason: '$seen');
          });
        }
      }
    }

    for (final (name, example, control, press) in [
      (
        'good-checkboxes, checked,',
        const GoodCheckboxes(),
        find.byType(Checkbox).first,
        true,
      ),
      (
        'good-checkboxes, not checked,',
        const GoodCheckboxes(),
        find.byType(Checkbox).first,
        false,
      ),
      (
        'good-sort-buttons',
        const GoodSortButtons(),
        find.byType(TextButton).first,
        false,
      ),
    ]) {
      testWidgets('$name with useMaterial3: false', (tester) async {
        small(tester);
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(useMaterial3: false),
            home: Scaffold(body: example),
          ),
        );
        if (press) {
          await tester.tap(control);
          await tester.pumpAndSettle();
        }
        final seen = await measure(tester, control, 0);
        expect(seen.strong, greaterThan(minimumIndicator), reason: '$seen');
      });
    }

    // A theme can give the box another shape. All but one draw the side where
    // its strokeAlign says.
    for (final (name, shape, passes) in <(String, OutlinedBorder, bool)>[
      ('RoundedRectangleBorder', const RoundedRectangleBorder(), true),
      ('CircleBorder', const CircleBorder(), true),
      ('StadiumBorder', const StadiumBorder(), true),
      ('BeveledRectangleBorder', const BeveledRectangleBorder(), true),
      ('RoundedSuperellipseBorder', const RoundedSuperellipseBorder(), true),
      ('ContinuousRectangleBorder', const ContinuousRectangleBorder(), false),
    ]) {
      testWidgets('good-checkboxes, checked, in a theme with a $name: '
          '${passes ? 'passes' : 'does not pass (FL-430)'}', (tester) async {
        small(tester);
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(
              colorSchemeSeed: Colors.indigo,
              checkboxTheme: CheckboxThemeData(shape: shape),
            ),
            home: const Scaffold(body: GoodCheckboxes()),
          ),
        );
        final box = find.byType(Checkbox).first;
        await tester.tap(box);
        await tester.pumpAndSettle();
        final seen = await measure(tester, box, 0);
        expect(seen.changed, greaterThan(0));
        expect(
          seen.strong,
          passes ? greaterThan(minimumIndicator) : 0,
          reason: '$seen',
        );
      });
    }

    // The control: the same measure, on the same box without the line.
    testWidgets('a checked Checkbox without the side does not pass (FL-430)', (
      tester,
    ) async {
      small(tester);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(child: Checkbox(value: true, onChanged: (_) {})),
          ),
        ),
      );
      final seen = await measure(tester, find.byType(Checkbox), 0);
      expect(seen.changed, greaterThan(0));
      expect(seen.strong, 0, reason: '$seen');
    });
  });

  group('a chosen row', () {
    for (final brightness in Brightness.values) {
      testWidgets('good-checkboxes: has the theme\'s colour, the others do '
          'not, and its text has contrast (${brightness.name})', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        tester.view.physicalSize = const Size(800, 1000);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, 'good-checkboxes', brightness: brightness);

        /// The colour drawn between a fruit's name and its price.
        Future<List<String>> behind() async {
          final shot = await takeShot(tester);
          return [
            for (final name in ['Apples', 'Plums', 'Pears'])
              () {
                final r = tester.getRect(find.text(name));
                return hexOf(shot.at(r.right.ceil() + 4, r.center.dy.round()));
              }(),
          ];
        }

        final [page, plums, pears] = await behind();
        expect([plums, pears], [page, page]);
        await tester.tap(byId('c19-good-checkboxes-plums'));
        await tester.pumpAndSettle();
        final colors = Theme.of(tester.element(find.byType(DataTable)))
            .colorScheme;
        final tinted = Color.alphaBlend(
          colors.primary.withValues(alpha: 0.08),
          colors.surface,
        );
        final after = await behind();
        expect([after.first, after.last], [page, page]);
        expect(after[1], isNot(page));
        expect(
          channelDiff(
            int.parse(after[1].substring(1), radix: 16),
            tinted.toARGB32() & 0xFFFFFF,
          ),
          lessThanOrEqualTo(1),
        );
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        handle.dispose();
      });
    }
  });

  // What becomes of the doc's advice in other tables than the examples'.
  group('the advice, elsewhere', () {
    Future<void> show(
      WidgetTester tester,
      Widget child, {
      TextDirection direction = TextDirection.ltr,
    }) => tester.pumpWidget(
      MaterialApp(
        home: Directionality(
          textDirection: direction,
          child: Scaffold(body: SingleChildScrollView(child: child)),
        ),
      ),
    );

    testWidgets('a value that is missing, in two rows: each says what is '
        'missing and of what', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        DataTable(
          columns: const [
            DataColumn(label: Text('Fruit')),
            DataColumn(label: Text('Price')),
          ],
          rows: [
            for (final name in ['Apples', 'Pears'])
              DataRow(
                cells: [
                  DataCell(Text(name)),
                  DataCell(
                    Text(
                      '–',
                      semanticsLabel: cellWords(name, 'Price', 'no price'),
                    ),
                  ),
                ],
              ),
          ],
        ),
      );
      expect(find.text('–'), findsNWidgets(2));
      expect(_tree(tester).sublist(4), [
        '  [row]',
        '    [cell] Apples',
        '    [cell] Price, Apples, no price',
        '  [row]',
        '    [cell] Pears',
        '    [cell] Price, Pears, no price',
      ]);
      handle.dispose();
    });

    testWidgets('right to left: each row is read from its first column, and '
        'a heading says its name before its order', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        Column(
          children: [
            const GoodSortButtons(),
            Builder(
              builder: (context) => TitledTable(
                title: 'Plain',
                table: plainTable(
                  context,
                  heading: (text) =>
                      Semantics(role: SemanticsRole.columnHeader, child: text),
                ),
              ),
            ),
          ],
        ),
        direction: TextDirection.rtl,
      );
      expect(
        tester.getCenter(find.text('Price').first).dx,
        lessThan(tester.getCenter(find.text('Fruit').first).dx),
      );
      expect(_tree(tester, 'Fruit prices').sublist(0, 10), [
        'Fruit prices',
        '  [table]',
        '    [row]',
        '      [columnHeader]',
        '        Fruit | sorted ascending (button) (tap)',
        '      [columnHeader]',
        '        Price (button) (tap)',
        '    [row]',
        '      [cell] Apples',
        r'      [cell] Price, Apples, $2.00',
      ]);
      expect(_tree(tester, 'Plain').sublist(2, 11), [
        '    [row]',
        '      [columnHeader] Fruit',
        '      [columnHeader] Price',
        '      [columnHeader] Left',
        '    [row]',
        '      [cell]',
        '        Apples',
        '      [cell]',
        r'        Price, Apples, $2.00',
      ]);
      handle.dispose();
    });

    testWidgets('two tables: each group has its own name and its own table', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        const Column(children: [GoodDataTable(), GoodSortButtons()]),
      );
      for (final title in ['Fruit in stock', 'Fruit prices']) {
        final tree = _tree(tester, title);
        expect(tree.where((line) => line.contains('[table]')), hasLength(1));
        expect(tree[1], '  [table]');
      }
      handle.dispose();
    });

    testWidgets('PaginatedDataTable: a title outside it, as the name of a '
        'group, stays when a row is selected (FL-936)', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        TitledTable(
          title: 'Fruit to buy',
          table: PaginatedDataTable(
            columns: const [
              DataColumn(label: Text('Fruit')),
              DataColumn(label: Text('Left')),
            ],
            rowsPerPage: 2,
            source: _Source(1),
          ),
        ),
      );
      expect(find.text('Fruit to buy'), findsOneWidget);
      expect(
        _tree(tester, 'Fruit to buy').where((l) => l.contains('[table]')),
        hasLength(1),
      );
      handle.dispose();
    });
  });

  // What the limitation entries say of Flutter's own tables. Each is written
  // to fail when Flutter changes it.
  group('the SDK alone', () {
    Future<void> show(WidgetTester tester, Widget table) => tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: SingleChildScrollView(child: table)),
      ),
    );
    const columns = [
      DataColumn(label: Text('Fruit')),
      DataColumn(label: Text('Buy')),
    ];
    DataRow row(Widget second, {ValueChanged<bool?>? onSelect}) => DataRow(
      onSelectChanged: onSelect,
      cells: [const DataCell(Text('Apples')), DataCell(second)],
    );

    test('no role for a row heading (FL-930)', () {
      expect(
        SemanticsRole.values.map((r) => r.name.toLowerCase()),
        isNot(contains(contains('rowheader'))),
      );
    });

    testWidgets('DataTable: the sort is drawn and not said (FL-931), and a '
        'heading with onSort is no button (FL-932)', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        DataTable(
          sortColumnIndex: 0,
          columns: [
            DataColumn(label: const Text('Fruit'), onSort: (_, _) {}),
            columns[1],
          ],
          rows: [row(const Text('1'))],
        ),
      );
      expect(_arrowsDrawn(tester), 1);
      expect(_tree(tester).sublist(0, 4), [
        '[table]',
        '  [row]',
        '    [columnHeader] Fruit (tap)',
        '    [columnHeader] Buy',
      ]);
      handle.dispose();
    });

    testWidgets('DataTable: the checkboxes of selectable rows have no name, '
        'and every cell is a Tab stop (FL-934)', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        DataTable(
          columns: columns,
          rows: [row(const Text('1'), onSelect: (_) {})],
        ),
      );
      final boxes = [
        for (final d in semanticsNodes(tester))
          if (d.flagsCollection.isChecked != CheckedState.none) d.label,
      ];
      expect(boxes, ['', '']);
      final stops = <String>[];
      for (var i = 0; i < 6; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
        void visit(SemanticsNode node) {
          final flags = node.getSemanticsData().flagsCollection;
          if (!node.isMergedIntoParent && flags.isFocused == Tristate.isTrue) {
            stops.add(_line(node));
          }
          node.visitChildren((child) {
            visit(child);
            return true;
          });
        }

        visit(_root(tester));
      }
      expect(stops, [
        // The heading's checkbox, and then the row: the cell of the checkbox,
        // the checkbox, and each other cell.
        '(not checked) (tap)',
        '[cell] (tap)',
        '(not checked) (tap)',
        '[cell] Apples (tap)',
        '[cell] 1 (tap)',
        '(not checked) (tap)',
      ]);
      handle.dispose();
    });

    testWidgets('DataTable: DataRow.selected without onSelectChanged colours '
        'the row, and adds no checkbox, no Tab stop and no word (FL-934)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        DataTable(
          columns: columns,
          rows: [
            const DataRow(
              selected: true,
              cells: [DataCell(Text('Apples')), DataCell(Text('1'))],
            ),
            row(const Text('2')),
          ],
        ),
      );
      final [_, chosen, other] = tester
          .widget<Table>(find.byType(Table))
          .children;
      Color? colour(TableRow row) => (row.decoration! as BoxDecoration).color;
      final primary = Theme.of(tester.element(find.byType(Table)))
          .colorScheme
          .primary;
      expect(colour(chosen), isSameColorAs(primary.withValues(alpha: 0.08)));
      expect(colour(other), isNull);
      expect(find.byType(Checkbox), findsNothing);
      expect(_tree(tester).sublist(3), [
        '    [columnHeader] Buy',
        '  [row]',
        '    [cell] Apples',
        '    [cell] 1',
        '  [row]',
        '    [cell] Apples',
        '    [cell] 2',
      ]);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      expect(_focus(tester), 'nothing');
      handle.dispose();
    });

    // Each control as it is given to a cell, with no TestId round it: that is
    // a MergeSemantics, and hides what this is about.
    final controls = <String, (Widget, String)>{
      'Checkbox': (
        Checkbox(semanticLabel: 'Buy', value: false, onChanged: (_) {}),
        'Buy (not checked) (tap)',
      ),
      'Switch': (Switch(value: false, onChanged: (_) {}), '(tap)'),
      // In the RadioGroup round the table.
      'Radio': (const Radio<int>(value: 1), '(checked) (tap)'),
      'DropdownButton': (
        DropdownButton<int>(
          value: 0,
          items: const [DropdownMenuItem(value: 0, child: Text('None'))],
          onChanged: (_) {},
        ),
        'None (button) (tap)',
      ),
      'CupertinoButton': (
        CupertinoButton(onPressed: () {}, child: const Text('Buy')),
        'Buy (button) (tap)',
      ),
      'IconButton': (
        IconButton(
          onPressed: () {},
          icon: const Icon(Icons.delete, semanticLabel: 'Delete'),
        ),
        'Delete (button) (tap)',
      ),
      'PopupMenuButton': (
        PopupMenuButton<int>(
          tooltip: '',
          icon: const Icon(Icons.more_vert, semanticLabel: 'More'),
          itemBuilder: (_) => const [],
        ),
        'More (button) (tap)',
      ),
      'TextButton': (
        TextButton(onPressed: () {}, child: const Text('Buy')),
        'Buy (button) (tap)',
      ),
      'TextField': (
        const SizedBox(
          width: 90,
          child: TextField(decoration: InputDecoration(labelText: 'Note')),
        ),
        'Note (tap)',
      ),
      'Slider': (
        SizedBox(width: 120, child: Slider(value: .5, onChanged: (_) {})),
        'value 50%',
      ),
      'link': (
        Semantics(
          link: true,
          child: InkWell(onTap: () {}, child: const Text('More')),
        ),
        'More (tap)',
      ),
    };
    const mergedInBoth = [
      'Checkbox',
      'Switch',
      'Radio',
      'DropdownButton',
      'CupertinoButton',
    ];
    const mergedInMaterial2 = ['IconButton', 'PopupMenuButton'];
    for (final material3 in [true, false]) {
      for (final MapEntry(key: name, value: (control, line))
          in controls.entries) {
        final merges =
            mergedInBoth.contains(name) ||
            !material3 && mergedInMaterial2.contains(name);
        testWidgets(
          '$name straight in a cell ${merges ? 'is merged into' : 'is '
                    'a node of its own in'} it, and never with a container round '
          'it (FL-935; useMaterial3: $material3)',
          (tester) async {
            final handle = tester.ensureSemantics();

            /// What is in the last cell of [table], the cell first, without the
            /// nodes that say nothing.
            Future<List<String>> last(Widget table) async {
              await tester.pumpWidget(const SizedBox());
              await tester.pumpWidget(
                MaterialApp(
                  theme: ThemeData(useMaterial3: material3),
                  home: Scaffold(
                    body: RadioGroup<int>(
                      groupValue: 1,
                      onChanged: (_) {},
                      child: SingleChildScrollView(child: table),
                    ),
                  ),
                ),
              );
              final lines = _tree(tester).map((l) => l.trim()).toList();
              return lines
                  .sublist(lines.lastIndexWhere((l) => l.startsWith('[cell]')))
                  .where((l) => l.isNotEmpty)
                  .toList();
            }

            Widget data(Widget cell) =>
                DataTable(columns: columns, rows: [row(cell)]);
            Widget plain(Widget cell) => Table(
              children: [
                TableRow(children: [const Text('Apples'), cell]),
              ],
            );
            final apart = ['[cell]', line];
            final bare = merges ? ['[cell] $line'] : apart;
            expect(await last(data(control)), bare);
            expect(await last(plain(TableCell(child: control))), bare);
            // The three workarounds.
            expect(
              await last(data(Semantics(container: true, child: control))),
              apart,
            );
            expect(await last(data(MergeSemantics(child: control))), apart);
            expect(await last(plain(control)), apart);
            handle.dispose();
          },
        );
      }
    }

    testWidgets('Table: a heading role inside a TableCell is a heading in a '
        'cell (FL-024)', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        Table(
          children: [
            TableRow(
              children: [
                TableCell(
                  child: Semantics(
                    role: SemanticsRole.columnHeader,
                    child: const Text('Fruit'),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
      expect(_tree(tester), [
        '[table]',
        '  [row]',
        '    [cell]',
        '      [columnHeader] Fruit',
      ]);
      handle.dispose();
    });

    testWidgets('a table role with a label round a Table is refused: it wants '
        'rows in it (FL-933)', (tester) async {
      final handle = tester.ensureSemantics();
      Widget named({SemanticsRole role = SemanticsRole.none}) => MaterialApp(
        home: Scaffold(
          body: Semantics(
            container: true,
            explicitChildNodes: true,
            role: role,
            label: 'Fruit in stock',
            child: Table(
              children: const [
                TableRow(children: [Text('Fruit'), Text('Price')]),
              ],
            ),
          ),
        ),
      );
      await tester.pumpWidget(named(role: SemanticsRole.table));
      expect(
        tester.takeException(),
        isA<FlutterError>().having(
          (e) => e.message,
          'message',
          'Children of Table must have the row role',
        ),
      );
      // The control: the same label without the role.
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(named());
      expect(tester.takeException(), isNull);
      handle.dispose();
    });

    testWidgets('PaginatedDataTable: its title gives way to the number of '
        'rows selected (FL-936)', (tester) async {
      Future<void> showSelected(int n) => show(
        tester,
        PaginatedDataTable(
          key: ValueKey(n),
          header: const Text('Fruit in stock'),
          columns: columns,
          rowsPerPage: 2,
          source: _Source(n),
        ),
      );
      await showSelected(0);
      expect(find.text('Fruit in stock'), findsOneWidget);
      await showSelected(1);
      expect(find.text('Fruit in stock'), findsNothing);
      expect(find.text('1 item selected'), findsOneWidget);
    });
  });
}

class _Source extends DataTableSource {
  _Source(this.selectedRowCount);

  @override
  final int selectedRowCount;
  @override
  int get rowCount => 2;
  @override
  bool get isRowCountApproximate => false;
  @override
  DataRow getRow(int index) => DataRow(
    selected: index < selectedRowCount,
    onSelectChanged: (_) {},
    cells: [DataCell(Text('Fruit $index')), const DataCell(Text('1'))],
  );
}

import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f14_multi_selection_list/examples.dart';
import 'package:flutter_a11y_techniques/techniques/f14_multi_selection_list/f14_multi_selection_list.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F14 Multi-selection list
/// (docs/specs/F14-multi-selection-list.md).
///
/// Every stop is named, never counted: after each key the test finds the
/// node whose semantics say it has keyboard focus and names it. Every check
/// that a key did nothing reads again after a second, and shows in the same
/// test that a key acts there.
///
/// What the web alone does (FL-201: `bad-selected-tiles`' state is written
/// as `aria-current`; FL-791: the arrow keys do not move between items) is
/// not seen here: the test runs off the web.
final _openExample = exampleOpener(f14MultiSelectionList);

const _good = ['good-checkbox-list'];
const _all = [..._good, 'bad-selected-tiles', 'bad-check-mark-only'];

/// The keyboard is checked as Android and as iOS, as in I08.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'f14-$slug-$part';

String _item(String slug, String name) => _id(slug, name.toLowerCase());

/// Opens [slug] and scrolls its list into view.
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  await _openExample(
    tester,
    slug,
    brightness: brightness,
    textScale: textScale,
  );
  await tester.ensureVisible(byId(_id(slug, 'list')));
  await tester.pumpAndSettle();
}

/// What the status line says is chosen: "Cheese, Olives", or "none".
String _chosen(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'status')),
        matching: find.byType(Text),
      ),
    )
    .data!
    .split(': ')
    .last;

/// Where keyboard focus is: 'back', 'next', the name of an item ('Cheese',
/// 'Olives', 'Peppers'), 'none' when no node has it, or what else it is.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  if (node.identifier == _id(slug, 'next')) return 'next';
  for (final t in toppings) {
    if (node.identifier == _item(slug, t)) return t;
  }
  return 'other: ${node.identifier} ${node.label}';
}

/// Presses [key] (with [modifier] held, if any) and settles.
Future<void> _key(
  WidgetTester tester,
  LogicalKeyboardKey key, {
  LogicalKeyboardKey? modifier,
}) async {
  if (modifier != null) await tester.sendKeyDownEvent(modifier);
  await tester.sendKeyEvent(key);
  if (modifier != null) await tester.sendKeyUpEvent(modifier);
  await tester.pumpAndSettle();
}

/// Presses [key] [n] times and names the stop after each.
Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key,
  int n, {
  LogicalKeyboardKey? modifier,
}) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await _key(tester, key, modifier: modifier);
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// The node of the item [name].
SemanticsData _node(String slug, String name) => dataById(_item(slug, name));

/// The list's node and the nodes under it, depth first.
List<SemanticsNode> _listTree(String slug) {
  final list = nodeById(_id(slug, 'list')).evaluate().single;
  final out = <SemanticsNode>[];
  void visit(SemanticsNode n) {
    out.add(n);
    n.visitChildren((c) {
      visit(c);
      return true;
    });
  }

  visit(list);
  return out;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f14MultiSelectionList.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in f14MultiSelectionList.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // Flutter's widgets, through their own parameters: no good example is
    // a custom solution.
    expect(
      f14MultiSelectionList.examples.where((e) => e.customSolution != null),
      isEmpty,
    );
    for (final p in AppPlatform.values) {
      expect(
        f14MultiSelectionList.platforms[p]!.applicability,
        Applicability.limitation,
        reason: p.name,
      );
    }
  });

  test('no semantics role makes a listbox or an option (FL-650)', () {
    // Pinned so that this fails when Flutter adds one: the roles there are
    // are a list and a list item, and nothing says several items can be
    // chosen.
    final names = SemanticsRole.values.map((r) => r.name.toLowerCase());
    expect(names, contains('list'));
    expect(names, contains('listitem'));
    for (final missing in ['listbox', 'option', 'grid', 'gridcell']) {
      expect(names, isNot(contains(missing)), reason: missing);
    }
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, and its '
          'last item can be chosen', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final handle = tester.ensureSemantics();
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_item(slug, 'Peppers')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_item(slug, 'Peppers')));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(_chosen(tester, slug), 'Cheese, Peppers');
        handle.dispose();
      });
    }
  });

  group('the list (1.3.1, 4.1.2)', () {
    for (final slug in _all) {
      testWidgets('$slug: a list named by its visible label, with one list '
          'item for each of the three items, and the label read once', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final list = dataById(_id(slug, 'list'));
        expect(list.role, SemanticsRole.list);
        expect(list.label, toppingsLabel);
        final tree = _listTree(slug);
        final items = [
          for (final n in tree.skip(1))
            if (n.getSemanticsData().role == SemanticsRole.listItem) n,
        ];
        expect(items, hasLength(3));
        for (final (i, item) in items.indexed) {
          expect(item.parent, same(tree.first));
          // Each list item holds the item's own node, which keeps its name.
          final children = <SemanticsNode>[];
          item.visitChildren((c) {
            children.add(c);
            return true;
          });
          expect(children, hasLength(1));
          expect(children.single.getSemanticsData().label, toppings[i]);
          expect(item.getSemanticsData().label, isEmpty);
        }
        // The visible label is not a node of its own: it is the list's name.
        expect(
          semanticsNodes(tester).where((d) => d.label == toppingsLabel),
          hasLength(1),
        );
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('each item and its state (4.1.2)', () {
    testWidgets('good-checkbox-list: each item a checkbox, checked or not, '
        'that a tap and the tap action change', (tester) async {
      const slug = 'good-checkbox-list';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      void expectChecked(Map<String, bool> want) {
        for (final MapEntry(key: name, value: on) in want.entries) {
          final d = _node(slug, name);
          expect(
            d.flagsCollection.isChecked,
            on ? CheckedState.isTrue : CheckedState.isFalse,
            reason: name,
          );
          // A checkbox, not a selected item, a toggle or a button.
          expect(d.flagsCollection.isSelected, Tristate.isFalse, reason: name);
          expect(d.flagsCollection.isToggled, Tristate.none, reason: name);
          expect(d.flagsCollection.isButton, isFalse, reason: name);
          expect(d.flagsCollection.isInMutuallyExclusiveGroup, isFalse);
          expect(d.value, isEmpty, reason: name);
          expect(d.hasAction(SemanticsAction.tap), isTrue, reason: name);
        }
      }

      expectChecked({'Cheese': true, 'Olives': false, 'Peppers': false});
      await tester.tap(byId(_item(slug, 'Olives')));
      await tester.pumpAndSettle();
      expect(_chosen(tester, slug), 'Cheese, Olives');
      expectChecked({'Cheese': true, 'Olives': true, 'Peppers': false});
      tester.semantics.tap(nodeById(_item(slug, 'Cheese')));
      await tester.pumpAndSettle();
      expect(_chosen(tester, slug), 'Olives');
      expectChecked({'Cheese': false, 'Olives': true, 'Peppers': false});
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-selected-tiles: each item a button, selected or "Not '
        'selected" (the defect, aria-current, is on the web only)', (
      tester,
    ) async {
      const slug = 'bad-selected-tiles';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      void expectSelected(Map<String, bool> want) {
        for (final MapEntry(key: name, value: on) in want.entries) {
          final d = _node(slug, name);
          expect(
            d.flagsCollection.isSelected,
            on ? Tristate.isTrue : Tristate.isFalse,
            reason: name,
          );
          expect(d.value, on ? isEmpty : 'Not selected', reason: name);
          expect(d.flagsCollection.isButton, isTrue, reason: name);
          expect(d.flagsCollection.isChecked, CheckedState.none, reason: name);
          expect(d.flagsCollection.isToggled, Tristate.none, reason: name);
          expect(d.label, name);
        }
      }

      expectSelected({'Cheese': true, 'Olives': false, 'Peppers': false});
      await tester.tap(byId(_item(slug, 'Olives')));
      await tester.pumpAndSettle();
      expect(_chosen(tester, slug), 'Cheese, Olives');
      expectSelected({'Cheese': true, 'Olives': true, 'Peppers': false});
      tester.semantics.tap(nodeById(_item(slug, 'Cheese')));
      await tester.pumpAndSettle();
      expect(_chosen(tester, slug), 'Olives');
      expectSelected({'Cheese': false, 'Olives': true, 'Peppers': false});
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-check-mark-only: no item says it is chosen; the check '
        'mark is drawn, and every item is a button that is not selected', (
      tester,
    ) async {
      const slug = 'bad-check-mark-only';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      void expectNoState() {
        for (final name in toppings) {
          final d = _node(slug, name);
          expect(d.label, name);
          expect(d.value, isEmpty, reason: name);
          expect(d.flagsCollection.isButton, isTrue, reason: name);
          // A chosen item too reports that it is not selected.
          expect(d.flagsCollection.isSelected, Tristate.isFalse, reason: name);
          expect(d.flagsCollection.isChecked, CheckedState.none, reason: name);
          expect(d.flagsCollection.isToggled, Tristate.none, reason: name);
        }
      }

      Finder mark(String name) => find.descendant(
        of: byId(_item(slug, name)),
        matching: find.byIcon(Icons.check),
      );
      expectNoState();
      expect(mark('Cheese'), findsOneWidget);
      expect(mark('Olives'), findsNothing);
      // The tile acts: a tap chooses Olives and draws its mark, and the
      // semantics stay the same.
      await tester.tap(byId(_item(slug, 'Olives')));
      await tester.pumpAndSettle();
      expect(_chosen(tester, slug), 'Cheese, Olives');
      expect(mark('Olives'), findsOneWidget);
      expectNoState();
      handle.dispose();
    }, variant: _platforms);
  });

  group('a choice keeps the item (FL-651)', () {
    // A screen reader stays on a node only while it is the same node: a
    // node replaced by a choice sends TalkBack and VoiceOver to Back.
    for (final slug in _all) {
      testWidgets('$slug: choosing and unchoosing an item keeps its node', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        int idOf(String name) =>
            nodeById(_item(slug, name)).evaluate().single.id;
        final before = {for (final t in toppings) t: idOf(t)};
        for (final name in ['Olives', 'Cheese']) {
          await tester.tap(byId(_item(slug, name)));
          await tester.pumpAndSettle();
        }
        expect(_chosen(tester, slug), 'Olives');
        expect({for (final t in toppings) t: idOf(t)}, before);
        handle.dispose();
      });
    }

    // Pinned, so that this fails when Flutter keeps the node: the same
    // tile with a value that goes from text to null, as an app writes "no
    // value" for a chosen item, is a new node after the choice. The empty
    // string, which bad-selected-tiles uses, keeps it (the test above).
    testWidgets('a value that goes from text to null replaces the node', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      for (final empty in [null, '']) {
        var chosen = false;
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: StatefulBuilder(
                builder: (context, setState) => Semantics(
                  value: chosen ? empty : 'Not selected',
                  child: ListTile(
                    selected: chosen,
                    onTap: () => setState(() => chosen = !chosen),
                    title: const Text('Olives'),
                  ),
                ),
              ),
            ),
          ),
        );
        int idOf() => tester.getSemantics(find.byType(ListTile)).id;
        final before = idOf();
        await tester.tap(find.text('Olives'));
        await tester.pump();
        expect(
          idOf() == before,
          empty != null,
          reason: 'value ${empty == null ? 'null' : 'empty'}',
        );
      }
      handle.dispose();
    });
  });

  group('the keyboard (2.1.1)', () {
    for (final slug in _all) {
      testWidgets('$slug: Tab reaches the first item; Space chooses and '
          'unchooses; Down and Up move without choosing; Enter toggles too', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
          'back',
          'Cheese',
        ]);
        await _key(tester, LogicalKeyboardKey.space);
        expect(_chosen(tester, slug), 'none');
        expect(_stop(tester, slug), 'Cheese');
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 2), [
          'Olives',
          'Peppers',
        ]);
        // Moving chose nothing: focus and the choice are apart.
        expect(_chosen(tester, slug), 'none');
        await _key(tester, LogicalKeyboardKey.space);
        expect(_chosen(tester, slug), 'Peppers');
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 1), [
          'Olives',
        ]);
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_chosen(tester, slug), 'Olives, Peppers');
        expect(_stop(tester, slug), 'Olives');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: each item is a Tab stop of its own, and Down '
          'leaves the list at its end (FL-791, FL-792)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 5), [
          'back',
          'Cheese',
          'Olives',
          'Peppers',
          'next',
        ]);
        expect(
          await _keys(
            tester,
            slug,
            LogicalKeyboardKey.tab,
            2,
            modifier: LogicalKeyboardKey.shiftLeft,
          ),
          ['Peppers', 'Olives'],
        );
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 2), [
          'Peppers',
          'next',
        ]);
        expect(_chosen(tester, slug), 'Cheese');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Home, End, Control+A and Shift+Down do nothing', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _item(slug, 'Cheese'));
        // The keys reach the list: Down moves to Olives.
        await _key(tester, LogicalKeyboardKey.arrowDown);
        expect(_stop(tester, slug), 'Olives');
        for (final (key, modifier) in [
          (LogicalKeyboardKey.end, null),
          (LogicalKeyboardKey.home, null),
          (LogicalKeyboardKey.keyA, LogicalKeyboardKey.controlLeft),
          (LogicalKeyboardKey.arrowDown, LogicalKeyboardKey.shiftLeft),
        ]) {
          await _key(tester, key, modifier: modifier);
          await tester.pump(const Duration(seconds: 1));
          expect(_stop(tester, slug), 'Olives', reason: key.keyLabel);
          expect(_chosen(tester, slug), 'Cheese', reason: key.keyLabel);
        }
        handle.dispose();
      }, variant: _platforms);
    }
  });
}

import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c16_toolbar/c16_toolbar.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C16 Toolbar (docs/specs/C16-toolbar.md).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus and names it by
/// its identifier ('back' for the screen's Back).
///
/// The widget tests run as Android and as iOS. What the web does with the
/// same tree (no toolbar role, the arrow keys) is in
/// web_tests/c16_toolbar.spec.js: the web's default shortcuts are not the
/// ones a widget test runs with.
final _open = exampleOpener(c16Toolbar);

const _good = ['good-material', 'good-widgets'];
const _bad = ['bad-unnamed', 'bad-no-keyboard'];
const _all = [..._good, ..._bad];

/// The toolbar's buttons, in order, and their names.
const _buttons = [('copy', 'Copy'), ('share', 'Share'), ('print', 'Print')];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c16-$slug-$part';

/// The line of buttons pressed: "Pressed: none", "Pressed: Copy, Share".
String _pressed(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'pressed')),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// Where keyboard focus is: 'back', a part of the example ('copy',
/// 'share', 'print', 'save'), or 'none'.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final part in ['copy', 'share', 'print', 'save']) {
    if (node.identifier == _id(slug, part)) return part;
  }
  return 'other: ${node.identifier} ${node.label}';
}

/// Presses [key] [n] times and names the stop after each.
Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key, [
  int n = 1,
]) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await tester.sendKeyEvent(key);
    await tester.pumpAndSettle();
    stops.add(_stop(tester, slug));
  }
  return stops;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c16Toolbar.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c16Toolbar.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      [
        for (final e in c16Toolbar.examples)
          if (e.isCustomSolution) e.slug,
      ],
      ['good-widgets'],
    );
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

      testWidgets('$slug does not overflow at 200% text on a phone', (
        tester,
      ) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        for (final (part, _) in _buttons) {
          await tester.ensureVisible(byId(_id(slug, part)));
          await tester.pumpAndSettle();
          await tester.tap(byId(_id(slug, part)));
          await tester.pumpAndSettle();
        }
        expect(_pressed(tester, slug), 'Pressed: Copy, Share, Print');
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('every example', () {
    for (final slug in _all) {
      testWidgets('$slug: a tap presses each button, and nothing else', (
        tester,
      ) async {
        await _open(tester, slug);
        expect(_pressed(tester, slug), 'Pressed: none');
        for (final (part, _) in _buttons.reversed) {
          await tester.tap(byId(_id(slug, part)));
          await tester.pumpAndSettle();
        }
        expect(_pressed(tester, slug), 'Pressed: Print, Share, Copy');
      });

      testWidgets('$slug: each button is a button, and the screen reader\'s '
          'tap presses it', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (part, _) in _buttons) {
          final node = nodeById(_id(slug, part)).evaluate().single;
          expect(node.getSemanticsData().flagsCollection.isButton, isTrue);
          tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
            node.id,
            SemanticsAction.tap,
          );
          await tester.pumpAndSettle();
        }
        expect(_pressed(tester, slug), 'Pressed: Copy, Share, Print');
        handle.dispose();
      });
    }
  });

  group('names (4.1.2)', () {
    for (final slug in ['good-material', 'good-widgets']) {
      testWidgets('$slug: each button is named by its tooltip', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (part, name) in _buttons) {
          final data = dataById(_id(slug, part));
          expect(data.tooltip, name, reason: part);
          expect(data.label, isEmpty, reason: part);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    // The toolbar's name. In good-material it is the AppBar's title, a
    // plain text node before the buttons: AppBar's own node has no name, and
    // excludeHeaderSemantics keeps the title from being a heading and from
    // naming the screen. In good-widgets it is the group's label. No node
    // has a toolbar role: Flutter has none (FL-790).
    testWidgets('good-material: the title is plain text, no heading, and '
        'names no route', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final title = semanticsNodes(tester)
          .where((d) => d.label == 'Note actions')
          .toList();
      expect(title, hasLength(1));
      expect(title.single.headingLevel, 0);
      expect(title.single.flagsCollection.isHeader, isFalse);
      expect(title.single.flagsCollection.namesRoute, isFalse);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('good-widgets: the group is one node named "Note actions", '
        'with the buttons as its own children, and no role', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-widgets');
      final group = nodeById(_id('good-widgets', 'toolbar')).evaluate().single;
      final data = group.getSemanticsData();
      expect(data.label, 'Note actions');
      expect(data.role, SemanticsRole.none);
      expect(data.flagsCollection.isButton, isFalse);
      final inside = <String>[];
      void visit(SemanticsNode node) {
        final id = node.getSemanticsData().identifier;
        if (id.isNotEmpty && !node.isMergedIntoParent) inside.add(id);
        node.visitChildren((child) {
          visit(child);
          return true;
        });
      }

      group.visitChildren((child) {
        visit(child);
        return true;
      });
      expect(inside, [
        for (final (part, _) in _buttons) _id('good-widgets', part),
      ]);
      handle.dispose();
    }, variant: _platforms);

    // The defect: Print's node is a button with no name at all. Written to
    // fail when it gets one.
    testWidgets('bad-unnamed: Print is a button with no label and no '
        'tooltip', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-unnamed');
      final data = dataById(_id('bad-unnamed', 'print'));
      expect(data.flagsCollection.isButton, isTrue);
      expect(data.label, isEmpty);
      expect(data.tooltip, isEmpty);
      expect(data.value, isEmpty);
      expect(data.hint, isEmpty);
      expect(dataById(_id('bad-unnamed', 'copy')).tooltip, 'Copy');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-no-keyboard: its buttons are named', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-keyboard');
      for (final (part, name) in _buttons) {
        expect(dataById(_id('bad-no-keyboard', part)).label, name);
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('keyboard (2.1.1)', () {
    for (final slug in ['good-material', 'good-widgets', 'bad-unnamed']) {
      testWidgets('$slug: Tab reaches each button in turn, then Save', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 5), [
          'back',
          'copy',
          'share',
          'print',
          'save',
        ]);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: the arrow keys move between the buttons, and Enter '
          'and Space press them', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
          'back',
          'copy',
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight, 3), [
          'share',
          'print',
          'print',
        ]);
        await _keys(tester, slug, LogicalKeyboardKey.enter);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowLeft, 2), [
          'share',
          'copy',
        ]);
        await _keys(tester, slug, LogicalKeyboardKey.space);
        expect(_pressed(tester, slug), 'Pressed: Print, Copy');
        handle.dispose();
      }, variant: _platforms);
    }

    // good-material: Left from the first button leaves the toolbar.
    // DirectionalFocusIntent looks for the nearest control to the left in
    // the focus scope, here the screen's, not in the toolbar (FL-792). The
    // stop it lands on depends on the layout; it is not a toolbar button.
    testWidgets('good-material: Left from the first button goes out of the '
        'toolbar', (tester) async {
      const slug = 'good-material';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _keys(tester, slug, LogicalKeyboardKey.tab, 2);
      expect(_stop(tester, slug), 'copy');
      final [stop] = await _keys(tester, slug, LogicalKeyboardKey.arrowLeft);
      expect(stop, isIn(['back', 'save']));
      handle.dispose();
    }, variant: _platforms);

    // good-widgets: its FocusScope's node stops the arrow keys at the ends
    // (directionalTraversalEdgeBehavior: stop) and lets Tab and Shift+Tab
    // leave (traversalEdgeBehavior: parentScope). Written to fail when an
    // arrow key leaves the toolbar or wraps, or when Tab is kept in it.
    testWidgets('good-widgets: the arrow keys stop at both ends, and Tab and '
        'Shift+Tab leave the toolbar', (tester) async {
      const slug = 'good-widgets';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
        'back',
        'copy',
      ]);
      for (final key in [
        LogicalKeyboardKey.arrowLeft,
        LogicalKeyboardKey.arrowUp,
        LogicalKeyboardKey.arrowDown,
      ]) {
        expect(await _keys(tester, slug, key, 2), [
          'copy',
          'copy',
        ], reason: '$key');
      }
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight, 3), [
        'share',
        'print',
        'print',
      ]);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab), ['save']);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      final back = await _keys(tester, slug, LogicalKeyboardKey.tab, 4);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(back, ['print', 'share', 'copy', 'back']);
      handle.dispose();
    }, variant: _platforms);

    // The defect: no button of the toolbar takes keyboard focus. Tab goes
    // from Back to Save and round again, and the arrow keys never reach the
    // toolbar. Written to fail when a button takes focus.
    testWidgets('bad-no-keyboard: Tab and the arrow keys never reach the '
        'toolbar', (tester) async {
      const slug = 'bad-no-keyboard';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 4), [
        'back',
        'save',
        'back',
        'save',
      ]);
      final stops = [
        ...await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 2),
        ...await _keys(tester, slug, LogicalKeyboardKey.arrowRight, 2),
        ...await _keys(tester, slug, LogicalKeyboardKey.arrowLeft, 2),
      ];
      expect(stops.toSet().difference({'back', 'save'}), isEmpty);
      for (final (part, _) in _buttons) {
        expect(
          dataById(_id(slug, part)).flagsCollection.isFocused,
          Tristate.none,
          reason: '$part can take focus',
        );
      }
      expect(_pressed(tester, slug), 'Pressed: none');
      handle.dispose();
    }, variant: _platforms);
  });
}

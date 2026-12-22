import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/routes.dart';
import 'package:flutter_a11y_techniques/app/widgets.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fake_catalog.dart';

/// The key log: a test-only line under an example, shown only with
/// `?keylog=1` on the example's address, that UI tests read to tell a key
/// that did not arrive from one the example ignored.
void main() {
  Future<void> pump(WidgetTester tester, String route) async {
    await tester.pumpWidget(
      A11yTechniquesApp(
        key: UniqueKey(),
        registry: fakeRegistry(),
        platform: AppPlatform.android,
        initialRoute: route,
      ),
    );
    await tester.pumpAndSettle();
  }

  test('the flag is read from the address, and changes nothing else', () {
    final flagged = AppRoute.parse('/t/C01/good-text?keylog=1');
    expect(flagged, isA<ExampleRoute>());
    flagged as ExampleRoute;
    expect(
      (flagged.id, flagged.slug, flagged.keyLog),
      ('C01', 'good-text', true),
    );
    final plain = AppRoute.parse('/t/C01/good-text') as ExampleRoute;
    expect(plain.keyLog, isFalse);
    expect(
      (AppRoute.parse('/t/C01/good-text?keylog=0') as ExampleRoute).keyLog,
      isFalse,
    );
    expect(AppRoute.parse('/t/C01?keylog=1'), isA<TechniqueRoute>());
    // A malformed query is ignored, as before the flag; the flag still read.
    final malformed = AppRoute.parse('/t/C01/good-text?x=%FF');
    expect(malformed, isA<ExampleRoute>());
    expect((malformed as ExampleRoute).keyLog, isFalse);
    expect(
      (AppRoute.parse(
        '/t/C01/good-text?x=%FF&keylog=1',
      ) as ExampleRoute).keyLog,
      isTrue,
    );
  });

  testWidgets('no key log without the flag', (tester) async {
    await pump(tester, '/t/C01/good-text');
    expect(find.byType(KeyLog), findsNothing);
    expect(find.textContaining('Last key'), findsNothing);
  });

  testWidgets('with the flag: the screen as without it, then the key log', (
    tester,
  ) async {
    List<String?> texts() =>
        tester.widgetList<Text>(find.byType(Text)).map((t) => t.data).toList();
    await pump(tester, '/t/C01/good-text');
    final plain = texts();
    final plainNodes = tester.getSemantics(find.byType(MaterialApp));
    final plainCount = _count(plainNodes);
    await pump(tester, '/t/C01/good-text?keylog=1');
    expect(find.byType(KeyLog), findsOneWidget);
    expect(texts(), [...plain, 'Last key: none, Shifted: 0, Escapes: 0']);
    // One node more: the log's.
    expect(
      _count(tester.getSemantics(find.byType(MaterialApp))),
      plainCount + 1,
    );
  });

  testWidgets('a modal route leaves the key log in the accessibility tree', (
    tester,
  ) async {
    await pump(tester, '/t/C01/good-text?keylog=1');
    final log = find.bySemanticsIdentifier('key-log');
    expect(log, findsOneWidget);
    SemanticsNode root() => tester.getSemantics(find.byType(MaterialApp));
    expect(_nodes(root()).map((n) => n.label), contains('Save'));
    expect(_nodes(root()).map((n) => n.identifier), contains('key-log'));
    final navigator = tester.state<NavigatorState>(find.byType(Navigator));
    unawaited(
      showDialog<void>(
        context: navigator.context,
        builder: (_) => const AlertDialog(content: Text('Over the page')),
      ),
    );
    await tester.pumpAndSettle();
    // The page under the dialog has left the tree; the log has not.
    expect(_nodes(root()).map((n) => n.label), isNot(contains('Save')));
    expect(_nodes(root()).map((n) => n.label), contains('Over the page'));
    expect(_nodes(root()).map((n) => n.identifier), contains('key-log'));
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Over the page'), findsNothing);
    expect(
      tester.getSemantics(log).label,
      'Last key: Escape, Shifted: 0, Escapes: 1',
    );
  });

  testWidgets(
    'it counts each Escape and names the last key, and handles none',
    (tester) async {
      final reached = <LogicalKeyboardKey>[];
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Column(
              children: [
                Focus(
                  autofocus: true,
                  onKeyEvent: (node, event) {
                    if (event is KeyDownEvent) reached.add(event.logicalKey);
                    return KeyEventResult.ignored;
                  },
                  child: const SizedBox(width: 10, height: 10),
                ),
                const KeyLog(),
              ],
            ),
          ),
        ),
      );
      await tester.pump();
      final log = find.bySemanticsIdentifier('key-log');
      expect(
        tester.getSemantics(log).label,
        'Last key: none, Shifted: 0, Escapes: 0',
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      expect(
        tester.getSemantics(log).label,
        'Last key: Escape, Shifted: 0, Escapes: 1',
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.period);
      await tester.pump();
      expect(
        tester.getSemantics(log).label,
        'Last key: ., Shifted: 0, Escapes: 1',
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      expect(
        tester.getSemantics(log).label,
        'Last key: Escape, Shifted: 0, Escapes: 2',
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(
        tester.getSemantics(log).label,
        'Last key: Space, Shifted: 0, Escapes: 2',
      );
      // A key pressed while Shift is held counts; Shift alone does not.
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pump();
      expect(tester.getSemantics(log).label, contains('Shifted: 0,'));
      await tester.sendKeyEvent(LogicalKeyboardKey.period);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.period);
      await tester.pump();
      expect(
        tester.getSemantics(log).label,
        'Last key: ., Shifted: 1, Escapes: 2',
      );
      // The log handled none of them: the focused widget had each.
      expect(reached, [
        LogicalKeyboardKey.escape,
        LogicalKeyboardKey.period,
        LogicalKeyboardKey.escape,
        LogicalKeyboardKey.space,
        LogicalKeyboardKey.shiftLeft,
        LogicalKeyboardKey.period,
        LogicalKeyboardKey.period,
      ]);
    },
  );
}

int _count(SemanticsNode node) => _nodes(node).length;

List<SemanticsNode> _nodes(SemanticsNode node) {
  final all = [node];
  node.visitChildren((child) {
    all.addAll(_nodes(child));
    return true;
  });
  return all;
}

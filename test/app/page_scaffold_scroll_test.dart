import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

/// The scroll keys on a [PageScaffold], with focus outside its body: on
/// nothing, as when a page has just opened, and on Back. They reach the
/// body only when it is the route's primary scroll view, which a vertical
/// scroll view is by default on Android and iOS but not on a desktop
/// platform, a desktop browser included.
///
/// The keys are the ones Flutter binds to scrolling off the web: Page Up,
/// Page Down, and the arrow keys with Command (macOS) or Control. A browser
/// binds the arrow keys alone, which web_tests/c01_button.spec.js presses.
void main() {
  const desktop = TargetPlatformVariant({
    TargetPlatform.linux,
    TargetPlatform.macOS,
    TargetPlatform.windows,
  });
  const phones = TargetPlatformVariant({
    TargetPlatform.android,
    TargetPlatform.iOS,
  });

  Widget page(String title, {int rows = 30}) => PageScaffold(
    title: title,
    children: [
      for (var i = 1; i <= rows; i++)
        SizedBox(height: 80, child: Text('$title $i')),
      Builder(
        builder: (context) => TextButton(
          onPressed: () => Navigator.of(context).pushNamed('/over'),
          child: const Text('Open'),
        ),
      ),
    ],
  );

  Future<void> pump(WidgetTester tester, {int rows = 30}) async {
    tester.view.physicalSize = const Size(400, 600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        initialRoute: '/list',
        routes: {
          '/': (_) => const SizedBox(),
          '/list': (_) => page('List', rows: rows),
          '/over': (_) => page('Over'),
        },
      ),
    );
    await tester.pumpAndSettle();
  }

  /// How far the page [title] has scrolled, also while another covers it.
  double offset(WidgetTester tester, String title) {
    final row = find.text('$title 1', skipOffstage: false);
    return Scrollable.of(tester.element(row)).position.pixels;
  }

  Future<void> press(
    WidgetTester tester,
    LogicalKeyboardKey key, {
    LogicalKeyboardKey? held,
  }) async {
    if (held != null) await tester.sendKeyDownEvent(held);
    await tester.sendKeyEvent(key);
    if (held != null) await tester.sendKeyUpEvent(held);
    await tester.pumpAndSettle();
  }

  Future<void> expectScrollKeysWork(WidgetTester tester) async {
    final held = switch (defaultTargetPlatform) {
      TargetPlatform.iOS || TargetPlatform.macOS => LogicalKeyboardKey.metaLeft,
      _ => LogicalKeyboardKey.controlLeft,
    };
    expect(offset(tester, 'List'), 0);
    await press(tester, LogicalKeyboardKey.arrowDown, held: held);
    expect(offset(tester, 'List'), 50, reason: 'down a line');
    await press(tester, LogicalKeyboardKey.arrowUp, held: held);
    expect(offset(tester, 'List'), 0, reason: 'up a line');
    await press(tester, LogicalKeyboardKey.pageDown);
    // Four fifths of the view: 600 less the app bar's 56.
    expect(offset(tester, 'List'), closeTo(0.8 * 544, 0.01));
    await press(tester, LogicalKeyboardKey.pageUp);
    expect(offset(tester, 'List'), 0, reason: 'up a page');
  }

  for (final (name, platforms) in [('desktop', desktop), ('phones', phones)]) {
    testWidgets('$name: scroll keys move a page that has just opened', (
      tester,
    ) async {
      await pump(tester);
      // Focus is on no control: only the route's own scope has it.
      expect(tester.binding.focusManager.primaryFocus, isA<FocusScopeNode>());
      await expectScrollKeysWork(tester);
    }, variant: platforms);

    testWidgets('$name: scroll keys move the page with focus on Back', (
      tester,
    ) async {
      await pump(tester);
      await press(tester, LogicalKeyboardKey.tab);
      final focused = tester.binding.focusManager.primaryFocus!.context!;
      expect(focused.findAncestorWidgetOfExactType<BackButton>(), isNotNull);
      await expectScrollKeysWork(tester);
    }, variant: platforms);

    testWidgets('$name: a page that fits its view stays where it is', (
      tester,
    ) async {
      await pump(tester, rows: 2);
      final top = tester.getTopLeft(find.text('List 1'));
      await press(tester, LogicalKeyboardKey.pageDown);
      expect(tester.getTopLeft(find.text('List 1')), top);
      await tester.drag(find.text('List 1'), const Offset(0, -200));
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(find.text('List 1')), top);
    }, variant: platforms);

    testWidgets('$name: a pushed page and the one under it keep their own '
        'scroll positions', (tester) async {
      await pump(tester);
      await press(tester, LogicalKeyboardKey.pageDown);
      final under = offset(tester, 'List');
      expect(under, greaterThan(0));

      final open = find.text('Open');
      Navigator.of(tester.element(open)).pushNamed('/over');
      await tester.pumpAndSettle();
      expect(offset(tester, 'Over'), 0, reason: 'opens at its top');
      await press(tester, LogicalKeyboardKey.pageDown);
      await press(tester, LogicalKeyboardKey.pageDown);
      expect(offset(tester, 'Over'), closeTo(2 * 0.8 * 544, 0.01));
      expect(offset(tester, 'List'), under, reason: 'covered, not moved');

      Navigator.of(tester.element(find.text('Over 15'))).pop();
      await tester.pumpAndSettle();
      expect(find.text('Over 15'), findsNothing);
      expect(offset(tester, 'List'), under, reason: 'as it was left');
      await press(tester, LogicalKeyboardKey.pageUp);
      expect(offset(tester, 'List'), 0, reason: 'the keys are its own again');
    }, variant: platforms);
  }
}

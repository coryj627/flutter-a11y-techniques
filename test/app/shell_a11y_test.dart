import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/routes.dart';
import 'package:flutter_a11y_techniques/app/widgets.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fake_catalog.dart';

/// Shell screens that must meet the accessibility guidelines (APP-3).
/// The bad-example screen is excluded: its content is defective on purpose.
const _routes = {
  'catalog': AppRoutes.catalog,
  'about': AppRoutes.about,
  'technique': '/t/C01',
  'good example': '/t/C01/good-text',
  'custom solution': '/t/C01/good-custom',
  // On Android, where the pump runs it: with its label, and not run.
  'workaround': '/t/C01/workaround-html',
  'not found': '/nowhere',
};

Future<void> _pump(
  WidgetTester tester,
  String route, {
  TechniqueRegistry? registry,
  AppPlatform? platform = AppPlatform.android,
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  tester.platformDispatcher.platformBrightnessTestValue = brightness;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  await tester.pumpWidget(
    A11yTechniquesApp(
      registry: registry ?? fakeRegistry(),
      platform: platform,
      initialRoute: route,
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _expectGuidelines(WidgetTester tester) async {
  await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
  await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
  await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
  await expectLater(tester, meetsGuideline(textContrastGuideline));
}

void main() {
  for (final MapEntry(key: name, value: route) in _routes.entries) {
    for (final brightness in Brightness.values) {
      testWidgets('$name screen meets guidelines (${brightness.name})', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _pump(tester, route, brightness: brightness);
        await _expectGuidelines(tester);
        handle.dispose();
      });
    }

    testWidgets('$name screen does not overflow at 200% text on a phone', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _pump(tester, route, textScale: 2);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('empty catalog meets guidelines and says so', (tester) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, '/', registry: TechniqueRegistry(const []));
    expect(find.text('No techniques have been added yet.'), findsOneWidget);
    await _expectGuidelines(tester);
    handle.dispose();
  });

  testWidgets('section headings are exposed as headings', (tester) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, '/t/C01');
    for (final heading in [
      'Platforms',
      'Good examples',
      'Bad examples',
      'Workarounds, web only',
    ]) {
      expect(
        tester.getSemantics(find.text(heading)),
        isSemantics(isHeader: true),
        reason: heading,
      );
    }
    handle.dispose();
  });

  testWidgets('source links are exposed as links', (tester) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, '/t/C01');
    await tester.scrollUntilVisible(find.text('APG Button'), 200);
    expect(
      tester.getSemantics(find.text('APG Button')),
      isSemantics(isLink: true, hasTapAction: true, label: 'APG Button'),
    );
    handle.dispose();
  });

  testWidgets('catalog hides techniques not applicable on the platform', (
    tester,
  ) async {
    await _pump(tester, '/', platform: AppPlatform.android);
    expect(find.text('Fake button'), findsOneWidget);
    expect(find.text('Fake iOS only'), findsNothing);
  });

  testWidgets('navigates catalog to technique to example', (tester) async {
    await _pump(tester, '/');
    await tester.tap(find.text('Fake button'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Text button'));
    await tester.pumpAndSettle();
    expect(find.widgetWithText(FilledButton, 'Save'), findsOneWidget);
  });

  // Titles of the screens in the history, top first, found by going back.
  Future<List<String>> history(WidgetTester tester) async {
    final titles = <String>[];
    final navigator = tester.state<NavigatorState>(find.byType(Navigator));
    while (true) {
      titles.add(
        tester
            .widget<Text>(
              find.descendant(
                of: find.byType(AppBar).hitTestable(),
                matching: find.byType(Text),
              ),
            )
            .data!,
      );
      if (!navigator.canPop()) break;
      navigator.pop();
      await tester.pumpAndSettle();
    }
    // Remove the app so the next pump starts from its own initial route.
    await tester.pumpWidget(const SizedBox());
    return titles;
  }

  testWidgets('Back from a deep-linked example goes to its technique, then '
      'the catalog', (tester) async {
    await _pump(tester, '/t/C01/good-text');
    expect(await history(tester), [
      'Text button',
      'Fake button',
      'Flutter A11Y Techniques',
    ]);
  });

  testWidgets('Back from a deep-linked technique or the about screen goes to '
      'the catalog', (tester) async {
    await _pump(tester, '/t/C01');
    expect(await history(tester), ['Fake button', 'Flutter A11Y Techniques']);
    await _pump(tester, AppRoutes.about);
    expect(await history(tester), ['About', 'Flutter A11Y Techniques']);
  });

  testWidgets('an unknown address shows one not-found page over the catalog', (
    tester,
  ) async {
    for (final route in [
      '/nowhere',
      '/t/ZZZ/good-text',
      '/a/b/c/d',
      // Malformed encodings must not break startup.
      '/t/C01/%FF',
      '/t/%E0%A4%A/good-text',
      '/%',
      'http://[::1',
    ]) {
      await _pump(tester, route);
      expect(await history(tester), [
        'Page not found',
        'Flutter A11Y Techniques',
      ], reason: route);
    }
  });

  testWidgets('an unknown example of a real technique keeps the technique in '
      'the history', (tester) async {
    await _pump(tester, '/t/C01/no-such-example');
    expect(await history(tester), [
      'Page not found',
      'Fake button',
      'Flutter A11Y Techniques',
    ]);
  });

  testWidgets('bad example states its defect in text', (tester) async {
    await _pump(tester, '/t/C01/bad-thing');
    expect(find.text('Defect: It is broken.'), findsOneWidget);
    expect(find.textContaining('Bad example for Fake button'), findsOneWidget);
  });

  group('a custom solution', () {
    final note = CustomSolutionNote.textFor(fakeCustomSolution);

    testWidgets('is labelled in the list of examples, in words', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _pump(tester, '/t/C01');
      final tile = find.widgetWithText(ListTile, 'Hand-made button');
      expect(
        find.descendant(
          of: tile,
          matching: find.text('Widgets layer. ${CustomSolution.short}.'),
        ),
        findsOneWidget,
      );
      // The tile is one element, so the label is part of what is read.
      expect(tester.getSemantics(tile).label, contains(CustomSolution.short));
      // Only on the flagged example.
      final plain = find.widgetWithText(ListTile, 'Text button');
      expect(
        find.descendant(of: plain, matching: find.text('Material')),
        findsOneWidget,
      );
      expect(find.textContaining(CustomSolution.short), findsOneWidget);
      handle.dispose();
    });

    testWidgets('has the whole label and its reason on its screen, as one '
        'element of real text before the example', (tester) async {
      final handle = tester.ensureSemantics();
      await _pump(tester, '/t/C01/good-custom');
      final text = find.text(note, findRichText: true);
      expect(text, findsOneWidget);
      expect(note, startsWith(CustomSolution.label));
      expect(note, endsWith(fakeCustomSolution));
      expect(tester.getSemantics(text).label, note);
      // Shown as it is, not behind a tooltip.
      expect(
        find.ancestor(of: text, matching: find.byType(Tooltip)),
        findsNothing,
      );
      // In the reading order: after the line that says what the example
      // is, and before the "Example" heading and the example itself.
      final kind = tester.getTopLeft(
        find.text('Good example for Fake button. Widgets layer.'),
      );
      final at = tester.getTopLeft(text);
      final heading = tester.getTopLeft(find.text('Example'));
      final example = tester.getTopLeft(find.text('Send'));
      expect(kind.dy, lessThan(at.dy));
      expect(at.dy, lessThan(heading.dy));
      expect(heading.dy, lessThan(example.dy));
      handle.dispose();
    });

    for (final brightness in Brightness.values) {
      testWidgets('label is drawn in the page\'s text colour '
          '(${brightness.name})', (tester) async {
        await _pump(tester, '/t/C01/good-custom', brightness: brightness);
        final rich = tester.widget<RichText>(
          find.descendant(
            of: find.byType(CustomSolutionNote),
            matching: find.byType(RichText),
          ),
        );
        final context = tester.element(find.byType(CustomSolutionNote));
        expect(rich.text.style?.color, Theme.of(context).colorScheme.onSurface);
      });
    }

    testWidgets('label wraps at 200% text on a 320 wide screen', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _pump(tester, '/t/C01/good-custom', textScale: 2);
      expect(tester.takeException(), isNull);
      final box = tester.getSize(find.byType(CustomSolutionNote));
      expect(box.width, lessThanOrEqualTo(320));
      // The whole label is laid out, over many lines, and none is cut off.
      final paragraph = tester.renderObject<RenderParagraph>(
        find.descendant(
          of: find.byType(CustomSolutionNote),
          matching: find.byType(RichText),
        ),
      );
      expect(paragraph.didExceedMaxLines, isFalse);
      expect(box.height, greaterThan(10 * 2 * 14.0));
    });

    testWidgets('is not labelled where nothing is flagged', (tester) async {
      for (final route in ['/t/C01/good-text', '/t/C01/bad-thing']) {
        await _pump(tester, route);
        expect(find.byType(CustomSolutionNote), findsNothing, reason: route);
        expect(
          find.textContaining(CustomSolution.firstSentence),
          findsNothing,
          reason: route,
        );
      }
    });
  });

  group('a workaround', () {
    final note = WorkaroundNote.textFor(fakeGap);

    for (final platform in AppPlatform.values) {
      testWidgets('is listed last, under its own heading and with its label in '
          'words (${platform.name})', (tester) async {
        final handle = tester.ensureSemantics();
        await _pump(tester, '/t/C01', platform: platform);
        final tile = find.widgetWithText(ListTile, 'Embedded button');
        // The tile is one element, so the label is part of what is read.
        expect(
          tester.getSemantics(tile).label,
          'Embedded button\nWidgets layer. ${Workaround.short}.',
        );
        expect(find.textContaining(Workaround.short), findsOneWidget);
        double top(Finder f) => tester.getTopLeft(f).dy;
        final heading = top(find.text('Workarounds, web only'));
        expect(top(find.text('Broken button')), lessThan(heading));
        expect(heading, lessThan(top(tile)));
        handle.dispose();
      });
    }

    testWidgets('on the web has its whole label and gap before the example, '
        'and runs', (tester) async {
      final handle = tester.ensureSemantics();
      await _pump(tester, '/t/C01/workaround-html', platform: AppPlatform.web);
      final text = find.text(note, findRichText: true);
      expect(note, startsWith(Workaround.label));
      expect(note, endsWith(fakeGap));
      expect(tester.getSemantics(text).label, note);
      double top(Finder f) => tester.getTopLeft(f).dy;
      final kind = top(find.text('Workaround for Fake button. Widgets layer.'));
      final heading = top(find.text('Example'));
      expect(kind, lessThan(top(text)));
      expect(top(text), lessThan(heading));
      expect(heading, lessThan(top(find.text('Embedded HTML'))));
      expect(find.text(Workaround.notOnThisPlatform), findsNothing);
      handle.dispose();
    });

    for (final platform in [AppPlatform.android, AppPlatform.ios, null]) {
      testWidgets('on ${platform?.name ?? 'an unknown platform'} has its label '
          'and says it does not run there', (tester) async {
        await _pump(tester, '/t/C01/workaround-html', platform: platform);
        expect(find.text(note, findRichText: true), findsOneWidget);
        expect(find.text('Embedded HTML'), findsNothing);
        expect(find.text(Workaround.notOnThisPlatform), findsOneWidget);
      });
    }

    testWidgets('is never called good or bad, and no other example is called '
        'a workaround', (tester) async {
      await _pump(tester, '/t/C01/workaround-html');
      expect(find.textContaining('Good example for'), findsNothing);
      expect(find.textContaining('Bad example for'), findsNothing);
      expect(find.byType(CustomSolutionNote), findsNothing);
      for (final (slug, kind) in [
        ('good-text', 'Good'),
        ('good-custom', 'Good'),
        ('bad-thing', 'Bad'),
      ]) {
        // Without this the next pump keeps the screen that is open.
        await tester.pumpWidget(const SizedBox());
        await _pump(tester, '/t/C01/$slug', platform: AppPlatform.android);
        expect(find.textContaining('$kind example for'), findsOneWidget);
        expect(find.byType(WorkaroundNote), findsNothing, reason: slug);
        expect(find.textContaining('Workaround'), findsNothing, reason: slug);
        expect(
          find.text(Workaround.notOnThisPlatform),
          findsNothing,
          reason: slug,
        );
      }
    });
  });

  testWidgets('about screen carries the independence statement', (
    tester,
  ) async {
    await _pump(tester, AppRoutes.about);
    expect(
      find.textContaining('no material connection to CVS Health'),
      findsOneWidget,
    );
  });
}

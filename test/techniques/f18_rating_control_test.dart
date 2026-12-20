import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f18_rating_control/f18_rating_control.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F18 Rating control (docs/specs/F18-rating-control.md).
final _open = exampleOpener(f18RatingControl);

int _count(WidgetTester tester, String slug) =>
    countOf(tester, 'f18-$slug-count');

const _good = ['good-slider', 'good-radio'];

/// The examples whose rating is a Material `Slider`, and the name each
/// gives it.
const _sliders = {
  'good-slider': 'Rating',
  'bad-percent': 'Rating',
  'bad-unlabelled': '',
  'bad-no-value': 'Rating',
};

/// What each slider says for a rating of [stars]: in stars, as a
/// percentage (bad-percent), or nothing (bad-no-value).
String _value(String slug, int stars) => switch (slug) {
  'bad-percent' => '${stars * 20}%',
  'bad-no-value' => '',
  _ => '$stars of 5 stars',
};

String _slider(String slug) => 'f18-$slug-rating';

SemanticsData _data(String slug) => dataById(_slider(slug));

/// The rating the screen shows: the text "N of 5 stars", or in
/// bad-no-value the number of filled stars. The positive control for a
/// value that says nothing.
int _shown(WidgetTester tester, String slug) {
  if (slug == 'bad-no-value') {
    return tester.widgetList(find.byIcon(Icons.star)).length;
  }
  // The value line alone, not the defect text that quotes it.
  final text = tester.widget<Text>(
    find.byWidgetPredicate(
      (w) => w is Text && RegExp(r'^\d of 5 stars$').hasMatch(w.data ?? ''),
    ),
  );
  return int.parse(text.data!.split(' ').first);
}

/// The text of a star count: "1 star", "2 stars".
String _stars(int n) => n == 1 ? '1 star' : '$n stars';

/// The identifier of the radio button for `n` stars in `good-radio`.
String _option(String slug, int n) => 'f18-$slug-$n';

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f18RatingControl.examples.map((e) => e.slug), [
      ..._good,
      'bad-percent',
      'bad-unlabelled',
      'bad-no-value',
    ]);
    expect(_good, [
      for (final e in f18RatingControl.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // Neither good example is hand-built (docs/custom-solutions.md).
    expect(
      f18RatingControl.examples.where((e) => e.customSolution != null),
      isEmpty,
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
      });
    }
  });

  group('the sliders', () {
    for (final MapEntry(key: slug, value: name) in _sliders.entries) {
      final named = name.isEmpty ? 'with no name' : 'named "$name"';
      final said = _value(slug, 3).isEmpty
          ? 'with no value'
          : 'at ${_value(slug, 3)}';
      testWidgets('$slug: one slider $named $said, with the values either '
          'side', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final data = _data(slug);
        expect(data.flagsCollection.isSlider, isTrue);
        expect(data.label, name);
        expect(data.value, _value(slug, 3));
        expect(data.increasedValue, _value(slug, 4));
        expect(data.decreasedValue, _value(slug, 2));
        expect(data.hasAction(SemanticsAction.increase), isTrue);
        expect(data.hasAction(SemanticsAction.decrease), isTrue);
        expect(
          semanticsNodes(tester).where((n) => n.flagsCollection.isSlider),
          hasLength(1),
        );
        expect(_shown(tester, slug), 3);
        handle.dispose();
      });

      testWidgets('$slug: the increase and decrease actions move it a star', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        tester.semantics.increase(nodeById(_slider(slug)));
        await tester.pumpAndSettle();
        expect(_data(slug).value, _value(slug, 4));
        expect(_shown(tester, slug), 4);
        tester.semantics.decrease(nodeById(_slider(slug)));
        await tester.pumpAndSettle();
        tester.semantics.decrease(nodeById(_slider(slug)));
        await tester.pumpAndSettle();
        expect(_data(slug).value, _value(slug, 2));
        expect(_shown(tester, slug), 2);
        expect(_count(tester, slug), 3);
        handle.dispose();
      });

      testWidgets('$slug: Tab reaches the slider; the arrow keys move it a '
          'star; Home and End do nothing (FL-122)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _slider(slug));
        for (final (key, expected) in [
          (LogicalKeyboardKey.arrowRight, 4),
          (LogicalKeyboardKey.arrowLeft, 3),
          (LogicalKeyboardKey.arrowUp, 4),
          (LogicalKeyboardKey.arrowDown, 3),
          (LogicalKeyboardKey.arrowDown, 2),
          // A Material Slider has no Home or End keys (FL-122): neither
          // moves it. Written so that a fix shows.
          (LogicalKeyboardKey.end, 2),
          (LogicalKeyboardKey.home, 2),
        ]) {
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), expected, reason: '$key');
          expect(_data(slug).value, _value(slug, expected), reason: '$key');
        }
        expect(
          _data(slug).flagsCollection.isFocused,
          Tristate.isTrue,
          reason: 'focus stays on the slider',
        );
        expect(_count(tester, slug), 5);
        handle.dispose();
      });

      testWidgets('$slug: a tap at the end of the track sets 5 stars, and a '
          'drag to the start 0', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final track = find.descendant(
          of: byId(_slider(slug)),
          matching: find.byType(Slider),
        );
        final rect = tester.getRect(track);
        await tester.tapAt(Offset(rect.right - 2, rect.center.dy));
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), 5);
        expect(_data(slug).value, _value(slug, 5));
        await tester.drag(track, const Offset(-2000, 0));
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), 0);
        expect(_data(slug).value, _value(slug, 0));
        handle.dispose();
      });
    }

    testWidgets('good-slider: the visible value is not a node of its own, '
        'and the name stays "Rating" as the value changes', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-slider');
      expect(find.text('3 of 5 stars'), findsOneWidget);
      tester.semantics.increase(nodeById(_slider('good-slider')));
      await tester.pumpAndSettle();
      expect(_data('good-slider').label, 'Rating');
      expect(
        semanticsNodes(tester).where((n) => n.label.contains('of 5 stars')),
        isEmpty,
      );
      handle.dispose();
    });
  });

  group('good-radio', () {
    testWidgets('a radio group named "Rating" of five radio buttons, '
        '"1 star" to "5 stars", with "3 stars" the one checked', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-radio');
      final groups = semanticsNodes(tester)
          .where((n) => n.role == SemanticsRole.radioGroup);
      expect(groups, hasLength(1));
      expect(groups.single.label, 'Rating');
      for (var n = 1; n <= 5; n++) {
        final data = dataById(_option('good-radio', n));
        expect(data.label, _stars(n));
        expect(data.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
        expect(
          data.flagsCollection.isChecked,
          n == 3 ? CheckedState.isTrue : CheckedState.isFalse,
          reason: _stars(n),
        );
        expect(data.hasAction(SemanticsAction.tap), isTrue);
      }
      handle.dispose();
    });

    testWidgets('a tap on "4 stars" checks it and unchecks "3 stars"', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-radio');
      tester.semantics.tap(nodeById(_option('good-radio', 4)));
      await tester.pumpAndSettle();
      expect(
        dataById(_option('good-radio', 4)).flagsCollection.isChecked,
        CheckedState.isTrue,
      );
      expect(
        dataById(_option('good-radio', 3)).flagsCollection.isChecked,
        CheckedState.isFalse,
      );
      expect(_count(tester, 'good-radio'), 1);
      handle.dispose();
    });

    testWidgets('Tab lands on the checked button; the arrow keys move the '
        'rating a star; Tab leaves the group', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-radio');
      await tabTo(tester, _option('good-radio', 3));
      int checked() => [
        for (var n = 1; n <= 5; n++)
          if (dataById(_option('good-radio', n)).flagsCollection.isChecked ==
              CheckedState.isTrue)
            n,
      ].single;
      for (final (key, expected) in [
        (LogicalKeyboardKey.arrowRight, 4),
        (LogicalKeyboardKey.arrowRight, 5),
        (LogicalKeyboardKey.arrowLeft, 4),
        (LogicalKeyboardKey.arrowUp, 3),
        (LogicalKeyboardKey.arrowDown, 4),
      ]) {
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
        expect(checked(), expected, reason: '$key');
        expect(
          dataById(_option('good-radio', expected)).flagsCollection.isFocused,
          Tristate.isTrue,
          reason: 'focus follows the rating',
        );
      }
      expect(_count(tester, 'good-radio'), 5);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      for (var n = 1; n <= 5; n++) {
        expect(
          dataById(_option('good-radio', n)).flagsCollection.isFocused,
          isNot(Tristate.isTrue),
          reason: 'one Tab leaves the group',
        );
      }
      handle.dispose();
    });
  });

  group('bad examples have their defect', () {
    testWidgets('bad-percent: the screen says "3 of 5 stars" and the value '
        'is "60%"', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-percent');
      expect(find.text('3 of 5 stars'), findsOneWidget);
      expect(_data('bad-percent').value, '60%');
      handle.dispose();
    });

    testWidgets('bad-unlabelled: the slider has no name, and "Rating" is a '
        'node of its own', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-unlabelled');
      expect(_data('bad-unlabelled').label, isEmpty);
      expect(
        semanticsNodes(tester).where((n) => n.label == 'Rating'),
        hasLength(1),
      );
      handle.dispose();
    });

    testWidgets('bad-no-value: the slider has its name and no value, '
        'before and after a change, while the drawn stars change', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-value');
      void expectNoValue() {
        final data = _data('bad-no-value');
        expect(data.label, 'Rating');
        expect(data.value, isEmpty);
        expect(data.increasedValue, isEmpty);
        expect(data.decreasedValue, isEmpty);
        expect(
          // Every node but the defect text, which quotes the stars.
          semanticsNodes(tester).where(
            (n) =>
                !n.label.startsWith('Defect:') &&
                (n.label.contains('star') || n.value.isNotEmpty),
          ),
          isEmpty,
        );
      }

      expectNoValue();
      expect(_shown(tester, 'bad-no-value'), 3);
      tester.semantics.increase(nodeById(_slider('bad-no-value')));
      await tester.pumpAndSettle();
      // Positive control: the rating did change, on the screen only.
      expect(_shown(tester, 'bad-no-value'), 4);
      expect(_count(tester, 'bad-no-value'), 1);
      expectNoValue();
      handle.dispose();
    });
  });
}

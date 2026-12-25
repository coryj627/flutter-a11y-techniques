import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i07_adjustable/i07_adjustable.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I07 Adjustable (docs/specs/I07-adjustable.md).
///
/// The tests of a step run as Android and as iOS: with no `divisions` a
/// `Slider`'s step is 5% of its range on one and 10% on the other.
final _open = exampleOpener(i07Adjustable);

const _good = ['good-material', 'good-cupertino'];
const _bad = ['bad-stuck-step', 'bad-no-adjust', 'bad-next-value'];

/// The examples on a `CupertinoSlider`, with the two step buttons.
const _cupertino = ['good-cupertino', 'bad-no-adjust', 'bad-next-value'];

/// The examples whose adjust actions move the text size.
const _adjustable = ['good-material', 'good-cupertino', 'bad-next-value'];

const _sizes = ['Small', 'Medium', 'Large', 'Extra large'];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, [String part = 'size']) => 'i07-$slug-$part';

SemanticsData _data(String slug) => dataById(_id(slug));

int _count(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'count'));

/// The size the screen shows under the slider: the positive control for
/// what the semantics say.
String _shown(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug)),
        matching: find.byWidgetPredicate(
          (w) => w is Text && _sizes.contains(w.data),
        ),
      ),
    )
    .data!;

Finder _slider(String slug) => find.descendant(
  of: byId(_id(slug)),
  matching: find.byWidgetPredicate((w) => w is Slider || w is CupertinoSlider),
);

Future<void> _act(
  WidgetTester tester,
  String slug,
  SemanticsAction action,
) async {
  final node = nodeById(_id(slug)).evaluate().single;
  node.owner!.performAction(node.id, action);
  await tester.pumpAndSettle();
}

Future<void> _press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

/// The part of the example that has keyboard focus: 'size', 'smaller',
/// 'larger', or null for anything else.
String? _stop(String slug) {
  for (final part in ['size', 'smaller', 'larger']) {
    final node = nodeById(_id(slug, part)).evaluate();
    if (node.isNotEmpty &&
        node.single.getSemanticsData().flagsCollection.isFocused ==
            Tristate.isTrue) {
      return part;
    }
  }
  return null;
}

/// What a step past [index] is worded as: the size at the nearer end.
String _word(int index) => _sizes[index.clamp(0, 3)];

/// The slider's own words for a step to [index].
String _percent(int index) => '${(index.clamp(0, 3) * 100 / 3).round()}%';

void main() {
  test('the technique has the examples named in the spec', () {
    expect(i07Adjustable.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in i07Adjustable.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // Neither good example is hand-built (docs/custom-solutions.md).
    expect(
      i07Adjustable.examples.where((e) => e.customSolution != null),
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

  group('R1 to R3: name, value in words, adjustable', () {
    for (final slug in [..._adjustable, 'bad-stuck-step']) {
      testWidgets('$slug: one slider named "Text size", its value "Medium", '
          'with both adjust actions', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final data = _data(slug);
        expect(data.label, 'Text size');
        expect(data.value, 'Medium');
        expect(data.flagsCollection.isSlider, isTrue);
        expect(data.hasAction(SemanticsAction.increase), isTrue);
        expect(data.hasAction(SemanticsAction.decrease), isTrue);
        expect(
          semanticsNodes(tester).where((n) => n.flagsCollection.isSlider),
          hasLength(1),
        );
        // The visible value is not a node of its own, nor in the name.
        expect(_shown(tester, slug), 'Medium');
        expect(
          semanticsNodes(tester).where((n) => n.label == 'Medium'),
          isEmpty,
        );
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('R4 to R6: a step, the value after it, the ends', () {
    for (final slug in _adjustable) {
      testWidgets('$slug: each adjust action moves it one size, every size '
          'can be reached, and it stops at the ends', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        const up = SemanticsAction.increase;
        const down = SemanticsAction.decrease;
        // action, the size after it, the count after it.
        for (final (action, index, count) in [
          (up, 2, 1),
          (up, 3, 2),
          (up, 3, 2),
          (down, 2, 3),
          (down, 1, 4),
          (down, 0, 5),
          (down, 0, 5),
          (up, 1, 6),
        ]) {
          await _act(tester, slug, action);
          expect(_shown(tester, slug), _word(index));
          expect(_data(slug).value, _word(index));
          expect(_data(slug).label, 'Text size');
          expect(_count(tester, slug), count);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in _good) {
      testWidgets('$slug: at every size, the next values are the sizes a step '
          'either way gives', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _act(tester, slug, SemanticsAction.decrease);
        for (var i = 0; i <= 3; i++) {
          final data = _data(slug);
          expect(data.value, _word(i));
          expect(data.increasedValue, _word(i + 1));
          expect(data.decreasedValue, _word(i - 1));
          await _act(tester, slug, SemanticsAction.increase);
          // What was promised is what the step gave (the contract of
          // SemanticsProperties.onIncrease).
          expect(_data(slug).value, data.increasedValue);
        }
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('R7: the keyboard', () {
    testWidgets('good-material: Tab reaches the slider and each arrow key is '
        'one size, with focus staying', (tester) async {
      const slug = 'good-material';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tabTo(tester, _id(slug));
      for (final (key, index) in [
        (LogicalKeyboardKey.arrowRight, 2),
        (LogicalKeyboardKey.arrowLeft, 1),
        (LogicalKeyboardKey.arrowUp, 2),
        (LogicalKeyboardKey.arrowDown, 1),
        (LogicalKeyboardKey.arrowDown, 0),
        (LogicalKeyboardKey.arrowDown, 0),
      ]) {
        await _press(tester, key);
        expect(_data(slug).value, _word(index), reason: '$key');
        expect(_stop(slug), 'size');
      }
      expect(_count(tester, slug), 5);
      handle.dispose();
    }, variant: _platforms);

    for (final slug in _cupertino) {
      testWidgets('$slug: Tab goes past the slider (FL-120); the buttons it '
          'reaches move the size with Space and with Enter', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        // Back, then Smaller: written to fail when the slider takes focus.
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_stop(slug), isNull);
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_stop(slug), 'smaller');
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_stop(slug), 'larger');
        await _press(tester, LogicalKeyboardKey.space);
        expect(_shown(tester, slug), 'Large');
        expect(_data(slug).value, 'Large');
        await tabTo(tester, _id(slug, 'smaller'));
        await _press(tester, LogicalKeyboardKey.enter);
        expect(_shown(tester, slug), 'Medium');
        expect(_count(tester, slug), 2);
        handle.dispose();
      }, variant: _platforms);
    }

    // FL-633, as F12: the button that reaches the end is disabled there,
    // focus goes to the control focused before it, and the next Space
    // presses that. Written to fail when focus stays.
    testWidgets('good-cupertino: at Extra large, Larger is disabled and focus '
        'goes back to Smaller, which the next Space presses (FL-633)', (
      tester,
    ) async {
      const slug = 'good-cupertino';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tabTo(tester, _id(slug, 'larger'));
      await _press(tester, LogicalKeyboardKey.space);
      // The positive control: below the end, focus stays on Larger.
      expect(_shown(tester, slug), 'Large');
      expect(_stop(slug), 'larger');
      await _press(tester, LogicalKeyboardKey.space);
      expect(_shown(tester, slug), 'Extra large');
      expect(
        tester
            .widget<CupertinoButton>(
              find.descendant(
                of: byId(_id(slug, 'larger')),
                matching: find.byType(CupertinoButton),
              ),
            )
            .enabled,
        isFalse,
      );
      // FL-001: it reports no enabled state, and keeps its tap action.
      // Written to fail when a disabled CupertinoButton says so.
      final larger = dataById(_id(slug, 'larger'));
      expect(larger.flagsCollection.isEnabled, Tristate.none);
      expect(larger.hasAction(SemanticsAction.tap), isTrue);
      expect(_stop(slug), 'smaller');
      await _press(tester, LogicalKeyboardKey.space);
      expect(_shown(tester, slug), 'Large');
      handle.dispose();
    }, variant: _platforms);

    // By taps: with the keyboard, focus leaves Smaller at Small (FL-633).
    testWidgets('good-cupertino: at Small, Smaller is disabled', (
      tester,
    ) async {
      const slug = 'good-cupertino';
      Future<void> tap(String part) async {
        await tester.tap(byId(_id(slug, part)), warnIfMissed: false);
        await tester.pumpAndSettle();
      }

      bool enabled() => tester
          .widget<CupertinoButton>(
            find.descendant(
              of: byId(_id(slug, 'smaller')),
              matching: find.byType(CupertinoButton),
            ),
          )
          .enabled;

      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(enabled(), isTrue);
      await tap('smaller');
      expect(_shown(tester, slug), 'Small');
      expect(_count(tester, slug), 1);
      expect(enabled(), isFalse);
      await tap('smaller');
      expect(_shown(tester, slug), 'Small');
      expect(_count(tester, slug), 1);
      // The positive control.
      await tap('larger');
      expect(_shown(tester, slug), 'Medium');
      expect(_count(tester, slug), 2);
      expect(enabled(), isTrue);
      handle.dispose();
    }, variant: _platforms);
  });

  group('bad examples have their defect', () {
    testWidgets('bad-stuck-step: no adjust action and no arrow key moves it; '
        'a tap on the track does', (tester) async {
      const slug = 'bad-stuck-step';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      // The words are right, so nothing false is spoken: the value stays.
      expect(_data(slug).increasedValue, 'Medium');
      expect(_data(slug).decreasedValue, 'Medium');
      for (final action in [
        SemanticsAction.increase,
        SemanticsAction.increase,
        SemanticsAction.decrease,
        SemanticsAction.decrease,
      ]) {
        await _act(tester, slug, action);
        expect(_shown(tester, slug), 'Medium');
      }
      await tabTo(tester, _id(slug));
      for (final key in [
        LogicalKeyboardKey.arrowRight,
        LogicalKeyboardKey.arrowRight,
        LogicalKeyboardKey.arrowUp,
        LogicalKeyboardKey.arrowLeft,
        LogicalKeyboardKey.arrowDown,
      ]) {
        await _press(tester, key);
        expect(_shown(tester, slug), 'Medium', reason: '$key');
        expect(_stop(slug), 'size');
      }
      expect(_count(tester, slug), 0);
      // The way the phones' tests show that an arrow key arrives: from
      // Back, Down goes to the slider.
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_stop(slug), isNull);
      await _press(tester, LogicalKeyboardKey.arrowDown);
      expect(_stop(slug), 'size');
      // The positive control: the slider works by pointer.
      final track = tester.getRect(_slider(slug));
      await tester.tapAt(Offset(track.right - 2, track.center.dy));
      await tester.pumpAndSettle();
      expect(_shown(tester, slug), 'Extra large');
      expect(_data(slug).value, 'Extra large');
      expect(_count(tester, slug), 1);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-no-adjust: "Text size", "Medium", no slider role and no '
        'action; the buttons change it', (tester) async {
      const slug = 'bad-no-adjust';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      SemanticsData check(String value) {
        final data = _data(slug);
        expect(data.label, 'Text size');
        expect(data.value, value);
        expect(data.flagsCollection.isSlider, isFalse);
        expect(data.actions, 0);
        expect(
          semanticsNodes(tester).where(
            (n) =>
                n.flagsCollection.isSlider ||
                n.hasAction(SemanticsAction.increase) ||
                n.hasAction(SemanticsAction.decrease),
          ),
          isEmpty,
        );
        return data;
      }

      check('Medium');
      await tester.tap(byId(_id(slug, 'larger')));
      await tester.pumpAndSettle();
      expect(_shown(tester, slug), 'Large');
      check('Large');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-next-value: at every size the value is in words, and the '
        'values a step gives are percentages', (tester) async {
      const slug = 'bad-next-value';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _act(tester, slug, SemanticsAction.decrease);
      for (var i = 0; i <= 3; i++) {
        final data = _data(slug);
        expect(data.value, _word(i));
        expect(data.increasedValue, _percent(i + 1));
        expect(data.decreasedValue, _percent(i - 1));
        await _act(tester, slug, SemanticsAction.increase);
        // Not what was promised.
        expect(_data(slug).value, isNot(data.increasedValue));
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('the sliders by pointer', () {
    for (final slug in [..._cupertino]) {
      testWidgets('$slug: a drag of the thumb moves it, a tap on the track '
          'does not (FL-121)', (tester) async {
        await _open(tester, slug);
        final track = tester.getRect(_slider(slug));
        await tester.tapAt(Offset(track.right - 4, track.center.dy));
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), 'Medium');
        // The thumb is a third of the way along the track, inside its ends.
        final thumb = Offset(
          track.left + 22 + (track.width - 44) / 3,
          track.center.dy,
        );
        await tester.dragFrom(thumb, Offset(track.width, 0));
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), 'Extra large');
      });
    }
  });

  group('the SDK, outside the examples', () {
    Future<List<double>> steps(
      WidgetTester tester,
      Widget Function(double value, ValueChanged<double> onChanged) build,
    ) async {
      final values = <double>[];
      var value = 20.0;
      await tester.pumpWidget(
        MaterialApp(
          home: Material(
            child: StatefulBuilder(
              builder: (context, setState) => MergeSemantics(
                child: Semantics(
                  identifier: 'slider',
                  child: build(value, (v) => setState(() => value = v)),
                ),
              ),
            ),
          ),
        ),
      );
      for (var i = 0; i < 2; i++) {
        final node = nodeById('slider').evaluate().single;
        node.owner!.performAction(node.id, SemanticsAction.increase);
        await tester.pumpAndSettle();
        values.add(value);
      }
      return values;
    }

    // FL-800. The numbers of Slider.semanticFormatterCallback's own sample.
    // Written to fail when a slider can be given a step without divisions,
    // by a change of the default step.
    testWidgets('FL-800: with no divisions a step is a fixed part of the '
        'range, whatever the values mean', (tester) async {
      final handle = tester.ensureSemantics();
      final ios = defaultTargetPlatform == TargetPlatform.iOS;
      expect(
        await steps(
          tester,
          (value, onChanged) =>
              Slider(value: value, min: 20, max: 330, onChanged: onChanged),
        ),
        [moreOrLessEquals(ios ? 51 : 35.5), moreOrLessEquals(ios ? 82 : 51)],
      );
      // A CupertinoSlider's is 10% on every platform.
      await tester.pumpWidget(const SizedBox());
      expect(
        await steps(
          tester,
          (value, onChanged) => CupertinoSlider(
            value: value,
            min: 20,
            max: 330,
            onChanged: onChanged,
          ),
        ),
        [moreOrLessEquals(51), moreOrLessEquals(82)],
      );
      // The positive control: divisions sets it, here to one unit.
      await tester.pumpWidget(const SizedBox());
      expect(
        await steps(
          tester,
          (value, onChanged) => Slider(
            value: value,
            min: 20,
            max: 330,
            divisions: 310,
            onChanged: onChanged,
          ),
        ),
        [moreOrLessEquals(21), moreOrLessEquals(22)],
      );
      handle.dispose();
    }, variant: _platforms);
  });
}

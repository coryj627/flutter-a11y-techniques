import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f11_range_slider/f11_range_slider.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F11 Multi-thumb (range) slider (docs/specs/F11-range-slider.md).
final _open = exampleOpener(f11RangeSlider);

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

int _count(WidgetTester tester, String slug) =>
    countOf(tester, 'f11-$slug-count');

String _range(String slug) => 'f11-$slug-range';

/// The examples whose two thumbs are nodes of their own.
const _twoThumbs = ['good-material', 'bad-percent-value'];

/// Each thumb's value at the start, and one step up and one step down,
/// in each example that has two.
const _thumbs = {
  'good-material': [
    (value: '\$200', up: '\$250', down: '\$150'),
    (value: '\$600', up: '\$650', down: '\$550'),
  ],
  'bad-percent-value': [
    (value: '20%', up: '25%', down: '15%'),
    (value: '60%', up: '65%', down: '55%'),
  ],
};

/// The slider nodes on the screen that a platform sees: not merged into a
/// parent.
List<SemanticsNode> _sliders(WidgetTester tester) {
  final found = <SemanticsNode>[];
  void visit(SemanticsNode node) {
    if (!node.isMergedIntoParent &&
        node.getSemanticsData().flagsCollection.isSlider) {
      found.add(node);
    }
    node.visitChildren((child) {
      visit(child);
      return true;
    });
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return found;
}

/// The thumbs' nodes, in the order of the tree: the start thumb first.
List<SemanticsData> _thumbData(WidgetTester tester) => [
  for (final n in _sliders(tester)) n.getSemanticsData(),
];

void _act(WidgetTester tester, int thumb, SemanticsAction action) {
  final node = _sliders(tester)[thumb];
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    node.id,
    action,
  );
}

/// Taps the range slider's track at [fraction] of its width.
Future<void> _tapTrack(
  WidgetTester tester,
  String slug,
  double fraction,
) async {
  // Each example has one RangeSlider.
  final rect = tester.getRect(find.byType(RangeSlider));
  await tester.tapAt(Offset(rect.left + rect.width * fraction, rect.center.dy));
  await tester.pumpAndSettle();
}

/// Which thumb has the keyboard's focus: 0, 1, or null for neither.
int? _focusedThumb(WidgetTester tester) {
  final data = _thumbData(tester);
  for (final (i, d) in data.indexed) {
    if (d.flagsCollection.isFocused == Tristate.isTrue) return i;
  }
  return null;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f11RangeSlider.examples.map((e) => e.slug), [
      'good-material',
      'bad-merged',
      'bad-percent-value',
    ]);
    expect(
      [
        for (final e in f11RangeSlider.examples)
          if (e.kind == ExampleKind.good) e.slug,
      ],
      ['good-material'],
    );
  });

  group('good-material', () {
    for (final brightness in Brightness.values) {
      testWidgets('meets the guidelines (${brightness.name})', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, 'good-material', brightness: brightness);
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        handle.dispose();
      });
    }

    testWidgets('does not overflow at 200% text on a phone', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, 'good-material', textScale: 2);
      expect(tester.takeException(), isNull);
    });

    testWidgets('RangeLabels, the prices shown above the thumbs, are in no '
        'name', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      // A one-thumb Slider puts its label in its name (FL-123); a
      // RangeSlider's labels are not in its semantics at all.
      await _tapTrack(tester, 'good-material', 0.97);
      for (final d in semanticsNodes(tester)) {
        expect(d.label, isNot(contains('\$')), reason: 'label "${d.label}"');
      }
      handle.dispose();
    });
  });

  group('two thumbs', () {
    for (final slug in _twoThumbs) {
      testWidgets('$slug: the label is a node of its own holding two sliders '
          'with no name (FL-620)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final range = dataById(_range(slug));
        expect(range.label, 'Price');
        expect(range.flagsCollection.isSlider, isFalse);
        expect(range.value, '');
        final node = nodeById(_range(slug)).evaluate().single;
        final thumbs = _sliders(tester);
        expect(thumbs, hasLength(2));
        for (final (i, thumb) in thumbs.indexed) {
          // Each thumb is inside the label's node.
          var parent = thumb.parent;
          while (parent != null && parent != node) {
            parent = parent.parent;
          }
          expect(parent, node, reason: 'thumb $i is under the label');
          final d = thumb.getSemanticsData();
          final expected = _thumbs[slug]![i];
          // FL-620: no thumb has a name. Written to fail when Flutter
          // gives one.
          expect(d.label, '', reason: 'thumb $i has no name');
          expect(d.tooltip, '');
          expect(d.hint, '');
          expect(d.value, expected.value);
          expect(d.increasedValue, expected.up);
          expect(d.decreasedValue, expected.down);
          expect(d.hasAction(SemanticsAction.increase), isTrue);
          expect(d.hasAction(SemanticsAction.decrease), isTrue);
          expect(d.flagsCollection.isEnabled, Tristate.isTrue);
        }
        handle.dispose();
      });

      testWidgets('$slug: each thumb is moved a step by its own increase and '
          'decrease actions, and the other thumb stays', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final t = _thumbs[slug]!;
        _act(tester, 0, SemanticsAction.increase);
        await tester.pumpAndSettle();
        expect(_thumbData(tester).map((d) => d.value), [t[0].up, t[1].value]);
        _act(tester, 0, SemanticsAction.decrease);
        await tester.pumpAndSettle();
        _act(tester, 1, SemanticsAction.decrease);
        await tester.pumpAndSettle();
        expect(_thumbData(tester).map((d) => d.value), [t[0].value, t[1].down]);
        _act(tester, 1, SemanticsAction.increase);
        await tester.pumpAndSettle();
        _act(tester, 1, SemanticsAction.increase);
        await tester.pumpAndSettle();
        expect(_thumbData(tester).map((d) => d.value), [t[0].value, t[1].up]);
        expect(_count(tester, slug), 5);
        handle.dispose();
      });
    }

    testWidgets('good-material: the start thumb stops at the end thumb, and '
        'the end thumb at the start thumb', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      for (var i = 0; i < 12; i++) {
        _act(tester, 0, SemanticsAction.increase);
        await tester.pumpAndSettle();
      }
      var data = _thumbData(tester);
      // The thumbs meet at $600: the start thumb's next value is its own.
      expect(data[0].value, '\$600');
      expect(data[0].increasedValue, '\$600');
      expect(data[1].value, '\$600');
      expect(data[1].decreasedValue, '\$600');
      expect(_count(tester, 'good-material'), 8);
      _act(tester, 1, SemanticsAction.decrease);
      await tester.pumpAndSettle();
      expect(_count(tester, 'good-material'), 8);
      data = _thumbData(tester);
      expect(data.map((d) => d.value), ['\$600', '\$600']);
      handle.dispose();
    });

    testWidgets('good-material: a tap on the track moves the nearer thumb '
        'there, with no drag (2.5.7)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      await _tapTrack(tester, 'good-material', 0.97);
      expect(_thumbData(tester).map((d) => d.value), ['\$200', '\$1000']);
      await _tapTrack(tester, 'good-material', 0.03);
      expect(_thumbData(tester).map((d) => d.value), ['\$0', '\$1000']);
      expect(_count(tester, 'good-material'), 2);
      handle.dispose();
    });

    testWidgets('good-material: a drag moves a thumb too', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final rect = tester.getRect(find.byType(RangeSlider));
      // From the end thumb, at 60%, to the right end.
      await tester.dragFrom(
        Offset(rect.left + rect.width * 0.6, rect.center.dy),
        Offset(rect.width * 0.5, 0),
      );
      await tester.pumpAndSettle();
      expect(_thumbData(tester)[1].value, '\$1000');
      handle.dispose();
    });
  });

  group('the keyboard', () {
    testWidgets('Tab reaches the start thumb, then the end thumb; Shift+Tab '
        'goes back in the same order', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final order = <int?>[];
      for (var i = 0; i < 4; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pumpAndSettle();
        order.add(_focusedThumb(tester));
      }
      // Back, the start thumb, the end thumb, then Back again.
      expect(order, [null, 0, 1, null]);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      expect(_focusedThumb(tester), 0);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pumpAndSettle();
      expect(_focusedThumb(tester), 1);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shift);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shift);
      await tester.pumpAndSettle();
      expect(_focusedThumb(tester), 0);
      handle.dispose();
    }, variant: _platforms);

    for (final thumb in [0, 1]) {
      testWidgets('FL-621: no key moves the ${thumb == 0 ? 'start' : 'end'} '
          'thumb; Home, End, Page Up and Page Down do nothing, and Left and '
          'Up move focus to Back', (tester) async {
        final handle = tester.ensureSemantics();
        Future<void> focusThumb() async {
          // A fresh app each time, so that no focus is left from before.
          await tester.pumpWidget(const SizedBox());
          await _open(tester, 'good-material');
          for (var i = 0; i < 2 + thumb; i++) {
            await tester.sendKeyEvent(LogicalKeyboardKey.tab);
            await tester.pumpAndSettle();
          }
          expect(_focusedThumb(tester), thumb);
        }

        for (final key in [
          LogicalKeyboardKey.home,
          LogicalKeyboardKey.end,
          LogicalKeyboardKey.pageUp,
          LogicalKeyboardKey.pageDown,
        ]) {
          await focusThumb();
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(_thumbData(tester).map((d) => d.value), [
            '\$200',
            '\$600',
          ], reason: key.keyLabel);
          expect(_count(tester, 'good-material'), 0, reason: key.keyLabel);
          // The key reached the thumb and left focus there: the positive
          // control, through the same keyboard, is that Tab after it still
          // moves focus on from this thumb.
          expect(_focusedThumb(tester), thumb, reason: key.keyLabel);
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.pumpAndSettle();
          expect(_focusedThumb(tester), thumb == 0 ? 1 : null);
        }
        for (final key in [
          LogicalKeyboardKey.arrowRight,
          LogicalKeyboardKey.arrowUp,
          LogicalKeyboardKey.arrowLeft,
          LogicalKeyboardKey.arrowDown,
        ]) {
          await focusThumb();
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(_thumbData(tester).map((d) => d.value), [
            '\$200',
            '\$600',
          ], reason: key.keyLabel);
          expect(_count(tester, 'good-material'), 0, reason: key.keyLabel);
        }
        // The arrow keys arrive, and the slider does not take them: Left
        // and Up move focus off the thumb to Back, by the app's directional
        // focus (the thumbs' focus nodes are drawn at no size at the
        // slider's left edge). Right and Down leave it where it is.
        for (final key in [
          LogicalKeyboardKey.arrowLeft,
          LogicalKeyboardKey.arrowUp,
        ]) {
          await focusThumb();
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(_focusedThumb(tester), isNull, reason: key.keyLabel);
          expect(find.byType(BackButton), findsOneWidget);
          expect(
            FocusManager.instance.primaryFocus?.context
                ?.findAncestorWidgetOfExactType<BackButton>(),
            isNotNull,
            reason: '${key.keyLabel} moved focus to Back',
          );
        }
        handle.dispose();
      }, variant: _platforms);
    }
  });

  testWidgets('FL-622: in right to left each thumb\'s rectangle is the '
      'other thumb\'s', (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      MaterialApp(
        home: Directionality(
          textDirection: TextDirection.rtl,
          child: Scaffold(
            body: Center(
              child: SizedBox(
                width: 400,
                child: RangeSlider(
                  values: const RangeValues(0.2, 0.6),
                  divisions: 10,
                  onChanged: (_) {},
                ),
              ),
            ),
          ),
        ),
      ),
    );
    final thumbs = _sliders(tester);
    expect(thumbs.map((n) => n.getSemanticsData().value), ['20%', '60%']);
    // Both thumbs' rectangles are in their parent's coordinates, the
    // slider's node. Right to left, the start thumb (20%) is drawn at the
    // right, 20% of the track from its right end, and the end thumb (60%)
    // left of the middle.
    final parent = thumbs[0].parent!;
    expect(thumbs[1].parent, parent);
    final middle = parent.rect.center.dx;
    final start = thumbs[0].rect.center.dx;
    final end = thumbs[1].rect.center.dx;
    // The start thumb's node is on the left, round the end thumb, and the
    // end thumb's on the right: written to fail when Flutter puts each
    // rectangle round its own thumb.
    expect(start, lessThan(middle));
    expect(end, greaterThan(middle));
    handle.dispose();
  });

  group('bad-merged', () {
    testWidgets('one slider named "Price" with the start thumb\'s value only '
        '(FL-126)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-merged');
      final sliders = _sliders(tester);
      expect(sliders, hasLength(1));
      final d = dataById(_range('bad-merged'));
      expect(d.flagsCollection.isSlider, isTrue);
      expect(d.label, 'Price');
      expect(d.value, '\$200');
      expect(d.increasedValue, '\$250');
      expect(d.decreasedValue, '\$150');
      // The end thumb's value is in no node a platform sees.
      for (final n in semanticsNodes(tester)) {
        expect(n.value, isNot('\$600'));
        expect(n.increasedValue, isNot('\$650'));
      }
      handle.dispose();
    });

    testWidgets('its actions move the start thumb only; a tap still moves '
        'the end thumb', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-merged');
      tester.semantics.increase(nodeById(_range('bad-merged')));
      await tester.pumpAndSettle();
      expect(dataById(_range('bad-merged')).value, '\$250');
      tester.semantics.decrease(nodeById(_range('bad-merged')));
      await tester.pumpAndSettle();
      tester.semantics.decrease(nodeById(_range('bad-merged')));
      await tester.pumpAndSettle();
      expect(dataById(_range('bad-merged')).value, '\$150');
      expect(_count(tester, 'bad-merged'), 3);
      // The end thumb is there and works by pointer: the tap moves it, and
      // the merged node still reads the start thumb.
      await _tapTrack(tester, 'bad-merged', 0.97);
      expect(_count(tester, 'bad-merged'), 4);
      expect(dataById(_range('bad-merged')).value, '\$150');
      expect(find.text('\$150 to \$1000'), findsOneWidget);
      handle.dispose();
    });
  });

  group('bad-percent-value', () {
    testWidgets('the screen shows dollars and the thumbs read percentages', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-percent-value');
      expect(find.text('\$200 to \$600'), findsOneWidget);
      expect(_thumbData(tester).map((d) => d.value), ['20%', '60%']);
      await _tapTrack(tester, 'bad-percent-value', 0.97);
      expect(find.text('\$200 to \$1000'), findsOneWidget);
      expect(_thumbData(tester).map((d) => d.value), ['20%', '100%']);
      handle.dispose();
    });
  });
}

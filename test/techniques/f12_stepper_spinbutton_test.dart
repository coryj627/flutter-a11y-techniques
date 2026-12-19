import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f12_stepper_spinbutton/examples.dart';
import 'package:flutter_a11y_techniques/techniques/f12_stepper_spinbutton/f12_stepper_spinbutton.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F12 Stepper / spinbutton (docs/specs/F12-stepper-spinbutton.md).
///
/// Flutter has no stepper or spin button widget (FL-630). Every example is
/// a value between two step buttons, three stops and not one control; the
/// tests assert what each gives and, written to fail when Flutter changes
/// it, what none gives: a range, an adjustable node, the arrow keys, Home
/// and End (FL-631), and keyboard focus kept on a button disabled at its
/// limit (FL-633).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus and names it by
/// its identifier ('back' for the screen's Back). The tests run as Android
/// and as iOS; what the web does is in web_tests/f12_stepper_spinbutton.spec.js.
final _open = exampleOpener(f12StepperSpinbutton);

const _good = ['good-material', 'good-cupertino', 'good-live-value'];
const _bad = ['bad-unnamed-buttons', 'bad-silent-value'];
const _all = [..._good, ..._bad];

/// The examples with a number field, and the ones with a value text.
const _fields = ['good-material', 'good-cupertino', 'bad-unnamed-buttons'];
const _values = ['good-live-value', 'bad-silent-value'];

/// The examples whose step buttons are `IconButton`s, which report their
/// disabled state; a `CupertinoButton` does not (FL-001).
const _iconButtons = [
  'good-material',
  'good-live-value',
  'bad-unnamed-buttons',
  'bad-silent-value',
];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'f12-$slug-$part';

/// The value the example holds, read from what it shows: the field's text,
/// or the number in "Tickets: N".
String _shown(WidgetTester tester, String slug) {
  if (_values.contains(slug)) {
    final text = tester.widget<Text>(
      find.descendant(
        of: find.bySemanticsIdentifier(_id(slug, 'value')),
        matching: find.byType(Text),
      ),
    );
    return text.data!.split(': ').last;
  }
  return tester
      .widget<EditableText>(
        find.descendant(
          of: byId(_id(slug, 'field')),
          matching: find.byType(EditableText),
        ),
      )
      .controller
      .text;
}

/// Where keyboard focus is: 'back', a part of the example ('down',
/// 'field', 'up'), or 'none'.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final part in ['down', 'field', 'up']) {
    if (node.identifier == _id(slug, part)) return part;
  }
  return 'other: ${node.identifier} ${node.label}';
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

void main() {
  test('the technique has the examples named in the spec, none custom', () {
    expect(f12StepperSpinbutton.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in f12StepperSpinbutton.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect([
      for (final e in f12StepperSpinbutton.examples)
        if (e.isCustomSolution) e.slug,
    ], isEmpty);
  });

  test('a limitation on every platform, citing FL-630', () {
    for (final platform in AppPlatform.values) {
      final status = f12StepperSpinbutton.platforms[platform]!;
      expect(
        status.applicability,
        Applicability.limitation,
        reason: '$platform',
      );
      expect(status.note, contains('FL-630'), reason: '$platform');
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

      testWidgets('$slug does not overflow at 200% text on a phone, and '
          'its buttons step', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        for (final (part, expected) in [('down', '3'), ('up', '4')]) {
          await tester.ensureVisible(byId(_id(slug, part)));
          await tester.pumpAndSettle();
          await tester.tap(byId(_id(slug, part)));
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), expected);
        }
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('what each example exposes (4.1.2)', () {
    for (final slug in _all) {
      testWidgets(
        '$slug: two buttons and a ${_fields.contains(slug) ? 'field' : 'text'}, '
        'three nodes, with no range and no adjustable node (FL-630, '
        'FL-631)',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          for (final part in ['down', 'up']) {
            final data = dataById(_id(slug, part));
            expect(data.flagsCollection.isButton, isTrue, reason: part);
            expect(data.flagsCollection.isTextField, isFalse, reason: part);
          }
          if (_fields.contains(slug)) {
            final field = dataById(_id(slug, 'field'));
            expect(field.flagsCollection.isTextField, isTrue);
            expect(field.value, '$stepStart');
          } else {
            final value = semanticsNodes(tester)
                .where((d) => d.identifier == _id(slug, 'value'))
                .single;
            expect(value.label, 'Tickets: $stepStart');
            expect(value.flagsCollection.isButton, isFalse);
          }
          // Nothing on the screen is one control with a range: no node has
          // a minimum or maximum, the increase or decrease action, or the
          // spin button or slider role.
          for (final d in semanticsNodes(tester)) {
            expect(d.minValue, anyOf(isNull, isEmpty), reason: d.label);
            expect(d.maxValue, anyOf(isNull, isEmpty), reason: d.label);
            expect(d.hasAction(SemanticsAction.increase), isFalse);
            expect(d.hasAction(SemanticsAction.decrease), isFalse);
            expect(d.role, isNot(SemanticsRole.spinButton));
            expect(d.flagsCollection.isSlider, isFalse);
          }
          handle.dispose();
        },
        variant: _platforms,
      );
    }

    // What Flutter would need to give: the role exists and is not
    // implemented. In a debug build the framework throws for it. Written to
    // fail when Flutter implements it.
    testWidgets('FL-630: SemanticsRole.spinButton throws "Missing checks"', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: Semantics(
            role: SemanticsRole.spinButton,
            label: 'Quantity',
            value: '4',
            child: const SizedBox(width: 48, height: 48),
          ),
        ),
      );
      final error = tester.takeException();
      expect(error, isA<FlutterError>());
      expect(
        '$error',
        contains('Missing checks for role SemanticsRole.spinButton'),
      );
      handle.dispose();
    });

    for (final slug in ['good-material', 'good-live-value']) {
      final noun = slug == 'good-material' ? 'quantity' : 'tickets';
      testWidgets('$slug: each step button is named by its tooltip', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(dataById(_id(slug, 'down')).tooltip, 'Decrease $noun');
        expect(dataById(_id(slug, 'up')).tooltip, 'Increase $noun');
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('good-cupertino: each step button is named by its icon\'s '
        'semanticLabel', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-cupertino');
      expect(
        dataById(_id('good-cupertino', 'down')).label,
        'Decrease quantity',
      );
      expect(dataById(_id('good-cupertino', 'up')).label, 'Increase quantity');
      handle.dispose();
    }, variant: _platforms);

    for (final slug in ['good-material', 'good-cupertino']) {
      testWidgets('$slug: the field is named Quantity, once', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(dataById(_id(slug, 'field')).label, 'Quantity');
        expect(
          semanticsNodes(tester).where((d) => d.label.contains('Quantity')),
          hasLength(1),
        );
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect: the step buttons are buttons with no name at all.
    // Written to fail when they get one.
    testWidgets('bad-unnamed-buttons: the step buttons have no label and no '
        'tooltip; the field is named', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-unnamed-buttons');
      for (final part in ['down', 'up']) {
        final data = dataById(_id('bad-unnamed-buttons', part));
        expect(data.flagsCollection.isButton, isTrue, reason: part);
        expect(data.label, isEmpty, reason: part);
        expect(data.tooltip, isEmpty, reason: part);
        expect(data.value, isEmpty, reason: part);
        expect(data.hint, isEmpty, reason: part);
      }
      expect(dataById(_id('bad-unnamed-buttons', 'field')).label, 'Quantity');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-unnamed-buttons fails labeledTapTargetGuideline', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-unnamed-buttons');
      final result = await labeledTapTargetGuideline.evaluate(tester);
      expect(result.passed, isFalse);
      handle.dispose();
    });
  });

  group('stepping, and the value after a step (4.1.2)', () {
    for (final slug in _all) {
      testWidgets('$slug: the screen reader\'s tap on each button steps the '
          'value and the node that shows it', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final owner = tester.binding.renderViews.first.owner!.semanticsOwner!;
        for (final (part, expected) in [('down', 3), ('up', 4), ('up', 5)]) {
          owner.performAction(
            nodeById(_id(slug, part)).evaluate().single.id,
            SemanticsAction.tap,
          );
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), '$expected', reason: part);
          if (_fields.contains(slug)) {
            expect(dataById(_id(slug, 'field')).value, '$expected');
          } else {
            expect(
              semanticsNodes(tester)
                  .where((d) => d.identifier == _id(slug, 'value'))
                  .single
                  .label,
              'Tickets: $expected',
            );
          }
        }
        handle.dispose();
      }, variant: _platforms);
    }

    // R4: the value's text is a live region in good-live-value, so each
    // change is announced; in bad-silent-value it is not (the defect,
    // written to fail when the text becomes one). No example with a field
    // has a live region: the field's new value is read only by moving to
    // it.
    for (final slug in _all) {
      final live = slug == 'good-live-value';
      testWidgets(
        '$slug: ${live ? 'the value is a live region' : 'no node is a live region'}',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await tester.tap(byId(_id(slug, 'up')));
          await tester.pumpAndSettle();
          final liveNodes = semanticsNodes(tester)
              .where((d) => d.flagsCollection.isLiveRegion)
              .toList();
          if (live) {
            expect(liveNodes.map((d) => d.label), ['Tickets: 5']);
            expect(liveNodes.single.identifier, _id(slug, 'value'));
          } else {
            expect(liveNodes, isEmpty);
          }
          handle.dispose();
        },
        variant: _platforms,
      );
    }
  });

  group('disabled at a limit', () {
    for (final slug in _all) {
      final reports = _iconButtons.contains(slug);
      testWidgets(
        '$slug: at the maximum Increase ${reports ? 'is disabled' : 'reports no disabled state (FL-001)'}, '
        'at the minimum Decrease',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await tester.tap(byId(_id(slug, 'up')));
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), '$stepMax');
          final up = dataById(_id(slug, 'up'));
          expect(
            up.flagsCollection.isEnabled,
            reports ? Tristate.isFalse : Tristate.none,
          );
          // A disabled CupertinoButton keeps its tap action, which does
          // nothing (FL-001).
          expect(up.hasAction(SemanticsAction.tap), !reports);
          expect(
            dataById(_id(slug, 'down')).flagsCollection.isEnabled,
            reports ? Tristate.isTrue : Tristate.none,
          );
          // A press does nothing at the limit.
          await tester.tap(byId(_id(slug, 'up')), warnIfMissed: false);
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), '$stepMax');
          for (var i = stepMax; i > stepMin; i--) {
            await tester.tap(byId(_id(slug, 'down')));
            await tester.pumpAndSettle();
          }
          expect(_shown(tester, slug), '$stepMin');
          expect(
            dataById(_id(slug, 'down')).flagsCollection.isEnabled,
            reports ? Tristate.isFalse : Tristate.none,
          );
          handle.dispose();
        },
        variant: _platforms,
      );
    }
  });

  group('keyboard', () {
    for (final slug in _all) {
      final order = _fields.contains(slug)
          ? ['back', 'down', 'field', 'up']
          : ['back', 'down', 'up'];
      testWidgets('$slug: Tab goes ${order.join(', ')}: three stops, not '
          'one', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final stops = <String>[];
        for (var i = 0; i < order.length; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
          stops.add(_stop(tester, slug));
        }
        expect(stops, order);
        handle.dispose();
      }, variant: _platforms);

      // FL-633: Enter on Increase reaches the maximum and disables it. Focus
      // goes to the control focused before it (the field, or Decrease), and
      // the next Enter is that control's: in the examples with no field it
      // presses Decrease, the other way. Written to fail when focus stays.
      // The positive control is the first Enters, which step the value with
      // focus left on Increase.
      testWidgets('$slug: Enter on Increase at the limit hands focus to the '
          '${_fields.contains(slug) ? 'field' : 'Decrease button, which the next Enter presses'} '
          '(FL-633)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'up'));
        // The examples start one below the top: Decrease first, for an
        // Enter that leaves Increase enabled.
        await tester.tap(byId(_id(slug, 'down')));
        await tester.pumpAndSettle();
        await tabTo(tester, _id(slug, 'up'));
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_shown(tester, slug), '4');
        expect(_stop(tester, slug), 'up');
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_shown(tester, slug), '5');
        if (_fields.contains(slug)) {
          expect(_stop(tester, slug), 'field');
        } else {
          expect(_stop(tester, slug), 'down');
          await _key(tester, LogicalKeyboardKey.enter);
          expect(_shown(tester, slug), '4');
          expect(_stop(tester, slug), 'down');
        }
        handle.dispose();
      }, variant: _platforms);
    }

    // FL-631: in the field the arrow keys, Home, End, Page Up and Page Down
    // edit the text's caret and never step the value. The positive control,
    // in the same test: typing a digit sets it.
    for (final slug in ['good-material', 'good-cupertino']) {
      testWidgets('$slug: in the field no key steps the value; typing sets '
          'it (FL-631)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'field'));
        for (final key in [
          LogicalKeyboardKey.arrowUp,
          LogicalKeyboardKey.arrowDown,
          LogicalKeyboardKey.home,
          LogicalKeyboardKey.end,
          LogicalKeyboardKey.pageUp,
          LogicalKeyboardKey.pageDown,
        ]) {
          await _key(tester, key);
          expect(_shown(tester, slug), '$stepStart', reason: key.debugName);
          expect(_stop(tester, slug), 'field', reason: key.debugName);
        }
        await tester.enterText(
          find.descendant(
            of: byId(_id(slug, 'field')),
            matching: find.byType(EditableText),
          ),
          '2',
        );
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), '2');
        expect(dataById(_id(slug, 'field')).value, '2');
        // The step buttons follow what was typed: Decrease reaches the
        // minimum in one press.
        await tester.tap(byId(_id(slug, 'down')));
        await tester.pumpAndSettle();
        expect(_shown(tester, slug), '$stepMin');
        handle.dispose();
      }, variant: _platforms);
    }

    // Nothing keeps a typed value in range, and nothing marks it out of
    // range: Flutter has no parameter for either (FL-631).
    testWidgets('good-material: "4a9" types 49, beyond the maximum, and the '
        'field reports nothing about it (FL-631)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final field = find.descendant(
        of: byId(_id('good-material', 'field')),
        matching: find.byType(EditableText),
      );
      await tester.enterText(field, '4a9');
      await tester.pumpAndSettle();
      expect(_shown(tester, 'good-material'), '49');
      final data = dataById(_id('good-material', 'field'));
      expect(data.value, '49');
      expect(data.validationResult, SemanticsValidationResult.none);
      handle.dispose();
    }, variant: _platforms);

    // A typed value beyond a limit: the step out past it is disabled, and
    // the step back steps toward the range, so neither button acts against
    // its name (Codex, F12 round 1, finding 2: 49 then Increase once gave
    // 5, and 0 then Decrease gave 1). Written for both directions.
    for (final slug in _fields) {
      for (final (typed, outward, inward, after) in [
        ('49', 'up', 'down', '$stepMax'),
        ('0', 'down', 'up', '$stepMin'),
      ]) {
        testWidgets('$slug: typed $typed, the step out is disabled and the '
            'step in goes to $after', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await tester.enterText(
            find.descendant(
              of: byId(_id(slug, 'field')),
              matching: find.byType(EditableText),
            ),
            typed,
          );
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), typed);
          if (slug != 'good-cupertino') {
            // A disabled CupertinoButton reports no state (FL-001).
            expect(
              dataById(_id(slug, outward)).flagsCollection.isEnabled,
              Tristate.isFalse,
            );
          }
          expect(
            dataById(_id(slug, inward)).hasAction(SemanticsAction.tap),
            isTrue,
          );
          await tester.tap(byId(_id(slug, outward)), warnIfMissed: false);
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), typed, reason: 'the step out');
          await tester.tap(byId(_id(slug, inward)));
          await tester.pumpAndSettle();
          expect(_shown(tester, slug), after, reason: 'the step in');
          handle.dispose();
        }, variant: _platforms);
      }
    }

    // On a step button Up and Down move focus to the nearest control up or
    // down, as on any button; they do not step (FL-631).
    for (final slug in ['good-material', 'good-live-value']) {
      testWidgets('$slug: Up and Down on Increase do not step the value', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'up'));
        await _key(tester, LogicalKeyboardKey.arrowUp);
        expect(_shown(tester, slug), '$stepStart');
        await tabTo(tester, _id(slug, 'up'));
        await _key(tester, LogicalKeyboardKey.arrowDown);
        expect(_shown(tester, slug), '$stepStart');
        handle.dispose();
      }, variant: _platforms);
    }
  });
}

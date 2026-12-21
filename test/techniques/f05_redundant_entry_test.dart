import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/techniques/f05_redundant_entry/f05_redundant_entry.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F05 Redundant entry (docs/specs/F05-redundant-entry.md).
///
/// What the user typed earlier is carried forward, or offered, as the value
/// of a later field: the field's semantics value, its controller's text,
/// and what it shows are one. Every value typed here is made up.
final _open = exampleOpener(f05RedundantEntry);

const _street = '12 Test Lane';
const _postal = 'TE1 1ST';
const _order = 'ORD-0042';
const _stepTitle = 'Step 2 of 2: Confirm your return';

Finder _editable(String id) =>
    find.descendant(of: byId(id), matching: find.byType(EditableText));

/// What the field [id] holds: its controller's text, on a route that is
/// shown or kept under another.
String _text(WidgetTester tester, String id) => tester
    .widget<EditableText>(
      find.descendant(
        of: find.byKey(ValueKey<String>(id), skipOffstage: false),
        matching: find.byType(EditableText, skipOffstage: false),
        skipOffstage: false,
      ),
    )
    .controller
    .text;

bool _checked(SemanticsData data) =>
    data.flagsCollection.isChecked == CheckedState.isTrue ||
    data.flagsCollection.isToggled == Tristate.isTrue;

/// The two examples with a shipping and a billing address.
const _addresses = ['good-same-as-shipping', 'good-cupertino'];

/// The fields of an address example: identifier and name.
List<(String, String)> _addressFields(String slug) => [
  ('f05-$slug-ship-street', 'Shipping street address'),
  ('f05-$slug-ship-postal', 'Shipping postal code'),
  ('f05-$slug-bill-street', 'Billing street address'),
  ('f05-$slug-bill-postal', 'Billing postal code'),
];

const _sameName = 'Billing address same as shipping address';

/// Types the shipping address into [slug], as a user does.
Future<void> _typeShipping(WidgetTester tester, String slug) async {
  await tester.enterText(_editable('f05-$slug-ship-street'), _street);
  await tester.pump();
  await tester.enterText(_editable('f05-$slug-ship-postal'), _postal);
  await tester.pump();
}

/// Types the order number into the first step of [slug] and opens the
/// second with Next.
Future<void> _toStepTwo(WidgetTester tester, String slug) async {
  await tester.enterText(_editable('f05-$slug-order'), _order);
  await tester.pump();
  await tester.tap(byId('f05-$slug-next'));
  await tester.pumpAndSettle();
  expect(find.text(_stepTitle), findsOneWidget, reason: 'Next opened step 2');
}

/// Every semantics node of the screen shown whose label or value holds
/// [text].
List<SemanticsData> _holding(WidgetTester tester, String text) =>
    semanticsNodes(
      tester,
      includeMerged: true,
    ).where((d) => d.label.contains(text) || d.value.contains(text)).toList();

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f05RedundantEntry.examples.map((e) => e.slug), [
      'good-same-as-shipping',
      'good-steps',
      'good-cupertino',
      'bad-asks-again',
    ]);
  });

  test('no example asks for anything secret: no field is obscured, so 3.3.7 '
      'applies without its security exception', () {
    // Checked in the tree below for every field shown; stated here as the
    // reason the spec gives.
    expect(f05RedundantEntry.wcag.single.number, '3.3.7');
  });

  group('good examples', () {
    for (final slug in [
      'good-same-as-shipping',
      'good-steps',
      'good-cupertino',
    ]) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> guidelines() async {
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
            await expectLater(
              tester,
              meetsGuideline(labeledTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(textContrastGuideline));
          }

          await guidelines();
          if (slug == 'good-steps') {
            // The second step, a screen of its own, with its value.
            await _toStepTwo(tester, slug);
            await guidelines();
          } else {
            await _typeShipping(tester, slug);
            await tester.tap(byId('f05-$slug-same'));
            await tester.pumpAndSettle();
            await guidelines();
          }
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
        if (slug == 'good-steps') {
          await tester.enterText(_editable('f05-$slug-order'), _order);
          await tester.ensureVisible(byId('f05-$slug-next'));
          await tester.pumpAndSettle();
          await tester.tap(byId('f05-$slug-next'));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          expect(find.text(_stepTitle), findsOneWidget);
        }
      });
    }

    for (final slug in _addresses) {
      testWidgets('$slug: every field is a named, empty text field, and the '
          'switch or checkbox is named and off', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (id, name) in _addressFields(slug)) {
          final data = dataById(id);
          expect(data.flagsCollection.isTextField, isTrue, reason: id);
          expect(data.flagsCollection.isObscured, isFalse, reason: id);
          expect(data.label, name, reason: id);
          expect(data.value, '', reason: id);
        }
        final same = dataById('f05-$slug-same');
        expect(same.label, _sameName);
        expect(_checked(same), isFalse);
        handle.dispose();
      });

      testWidgets('$slug: ticking copies the typed shipping address into the '
          'billing fields, as their own value', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeShipping(tester, slug);
        // The control: before the tick the billing fields are empty.
        expect(dataById('f05-$slug-bill-street').value, '');
        expect(dataById('f05-$slug-bill-postal').value, '');
        await tester.tap(byId('f05-$slug-same'));
        await tester.pumpAndSettle();
        expect(_checked(dataById('f05-$slug-same')), isTrue);
        for (final (id, value) in [
          ('f05-$slug-bill-street', _street),
          ('f05-$slug-bill-postal', _postal),
        ]) {
          final data = dataById(id);
          // The semantics value, the controller and what is drawn agree.
          expect(data.value, value, reason: id);
          expect(_text(tester, id), value, reason: id);
          expect(
            find.descendant(of: byId(id), matching: find.text(value)),
            findsOneWidget,
            reason: id,
          );
          // The field keeps its name with a value.
          expect(data.label, startsWith('Billing'), reason: id);
          expect(data.flagsCollection.isTextField, isTrue, reason: id);
        }
        // The copy is not typing: only the two typed changes are counted.
        expect(countOf(tester, 'f05-$slug-count'), 2);
        handle.dispose();
      });

      testWidgets('$slug: the copied address can still be edited, and '
          'unticking leaves the fields as they are', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeShipping(tester, slug);
        await tester.tap(byId('f05-$slug-same'));
        await tester.pumpAndSettle();
        await tester.enterText(
          _editable('f05-$slug-bill-street'),
          '3 Mock Road',
        );
        await tester.pump();
        expect(dataById('f05-$slug-bill-street').value, '3 Mock Road');
        await tester.tap(byId('f05-$slug-same'));
        await tester.pumpAndSettle();
        expect(_checked(dataById('f05-$slug-same')), isFalse);
        expect(dataById('f05-$slug-bill-street').value, '3 Mock Road');
        expect(dataById('f05-$slug-bill-postal').value, _postal);
        handle.dispose();
      });

      testWidgets('$slug: Tab reaches every field and the box in order, and '
          'Space on the box copies', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeShipping(tester, slug);
        // From the top again, by Tab only.
        for (final id in [
          'f05-$slug-ship-street',
          'f05-$slug-ship-postal',
          'f05-$slug-same',
          'f05-$slug-bill-street',
          'f05-$slug-bill-postal',
        ]) {
          await tabTo(tester, id);
        }
        // Back to the box with Shift+Tab, twice, and Space.
        for (var i = 0; i < 2; i++) {
          await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
          await tester.pump();
        }
        expect(
          dataById('f05-$slug-same').flagsCollection.isFocused,
          Tristate.isTrue,
        );
        // The control: nothing is copied before the key.
        expect(dataById('f05-$slug-bill-street').value, '');
        await tester.sendKeyEvent(LogicalKeyboardKey.space);
        await tester.pumpAndSettle();
        expect(_checked(dataById('f05-$slug-same')), isTrue);
        expect(dataById('f05-$slug-bill-street').value, _street);
        expect(dataById('f05-$slug-bill-postal').value, _postal);
        handle.dispose();
      });
    }

    testWidgets('good-steps: the second step starts with the order number '
        'typed in the first, as the field\'s own value, and can be edited', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-steps');
      final first = dataById('f05-good-steps-order');
      expect(first.label, 'Order number');
      expect(first.value, '');
      await _toStepTwo(tester, 'good-steps');
      final order = dataById('f05-good-steps-confirm-order');
      expect(order.flagsCollection.isTextField, isTrue);
      expect(order.flagsCollection.isObscured, isFalse);
      expect(order.label, 'Order number');
      expect(order.value, _order);
      expect(_text(tester, 'f05-good-steps-confirm-order'), _order);
      final reason = dataById('f05-good-steps-reason');
      expect(reason.label, 'Reason for return');
      expect(reason.value, '');
      // The title is the screen's level 1 heading.
      final title = semanticsNodes(tester)
          .singleWhere((d) => d.label == _stepTitle);
      expect(title.flagsCollection.isHeader, isTrue);
      expect(title.headingLevel, 1);
      // Editable: a correction replaces it.
      await tester.enterText(
        _editable('f05-good-steps-confirm-order'),
        'ORD-0043',
      );
      await tester.pump();
      expect(dataById('f05-good-steps-confirm-order').value, 'ORD-0043');
      await tester.tap(byId('f05-good-steps-send'));
      await tester.pump();
      expect(find.text('Requests sent: 1'), findsOneWidget);
      handle.dispose();
    });

    testWidgets('good-steps: Back returns to the first step with its order '
        'number, and Next opens the second again with it', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-steps');
      await _toStepTwo(tester, 'good-steps');
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      expect(dataById('f05-good-steps-order').value, _order);
      await tester.tap(byId('f05-good-steps-next'));
      await tester.pumpAndSettle();
      expect(dataById('f05-good-steps-confirm-order').value, _order);
      handle.dispose();
    });

    testWidgets('good-steps: with the keyboard, Enter on Next opens the '
        'second step and focus goes into it; Back puts focus on Next again', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-steps');
      await tabTo(tester, 'f05-good-steps-order');
      await tester.enterText(_editable('f05-good-steps-order'), _order);
      await tester.pump();
      await tabTo(tester, 'f05-good-steps-next');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(find.text(_stepTitle), findsOneWidget);
      // The route takes focus: the next Tab is on its Back button, then
      // on the carried order number.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
      final back = semanticsNodes(tester)
          .singleWhere((d) => d.tooltip == 'Back');
      expect(back.flagsCollection.isFocused, Tristate.isTrue);
      await tabTo(tester, 'f05-good-steps-confirm-order');
      expect(dataById('f05-good-steps-confirm-order').value, _order);
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      expect(
        dataById('f05-good-steps-next').flagsCollection.isFocused,
        Tristate.isTrue,
      );
      handle.dispose();
    });

    testWidgets('good-steps: typing in the first step is counted', (
      tester,
    ) async {
      await _open(tester, 'good-steps');
      await tester.enterText(_editable('f05-good-steps-order'), _order);
      await tester.pump();
      expect(countOf(tester, 'f05-good-steps-count'), 1);
    });
  });

  // VAL-3: each bad example is asserted to have its named defect.
  group('bad examples have their defect', () {
    testWidgets('bad-asks-again: the second step asks for the order number '
        'with an empty field, and nothing on it holds the number; control: '
        'good-steps through the same steps', (tester) async {
      final handle = tester.ensureSemantics();
      // The positive control first, through the same path in the same
      // test: good-steps's second step holds the number.
      await _open(tester, 'good-steps');
      await _toStepTwo(tester, 'good-steps');
      expect(dataById('f05-good-steps-confirm-order').value, _order);
      expect(_holding(tester, _order), isNotEmpty);
      // The defect. A new app, not the same one with another route.
      await tester.pumpWidget(const SizedBox());
      await _open(tester, 'bad-asks-again');
      expect(dataById('f05-bad-asks-again-order').label, 'Order number');
      await _toStepTwo(tester, 'bad-asks-again');
      expect(
        _text(tester, 'f05-bad-asks-again-order'),
        _order,
        reason: 'the first step, under the second, still holds it',
      );
      final order = dataById('f05-bad-asks-again-confirm-order');
      expect(order.label, 'Order number');
      expect(order.flagsCollection.isTextField, isTrue);
      expect(order.value, '');
      expect(_text(tester, 'f05-bad-asks-again-confirm-order'), '');
      // Nothing on the second step offers it: no node there, of any kind,
      // has the number. The first step's field is behind the route and
      // out of the tree.
      expect(_holding(tester, _order), isEmpty);
      handle.dispose();
    });

    testWidgets('bad-asks-again: the user has to type the number again, and '
        'then it is there', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-asks-again');
      await _toStepTwo(tester, 'bad-asks-again');
      await tester.enterText(
        _editable('f05-bad-asks-again-confirm-order'),
        _order,
      );
      await tester.pump();
      expect(dataById('f05-bad-asks-again-confirm-order').value, _order);
      handle.dispose();
    });
  });
}

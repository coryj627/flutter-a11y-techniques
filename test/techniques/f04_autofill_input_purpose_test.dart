import 'dart:ui' show SemanticsInputType;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_a11y_techniques/techniques/f04_autofill_input_purpose/f04_autofill_input_purpose.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F04 Autofill and input purpose
/// (docs/specs/F04-autofill-input-purpose.md).
///
/// A field's purpose is not in the semantics tree: it is the configuration
/// the field sends the platform when editing starts (`TextInput.setClient`),
/// which the test binding records. `autofill` there is the field's own
/// hints, or null when autofill is off; `fields` lists every field of its
/// autofill group, or is null when the field is in none.
final _open = exampleOpener(f04AutofillInputPurpose);

Finder _editable(String id) =>
    find.descendant(of: byId(id), matching: find.byType(EditableText));

/// Starts editing [id] and returns what the field sent to the platform.
Future<Map<String, dynamic>> _configOf(WidgetTester tester, String id) async {
  await tester.showKeyboard(_editable(id));
  await tester.pump();
  return Map<String, dynamic>.from(tester.testTextInput.setClientArgs!);
}

/// The field's own hints, or null when it sends no autofill configuration.
List<String>? _hints(Map<String, dynamic> config) =>
    ((config['autofill'] as Map?)?['hints'] as List?)?.cast<String>();

/// The hints of every field in the field's autofill group, or null.
List<List<String>>? _group(Map<String, dynamic> config) =>
    (config['fields'] as List?)
        ?.map((f) => ((f as Map)['autofill']['hints'] as List).cast<String>())
        .toList();

class _Field {
  const _Field(
    this.id,
    this.label,
    this.hints, {
    this.semanticsType = SemanticsInputType.text,
    this.obscured = false,
  });

  final String id;
  final String label;
  final List<String> hints;
  final SemanticsInputType semanticsType;
  final bool obscured;
}

const _good = {
  'good-address': [
    _Field('f04-good-address-name', 'Full name', ['name']),
    _Field('f04-good-address-street', 'Street address', ['fullStreetAddress']),
    _Field('f04-good-address-city', 'City', ['addressCity']),
    _Field('f04-good-address-region', 'State or region', ['addressState']),
    _Field('f04-good-address-postal', 'Postal code', ['postalCode']),
  ],
  'good-new-account': [
    _Field('f04-good-new-account-email', 'Email', [
      'email',
    ], semanticsType: SemanticsInputType.email),
    _Field('f04-good-new-account-password', 'New password', [
      'newPassword',
    ], obscured: true),
  ],
  'good-one-time-code': [
    _Field('f04-good-one-time-code-code', 'Verification code', ['oneTimeCode']),
  ],
  'good-cupertino': [
    _Field('f04-good-cupertino-given', 'Given name', ['givenName']),
    _Field('f04-good-cupertino-family', 'Family name', ['familyName']),
  ],
};

/// Whether each example's fields are one autofill group.
const _grouped = {
  'good-address': true,
  'good-new-account': true,
  'good-one-time-code': false,
  'good-cupertino': true,
};

void _expectField(SemanticsData data, _Field field) {
  expect(data.flagsCollection.isTextField, isTrue, reason: field.id);
  expect(data.label, field.label, reason: field.id);
  expect(data.identifier, field.id);
  expect(data.inputType, field.semanticsType, reason: field.id);
  expect(data.flagsCollection.isObscured, field.obscured, reason: field.id);
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f04AutofillInputPurpose.examples.map((e) => e.slug), [
      'good-address',
      'good-new-account',
      'good-one-time-code',
      'good-cupertino',
      'bad-autofill-off',
      'bad-wrong-hint',
      'bad-no-group',
    ]);
  });

  group('good examples', () {
    for (final MapEntry(key: slug, value: fields) in _good.entries) {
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

      testWidgets('$slug: every field is a named text field that names its '
          'purpose to the platform', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final field in fields) {
          _expectField(dataById(field.id), field);
          final config = await _configOf(tester, field.id);
          expect(_hints(config), field.hints, reason: field.id);
          expect(config['obscureText'], field.obscured, reason: field.id);
          if (_grouped[slug]!) {
            // Every field of the example goes with it, as one group.
            expect(
              _group(config),
              unorderedEquals(fields.map((f) => f.hints)),
              reason: field.id,
            );
          } else {
            expect(config['fields'], isNull, reason: field.id);
          }
          // The field is in the tree the same way while it is edited: the
          // purpose adds nothing to it.
          _expectField(dataById(field.id), field);
        }
        handle.dispose();
      });

      testWidgets('$slug: typing reaches each field and is counted', (
        tester,
      ) async {
        await _open(tester, slug);
        for (final (i, field) in fields.indexed) {
          await tester.enterText(_editable(field.id), 'ab');
          await tester.pump();
          expect(countOf(tester, 'f04-$slug-count'), i + 1);
        }
      });

      testWidgets('$slug: Tab reaches every field in order', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final field in fields) {
          await tabTo(tester, field.id);
        }
        handle.dispose();
      });
    }

    testWidgets('good-new-account: Create account tells the platform the '
        'autofill context is finished, to be saved', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-new-account');
      await tester.enterText(
        _editable('f04-good-new-account-email'),
        'ada@example.com',
      );
      tester.testTextInput.log.clear();
      await tester.tap(byId('f04-good-new-account-create'));
      await tester.pump();
      expect(
        tester.testTextInput.log
            .where((c) => c.method == 'TextInput.finishAutofillContext')
            .map((c) => c.arguments),
        [true],
      );
      expect(dataById('f04-good-new-account-created').label, contains('1'));
      expect(
        find.text('Accounts created: 1'),
        findsOneWidget,
        reason: 'the press acted',
      );
      handle.dispose();
    });

    testWidgets('good-address: leaving the screen also finishes the autofill '
        'context, as AutofillGroup does by default', (tester) async {
      await _open(tester, 'good-address');
      await tester.enterText(_editable('f04-good-address-name'), 'Ada');
      tester.testTextInput.log.clear();
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      expect(
        tester.testTextInput.log
            .where((c) => c.method == 'TextInput.finishAutofillContext')
            .map((c) => c.arguments),
        [true],
      );
    });
  });

  // VAL-3: each bad example is asserted to have its named defect.
  group('bad examples have their defect', () {
    testWidgets('bad-autofill-off: the postal code sends no autofill '
        'configuration at all', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-autofill-off');
      const id = 'f04-bad-autofill-off-postal';
      expect(dataById(id).label, 'Postal code');
      final config = await _configOf(tester, id);
      // The rest of the configuration is sent; the autofill part is not.
      expect((config['inputType'] as Map)['name'], 'TextInputType.text');
      expect(config['autofill'], isNull);
      expect(config['fields'], isNull);
      handle.dispose();
    });

    testWidgets('bad-autofill-off: control, the same read of good-address\'s '
        'postal code finds its hint', (tester) async {
      await _open(tester, 'good-address');
      final config = await _configOf(tester, 'f04-good-address-postal');
      expect(_hints(config), ['postalCode']);
    });

    testWidgets('bad-wrong-hint: a family name field that says it holds the '
        'full name', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-wrong-hint');
      const id = 'f04-bad-wrong-hint-family';
      expect(dataById(id).label, 'Family name');
      final config = await _configOf(tester, id);
      expect(_hints(config), ['name']);
      expect(_hints(config), isNot(contains('familyName')));
      handle.dispose();
    });

    testWidgets('bad-no-group: each field names its purpose, and is sent with '
        'no group', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-group');
      for (final (id, hint) in [
        ('f04-bad-no-group-email', 'email'),
        ('f04-bad-no-group-password', 'newPassword'),
      ]) {
        final config = await _configOf(tester, id);
        expect(_hints(config), [hint], reason: id);
        expect(config['fields'], isNull, reason: id);
      }
      handle.dispose();
    });
  });
}

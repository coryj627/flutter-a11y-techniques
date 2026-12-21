import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/catalog/test_id.dart';
import 'package:flutter_a11y_techniques/techniques/f15_combobox_autocomplete/examples.dart';
import 'package:flutter_a11y_techniques/techniques/f15_combobox_autocomplete/f15_combobox_autocomplete.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F15 Combobox and autocomplete
/// (docs/specs/F15-combobox-autocomplete.md).
///
/// Typing goes through the test's text input (`enterText`), as a
/// platform's keyboard would; Enter in the field is the text input's
/// action (`receiveAction`) as well as the key, since on a device the key
/// reaches a focused field as both. Where keyboard focus is, is read from
/// the node whose semantics say it has focus. Every check that a key did
/// nothing reads again after a second, and shows in the same test that a
/// key acts. What Android's Back, the browser's Back, and VoiceOver's
/// escape gesture do is stood in for by `handlePopRoute`, the message the
/// engines send (I08).
final _openExample = exampleOpener(f15ComboboxAutocomplete);

const _good = ['good-autocomplete', 'good-dropdown-menu'];
const _all = [..._good, 'bad-no-label'];

/// The examples whose field is an `Autocomplete`.
const _autocompletes = ['good-autocomplete', 'bad-no-label'];

String _id(String slug, String part) => 'f15-$slug-$part';

/// Opens [slug] on a screen tall enough for the list below the field.
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  double textScale = 1,
  bool announce = true,
}) async {
  tester.view.physicalSize = const Size(800, 1400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await _openExample(
    tester,
    slug,
    brightness: brightness,
    textScale: textScale,
  );
  tester.platformDispatcher.accessibilityFeaturesTestValue =
      FakeAccessibilityFeatures(supportsAnnounce: announce);
  await tester.pumpAndSettle();
}

/// What the status line says is chosen.
String _status(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: find.byKey(ValueKey<String>(_id(slug, 'status'))),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// The field's own semantics: the node with the field's identifier, or,
/// where that is a container round the field (good-dropdown-menu), the
/// text field inside it.
SemanticsData _field(String slug) {
  final node = nodeById(_id(slug, 'field')).evaluate().single;
  if (node.getSemanticsData().flagsCollection.isTextField) {
    return node.getSemanticsData();
  }
  SemanticsData? found;
  void visit(SemanticsNode n) {
    if (found == null && n.getSemanticsData().flagsCollection.isTextField) {
      found = n.getSemanticsData();
    }
    n.visitChildren((c) {
      visit(c);
      return true;
    });
  }

  visit(node);
  return found!;
}

/// The nodes named as a suggestion, outside the field.
List<SemanticsData> _suggestions(WidgetTester tester) => semanticsNodes(tester)
    .where(
      (d) => destinations.contains(d.label) && !d.flagsCollection.isTextField,
    )
    .toList();

/// The names of the suggestions shown.
List<String> _shown(WidgetTester tester) =>
    _suggestions(tester).map((d) => d.label).toList();

/// The node that has keyboard focus, as "label = value", or null.
String? _focused(WidgetTester tester) {
  final f = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  if (f.isEmpty) return null;
  return '${f.single.label} = ${f.single.value}';
}

/// Puts keyboard focus on the field with Tab and types [text] into it.
Future<void> _typeIn(WidgetTester tester, String slug, String text) async {
  if (_field(slug).flagsCollection.isFocused != Tristate.isTrue) {
    // Back, then the field: the field is the second stop.
    for (var i = 0; i < 2; i++) {
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.pump();
    }
    expect(
      _field(slug).flagsCollection.isFocused,
      Tristate.isTrue,
      reason: 'the second Tab reaches the field',
    );
  }
  await tester.enterText(find.byType(EditableText), text);
  await tester.pumpAndSettle();
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  final handled = await tester.sendKeyEvent(key);
  if (key == LogicalKeyboardKey.enter && !handled) {
    // An Enter that no shortcut takes reaches a focused field as the text
    // input's action, as on a device.
    await tester.testTextInput.receiveAction(TextInputAction.done);
  }
  await tester.pumpAndSettle();
}

/// The announcements sent since the last call, as their text.
List<String> _announced(WidgetTester tester) =>
    tester.takeAnnouncements().map((a) => a.message).toList();

void main() {
  test('F15 registers its examples', () {
    expect(f15ComboboxAutocomplete.examples.map((e) => e.slug), _all);
    expect(
      f15ComboboxAutocomplete.examples
          .where((e) => e.kind == ExampleKind.good)
          .map((e) => e.slug),
      _good,
    );
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines, closed and with its list '
            'open (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          await _typeIn(tester, slug, 'l');
          expect(_shown(tester), ['Lisbon', 'London', 'Lyon']);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, closed '
          'and with its list open', (tester) async {
        await _openExample(tester, slug, textScale: 2);
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'field')));
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(EditableText), 'l');
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('the field', () {
    for (final slug in _all) {
      testWidgets('$slug: a text field, with no role and no popup', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final field = _field(slug);
        expect(field.flagsCollection.isTextField, isTrue);
        // FL-660: no role says it is a combo box.
        expect(field.role, SemanticsRole.none);
        expect(
          field.label,
          slug == 'bad-no-label' ? '' : 'Destination',
          reason: 'the name',
        );
        handle.dispose();
      });
    }

    testWidgets('bad-no-label: the label is text of its own, not the '
        "field's name", (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-label');
      expect(
        semanticsNodes(tester).where((d) => d.label == 'Destination'),
        hasLength(1),
      );
      expect(_field('bad-no-label').label, isEmpty);
      handle.dispose();
    });
  });

  group('Autocomplete', () {
    for (final slug in _autocompletes) {
      testWidgets('$slug: no open state, closed or open (FL-661)', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(_field(slug).flagsCollection.isExpanded, Tristate.none);
        await _typeIn(tester, slug, 'l');
        expect(_shown(tester), ['Lisbon', 'London', 'Lyon']);
        expect(_field(slug).flagsCollection.isExpanded, Tristate.none);
        handle.dispose();
      });

      testWidgets('$slug: its suggestions are buttons with no state', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeIn(tester, slug, 'l');
        for (final s in _suggestions(tester)) {
          expect(s.flagsCollection.isButton, isTrue, reason: s.label);
          expect(s.flagsCollection.isSelected, Tristate.none, reason: s.label);
          expect(s.role, SemanticsRole.none, reason: s.label);
        }
        handle.dispose();
      });

      testWidgets('$slug: announces that results were found and that none '
          'were, with no count, where announcements are supported', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        _announced(tester);
        await _typeIn(tester, slug, 'l');
        expect(_announced(tester), ['Search results found']);
        // FL-663: a list that changes from three to one is not announced.
        await _typeIn(tester, slug, 'lo');
        expect(_shown(tester), ['London']);
        expect(_announced(tester), isEmpty);
        await _typeIn(tester, slug, 'lx');
        expect(_shown(tester), isEmpty);
        expect(_announced(tester), ['No results found']);
        handle.dispose();
      });

      testWidgets('$slug: announces nothing where announcements are not '
          'supported, as on Android (FL-018)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug, announce: false);
        _announced(tester);
        await _typeIn(tester, slug, 'l');
        expect(_shown(tester), ['Lisbon', 'London', 'Lyon']);
        await _typeIn(tester, slug, 'lx');
        expect(_shown(tester), isEmpty);
        expect(_announced(tester), isEmpty);
        handle.dispose();
      });

      testWidgets(
        '$slug: Down moves a highlight no node reports, Enter chooses it, '
        'and focus stays on the field (FL-662)',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await _typeIn(tester, slug, 'l');
          final name = slug == 'bad-no-label' ? '' : 'Destination';
          expect(_focused(tester), '$name = l');
          await _key(tester, LogicalKeyboardKey.arrowDown);
          // The highlight is on London, the second suggestion; no node
          // says so, and focus and the field's value are as they were.
          expect(_focused(tester), '$name = l');
          for (final s in _suggestions(tester)) {
            expect(s.flagsCollection.isFocused, isNot(Tristate.isTrue));
            expect(s.flagsCollection.isSelected, Tristate.none);
          }
          await tester.pump(const Duration(seconds: 1));
          expect(_focused(tester), '$name = l');
          await _key(tester, LogicalKeyboardKey.enter);
          expect(_status(tester, slug), 'Going to: London');
          expect(_shown(tester), isEmpty);
          expect(_focused(tester), '$name = London');
          handle.dispose();
        },
        variant: TargetPlatformVariant.only(TargetPlatform.android),
      );
    }

    testWidgets(
      'good-autocomplete: Escape closes the list with nothing chosen and '
      'focus on the field',
      (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, 'good-autocomplete');
        await _typeIn(tester, 'good-autocomplete', 'l');
        await _key(tester, LogicalKeyboardKey.escape);
        expect(_shown(tester), isEmpty);
        expect(_status(tester, 'good-autocomplete'), 'Going to: not chosen');
        expect(_focused(tester), 'Destination = l');
        handle.dispose();
      },
      variant: TargetPlatformVariant({
        TargetPlatform.android,
        TargetPlatform.iOS,
      }),
    );

    testWidgets(
      "good-autocomplete: Back with the list open leaves the screen (FL-481)",
      (tester) async {
        await _open(tester, 'good-autocomplete');
        await _typeIn(tester, 'good-autocomplete', 'l');
        expect(_shown(tester), isNotEmpty);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(byId(_id('good-autocomplete', 'field')), findsNothing);
      },
    );

    testWidgets('a TextFormField that keeps its default gives focus up '
        'after Enter (the reason good-autocomplete sets onEditingComplete)', (
      tester,
    ) async {
      String? chosen;
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Autocomplete<String>(
              optionsBuilder: (v) => suggestionsFor(v.text),
              onSelected: (s) => chosen = s,
            ),
          ),
        ),
      );
      await tester.tap(find.byType(TextFormField));
      await tester.enterText(find.byType(EditableText), 'l');
      await tester.pumpAndSettle();
      await _key(tester, LogicalKeyboardKey.enter);
      expect(chosen, 'Lisbon');
      expect(_focused(tester), isNull);
      handle.dispose();
    });
  });

  group('DropdownMenu', () {
    const slug = 'good-dropdown-menu';

    testWidgets('$slug: the field says whether its list is open', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(_field(slug).flagsCollection.isExpanded, Tristate.isFalse);
      await _typeIn(tester, slug, 'l');
      expect(_shown(tester), ['Lisbon', 'London', 'Lyon']);
      expect(_field(slug).flagsCollection.isExpanded, Tristate.isTrue);
      handle.dispose();
    });

    testWidgets('$slug: its entries have no role, no button flag and no '
        'state (FL-776)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _typeIn(tester, slug, 'l');
      for (final s in _suggestions(tester)) {
        expect(s.role, SemanticsRole.none, reason: s.label);
        expect(s.flagsCollection.isButton, isFalse, reason: s.label);
        expect(s.flagsCollection.isSelected, Tristate.none, reason: s.label);
      }
      handle.dispose();
    });

    testWidgets('$slug: announces nothing (FL-663)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      _announced(tester);
      await _typeIn(tester, slug, 'l');
      await _typeIn(tester, slug, 'lx');
      expect(_announced(tester), isEmpty);
      handle.dispose();
    });

    testWidgets(
      '$slug: Down puts the suggestion it reaches in the field, Enter '
      'chooses it, and focus leaves the field (FL-461)',
      (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeIn(tester, slug, 'l');
        expect(_focused(tester), 'Destination = l');
        await _key(tester, LogicalKeyboardKey.arrowDown);
        expect(_focused(tester), 'Destination = London');
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_status(tester, slug), 'Going to: London');
        expect(_field(slug).flagsCollection.isExpanded, Tristate.isFalse);
        // TextField's default for Enter, which DropdownMenu cannot change.
        expect(_focused(tester), isNull);
        handle.dispose();
      },
      variant: TargetPlatformVariant({
        TargetPlatform.android,
        TargetPlatform.iOS,
      }),
    );

    testWidgets(
      '$slug: Escape closes the list with nothing chosen and focus on the '
      'field',
      (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _typeIn(tester, slug, 'l');
        await _key(tester, LogicalKeyboardKey.escape);
        expect(_field(slug).flagsCollection.isExpanded, Tristate.isFalse);
        expect(_status(tester, slug), 'Going to: not chosen');
        expect(_focused(tester), 'Destination = l');
        handle.dispose();
      },
      variant: TargetPlatformVariant({
        TargetPlatform.android,
        TargetPlatform.iOS,
      }),
    );

    testWidgets("$slug: Back with the list open leaves the screen (FL-481)", (
      tester,
    ) async {
      await _open(tester, slug);
      await _typeIn(tester, slug, 'l');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(byId(_id(slug, 'field')), findsNothing);
    });
  });

  // FL-669. Off the web, Flutter sends a node's children in traversal
  // order, and an overlay's nodes hang from the node `OverlayPortal`
  // marks round the field (its traversal parent). `TestId`'s
  // `MergeSemantics` folds that node into the field's, so it is not sent,
  // and Autocomplete's list reaches neither TalkBack nor VoiceOver (as the
  // device tests measured with `TestId` round the field). A container with
  // the identifier, as the examples use, leaves the node its own.
  group('the test identifier round the field (FL-669)', () {
    Future<SemanticsNode> listParent(WidgetTester tester, Widget field) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Column(children: [field, const SizedBox(height: 300)]),
          ),
        ),
      );
      await tester.enterText(find.byType(TextFormField), 'l');
      await tester.pumpAndSettle();
      expect(find.text('London'), findsOneWidget);
      final found = <SemanticsNode>[];
      void visit(SemanticsNode n) {
        if (n.traversalParentIdentifier != null &&
            n.getSemanticsData().label == 'Destination') {
          found.add(n);
        }
        n.visitChildren((c) {
          visit(c);
          return true;
        });
      }

      visit(
        tester
            .binding
            .renderViews
            .first
            .owner!
            .semanticsOwner!
            .rootSemanticsNode!,
      );
      return found.single;
    }

    Widget autocomplete() => Autocomplete<String>(
      optionsBuilder: (value) => suggestionsFor(value.text),
      fieldViewBuilder: (context, controller, focusNode, onFieldSubmitted) =>
          TextFormField(
            controller: controller,
            focusNode: focusNode,
            decoration: const InputDecoration(labelText: 'Destination'),
          ),
    );

    testWidgets('TestId folds the node the list hangs from into its own', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      final node = await listParent(
        tester,
        TestId('pin', child: autocomplete()),
      );
      expect(node.isMergedIntoParent, isTrue);
      handle.dispose();
    });

    testWidgets('a container with the identifier leaves it its own node', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      final node = await listParent(
        tester,
        Semantics(
          identifier: 'pin',
          container: true,
          explicitChildNodes: true,
          child: autocomplete(),
        ),
      );
      expect(node.isMergedIntoParent, isFalse);
      handle.dispose();
    });
  });
}

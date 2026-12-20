import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f13_select_picker_listbox/examples.dart';
import 'package:flutter_a11y_techniques/techniques/f13_select_picker_listbox/f13_select_picker_listbox.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F13 Select, picker, and listbox
/// (docs/specs/F13-select-picker-listbox.md).
///
/// Every stop is named, never counted: after each key the test finds the
/// node whose semantics say it has keyboard focus and names it. Every check
/// that a key did nothing reads the value again after a second, and shows
/// in the same test that a key acts there.
///
/// What Android's Back, the browser's Back, and VoiceOver's escape gesture
/// do is stood in for by `handlePopRoute`, the message the engines send
/// (I08).
///
/// What the web alone does (FL-642: `bad-select-only-menu`'s control has
/// no name and no value) is not seen here: the test runs off the web.
final _openExample = exampleOpener(f13SelectPickerListbox);

const _good = ['good-form-field', 'good-picker', 'good-popup-picker'];
const _all = [..._good, 'bad-no-label', 'bad-select-only-menu'];

/// The examples whose control is Material's `DropdownButton`.
const _dropdowns = ['good-form-field', 'bad-no-label'];

/// The keyboard is checked as Android and as iOS, as in I08.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'f13-$slug-$part';

/// Opens [slug] and scrolls its control into view.
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  await _openExample(
    tester,
    slug,
    brightness: brightness,
    textScale: textScale,
  );
  await tester.ensureVisible(byId(_id(slug, 'control')));
  await tester.pumpAndSettle();
}

/// What the status line says is chosen.
String _paidBy(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'status')),
        matching: find.byType(Text),
      ),
    )
    .data!
    .split(': ')
    .last;

/// Where keyboard focus is: 'back', 'control', 'next', the label of an
/// item ('Card', 'Transfer', 'Voucher'), 'field' for a `DropdownMenu`'s
/// text field, 'none' when no node has it, or what else it is.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final part in ['control', 'next']) {
    if (node.identifier == _id(slug, part)) return part;
  }
  if (paymentTypes.contains(node.label)) return node.label;
  if (node.label == 'Payment type' && node.flagsCollection.isTextField) {
    return 'field';
  }
  return 'other: ${node.identifier} ${node.label}';
}

/// Presses [key] (with Shift when [shift]) and settles.
Future<void> _key(
  WidgetTester tester,
  LogicalKeyboardKey key, {
  bool shift = false,
}) async {
  if (shift) await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
  await tester.sendKeyEvent(key);
  if (shift) await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
  await tester.pumpAndSettle();
}

/// Presses [key] [n] times and names the stop after each.
Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key,
  int n,
) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await _key(tester, key);
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// Whether a `DropdownButton`'s menu is shown: its route's menu node is in
/// the tree.
bool _menuShown(WidgetTester tester) =>
    semanticsNodes(tester).any((d) => d.role == SemanticsRole.menu);

/// The node of a `CupertinoPicker`: the one with a value and an adjust
/// action. There is one at most.
SemanticsData? _picker(WidgetTester tester) {
  final found = semanticsNodes(tester)
      .where(
        (d) =>
            d.hasAction(SemanticsAction.increase) ||
            d.hasAction(SemanticsAction.decrease),
      )
      .toList();
  expect(found.length, lessThanOrEqualTo(1));
  return found.isEmpty ? null : found.single;
}

/// Moves the picker shown on to its next value, as a screen reader's swipe
/// up does.
void _increase(WidgetTester tester) => tester.semantics.increase(
  find.semantics.byPredicate(
    (n) =>
        !n.isMergedIntoParent &&
        n.getSemanticsData().hasAction(SemanticsAction.increase),
  ),
);

/// Opens the popup of good-popup-picker with a tap on its button.
Future<void> _tapPopupButton(WidgetTester tester) async {
  await tester.tap(
    find.descendant(
      of: byId(_id('good-popup-picker', 'control')),
      matching: find.byType(CupertinoButton),
    ),
  );
  await tester.pumpAndSettle();
}

/// The nodes of the open list's items, in order.
List<SemanticsData> _items(WidgetTester tester) => [
  for (final d in semanticsNodes(tester))
    if (paymentTypes.contains(d.label) && d.hasAction(SemanticsAction.tap)) d,
];

/// Expects no item of the open list to say it is chosen, in any way that
/// Flutter's semantics can say it (FL-641).
void _expectNoItemChosen(WidgetTester tester) {
  final items = _items(tester);
  expect(items.map((d) => d.label), paymentTypes);
  for (final item in items) {
    final flags = item.flagsCollection;
    expect(flags.isSelected, Tristate.none, reason: item.label);
    expect(flags.isChecked.name, 'none', reason: item.label);
    expect(flags.isToggled, Tristate.none, reason: item.label);
    expect(item.value, isEmpty, reason: item.label);
  }
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f13SelectPickerListbox.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in f13SelectPickerListbox.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // Flutter's widgets, through their own parameters: no good example is
    // a custom solution.
    expect(
      f13SelectPickerListbox.examples.where((e) => e.customSolution != null),
      isEmpty,
    );
    for (final p in AppPlatform.values) {
      expect(
        f13SelectPickerListbox.platforms[p]!.applicability,
        Applicability.limitation,
        reason: p.name,
      );
    }
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without its list shown', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check() async {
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

          await check();
          if (slug == 'good-form-field') {
            await tester.tap(byId(_id(slug, 'control')));
            await tester.pumpAndSettle();
            await check();
          } else if (slug == 'good-popup-picker') {
            await _tapPopupButton(tester);
            await check();
          }
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, and its '
          'last value can be chosen', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final handle = tester.ensureSemantics();
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        if (slug == 'good-form-field') {
          await tester.tap(byId(_id(slug, 'control')));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          await tester.tap(find.text('Voucher').last);
        } else {
          if (slug == 'good-popup-picker') {
            await _tapPopupButton(tester);
            expect(tester.takeException(), isNull);
          }
          // Two increases from Card, as a screen reader's swipes do.
          _increase(tester);
          await tester.pumpAndSettle();
          _increase(tester);
        }
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        expect(_paidBy(tester, slug), 'Voucher');
        handle.dispose();
      });
    }
  });

  group('what each control exposes (4.1.2)', () {
    // What no widget gives is pinned here, so that a test fails when
    // Flutter gives it: no node has the role of a select or a list, and a
    // DropdownButton's value is part of its name (FL-640); the open list
    // does not say which item is chosen (FL-641).
    for (final slug in _dropdowns) {
      testWidgets('$slug: a button whose name holds the value, and a menu '
          'that marks no item chosen', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final control = dataById(_id(slug, 'control'));
        // good-form-field's label and value are one name; bad-no-label's
        // is the value alone, and its label is a node of its own.
        expect(
          control.label,
          slug == 'good-form-field' ? 'Payment type\nCard' : 'Card',
        );
        expect(control.value, isEmpty);
        expect(control.flagsCollection.isButton, isTrue);
        expect(control.flagsCollection.isExpanded, Tristate.isFalse);
        expect(control.flagsCollection.isTextField, isFalse);
        expect(control.role, SemanticsRole.none);
        expect(
          semanticsNodes(tester).where((d) => d.label == 'Payment type'),
          slug == 'bad-no-label' ? hasLength(1) : isEmpty,
        );
        await tester.tap(byId(_id(slug, 'control')));
        await tester.pumpAndSettle();
        // The menu is a route: the screen under it leaves the tree.
        expect(byId(_id(slug, 'control')).hitTestable(), findsNothing);
        final menu = semanticsNodes(tester)
            .singleWhere((d) => d.role == SemanticsRole.menu);
        expect(menu.label, 'Popup menu');
        expect(
          _items(tester).map((d) => d.role),
          everyElement(SemanticsRole.menuItem),
        );
        _expectNoItemChosen(tester);
        // A choice changes the name, and the value field stays empty.
        await tester.tap(find.text('Transfer').last);
        await tester.pumpAndSettle();
        expect(_paidBy(tester, slug), 'Transfer');
        expect(
          dataById(_id(slug, 'control')).label,
          slug == 'good-form-field' ? 'Payment type\nTransfer' : 'Transfer',
        );
        expect(dataById(_id(slug, 'control')).value, isEmpty);
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('good-picker: one adjustable node named by its label, with '
        'the value and the next value', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-picker');
      final picker = _picker(tester)!;
      expect(picker.identifier, _id('good-picker', 'control'));
      expect(picker.label, 'Payment type');
      expect(picker.value, 'Card');
      expect(picker.increasedValue, 'Transfer');
      expect(picker.decreasedValue, isEmpty);
      expect(picker.hasAction(SemanticsAction.decrease), isFalse);
      // Not a select, a list, or a slider: no role, no button (FL-640).
      expect(picker.role, SemanticsRole.none);
      expect(picker.flagsCollection.isButton, isFalse);
      expect(picker.flagsCollection.isSlider, isFalse);
      tester.semantics.increase(nodeById(_id('good-picker', 'control')));
      await tester.pumpAndSettle();
      expect(_paidBy(tester, 'good-picker'), 'Transfer');
      final moved = _picker(tester)!;
      expect(moved.value, 'Transfer');
      expect(moved.increasedValue, 'Voucher');
      expect(moved.decreasedValue, 'Card');
      tester.semantics.decrease(nodeById(_id('good-picker', 'control')));
      await tester.pumpAndSettle();
      expect(_paidBy(tester, 'good-picker'), 'Card');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('good-picker: a drag moves the wheel', (tester) async {
      await _open(tester, 'good-picker');
      await tester.drag(find.text('Card'), const Offset(0, -32));
      await tester.pumpAndSettle();
      expect(_paidBy(tester, 'good-picker'), 'Transfer');
    });

    testWidgets('good-popup-picker: a button named by its label, with the '
        'value after it, that opens a named picker', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-popup-picker');
      final control = dataById(_id('good-popup-picker', 'control'));
      expect(control.label, 'Payment type\nCard');
      expect(control.value, isEmpty);
      expect(control.flagsCollection.isButton, isTrue);
      // No expanded state: nothing says that it opens a list (FL-640).
      expect(control.flagsCollection.isExpanded, Tristate.none);
      expect(_picker(tester), isNull);
      // The tap action, which TalkBack's double tap performs, opens it.
      expect(control.hasAction(SemanticsAction.tap), isTrue);
      tester.semantics.tap(nodeById(_id('good-popup-picker', 'control')));
      await tester.pumpAndSettle();
      expect(_picker(tester), isNotNull);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(_picker(tester), isNull);
      await _tapPopupButton(tester);
      final picker = _picker(tester)!;
      expect(picker.label, 'Payment type');
      expect(picker.value, 'Card');
      expect(picker.increasedValue, 'Transfer');
      _increase(tester);
      await tester.pumpAndSettle();
      expect(_paidBy(tester, 'good-popup-picker'), 'Transfer');
      expect(_picker(tester)!.value, 'Transfer');
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(_picker(tester), isNull);
      expect(
        dataById(_id('good-popup-picker', 'control')).label,
        'Payment type\nTransfer',
      );
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-select-only-menu: off the web, a read-only text field '
        'button with the label and the value; its items say nothing chosen '
        'and have no role', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-select-only-menu');
      final field = semanticsNodes(tester)
          .singleWhere((d) => d.label == 'Payment type');
      expect(field.value, 'Card');
      expect(field.flagsCollection.isButton, isTrue);
      expect(field.flagsCollection.isTextField, isTrue);
      expect(field.flagsCollection.isReadOnly, isTrue);
      expect(field.flagsCollection.isExpanded, Tristate.isFalse);
      expect(field.hasAction(SemanticsAction.expand), isTrue);
      expect(field.role, SemanticsRole.none);
      // On iOS the state is said in a hint as well (FL-260).
      expect(
        field.hint,
        defaultTargetPlatform == TargetPlatform.iOS ? 'Collapsed' : isEmpty,
      );
      await tester.tap(byId(_id('bad-select-only-menu', 'control')));
      await tester.pumpAndSettle();
      final open = semanticsNodes(tester)
          .singleWhere((d) => d.label == 'Payment type');
      expect(open.flagsCollection.isExpanded, Tristate.isTrue);
      expect(open.hasAction(SemanticsAction.collapse), isTrue);
      expect(
        _items(tester).map((d) => d.role),
        everyElement(SemanticsRole.none),
      );
      expect(
        semanticsNodes(tester).where((d) => d.role == SemanticsRole.menu),
        isEmpty,
      );
      _expectNoItemChosen(tester);
      handle.dispose();
    }, variant: _platforms);
  });

  group('the keyboard (2.1.1)', () {
    for (final slug in _dropdowns) {
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        testWidgets('$slug: ${key.keyLabel} opens the menu on the chosen '
            'item; Down and ${key.keyLabel} choose the next, and focus goes '
            'back to the control', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
            'back',
            'control',
          ]);
          await _key(tester, key);
          expect(_menuShown(tester), isTrue);
          expect(_stop(tester, slug), 'Card');
          await _key(tester, LogicalKeyboardKey.arrowDown);
          expect(_stop(tester, slug), 'Transfer');
          await _key(tester, key);
          expect(_menuShown(tester), isFalse);
          expect(_paidBy(tester, slug), 'Transfer');
          expect(_stop(tester, slug), 'control');
          // It opens on the chosen item, now Transfer.
          await _key(tester, key);
          expect(_stop(tester, slug), 'Transfer');
          handle.dispose();
        }, variant: _platforms);
      }

      testWidgets('$slug: Down and Up stop at the ends; Escape closes the '
          'menu with nothing chosen and focus on the control', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'control'));
        await _key(tester, LogicalKeyboardKey.enter);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 3), [
          'Transfer',
          'Voucher',
          'Voucher',
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 3), [
          'Transfer',
          'Card',
          'Card',
        ]);
        await _key(tester, LogicalKeyboardKey.escape);
        expect(_menuShown(tester), isFalse);
        expect(_paidBy(tester, slug), 'Card');
        expect(_stop(tester, slug), 'control');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Home, End and a typed letter do nothing in the '
          'menu (FL-782, FL-645)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'control'));
        await _key(tester, LogicalKeyboardKey.enter);
        for (final key in [
          LogicalKeyboardKey.end,
          LogicalKeyboardKey.keyV,
          LogicalKeyboardKey.keyT,
        ]) {
          await _key(tester, key);
          await tester.pump(const Duration(seconds: 1));
          expect(_stop(tester, slug), 'Card', reason: key.keyLabel);
        }
        // The keys reach the menu: Down moves, and Home then does not.
        await _key(tester, LogicalKeyboardKey.arrowDown);
        expect(_stop(tester, slug), 'Transfer');
        await _key(tester, LogicalKeyboardKey.home);
        await tester.pump(const Duration(seconds: 1));
        expect(_stop(tester, slug), 'Transfer');
        expect(_menuShown(tester), isTrue);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Tab stays in the open menu (FL-781)', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, _id(slug, 'control'));
        await _key(tester, LogicalKeyboardKey.enter);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
          'Transfer',
          'Voucher',
        ]);
        expect(_menuShown(tester), isTrue);
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('good-picker: Tab goes past the picker (FL-644)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-picker');
      // Back, then Pay: the picker is not a stop. The keys reach the
      // screen: Tab moves on each press.
      expect(await _keys(tester, 'good-picker', LogicalKeyboardKey.tab, 2), [
        'back',
        'next',
      ]);
      expect(
        _picker(tester)!.flagsCollection.isFocused,
        Tristate.none,
        reason: 'the picker cannot take focus',
      );
      expect(_picker(tester)!.hasAction(SemanticsAction.focus), isFalse);
      // Shift+Tab goes back past it too.
      await _key(tester, LogicalKeyboardKey.tab, shift: true);
      expect(_stop(tester, 'good-picker'), 'back');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('good-popup-picker: Enter opens the popup; Down does not '
        'move the picker in it, and Escape closes it (FL-644)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-popup-picker');
      await tabTo(tester, _id('good-popup-picker', 'control'));
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_picker(tester), isNotNull, reason: 'Enter opens the popup');
      for (final key in [
        LogicalKeyboardKey.arrowDown,
        LogicalKeyboardKey.tab,
        LogicalKeyboardKey.arrowDown,
      ]) {
        await _key(tester, key);
        await tester.pump(const Duration(seconds: 1));
        expect(_picker(tester)!.value, 'Card', reason: key.keyLabel);
      }
      expect(_paidBy(tester, 'good-popup-picker'), 'Card');
      // The keys reach the popup: Escape closes it.
      await _key(tester, LogicalKeyboardKey.escape);
      expect(_picker(tester), isNull);
      expect(_stop(tester, 'good-popup-picker'), 'control');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-select-only-menu: with requestFocusOnTap and no '
        'trailing icon, the first stop is the field, which has a node; Enter '
        'opens, Down moves the highlight, which the field\'s value says, and '
        'Enter chooses (not FL-643)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-select-only-menu');
      expect(
        await _keys(tester, 'bad-select-only-menu', LogicalKeyboardKey.tab, 2),
        ['back', 'field'],
      );
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_items(tester), hasLength(3));
      await _key(tester, LogicalKeyboardKey.arrowDown);
      // Focus stays on the field, whose value is the highlighted entry; the
      // items still say nothing chosen (FL-641).
      expect(_stop(tester, 'bad-select-only-menu'), 'field');
      expect(
        semanticsNodes(tester)
            .singleWhere((d) => d.label == 'Payment type')
            .value,
        'Transfer',
      );
      _expectNoItemChosen(tester);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_items(tester), isEmpty);
      expect(_paidBy(tester, 'bad-select-only-menu'), 'Transfer');
      handle.dispose();
    }, variant: _platforms);
  });

  // FL-643 belongs to a `DropdownMenu` with its default focus settings,
  // which no example uses: bad-select-only-menu sets requestFocusOnTap and
  // showTrailingIcon: false, which remove it. Shown here on the widget
  // alone, as the probe p14 measured it.
  group('limitations', () {
    Widget defaults() => MaterialApp(
      home: Scaffold(
        body: Column(
          children: [
            TextButton(onPressed: () {}, child: const Text('Before')),
            DropdownMenu<String>(
              label: const Text('Payment type'),
              initialSelection: 'Card',
              selectOnly: true,
              dropdownMenuEntries: [
                for (final type in paymentTypes)
                  DropdownMenuEntry(value: type, label: type),
              ],
            ),
          ],
        ),
      ),
    );

    String? focusedLabel(WidgetTester tester) {
      final focused = semanticsNodes(tester)
          .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
          .toList();
      return focused.isEmpty ? null : focused.single.label;
    }

    testWidgets('FL-643: with its defaults, a selectOnly DropdownMenu\'s '
        'first stop is the trailing icon, which has no node, and Down moves '
        'a highlight while focus stays there', (tester) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(defaults());
      await _key(tester, LogicalKeyboardKey.tab);
      expect(focusedLabel(tester), 'Before');
      await _key(tester, LogicalKeyboardKey.tab);
      expect(focusedLabel(tester), isNull);
      final icon = FocusManager.instance.primaryFocus!.context!;
      expect(icon.findAncestorWidgetOfExactType<IconButton>(), isNotNull);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(find.text('Voucher'), findsWidgets);
      await _key(tester, LogicalKeyboardKey.arrowDown);
      expect(focusedLabel(tester), isNull);
      expect(
        FocusManager.instance.primaryFocus!.context!
            .findAncestorWidgetOfExactType<IconButton>(),
        isNotNull,
      );
      handle.dispose();
    }, variant: _platforms);
  });

  group('Back and the escape gesture (popRoute)', () {
    for (final slug in _dropdowns) {
      testWidgets('$slug: popRoute closes the menu and the screen stays', (
        tester,
      ) async {
        await _open(tester, slug);
        await tester.tap(byId(_id(slug, 'control')));
        await tester.pumpAndSettle();
        expect(find.text('Voucher'), findsOneWidget);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(find.text('Voucher'), findsNothing);
        expect(byId(_id(slug, 'status')), findsOneWidget);
        expect(_paidBy(tester, slug), 'Card');
      });
    }

    testWidgets('bad-select-only-menu: popRoute leaves the screen with the '
        'menu open (FL-481)', (tester) async {
      await _open(tester, 'bad-select-only-menu');
      await tester.tap(byId(_id('bad-select-only-menu', 'control')));
      await tester.pumpAndSettle();
      expect(find.text('Voucher').hitTestable(), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(byId(_id('bad-select-only-menu', 'status')), findsNothing);
    });
  });
}

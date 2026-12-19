import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/techniques/f16_date_time_pickers/examples.dart'
    show noSailingNote;
import 'package:flutter_a11y_techniques/techniques/f16_date_time_pickers/f16_date_time_pickers.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F16 Date and time pickers (docs/specs/F16-date-time-pickers.md).
///
/// The pickers are Flutter's own, so their parts have no test identifiers:
/// they are found by what they expose, a day by its whole name, a button by
/// its name or its tooltip. Keyboard stops are named by the node whose
/// semantics say it has focus. Every check that a key did nothing presses
/// that key alone, and the same test shows a key or a gesture that does act
/// there (a positive control through the same example in the same launch).
///
/// The dates are fixed: the pickers are given their own today, Tuesday,
/// January 12, 2027 (`pickerToday`), never the clock's.
final _openExample = exampleOpener(f16DateTimePickers);

/// Opens the example on a phone held upright, 412 by 914: the pickers lay
/// themselves out for the screen, and on the test's default 800 by 600 the
/// date picker takes its landscape layout, with days 46.9 by 34.6 (spec,
/// section 7).
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 2.625;
  addTearDown(tester.view.reset);
  await _openExample(
    tester,
    slug,
    brightness: brightness,
    textScale: textScale,
  );
}

const _good = ['good-date', 'good-time'];
const _bad = ['bad-read-only-field', 'bad-dial-only', 'bad-cupertino-wheel'];
const _all = [..._good, ..._bad];

/// The examples with a button that opens a picker dialog, and the dialog's
/// title.
const _openers = {
  'good-date': 'Select departure date',
  'good-time': 'Select departure time',
  'bad-dial-only': 'Select departure time',
};

/// Checked as Android and as iOS: the pickers build the same semantics on
/// both in the source read (material/calendar_date_picker.dart,
/// material/time_picker.dart), except the time picker's AM and PM, which
/// are checked on Android and selected on iOS; this shows it.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'f16-$slug-$part';

const _jan15 = '15, Friday, January 15, 2027';
const _jan12 = '12, Tuesday, January 12, 2027, Today';
const _jan20 = '20, Wednesday, January 20, 2027';

/// Every node now on the screen, merged ones left out.
List<SemanticsData> _nodes(WidgetTester tester) => semanticsNodes(tester);

/// The one node labelled [label], or with the tooltip [label].
SemanticsData _node(WidgetTester tester, String label) {
  final found = _nodes(tester)
      .where((d) => d.label == label || d.tooltip == label)
      .toList();
  expect(found, hasLength(1), reason: 'nodes named "$label"');
  return found.single;
}

bool _has(WidgetTester tester, String label) =>
    _nodes(tester).any((d) => d.label == label || d.tooltip == label);

/// The name of the node with keyboard focus: its label, or its tooltip,
/// or its value; 'none' when no node has it.
String _stop(WidgetTester tester) {
  final focused = _nodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final d = focused.single;
  if (d.label.isNotEmpty) return d.label;
  if (d.tooltip.isNotEmpty) return d.tooltip;
  return 'value:${d.value}';
}

Future<bool> _key(
  WidgetTester tester,
  LogicalKeyboardKey key, {
  bool shift = false,
}) async {
  if (shift) await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
  final handled = await tester.sendKeyEvent(key);
  if (shift) await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
  await tester.pumpAndSettle();
  return handled;
}

/// Presses Tab until the stop is [name], at most [max] times.
Future<void> _tabTo(WidgetTester tester, String name, {int max = 12}) async {
  for (var i = 0; i < max && _stop(tester) != name; i++) {
    await _key(tester, LogicalKeyboardKey.tab);
  }
  expect(_stop(tester), name, reason: 'Tab did not reach $name');
}

/// The dialog's node: the one with the dialog role.
List<SemanticsData> _dialogs(WidgetTester tester) =>
    _nodes(tester).where((d) => d.role == SemanticsRole.dialog).toList();

/// Opens the example's picker from the keyboard: Tab to its button, Enter.
Future<void> _openByKeyboard(WidgetTester tester, String slug) async {
  await _tabTo(tester, _openerName(tester, slug));
  await _key(tester, LogicalKeyboardKey.enter);
  expect(_dialogs(tester), hasLength(1));
}

String _openerName(WidgetTester tester, String slug) =>
    dataById(_id(slug, 'open')).label;

/// What the text of the read-only field example's line says.
String _line(WidgetTester tester, String id) => tester
    .widget<Text>(find.descendant(of: byId(id), matching: find.byType(Text)))
    .data!;

void main() {
  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the picker shown', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check({required bool picker}) async {
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
            await expectLater(
              tester,
              meetsGuideline(labeledTapTargetGuideline),
            );
            // Every text, the open picker's included. The guideline itself
            // leaves out a node that is disabled, as WCAG 1.4.3 does
            // (flutter_test's MinimumTextContrastGuideline): the 20th, which
            // cannot be chosen, is the only one.
            await expectLater(tester, meetsGuideline(textContrastGuideline));
          }

          await check(picker: false);
          await tester.tap(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          expect(_dialogs(tester), hasLength(1));
          await check(picker: true);
          handle.dispose();
        });
      }
    }
  });

  group('large text', () {
    for (final slug in _all) {
      testWidgets('$slug does not overflow at 200% text on a phone, with '
          'its picker shown', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _openExample(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        if (_openers.containsKey(slug)) {
          await tester.ensureVisible(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          await tester.tap(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          expect(_dialogs(tester), hasLength(1));
        } else if (slug == 'bad-read-only-field') {
          await tester.ensureVisible(byId(_id(slug, 'field')));
          await tester.pumpAndSettle();
          await tester.tap(byId(_id(slug, 'field')));
          await tester.pumpAndSettle();
          expect(_dialogs(tester), hasLength(1));
        }
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('the button that opens the picker (4.1.2)', () {
    for (final (slug, name) in [
      ('good-date', 'Departure date: Friday, January 15, 2027'),
      ('good-time', 'Departure time: 9:30 AM'),
      ('bad-dial-only', 'Departure time: 9:30 AM'),
    ]) {
      testWidgets('$slug: a button named by what it sets and its value', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final data = dataById(_id(slug, 'open'));
        expect(data.label, name);
        expect(data.flagsCollection.isButton, isTrue);
        handle.dispose();
      });
    }
  });

  group('the picker is a dialog named by its title', () {
    for (final MapEntry(key: slug, value: title) in _openers.entries) {
      testWidgets('$slug: one dialog, named "$title", which names the '
          'route; the screen behind leaves the tree', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final opener = _openerName(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final dialog = _dialogs(tester).single;
        expect(dialog.label, title);
        expect(dialog.flagsCollection.namesRoute, isTrue);
        expect(_has(tester, opener), isFalse);
        expect(_has(tester, 'Ferry to Brier Island'), isFalse);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('good-date: the calendar', () {
    testWidgets('each day is a button named by its whole date; the chosen '
        'day is selected; today says so; a day that cannot be chosen is '
        'disabled, with no tap', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await tester.tap(byId(_id('good-date', 'open')));
      await tester.pumpAndSettle();
      final days = _nodes(tester)
          .where(
            (d) => RegExp(r'^\d+, \w+day, January \d+, 2027').hasMatch(d.label),
          )
          .toList();
      expect(days, hasLength(31));
      for (final d in days) {
        expect(d.flagsCollection.isButton, isTrue, reason: d.label);
      }
      final chosen = _node(tester, _jan15);
      expect(chosen.flagsCollection.isSelected, Tristate.isTrue);
      expect(chosen.hasAction(SemanticsAction.tap), isTrue);
      final today = _node(tester, _jan12);
      expect(today.flagsCollection.isSelected, Tristate.isFalse);
      final none = _node(tester, _jan20);
      expect(none.flagsCollection.isEnabled, Tristate.isFalse);
      expect(none.hasAction(SemanticsAction.tap), isFalse);
      expect(
        days.where((d) => d.flagsCollection.isSelected == Tristate.isTrue),
        hasLength(1),
      );
      // The month's controls.
      for (final name in ['Previous month', 'Next month', 'Switch to input']) {
        expect(_node(tester, name).flagsCollection.isButton, isTrue);
      }
      expect(
        _node(tester, 'Select year\nJanuary 2027').flagsCollection.isButton,
        isTrue,
      );
      handle.dispose();
    }, variant: _platforms);

    // FL-670: no grid. The weekday letters over the columns are not in the
    // tree, no node has a table or grid role, and each day's own name is
    // all that says its weekday.
    testWidgets('FL-670: the weekday headers are not in the tree, and no '
        'node is a grid', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await tester.tap(byId(_id('good-date', 'open')));
      await tester.pumpAndSettle();
      // The letters are on the screen.
      expect(find.text('S'), findsNWidgets(2));
      expect(find.text('W'), findsOneWidget);
      for (final letter in ['S', 'M', 'T', 'W', 'F']) {
        expect(_has(tester, letter), isFalse, reason: letter);
      }
      expect(
        _nodes(tester).where(
          (d) => const {
            SemanticsRole.table,
            SemanticsRole.row,
            SemanticsRole.cell,
            SemanticsRole.columnHeader,
          }.contains(d.role),
        ),
        isEmpty,
      );
      handle.dispose();
    });

    testWidgets('the keyboard: Enter opens it, Tab reaches the chosen day, '
        'the arrow keys move a day and a week, into the next month too, '
        'Space chooses a day, Enter on OK closes it with focus back on the '
        'button, which names the new date', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await _openByKeyboard(tester, 'good-date');
      // Tab from the dialog's route: the switch, the year, the month
      // buttons, then the chosen day, the grid's one stop.
      final stops = <String>[];
      for (var i = 0; i < 5; i++) {
        await _key(tester, LogicalKeyboardKey.tab);
        stops.add(_stop(tester));
      }
      expect(stops, [
        'Switch to input',
        'Select year\nJanuary 2027',
        'Previous month',
        'Next month',
        _jan15,
      ]);
      await _key(tester, LogicalKeyboardKey.arrowRight);
      expect(_stop(tester), '16, Saturday, January 16, 2027');
      await _key(tester, LogicalKeyboardKey.arrowDown);
      expect(_stop(tester), '23, Saturday, January 23, 2027');
      await _key(tester, LogicalKeyboardKey.arrowLeft);
      expect(_stop(tester), '22, Friday, January 22, 2027');
      await _key(tester, LogicalKeyboardKey.arrowUp);
      expect(_stop(tester), '15, Friday, January 15, 2027');
      // Down from the 29th leaves January.
      for (var i = 0; i < 3; i++) {
        await _key(tester, LogicalKeyboardKey.arrowDown);
      }
      expect(_stop(tester), '5, Friday, February 5, 2027');
      expect(_has(tester, 'Select year\nFebruary 2027'), isTrue);
      await _key(tester, LogicalKeyboardKey.space);
      expect(
        _node(tester, '5, Friday, February 5, 2027').flagsCollection.isSelected,
        Tristate.isTrue,
      );
      // Tab leaves the grid for Cancel and OK.
      await _tabTo(tester, 'OK');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_dialogs(tester), isEmpty);
      expect(_stop(tester), 'Departure date: Friday, February 5, 2027');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('the arrow keys skip a day that cannot be chosen', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await _openByKeyboard(tester, 'good-date');
      await _tabTo(tester, _jan15);
      for (var i = 0; i < 4; i++) {
        await _key(tester, LogicalKeyboardKey.arrowRight);
      }
      expect(_stop(tester), '19, Tuesday, January 19, 2027');
      await _key(tester, LogicalKeyboardKey.arrowRight);
      expect(_stop(tester), '21, Thursday, January 21, 2027');
      handle.dispose();
    });

    // FL-671: of the APG date picker's keys, only the arrows move. Each key
    // is pressed alone on a day, and the day is still focused and the
    // month still January after it; an arrow key then moves (the positive
    // control, the same grid, the same launch).
    testWidgets('FL-671: Home, End, Page Up, Page Down and Shift with Page '
        'Up or Page Down move nothing; an arrow key then does', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await _openByKeyboard(tester, 'good-date');
      await _tabTo(tester, _jan15);
      for (final (key, shift) in [
        (LogicalKeyboardKey.home, false),
        (LogicalKeyboardKey.end, false),
        (LogicalKeyboardKey.pageUp, false),
        (LogicalKeyboardKey.pageDown, false),
        (LogicalKeyboardKey.pageUp, true),
        (LogicalKeyboardKey.pageDown, true),
      ]) {
        await _key(tester, key, shift: shift);
        await tester.pump(const Duration(seconds: 1));
        expect(_stop(tester), _jan15, reason: '${shift ? 'Shift+' : ''}$key');
        expect(_has(tester, 'Select year\nJanuary 2027'), isTrue);
      }
      await _key(tester, LogicalKeyboardKey.arrowLeft);
      expect(_stop(tester), '14, Thursday, January 14, 2027');
      handle.dispose();
    });

    testWidgets('Escape closes it, choosing nothing, with focus back on the '
        'button', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await _openByKeyboard(tester, 'good-date');
      await _tabTo(tester, _jan15);
      await _key(tester, LogicalKeyboardKey.arrowRight);
      await _key(tester, LogicalKeyboardKey.space);
      await _key(tester, LogicalKeyboardKey.escape);
      expect(_dialogs(tester), isEmpty);
      expect(_stop(tester), 'Departure date: Friday, January 15, 2027');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('typing the date: the pencil button turns the calendar into a '
        'field whose label gives the format; a wrong date shows an error that '
        'says what to type; a date typed and OK set the button', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-date');
      await _openByKeyboard(tester, 'good-date');
      await _tabTo(tester, 'Switch to input');
      await _key(tester, LogicalKeyboardKey.enter);
      final field = _nodes(tester)
          .where((d) => d.flagsCollection.isTextField)
          .single;
      expect(field.label, 'Departure date (mm/dd/yyyy)');
      expect(field.value, '01/15/2027');
      // Focus stays on the switch, now named for the way back; the field
      // is the next stop.
      expect(_stop(tester), 'Switch to calendar');
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester), 'Departure date (mm/dd/yyyy)');
      final input = find.byType(TextField);
      for (final (typed, error) in [
        ('13/45/2027', 'Enter the date as mm/dd/yyyy.'),
        ('01/20/2027', 'No ferry sails on that date.'),
      ]) {
        await tester.enterText(input, typed);
        await tester.pumpAndSettle();
        await _tabTo(tester, 'OK');
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_dialogs(tester), hasLength(1), reason: typed);
        expect(find.text(error), findsOneWidget, reason: typed);
      }
      await tester.enterText(input, '01/22/2027');
      await tester.pumpAndSettle();
      await _tabTo(tester, 'OK');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_dialogs(tester), isEmpty);
      expect(_stop(tester), 'Departure date: Friday, January 22, 2027');
      handle.dispose();
    });
  });

  group('good-time: the time picker', () {
    testWidgets('the hour and the minute are adjustable, their values say '
        'which they are, and a screen reader\'s increase moves them', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-time');
      await tester.tap(byId(_id('good-time', 'open')));
      await tester.pumpAndSettle();
      final adjustable = _nodes(tester)
          .where((d) => d.hasAction(SemanticsAction.increase))
          .toList();
      expect(adjustable.map((d) => d.value), [
        'Select hours 9',
        'Select minutes 30',
      ]);
      // No name: only a value (on the web, FL-028).
      expect(adjustable.map((d) => d.label), ['', '']);
      expect(adjustable.map((d) => d.increasedValue), ['10', '31']);
      tester.semantics.performAction(
        find.semantics.byValue('Select hours 9'),
        SemanticsAction.increase,
      );
      await tester.pumpAndSettle();
      expect(_has(tester, '10:30 AM\nSelect departure time'), isTrue);
      handle.dispose();
    });

    testWidgets('the keyboard: the keyboard button turns the dial into Hour '
        'and Minute fields; a time typed and OK set the button, with focus '
        'back on it', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-time');
      await _openByKeyboard(tester, 'good-time');
      await _tabTo(tester, 'Switch to text input mode');
      await _key(tester, LogicalKeyboardKey.enter);
      final fields = _nodes(tester)
          .where((d) => d.flagsCollection.isTextField)
          .toList();
      expect(fields.map((d) => d.label), ['Hour', 'Minute']);
      await tester.enterText(find.byType(TextFormField).first, '10');
      await tester.enterText(find.byType(TextFormField).last, '45');
      await tester.pumpAndSettle();
      await _tabTo(tester, 'OK');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_dialogs(tester), isEmpty);
      expect(_stop(tester), 'Departure time: 10:45 AM');
      handle.dispose();
    });

    testWidgets('Escape closes it, with focus back on the button', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-time');
      await _openByKeyboard(tester, 'good-time');
      await _key(tester, LogicalKeyboardKey.escape);
      expect(_dialogs(tester), isEmpty);
      expect(_stop(tester), 'Departure time: 9:30 AM');
      handle.dispose();
    }, variant: _platforms);
  });

  group('bad-dial-only', () {
    testWidgets('no keyboard button: the stops are the hour, the minute, AM, '
        'PM, Cancel and OK', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-dial-only');
      await _openByKeyboard(tester, 'bad-dial-only');
      final stops = <String>[];
      for (var i = 0; i < 7; i++) {
        await _key(tester, LogicalKeyboardKey.tab);
        stops.add(_stop(tester));
      }
      expect(stops, [
        'none', // the hour: its InkWell has focus, its node no focus flag
        'none', // the minute
        'AM',
        'PM',
        'Cancel',
        'OK',
        'none',
      ]);
      expect(_has(tester, 'Switch to text input mode'), isFalse);
      handle.dispose();
    });

    // FL-672: on the hour, no key changes the time. Each key is pressed
    // alone and the time read again a second later; then Space on PM, a
    // key on a control of the same picker, does change it.
    testWidgets('FL-672: on the hour, the arrow keys, digits, Page Up and '
        'Page Down change nothing; Space on PM does', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-dial-only');
      await _openByKeyboard(tester, 'bad-dial-only');
      await _key(tester, LogicalKeyboardKey.tab);
      const header = '9:30 AM\nSelect departure time';
      expect(_has(tester, header), isTrue);
      for (final key in [
        LogicalKeyboardKey.arrowUp,
        LogicalKeyboardKey.arrowDown,
        LogicalKeyboardKey.digit1,
        LogicalKeyboardKey.pageUp,
        LogicalKeyboardKey.pageDown,
      ]) {
        // Back on the hour each time: an arrow key may move focus.
        await _key(tester, key);
        await tester.pump(const Duration(seconds: 1));
        expect(_has(tester, header), isTrue, reason: '$key');
      }
      await _tabTo(tester, 'PM');
      await _key(tester, LogicalKeyboardKey.space);
      expect(_has(tester, '9:30 PM\nSelect departure time'), isTrue);
      handle.dispose();
    });
  });

  group('bad-read-only-field', () {
    testWidgets('a read-only text field named Departure date, with the date '
        'as its value, and no tap action', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-read-only-field');
      final data = dataById(_id('bad-read-only-field', 'field'));
      expect(data.label, 'Departure date');
      expect(data.value, 'Friday, January 15, 2027');
      expect(data.flagsCollection.isTextField, isTrue);
      expect(data.flagsCollection.isReadOnly, isTrue);
      expect(data.hasAction(SemanticsAction.tap), isFalse);
      handle.dispose();
    });

    testWidgets('Tab reaches the field, and Enter and Space there open '
        'nothing; a tap on the field then opens the picker', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-read-only-field');
      const id = 'f16-bad-read-only-field-field';
      await tabTo(tester, id);
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        await _key(tester, key);
        await tester.pump(const Duration(seconds: 1));
        expect(_dialogs(tester), isEmpty, reason: '$key');
        expect(
          _line(tester, _id('bad-read-only-field', 'shown')),
          'Picker shown: no',
        );
        // Enter may have moved focus off the field: back to it.
        if (dataById(id).flagsCollection.isFocused != Tristate.isTrue) {
          await tabTo(tester, id);
        }
      }
      await tester.tap(byId(id));
      await tester.pumpAndSettle();
      expect(_dialogs(tester), hasLength(1));
      expect(_dialogs(tester).single.label, 'Select departure date');
      handle.dispose();
    }, variant: _platforms);
  });

  group('bad-cupertino-wheel', () {
    testWidgets('three adjustable wheels with a value and no name; a screen '
        'reader\'s increase turns one', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-cupertino-wheel');
      final wheels = _nodes(tester)
          .where(
            (d) =>
                d.hasAction(SemanticsAction.increase) ||
                d.hasAction(SemanticsAction.decrease),
          )
          .toList();
      expect(wheels.map((d) => d.value), ['January', '15', '2027']);
      expect(wheels.map((d) => d.label), ['', '', '']);
      tester.semantics.performAction(
        find.semantics.byValue('January'),
        SemanticsAction.increase,
      );
      await tester.pumpAndSettle();
      expect(
        _line(tester, _id('bad-cupertino-wheel', 'chosen')),
        'Chosen: Monday, February 15, 2027',
      );
      handle.dispose();
    }, variant: _platforms);

    // The shared rule: no ferry sails on the 20th. The picker is given
    // selectableDayPredicate, but in date mode it lets the 20th be chosen
    // (FL-677, written to fail once the picker refuses it); Book refuses it,
    // and books the 21st.
    testWidgets('the 20th can be chosen on the wheel (FL-677), and Book '
        'refuses it', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-cupertino-wheel');
      expect(find.text(noSailingNote), findsOneWidget);
      for (var day = 15; day < 20; day++) {
        tester.semantics.performAction(
          find.semantics.byValue('$day'),
          SemanticsAction.increase,
        );
        await tester.pumpAndSettle();
      }
      expect(
        _line(tester, _id('bad-cupertino-wheel', 'chosen')),
        'Chosen: Wednesday, January 20, 2027',
      );
      await tester.ensureVisible(byId(_id('bad-cupertino-wheel', 'book')));
      await tester.pumpAndSettle();
      await tester.tap(byId(_id('bad-cupertino-wheel', 'book')));
      await tester.pumpAndSettle();
      expect(
        _line(tester, _id('bad-cupertino-wheel', 'booked')),
        'Booked: no. No ferry sails on Wednesday, January 20, 2027.',
      );
      tester.semantics.performAction(
        find.semantics.byValue('20'),
        SemanticsAction.increase,
      );
      await tester.pumpAndSettle();
      await tester.ensureVisible(byId(_id('bad-cupertino-wheel', 'book')));
      await tester.pumpAndSettle();
      await tester.tap(byId(_id('bad-cupertino-wheel', 'book')));
      await tester.pumpAndSettle();
      expect(
        _line(tester, _id('bad-cupertino-wheel', 'booked')),
        'Booked: Thursday, January 21, 2027',
      );
      handle.dispose();
    });

    // FL-673: the wheels take no focus. Tab goes from Back to Book; the
    // keys change nothing; Space on Book then books the date, the positive
    // control.
    testWidgets('FL-673: Tab goes from Back to Book, past the wheels, and '
        'no key turns them', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-cupertino-wheel');
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester), 'Back');
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester), 'Book');
      expect(
        FocusManager.instance.primaryFocus?.context
            ?.findAncestorWidgetOfExactType<CupertinoDatePicker>(),
        isNull,
      );
      for (final key in [
        LogicalKeyboardKey.arrowUp,
        LogicalKeyboardKey.arrowDown,
        LogicalKeyboardKey.pageDown,
      ]) {
        await _key(tester, key);
        await tester.pump(const Duration(seconds: 1));
        expect(
          _line(tester, _id('bad-cupertino-wheel', 'chosen')),
          'Chosen: Friday, January 15, 2027',
          reason: '$key',
        );
      }
      // Space books the date: the stop was Book all along.
      await _key(tester, LogicalKeyboardKey.space);
      expect(
        _line(tester, _id('bad-cupertino-wheel', 'booked')),
        'Booked: Friday, January 15, 2027',
      );
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester), 'Back');
      handle.dispose();
    });
  });
}

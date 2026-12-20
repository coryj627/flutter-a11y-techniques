import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/f17_segmented_control/f17_segmented_control.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for F17 Segmented control (docs/specs/F17-segmented-control.md).
///
/// A segment of a `SegmentedButton` is found by the identifier inside its
/// label or icon, which joins the segment's own node (the segment is a
/// `MergeSemantics`). The segments of `CupertinoSlidingSegmentedControl`
/// and `ToggleButtons` have no `MergeSemantics` of their own, so an
/// identifier inside would split the name from the segment (FL-007); they
/// are found by their names.
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus.
///
/// The widget tests run as Android and as iOS. What the web makes of the
/// same tree (the roles, `aria-current`, the arrow keys, which scroll there)
/// is in web_tests/f17_segmented_control.spec.js.
final _open = exampleOpener(f17SegmentedControl);

const _good = ['good-material', 'good-multi', 'good-cupertino'];
const _bad = ['bad-icons-unnamed', 'bad-group-unnamed', 'bad-toggle-buttons'];
const _all = [..._good, ..._bad];

/// The examples whose control is a `SegmentedButton` of the views, one at a
/// time, and of the styles, several at once.
const _viewButtons = ['good-material', 'bad-group-unnamed'];
const _styleButtons = ['good-multi', 'bad-icons-unnamed'];

const _views = [
  ('day', 'Day'),
  ('week', 'Week'),
  ('month', 'Month'),
  ('year', 'Year'),
];
const _styles = [
  ('bold', 'Bold'),
  ('italic', 'Italic'),
  ('underline', 'Underline'),
];

/// The options of each example, in order.
List<(String, String)> _options(String slug) => switch (slug) {
  'good-multi' || 'bad-icons-unnamed' => _styles,
  'bad-toggle-buttons' => _views.sublist(0, 3),
  _ => _views,
};

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'f17-$slug-$part';

/// The node of the segment [value] of [slug], whichever way it is found.
SemanticsNode _segmentNode(WidgetTester tester, String slug, String value) {
  if (_viewButtons.contains(slug) || _styleButtons.contains(slug)) {
    return nodeById(_id(slug, value)).evaluate().single;
  }
  final name = _options(slug).firstWhere((o) => o.$1 == value).$2;
  final found = find.semantics
      .byPredicate(
        (n) =>
            !n.isMergedIntoParent &&
            n.getSemanticsData().label == name &&
            n.getSemanticsData().flagsCollection.isButton,
      )
      .evaluate()
      .toList();
  expect(found, hasLength(1), reason: '$slug: the segment $name');
  return found.single;
}

SemanticsData _segment(WidgetTester tester, String slug, String value) =>
    _segmentNode(tester, slug, value).getSemanticsData();

/// The line that says what is chosen: "Chosen: Week".
String _chosen(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'chosen')),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// Where keyboard focus is: 'back', a segment's value, or 'none'.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back' && node.label != 'Bold') return 'back';
  for (final (value, name) in _options(slug)) {
    if (node.identifier == _id(slug, value)) return value;
    if (node.identifier.isEmpty && node.label == name) return value;
  }
  return 'other: ${node.identifier} ${node.label} ${node.tooltip}';
}

/// Presses [key] [n] times and names the stop after each.
Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key, [
  int n = 1,
]) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await tester.sendKeyEvent(key);
    await tester.pumpAndSettle();
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// What a pointer taps for the segment [value]: its identifier's widget
/// in a `SegmentedButton`, its text elsewhere.
Finder _tappable(String slug, String value) =>
    _viewButtons.contains(slug) || _styleButtons.contains(slug)
    ? byId(_id(slug, value))
    : find.text(_options(slug).firstWhere((o) => o.$1 == value).$2);

/// Performs the screen reader's tap on the segment [value].
Future<void> _semanticsTap(
  WidgetTester tester,
  String slug,
  String value,
) async {
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    _segmentNode(tester, slug, value).id,
    SemanticsAction.tap,
  );
  await tester.pumpAndSettle();
}

/// The identifiers and the button labels of the nodes inside [node], in
/// order, those merged into another left out.
List<String> _inside(SemanticsNode node) {
  final found = <String>[];
  void visit(SemanticsNode n) {
    if (n.isMergedIntoParent) return;
    final d = n.getSemanticsData();
    if (d.role == SemanticsRole.radioGroup) found.add('radio group');
    if (d.flagsCollection.isButton) {
      found.add(d.identifier.isNotEmpty ? d.identifier : d.label);
    }
    n.visitChildren((c) {
      visit(c);
      return true;
    });
  }

  node.visitChildren((c) {
    visit(c);
    return true;
  });
  return found;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(f17SegmentedControl.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in f17SegmentedControl.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect([
      for (final e in f17SegmentedControl.examples)
        if (e.isCustomSolution) e.slug,
    ], isEmpty);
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
          // good-material and good-cupertino have a disabled segment, Year,
          // whose text is dimmed on purpose (FL-009); good-multi has none.
          if (slug == 'good-multi') {
            await expectLater(tester, meetsGuideline(textContrastGuideline));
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
        final handle = tester.ensureSemantics();
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        final last = slug == 'good-multi' ? 'underline' : 'month';
        await _semanticsTap(tester, slug, last);
        expect(
          _chosen(tester, slug),
          contains(slug == 'good-multi' ? 'Underline' : 'Month'),
        );
        expect(tester.takeException(), isNull);
        handle.dispose();
      });
    }
  });

  group('every example: a tap and the screen reader\'s tap choose', () {
    for (final slug in _all) {
      final multi = _styleButtons.contains(slug);
      testWidgets('$slug: a tap on each segment chooses it', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          _chosen(tester, slug),
          multi ? 'Chosen: Italic' : 'Chosen: Week',
        );
        for (final value in multi ? ['bold', 'italic'] : ['day', 'month']) {
          await tester.tap(_tappable(slug, value));
          await tester.pumpAndSettle();
        }
        expect(_chosen(tester, slug), multi ? 'Chosen: Bold' : 'Chosen: Month');
        handle.dispose();
      });

      testWidgets('$slug: the screen reader\'s tap chooses a segment', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        if (multi) {
          await _semanticsTap(tester, slug, 'bold');
          expect(_chosen(tester, slug), 'Chosen: Bold, Italic');
          await _semanticsTap(tester, slug, 'italic');
          expect(_chosen(tester, slug), 'Chosen: Bold');
        } else {
          await _semanticsTap(tester, slug, 'day');
          expect(_chosen(tester, slug), 'Chosen: Day');
          // A second tap on the chosen one changes nothing: one is always
          // chosen.
          await _semanticsTap(tester, slug, 'day');
          expect(_chosen(tester, slug), 'Chosen: Day');
        }
        handle.dispose();
      });
    }
  });

  group('the group and its name', () {
    // The label and the control in Semantics(container: true): the label's
    // text names the container, whose children are the segments. In
    // good-cupertino the control's own radio group sits between them, with
    // no name (FL-046): it has no label parameter, and the control builds it
    // inside, where no text of the app can be put.
    for (final slug in [..._good, 'bad-icons-unnamed', 'bad-toggle-buttons']) {
      final label = _styleButtons.contains(slug)
          ? 'Text style'
          : 'Calendar view';
      testWidgets('$slug: the group is one node named "$label", holding the '
          'segments', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final group = nodeById(_id(slug, 'group')).evaluate().single;
        final data = group.getSemanticsData();
        expect(data.label, label);
        expect(data.role, SemanticsRole.none);
        expect(data.flagsCollection.isButton, isFalse);
        final segments = [
          for (final (value, name) in _options(slug))
            _viewButtons.contains(slug) || _styleButtons.contains(slug)
                ? _id(slug, value)
                : name,
        ];
        expect(_inside(group), [
          if (slug == 'good-cupertino') 'radio group',
          ...segments,
        ]);
        if (slug == 'good-cupertino') {
          final radioGroups = semanticsNodes(tester)
              .where((d) => d.role == SemanticsRole.radioGroup)
              .toList();
          expect(radioGroups, hasLength(1));
          expect(radioGroups.single.label, isEmpty);
        }
        // Only one node bears the label: the text is not a node of its own.
        expect(
          semanticsNodes(tester).where((d) => d.label == label),
          hasLength(1),
        );
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect of bad-group-unnamed: the label is a text node of its own,
    // and no node holds the segments but the screen's. Written to fail when
    // a node named "Calendar view" holds them.
    testWidgets('bad-group-unnamed: "Calendar view" is a text of its own, and '
        'nothing names the segments', (tester) async {
      const slug = 'bad-group-unnamed';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      final labels = find.semantics
          .byPredicate(
            (n) =>
                !n.isMergedIntoParent &&
                n.getSemanticsData().label == 'Calendar view',
          )
          .evaluate()
          .toList();
      expect(labels, hasLength(1));
      expect(_inside(labels.single), isEmpty);
      final day = _segmentNode(tester, slug, 'day');
      // The segment's parent holds the label as a sibling, and is unnamed.
      final parent = day.parent!;
      expect(parent.getSemanticsData().label, isEmpty);
      expect(labels.single.parent, parent);
      handle.dispose();
    }, variant: _platforms);
  });

  group('each segment: its name, role and state (4.1.2)', () {
    for (final slug in [..._viewButtons, 'good-cupertino']) {
      // One view at a time. Each segment is a button that is selected or
      // not, in a mutually exclusive group, with no checked state: never a
      // radio button (FL-680). Written to fail when a segment gets a checked
      // state.
      testWidgets('$slug: each segment is a named button, selected or not, '
          'in an exclusive group, with no checked state', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (value, name) in _views) {
          final d = _segment(tester, slug, value);
          expect(d.label, name, reason: value);
          expect(d.flagsCollection.isButton, isTrue, reason: value);
          expect(d.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
          expect(
            d.flagsCollection.isSelected,
            value == 'week' ? Tristate.isTrue : Tristate.isFalse,
            reason: value,
          );
          expect(d.flagsCollection.isChecked, CheckedState.none, reason: value);
          expect(d.flagsCollection.isToggled, Tristate.none, reason: value);
        }
        await _semanticsTap(tester, slug, 'day');
        expect(
          _segment(tester, slug, 'day').flagsCollection.isSelected,
          Tristate.isTrue,
        );
        expect(
          _segment(tester, slug, 'week').flagsCollection.isSelected,
          Tristate.isFalse,
        );
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in _styleButtons) {
      // Several at once: a button that is selected or not, in no exclusive
      // group (FL-201: nothing is said for it while it is off). Written to
      // fail when a segment gets a checked or toggled state.
      testWidgets('$slug: each segment is a button, selected or not, in no '
          'exclusive group', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (value, _) in _styles) {
          final d = _segment(tester, slug, value);
          expect(d.flagsCollection.isButton, isTrue, reason: value);
          expect(d.flagsCollection.isInMutuallyExclusiveGroup, isFalse);
          expect(
            d.flagsCollection.isSelected,
            value == 'italic' ? Tristate.isTrue : Tristate.isFalse,
            reason: value,
          );
          expect(d.flagsCollection.isChecked, CheckedState.none, reason: value);
          expect(d.flagsCollection.isToggled, Tristate.none, reason: value);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('good-multi: each icon segment is named by its tooltip', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-multi');
      for (final (value, name) in _styles) {
        final d = _segment(tester, 'good-multi', value);
        expect(d.tooltip, name, reason: value);
        expect(d.label, isEmpty, reason: value);
      }
      handle.dispose();
    }, variant: _platforms);

    // The defect of bad-icons-unnamed: no segment has a name. Written to
    // fail when one gets one.
    testWidgets('bad-icons-unnamed: no segment has a name', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-icons-unnamed');
      for (final (value, _) in _styles) {
        final d = _segment(tester, 'bad-icons-unnamed', value);
        expect(d.label, isEmpty, reason: value);
        expect(d.tooltip, isEmpty, reason: value);
        expect(d.value, isEmpty, reason: value);
        expect(d.hint, isEmpty, reason: value);
      }
      handle.dispose();
    }, variant: _platforms);

    // The defect of bad-toggle-buttons: each segment has a checked state and
    // is in no exclusive group, so it is a checkbox (a switch on iOS), for
    // a choice of one. Written to fail when ToggleButtons puts its segments
    // in an exclusive group.
    testWidgets('bad-toggle-buttons: each segment is a checkbox, in no '
        'exclusive group', (tester) async {
      const slug = 'bad-toggle-buttons';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final (value, name) in _options(slug)) {
        final d = _segment(tester, slug, value);
        expect(d.label, name);
        expect(d.flagsCollection.isInMutuallyExclusiveGroup, isFalse);
        expect(
          d.flagsCollection.isChecked,
          value == 'week' ? CheckedState.isTrue : CheckedState.isFalse,
          reason: value,
        );
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('a disabled segment', () {
    // SegmentedButton: Year, with ButtonSegment.enabled false, is reported
    // as disabled, takes no focus, and no tap reaches it.
    testWidgets('good-material: Year is disabled', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final d = _segment(tester, 'good-material', 'year');
      expect(d.flagsCollection.isEnabled, Tristate.isFalse);
      expect(d.flagsCollection.isFocused, Tristate.none);
      expect(d.hasAction(SemanticsAction.tap), isFalse);
      handle.dispose();
    }, variant: _platforms);

    // CupertinoSlidingSegmentedControl: Year, in disabledChildren, has no
    // enabled state at all, so it is not reported as disabled, and it keeps
    // a tap action that does nothing (FL-682). No segment of the control has
    // an enabled state. Written to fail when Year is reported disabled.
    testWidgets('good-cupertino: Year is not reported as disabled, and its '
        'tap does nothing', (tester) async {
      const slug = 'good-cupertino';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      final year = _segment(tester, slug, 'year');
      expect(year.flagsCollection.isEnabled, Tristate.none);
      expect(year.hasAction(SemanticsAction.tap), isTrue);
      expect(year.flagsCollection.isFocused, Tristate.none);
      for (final (value, _) in _views) {
        expect(
          _segment(tester, slug, value).flagsCollection.isEnabled,
          Tristate.none,
          reason: value,
        );
      }
      await _semanticsTap(tester, slug, 'year');
      expect(_chosen(tester, slug), 'Chosen: Week');
      // The positive control, through the same path.
      await _semanticsTap(tester, slug, 'month');
      expect(_chosen(tester, slug), 'Chosen: Month');
      handle.dispose();
    }, variant: _platforms);
  });

  group('the keyboard', () {
    // A SegmentedButton, one at a time or several: each enabled segment is
    // a Tab stop of its own, and the arrow keys move focus without choosing
    // (FL-681). Space and Enter choose the segment with focus. A radio group
    // is one Tab stop, and its arrow keys choose.
    for (final slug in [..._viewButtons, ..._styleButtons]) {
      final multi = _styleButtons.contains(slug);
      final order = multi
          ? ['bold', 'italic', 'underline']
          : ['day', 'week', 'month'];
      testWidgets('$slug: Tab stops on each segment, and the arrow keys move '
          'without choosing', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 4), [
          'back',
          ...order,
        ]);
        // Year, disabled, is no stop: Tab goes on round to Back.
        if (!multi) {
          expect(await _keys(tester, slug, LogicalKeyboardKey.tab), ['back']);
          await _keys(tester, slug, LogicalKeyboardKey.tab);
        } else {
          await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
          await _keys(tester, slug, LogicalKeyboardKey.tab, 2);
          await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
        }
        expect(_stop(tester, slug), order.first);
        final before = _chosen(tester, slug);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight, 2), [
          order[1],
          order[2],
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowLeft), [
          order[1],
        ]);
        expect(_chosen(tester, slug), before);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Space and Enter choose the segment with focus', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _keys(tester, slug, LogicalKeyboardKey.tab, 2);
        expect(_stop(tester, slug), order.first);
        await _keys(tester, slug, LogicalKeyboardKey.space);
        expect(
          _chosen(tester, slug),
          multi ? 'Chosen: Bold, Italic' : 'Chosen: Day',
        );
        await _keys(tester, slug, LogicalKeyboardKey.tab, 2);
        expect(_stop(tester, slug), order[2]);
        await _keys(tester, slug, LogicalKeyboardKey.enter);
        expect(
          _chosen(tester, slug),
          multi ? 'Chosen: Bold, Italic, Underline' : 'Chosen: Month',
        );
        handle.dispose();
      }, variant: _platforms);
    }

    // good-cupertino: the control is one Tab stop, on the chosen segment;
    // the arrow keys choose the next or previous enabled segment and go
    // round at the ends, past Year; Space and Enter on the chosen one change
    // nothing; Tab and Shift+Tab leave. As a radio group, by RadioGroup's
    // keys.
    testWidgets('good-cupertino: one Tab stop, and the arrow keys choose and '
        'go round', (tester) async {
      const slug = 'good-cupertino';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
        'back',
        'week',
      ]);
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight), [
        'month',
      ]);
      expect(_chosen(tester, slug), 'Chosen: Month');
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight), ['day']);
      expect(_chosen(tester, slug), 'Chosen: Day');
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowLeft), [
        'month',
      ]);
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown), ['day']);
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp), ['month']);
      await _keys(tester, slug, LogicalKeyboardKey.space);
      await _keys(tester, slug, LogicalKeyboardKey.enter);
      expect(_chosen(tester, slug), 'Chosen: Month');
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab), ['back']);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      final back = await _keys(tester, slug, LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(back, ['month']);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-toggle-buttons: Tab stops on each segment, and Space '
        'chooses', (tester) async {
      const slug = 'bad-toggle-buttons';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 4), [
        'back',
        'day',
        'week',
        'month',
      ]);
      await _keys(tester, slug, LogicalKeyboardKey.space);
      expect(_chosen(tester, slug), 'Chosen: Month');
      handle.dispose();
    }, variant: _platforms);
  });
}

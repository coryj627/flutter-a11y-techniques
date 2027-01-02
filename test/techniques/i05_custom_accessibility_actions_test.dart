import 'dart:math' as math;
import 'dart:ui' as ui show ImageByteFormat;
import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart' show CupertinoButton;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show OffsetLayer;
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i05_custom_accessibility_actions/examples.dart';
import 'package:flutter_a11y_techniques/techniques/i05_custom_accessibility_actions/i05_custom_accessibility_actions.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I05 Custom accessibility actions
/// (docs/specs/I05-custom-accessibility-actions.md).
///
/// What a row does is read from the status line and from the row's own text.
/// The tests run as Android and as iOS; what a browser is given is in
/// web_tests/i05_custom_accessibility_actions.spec.js.
final _open = exampleOpener(i05CustomAccessibilityActions);

const _good = ['good-material', 'good-cupertino'];
const _bad = ['bad-swipe-only', 'bad-actions-only', 'bad-unnamed-stop'];

/// The examples whose rows can be swiped to mark them, by their actions too.
const _swiped = ['good-material', 'good-cupertino', 'bad-actions-only'];

const _nothing = 'Nothing changed yet';
const _asItWas = 'Not walked, not saved';
const _offered = ['Mark as walked', 'Save'];
const _scrolls = [SemanticsAction.scrollLeft, SemanticsAction.scrollRight];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'i05-$slug-$part';

/// The name a screen reader says for a node: its label, or else its tooltip.
String _name(SemanticsData d) => d.label.isEmpty ? d.tooltip : d.label;

String _status(WidgetTester tester, String slug) =>
    dataById(_id(slug, 'status')).label;

/// The names of the named actions a node offers, in alphabetical order.
List<String> _actions(SemanticsData data) => [
  for (final id in data.customSemanticsActionIds ?? const <int>[])
    CustomSemanticsAction.getAction(id)!.label!,
]..sort();

List<SemanticsAction> _scrollsOf(SemanticsData data) => [
  for (final action in SemanticsAction.values)
    if (action.name.startsWith('scroll') && data.hasAction(action)) action,
];

/// Every node for which [test] holds, in the tree's order.
List<SemanticsNode> _nodes(bool Function(SemanticsData) test) => find.semantics
    .byPredicate((n) => !n.isMergedIntoParent && test(n.getSemanticsData()))
    .evaluate()
    .toList();

/// The one node that says the name of [trail] first.
SemanticsNode _row(String trail) =>
    _nodes((d) => d.label.split('\n').first == trail).single;

/// The buttons in the tree, by name, but the app bar's Back.
List<String> _buttons(WidgetTester tester) => [
  for (final d in semanticsNodes(tester))
    if (d.flagsCollection.isButton && _name(d) != 'Back') _name(d),
];

List<String> _buttonsOf(String trail) => [
  'Mark $trail as walked',
  'Save $trail',
];

Future<void> _perform(
  WidgetTester tester,
  SemanticsNode node,
  SemanticsAction action, [
  Object? args,
]) async {
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    node.id,
    action,
    args,
  );
  await tester.pumpAndSettle();
}

/// Performs the named action [name] of [node], as a screen reader's actions
/// menu does.
Future<void> _custom(WidgetTester tester, SemanticsNode node, String name) =>
    _perform(
      tester,
      node,
      SemanticsAction.customAction,
      CustomSemanticsAction.getIdentifier(CustomSemanticsAction(label: name)),
    );

/// The node that has keyboard focus, by its name; 'none' if none has.
String _stop(WidgetTester tester) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  return focused.isEmpty ? 'none' : _name(focused.single);
}

/// The identifier of the `TestId` round the widget with keyboard focus. Does
/// not need the tree, which has no node for a button hidden from it.
String _focusedId() {
  final context = FocusManager.instance.primaryFocus!.context!;
  final key = context.findAncestorWidgetOfExactType<MergeSemantics>()?.key;
  return key is ValueKey<String> ? key.value : 'none';
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

/// A swipe over most of the row of [trail], from right to left.
Future<void> _swipe(WidgetTester tester, String trail) async {
  await tester.drag(find.text(trail), const Offset(-300, 0));
  await tester.pumpAndSettle();
}

/// A tall screen, so that no example has to be scrolled.
void _tall(WidgetTester tester, {double ratio = 1}) {
  tester.view.physicalSize = Size(400 * ratio, 1600 * ratio);
  tester.view.devicePixelRatio = ratio;
  addTearDown(tester.view.reset);
}

/// Reads what is painted now: gives the colour, 0xRRGGBB, at a point.
Future<int Function(Offset)> _painted(WidgetTester tester) async {
  final ratio = tester.view.devicePixelRatio;
  final layer = tester.binding.renderViews.first.debugLayer! as OffsetLayer;
  final image = await layer.toImage(Offset.zero & tester.view.physicalSize);
  final width = image.width;
  final bytes = (await tester.runAsync(
    () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
  ))!;
  image.dispose();
  return (at) {
    final i = ((at.dy * ratio).floor() * width + (at.dx * ratio).floor()) * 4;
    return bytes.getUint8(i) << 16 |
        bytes.getUint8(i + 1) << 8 |
        bytes.getUint8(i + 2);
  };
}

/// WCAG's contrast ratio between two colours.
double _ratio(int a, int b) {
  double luminance(int c) {
    double lin(int v) {
      final s = v / 255;
      return s <= 0.04045
          ? s / 12.92
          : math.pow((s + 0.055) / 1.055, 2.4).toDouble();
    }

    return 0.2126 * lin((c >> 16) & 255) +
        0.7152 * lin((c >> 8) & 255) +
        0.0722 * lin(c & 255);
  }

  final both = [luminance(a), luminance(b)]..sort();
  return (both.last + 0.05) / (both.first + 0.05);
}

/// Pumps one [child] with a tree, for what Flutter does without an example.
Future<void> _pump(WidgetTester tester, Widget child) async {
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
}

void main() {
  test('the technique has the examples named in the spec, none custom', () {
    final examples = i05CustomAccessibilityActions.examples;
    expect(examples.map((e) => e.slug), [..._good, ..._bad]);
    expect([
      for (final e in examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect(examples.where((e) => e.isCustomSolution), isEmpty);
  });

  test('it applies on Android and iOS; the web is a limitation', () {
    PlatformStatus status(AppPlatform p) =>
        i05CustomAccessibilityActions.platforms[p]!;
    expect(status(AppPlatform.android).applicability, Applicability.applies);
    expect(status(AppPlatform.ios).applicability, Applicability.applies);
    expect(status(AppPlatform.ios).note, contains('Not verified'));
    expect(status(AppPlatform.web).applicability, Applicability.limitation);
    expect(status(AppPlatform.web).note, contains('FL-022'));
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          _tall(tester);
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, and '
          'marks a trail', (tester) async {
        final handle = tester.ensureSemantics();
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'mill-walked')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'mill-walked')));
        await tester.pumpAndSettle();
        await tester.ensureVisible(find.textContaining('is now'));
        await tester.pumpAndSettle();
        expect(_status(tester, slug), 'Mill path is now walked');
        expect(tester.takeException(), isNull);
        handle.dispose();
      });
    }

    for (final brightness in Brightness.values) {
      for (final slug in _good) {
        // FL-430 and FL-431, by what is painted.
        testWidgets('$slug: the button with keyboard focus has an outline of '
            '3:1 or more (${brightness.name})', (tester) async {
          _tall(tester, ratio: 3);
          await _open(tester, slug, brightness: brightness);
          final cupertino = slug == 'good-cupertino';
          final button = find.descendant(
            of: byId(_id(slug, 'lake-walked')),
            matching: find.byType(cupertino ? CupertinoButton : IconButton),
          );
          // An IconButton is a disc of 40 in a target of 48, its outline
          // inside it; a CupertinoButton's ring is just outside it.
          final edge = cupertino
              ? tester.getRect(button).centerLeft + const Offset(-1.75, 0)
              : tester.getCenter(button) - const Offset(19, 0);
          final beside = edge - const Offset(3.5, 0);
          var at = await _painted(tester);
          expect(_ratio(at(edge), at(beside)), closeTo(1, 0.01));
          await _key(tester, LogicalKeyboardKey.tab);
          await _key(tester, LogicalKeyboardKey.tab);
          expect(_focusedId(), _id(slug, 'lake-walked'));
          at = await _painted(tester);
          expect(_ratio(at(edge), at(beside)), greaterThanOrEqualTo(3));
        });
      }
    }
  });

  group('the row is one stop with the trail\'s name and its actions', () {
    for (final slug in [..._good, 'bad-actions-only']) {
      testWidgets('$slug: name, text and two named actions (R3, R4, R5)', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final trail in trails) {
          final data = _row(trail).getSemanticsData();
          expect(data.label, '$trail\n$_asItWas');
          expect(_actions(data), _offered);
          // FL-920: the swipe is two scroll actions, which no one names.
          expect(_scrollsOf(data), _swiped.contains(slug) ? _scrolls : isEmpty);
        }
        expect(_nodes((d) => _actions(d).isNotEmpty), hasLength(3));
        expect(
          _buttons(tester),
          slug == 'bad-actions-only'
              ? isEmpty
              : [for (final t in trails) ..._buttonsOf(t)],
        );
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: each action does what it says, and its name follows '
          'the trail', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final id = _row('Mill path').id;
        for (final (action, status, details, offered) in [
          (
            'Mark as walked',
            'walked',
            'Walked, not saved',
            ['Mark as not walked', 'Save'],
          ),
          (
            'Save',
            'saved',
            'Walked, saved',
            ['Do not save', 'Mark as not walked'],
          ),
          (
            'Mark as not walked',
            'not walked',
            'Not walked, saved',
            ['Do not save', 'Mark as walked'],
          ),
          ('Do not save', 'not saved', _asItWas, _offered),
        ]) {
          await _custom(tester, _row('Mill path'), action);
          expect(_status(tester, slug), 'Mill path is now $status');
          final data = _row('Mill path').getSemanticsData();
          expect(data.label, 'Mill path\n$details');
          expect(_actions(data), offered);
          // The same node, so a screen reader's focus can stay on it.
          expect(_row('Mill path').id, id);
          expect(
            _row('Lake loop').getSemanticsData().label,
            'Lake loop\n$_asItWas',
          );
        }
        handle.dispose();
      }, variant: _platforms);
    }
  });

  for (final slug in _swiped) {
    testWidgets('$slug: a swipe marks the trail, which stays; so does each '
        'scroll action (FL-920)', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, slug);
      // Its text can wrap otherwise afterwards, so only the left edge counts.
      final left = tester.getTopLeft(find.text('Mill path')).dx;
      await _swipe(tester, 'Mill path');
      expect(_status(tester, slug), 'Mill path is now walked');
      expect(tester.getTopLeft(find.text('Mill path')).dx, left);
      for (final (action, status) in [
        (SemanticsAction.scrollLeft, 'not walked'),
        (SemanticsAction.scrollRight, 'walked'),
      ]) {
        await _perform(tester, _row('Mill path'), action);
        expect(_status(tester, slug), 'Mill path is now $status');
        expect(tester.getTopLeft(find.text('Mill path')).dx, left);
      }
      handle.dispose();
    }, variant: _platforms);
  }

  group('the buttons do all of it (R1, R2)', () {
    for (final slug in [..._good, 'bad-unnamed-stop']) {
      testWidgets('$slug: by a tap', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (part, status) in [
          ('walked', 'walked'),
          ('saved', 'saved'),
          ('walked', 'not walked'),
          ('saved', 'not saved'),
        ]) {
          await tester.tap(byId(_id(slug, 'mill-$part')));
          await tester.pumpAndSettle();
          expect(_status(tester, slug), 'Mill path is now $status');
        }
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: from the keyboard, and focus stays on the button', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        await _key(tester, LogicalKeyboardKey.tab);
        expect(_stop(tester), 'Back');
        for (final trail in ['lake', 'mill', 'fern']) {
          for (final part in ['walked', 'saved']) {
            await _key(tester, LogicalKeyboardKey.tab);
            final id = _id(slug, '$trail-$part');
            expect(_focusedId(), id);
            final name = trails.singleWhere(
              (t) => t.toLowerCase().startsWith(trail),
            );
            for (final (key, not) in [
              (LogicalKeyboardKey.enter, ''),
              (LogicalKeyboardKey.space, 'not '),
            ]) {
              await _key(tester, key);
              expect(_status(tester, slug), '$name is now $not$part');
              expect(_focusedId(), id);
            }
          }
        }
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('bad examples', () {
    testWidgets('bad-swipe-only: a name, and nothing that says or does what '
        'the swipe does but two scroll actions (FL-920)', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-swipe-only');
      for (final trail in trails) {
        final data = _row(trail).getSemanticsData();
        expect(data.label, trail);
        expect(data.hint, isEmpty);
        expect(_actions(data), isEmpty);
        expect(_scrollsOf(data), _scrolls);
        // Written to fail when Flutter gives the row Android's and iOS's own
        // dismiss action, or makes it a stop for the keyboard.
        expect(data.hasAction(SemanticsAction.dismiss), isFalse);
        expect(data.flagsCollection.isFocused, Tristate.none);
      }
      expect(_buttons(tester), isEmpty);
      handle.dispose();
    }, variant: _platforms);

    for (final action in _scrolls) {
      testWidgets('bad-swipe-only: ${action.name} removes the trail', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, 'bad-swipe-only');
        await _perform(tester, _row('Mill path'), action);
        expect(_status(tester, 'bad-swipe-only'), 'Mill path was removed');
        expect(find.text('Mill path'), findsNothing);
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in ['bad-swipe-only', 'bad-actions-only']) {
      testWidgets('$slug: no tap and no key does it, a swipe does', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        expect(_buttons(tester), isEmpty);
        for (var i = 0; i < 4; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
          expect(_stop(tester), anyOf('Back', 'none'));
        }
        for (final key in [
          LogicalKeyboardKey.delete,
          LogicalKeyboardKey.arrowLeft,
          LogicalKeyboardKey.arrowRight,
        ]) {
          await _key(tester, key);
        }
        await tester.tap(find.text('Mill path'));
        await tester.pumpAndSettle();
        await tester.longPress(find.text('Mill path'));
        await tester.pumpAndSettle();
        expect(_status(tester, slug), _nothing);
        await _swipe(tester, 'Mill path');
        expect(
          _status(tester, slug),
          slug == 'bad-swipe-only'
              ? 'Mill path was removed'
              : 'Mill path is now walked',
        );
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('bad-unnamed-stop: the actions are on a stop with no name, '
        'the name on one with no actions (FL-811)', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-unnamed-stop');
      final offering = _nodes((d) => _actions(d).isNotEmpty);
      expect(offering, hasLength(3));
      for (final (i, trail) in trails.indexed) {
        expect(_name(offering[i].getSemanticsData()), isEmpty);
        expect(_actions(offering[i].getSemanticsData()), _offered);
        final row = _row(trail);
        expect(row.parent, offering[i]);
        expect(row.getSemanticsData().label, '$trail\n$_asItWas');
        expect(_actions(row.getSemanticsData()), isEmpty);
      }
      // Nothing else is wrong: the actions work, and the buttons are named.
      await _custom(tester, offering[1], 'Save');
      expect(_status(tester, 'bad-unnamed-stop'), 'Mill path is now saved');
      expect(_buttons(tester), [
        ..._buttonsOf('Lake loop'),
        'Mark Mill path as walked',
        'Do not save Mill path',
        ..._buttonsOf('Fern walk'),
      ]);
      handle.dispose();
    }, variant: _platforms);
  });

  // What FL-811 says of an app's own actions beyond bad-unnamed-stop.
  group('actions round a tile (FL-811)', () {
    Widget actions(Widget child) => Semantics(
      container: true,
      customSemanticsActions: {
        const CustomSemanticsAction(label: 'Save'): () {},
      },
      child: child,
    );

    for (final (what, row, split) in [
      (
        'a ListTile with an onTap: one node with the name, the tap and the '
            'actions',
        actions(ListTile(title: const Text('Row'), onTap: () {})),
        false,
      ),
      (
        'a Card with that ListTile: the actions are on a node with no name',
        actions(
          Card(
            child: ListTile(title: const Text('Row'), onTap: () {}),
          ),
        ),
        true,
      ),
      (
        'inside the Card, round the ListTile: one node again',
        Card(
          child: actions(ListTile(title: const Text('Row'), onTap: () {})),
        ),
        false,
      ),
    ]) {
      testWidgets(what, (tester) async {
        final handle = tester.ensureSemantics();
        await _pump(tester, row);
        final named = _row('Row').getSemanticsData();
        expect(named.hasAction(SemanticsAction.tap), isTrue);
        expect(_actions(named), split ? isEmpty : ['Save']);
        final offering = _nodes((d) => _actions(d).isNotEmpty).single;
        expect(_name(offering.getSemanticsData()), split ? '' : 'Row');
        handle.dispose();
      }, variant: _platforms);
    }
  });

  // What FL-920 says of Dismissible beyond the examples.
  group('Dismissible (FL-920)', () {
    Widget swipe(
      List<DismissDirection> gone, {
      DismissDirection direction = DismissDirection.horizontal,
      Map<DismissDirection, double> thresholds = const {},
      Widget child = const SizedBox(height: 60, child: Text('Row')),
    }) => Dismissible(
      key: const ValueKey('row'),
      direction: direction,
      dismissThresholds: thresholds,
      onDismissed: gone.add,
      child: child,
    );

    testWidgets('named actions inside it leave its scroll actions on an outer '
        'node with no name', (tester) async {
      final handle = tester.ensureSemantics();
      await _pump(
        tester,
        swipe(
          [],
          child: Semantics(
            container: true,
            customSemanticsActions: {
              const CustomSemanticsAction(label: 'Save'): () {},
            },
            child: const Text('Row'),
          ),
        ),
      );
      final inner = _row('Row');
      expect(_actions(inner.getSemanticsData()), ['Save']);
      expect(_scrollsOf(inner.getSemanticsData()), isEmpty);
      final outer = inner.parent!.getSemanticsData();
      expect(_name(outer), isEmpty);
      expect(_scrollsOf(outer), _scrolls);
      handle.dispose();
    });

    testWidgets('both scroll actions are there when one way only dismisses', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      final gone = <DismissDirection>[];
      await _pump(
        tester,
        StatefulBuilder(
          builder: (context, setState) => gone.isEmpty
              ? swipe(gone, direction: DismissDirection.endToStart)
              : const SizedBox(),
        ),
      );
      expect(_scrollsOf(_row('Row').getSemanticsData()), _scrolls);
      await _perform(tester, _row('Row'), SemanticsAction.scrollRight);
      expect(gone, isEmpty);
      tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
        _row('Row').id,
        SemanticsAction.scrollLeft,
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 250));
      await tester.pump(const Duration(milliseconds: 350));
      expect(gone, [DismissDirection.endToStart]);
      await _pump(tester, const SizedBox());
      handle.dispose();
    });

    testWidgets(
      'past a threshold of 0.8 they are there and one by itself does nothing',
      (tester) async {
        final handle = tester.ensureSemantics();
        final gone = <DismissDirection>[];
        await _pump(
          tester,
          swipe(
            gone,
            thresholds: const {
              DismissDirection.startToEnd: 0.9,
              DismissDirection.endToStart: 0.9,
            },
          ),
        );
        for (final action in _scrolls) {
          expect(_row('Row').getSemanticsData().hasAction(action), isTrue);
          await _perform(tester, _row('Row'), action);
        }
        expect(gone, isEmpty);
        handle.dispose();
      },
    );

    testWidgets('past a threshold of 0.8 a slow swipe over most of the row '
        'does nothing, and a fast one still dismisses', (tester) async {
      for (final (threshold, fast, dismissed) in [
        // The control: the same slow swipe with the default threshold.
        (null, false, true),
        (0.9, false, false),
        (0.9, true, true),
      ]) {
        final gone = <DismissDirection>[];
        await _pump(
          tester,
          swipe(
            gone,
            thresholds: {
              if (threshold != null)
                for (final way in [
                  DismissDirection.startToEnd,
                  DismissDirection.endToStart,
                ])
                  way: threshold,
            },
            child: const SizedBox(
              height: 60,
              width: double.infinity,
              child: Text('Row'),
            ),
          ),
        );
        final row = tester.getRect(find.byType(Dismissible));
        expect(row.width, 800);
        final from = row.centerRight - const Offset(20, 0);
        if (fast) {
          await tester.flingFrom(from, Offset(-row.width * 0.3, 0), 2000);
        } else {
          await tester.timedDragFrom(
            from,
            Offset(-row.width * 0.7, 0),
            const Duration(seconds: 3),
          );
        }
        // Not pumpAndSettle: a dismissed row that is still built is an error.
        for (var i = 0; i < 40 && gone.isEmpty; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }
        expect(
          gone,
          dismissed ? [DismissDirection.endToStart] : isEmpty,
          reason: 'threshold $threshold, fast: $fast',
        );
        await _pump(tester, const SizedBox());
      }
    });

    for (final (what, threshold, confirm, apart, dismissed) in [
      ('a threshold of 0.9, one after the other', 0.9, null, 1000, false),
      ('a threshold of 0.9, 50 ms apart', 0.9, null, 50, true),
      ('confirmDismiss that says no, 50 ms apart', 0.4, false, 50, false),
    ]) {
      testWidgets('two scroll actions the same way, $what: '
          '${dismissed ? 'dismissed' : 'kept'}', (tester) async {
        final handle = tester.ensureSemantics();
        final gone = <DismissDirection>[];
        var asked = 0;
        await _pump(
          tester,
          Dismissible(
            key: const ValueKey('row'),
            dismissThresholds: {DismissDirection.endToStart: threshold},
            confirmDismiss: confirm == null
                ? null
                : (_) async {
                    asked++;
                    return confirm;
                  },
            onDismissed: gone.add,
            child: const SizedBox(
              height: 60,
              width: double.infinity,
              child: Text('Row'),
            ),
          ),
        );
        for (var i = 0; i < 2; i++) {
          final row = _row('Row');
          row.owner!.performAction(row.id, SemanticsAction.scrollLeft);
          await tester.pump();
          await tester.pump(Duration(milliseconds: apart));
        }
        // Not pumpAndSettle: a dismissed row that is still built is an error.
        for (var i = 0; i < 40 && gone.isEmpty; i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }
        expect(gone, dismissed ? [DismissDirection.endToStart] : isEmpty);
        expect(asked, confirm == null ? 0 : greaterThan(0));
        await _pump(tester, const SizedBox());
        handle.dispose();
      });
    }

    testWidgets('with direction none there are none', (tester) async {
      final handle = tester.ensureSemantics();
      await _pump(tester, swipe([], direction: DismissDirection.none));
      expect(_scrollsOf(_row('Row').getSemanticsData()), isEmpty);
      handle.dispose();
    });
  });
}

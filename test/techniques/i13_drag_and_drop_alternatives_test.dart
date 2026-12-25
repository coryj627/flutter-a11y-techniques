import 'dart:math' as math;
import 'dart:ui' as ui show ImageByteFormat;
import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/cupertino.dart'
    show
        CupertinoButton,
        CupertinoListTile,
        CupertinoRadio,
        CupertinoTheme,
        CupertinoThemeData;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show OffsetLayer;
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i13_drag_and_drop_alternatives/examples.dart';
import 'package:flutter_a11y_techniques/techniques/i13_drag_and_drop_alternatives/i13_drag_and_drop_alternatives.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I13 Drag and drop alternatives
/// (docs/specs/I13-drag-and-drop-alternatives.md).
///
/// Every move is read from where the trails are on the screen, and from the
/// status line. Every keyboard stop is named by the node whose semantics say
/// it has focus. The tests run as Android and as iOS; what a browser does
/// with focus is in web_tests/i13_drag_and_drop_alternatives.spec.js.
final _open = exampleOpener(i13DragAndDropAlternatives);

const _good = ['good-material', 'good-cupertino', 'good-widgets'];
const _bad = ['bad-actions-only', 'bad-drag-only', 'bad-focus-lost'];

/// The good examples whose trails are in one list, with two buttons.
const _oneList = ['good-material', 'good-cupertino'];

const _start = 'Lake loop, Mill path, Fern walk, Ridge way';

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'i13-$slug-$part';

/// The trails from top to bottom, as they are on the screen, with "|" where
/// the heading Saturday comes between two of them.
String _order(WidgetTester tester) {
  double top(String text) => tester.getTopLeft(find.text(text)).dy;
  final byTop = [...trails]..sort((a, b) => top(a).compareTo(top(b)));
  if (find.text('Saturday').evaluate().isEmpty) return byTop.join(', ');
  final line = top('Saturday');
  return '${byTop.where((t) => top(t) < line).join(', ')} | '
      '${byTop.where((t) => top(t) > line).join(', ')}';
}

String _status(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: find.bySemanticsIdentifier(_id(slug, 'status')),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// The node that has keyboard focus, by its name; 'none' if none has.
String _stop(WidgetTester tester) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  return node.label.isEmpty ? node.tooltip : node.label;
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

Future<void> _tabTo(WidgetTester tester, String name) async {
  for (var i = 0; i < 12 && _stop(tester) != name; i++) {
    await _key(tester, LogicalKeyboardKey.tab);
  }
  expect(_stop(tester), name);
}

/// The names of the custom actions a node offers, in alphabetical order.
List<String> _actions(SemanticsData data) => [
  for (final id in data.customSemanticsActionIds ?? const <int>[])
    CustomSemanticsAction.getAction(id)!.label!,
]..sort();

/// The one node whose label is exactly [label].
SemanticsNode _node(String label) => find.semantics
    .byPredicate(
      (n) => !n.isMergedIntoParent && n.getSemanticsData().label == label,
    )
    .evaluate()
    .single;

Future<void> _perform(
  WidgetTester tester,
  int node,
  SemanticsAction action, [
  Object? args,
]) async {
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    node,
    action,
    args,
  );
  await tester.pumpAndSettle();
}

/// Performs the custom action [name] of the row of [trail], as a screen
/// reader's actions menu does.
Future<void> _custom(WidgetTester tester, String trail, String name) =>
    _perform(
      tester,
      _node(trail).id,
      SemanticsAction.customAction,
      CustomSemanticsAction.getIdentifier(CustomSemanticsAction(label: name)),
    );

/// Drags from [from] by [by], in steps, after [hold].
Future<void> _drag(
  WidgetTester tester,
  Offset from,
  Offset by, {
  Duration hold = Duration.zero,
}) async {
  final gesture = await tester.startGesture(from);
  await tester.pump(hold);
  for (var i = 0; i < 10; i++) {
    await gesture.moveBy(by / 10);
    await tester.pump(const Duration(milliseconds: 20));
  }
  await gesture.up();
  await tester.pumpAndSettle();
}

/// The drag handle beside [trail].
Offset _handle(WidgetTester tester, String trail) {
  final y = tester.getCenter(find.text(trail)).dy;
  final icons = find.byWidgetPredicate(
    (w) =>
        w is Icon &&
        (w.icon == Icons.drag_handle ||
            w.icon?.codePoint == 0xf394 ||
            w.icon?.fontFamily == 'CupertinoIcons'),
  );
  return [
    for (final e in icons.evaluate())
      tester.getCenter(find.byElementPredicate((x) => x == e)),
  ].singleWhere((c) => (c.dy - y).abs() < 10);
}

/// A tall screen, so that no example has to be scrolled.
void _tall(WidgetTester tester) {
  tester.view.physicalSize = const Size(400, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

// --- Pixels, as test/techniques/v03_dark_light_themes_test.dart's ----------

/// The device pixel ratio of the pixel tests.
const _dpr = 3.0;

void _tallForPixels(WidgetTester tester) {
  tester.view.physicalSize = const Size(400 * _dpr, 1600 * _dpr);
  tester.view.devicePixelRatio = _dpr;
  addTearDown(tester.view.reset);
}

/// Reads what is painted now: gives the colour, 0xRRGGBB, at a point.
Future<int Function(Offset)> _painted(WidgetTester tester) async {
  final layer = tester.binding.renderViews.first.debugLayer! as OffsetLayer;
  final image = await layer.toImage(Offset.zero & tester.view.physicalSize);
  final width = image.width;
  final bytes = (await tester.runAsync(
    () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
  ))!;
  image.dispose();
  return (at) {
    final i = ((at.dy * _dpr).floor() * width + (at.dx * _dpr).floor()) * 4;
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

// Where a CupertinoRadio paints, from its centre: a disc of radius 7, a dot
// of radius 3 in it when chosen, and a focus ring from 7 to 10
// (cupertino/radio.dart).
const _disc = [Offset(0, -5.5), Offset(-5.5, 0), Offset(0, 5.5)];
const _ring = [Offset(0, -8.5), Offset(8.5, 0), Offset(0, 8.5)];
const _pageBeside = Offset(0, -15);

/// The contrast with the page beside it of what [radio] paints at [points].
Future<List<double>> _contrast(
  WidgetTester tester,
  Finder radio,
  List<Offset> points,
) async {
  final at = await _painted(tester);
  final centre = tester.getCenter(radio);
  final page = at(centre + _pageBeside);
  return [for (final p in points) _ratio(at(centre + p), page)];
}

void main() {
  test('the technique has the examples named in the spec, none custom', () {
    final examples = i13DragAndDropAlternatives.examples;
    expect(examples.map((e) => e.slug), [..._good, ..._bad]);
    expect([
      for (final e in examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect(examples.where((e) => e.isCustomSolution), isEmpty);
  });

  test('it applies everywhere, naming the limitations the examples meet', () {
    const everywhere = ['FL-001', 'FL-633'];
    for (final (platform, ids) in [
      (AppPlatform.android, [...everywhere, 'FL-045', 'FL-320', 'FL-814']),
      (AppPlatform.ios, [...everywhere, 'FL-047', 'FL-320', 'FL-814']),
      (AppPlatform.web, [...everywhere, 'FL-002', 'FL-010', 'FL-022']),
    ]) {
      final status = i13DragAndDropAlternatives.platforms[platform]!;
      expect(status.applicability, Applicability.applies, reason: '$platform');
      expect(
        {for (final m in RegExp(r'FL-\d+').allMatches(status.note!)) m[0]!},
        ids.toSet(),
        reason: '$platform',
      );
    }
    expect(
      i13DragAndDropAlternatives.platforms[AppPlatform.ios]!.note,
      contains('Not verified there'),
    );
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
          // The contrast check counts disabled text (FL-009), so the trail
          // is first moved to where both buttons are enabled.
          if (_oneList.contains(slug)) {
            await tester.tap(byId(_id(slug, 'down')));
            await tester.pumpAndSettle();
          }
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, and '
          'moves a trail', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        final button = slug == 'good-widgets' ? 'move' : 'down';
        await tester.ensureVisible(find.text('Mill path'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Mill path'));
        await tester.pumpAndSettle();
        await tester.ensureVisible(byId(_id(slug, button)));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, button)));
        await tester.pumpAndSettle();
        expect(
          _status(tester, slug),
          slug == 'good-widgets'
              ? 'Mill path is now in Saturday'
              : 'Mill path is now 3 of 4',
        );
        expect(tester.takeException(), isNull);
      });
    }
  });

  // FL-817 and FL-431, by what is painted: the colour a parameter is given is
  // not the colour that is drawn.
  for (final brightness in Brightness.values) {
    testWidgets('good-cupertino: every radio button, and the focus ring of '
        'each control, is 3:1 or more on the page (${brightness.name})', (
      tester,
    ) async {
      _tallForPixels(tester);
      await _open(tester, 'good-cupertino', brightness: brightness);
      final radios = find.byType(CupertinoRadio<String>);
      final all3 = everyElement(greaterThanOrEqualTo(3));
      Future<void> discs(String when) async {
        for (var i = 0; i < trails.length; i++) {
          expect(
            await _contrast(tester, radios.at(i), _disc),
            all3,
            reason: '$when: ${trails[i]}',
          );
        }
      }

      await discs('at rest');
      await _tabTo(tester, 'Lake loop');
      await discs('focus on Lake loop');
      expect(await _contrast(tester, radios.at(0), _ring), all3);
      // The control: no ring where there is no focus.
      expect(
        await _contrast(tester, radios.at(1), _ring),
        everyElement(closeTo(1, 0.01)),
      );
      await _key(tester, LogicalKeyboardKey.arrowDown);
      await discs('focus on Mill path, now chosen');
      expect(await _contrast(tester, radios.at(1), _ring), all3);
      final press = await tester.startGesture(tester.getCenter(radios.at(1)));
      await tester.pump(const Duration(milliseconds: 200));
      final pressed = await _contrast(tester, radios.at(1), _disc);
      expect(pressed, all3, reason: 'Mill path, chosen and pressed');
      if (brightness == Brightness.dark) {
        expect(pressed, everyElement(inInclusiveRange(3.4, 3.6)));
      }
      await press.up();
      await tester.pumpAndSettle();
      if (brightness == Brightness.dark) {
        expect(
          await _contrast(tester, radios.at(1), _disc),
          everyElement(inInclusiveRange(4.5, 4.7)),
        );
      }
      // A move button's ring is drawn just outside it.
      final up = find.byType(CupertinoButton).first;
      final edge = tester.getRect(up).centerLeft + const Offset(-1.75, 0);
      final beside = edge - const Offset(6, 0);
      var at = await _painted(tester);
      expect(_ratio(at(edge), at(beside)), closeTo(1, 0.01));
      await _tabTo(tester, 'Move Mill path up');
      at = await _painted(tester);
      expect(_ratio(at(edge), at(beside)), greaterThanOrEqualTo(3));
    });
  }

  group('each trail is one node: name, radio button, state, actions', () {
    for (final slug in _oneList) {
      testWidgets(
        '$slug: with the list\'s own actions, only where they can be done (R5)',
        (tester) async {
          final handle = tester.ensureSemantics();
          _tall(tester);
          await _open(tester, slug);
          const down = ['Move down', 'Move to the end'];
          const up = ['Move to the start', 'Move up'];
          for (final (trail, actions) in [
            ('Lake loop', down),
            ('Mill path', [...down, ...up]),
            ('Fern walk', [...down, ...up]),
            ('Ridge way', up),
          ]) {
            final data = _node(trail).getSemanticsData();
            expect(_actions(data), actions, reason: trail);
            expect(data.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
            expect(
              data.flagsCollection.isChecked,
              trail == 'Lake loop' ? CheckedState.isTrue : CheckedState.isFalse,
              reason: trail,
            );
            expect(data.hasAction(SemanticsAction.tap), isTrue, reason: trail);
          }
          // No node but the four rows has an action of the list's, and no
          // radio button is without a name.
          for (final d in semanticsNodes(tester)) {
            if (d.flagsCollection.isInMutuallyExclusiveGroup ||
                _actions(d).isNotEmpty) {
              expect(trails, contains(d.label));
            }
          }
          handle.dispose();
        },
        variant: _platforms,
      );
    }

    testWidgets('good-widgets: no list action anywhere, on any platform', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'good-widgets');
      for (final trail in trails) {
        final data = _node(trail).getSemanticsData();
        expect(data.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
        expect(data.hasAction(SemanticsAction.tap), isTrue);
      }
      expect(semanticsNodes(tester).expand(_actions), isEmpty);
      // Which list a trail is in is said by a heading over each.
      for (final list in ['Ideas', 'Saturday']) {
        expect(_node(list).getSemanticsData().headingLevel, 3);
      }
      handle.dispose();
    }, variant: _platforms);

    for (final slug in _good) {
      testWidgets('$slug: the radio group is named Trail to move', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final groups = semanticsNodes(tester)
            .where((d) => d.role == SemanticsRole.radioGroup);
        expect(groups.map((d) => d.label), ['Trail to move']);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: a tap on a trail\'s name chooses it, and the '
          'buttons name it', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        await tester.tap(find.text('Fern walk'));
        await tester.pumpAndSettle();
        expect(
          _node('Fern walk').getSemanticsData().flagsCollection.isChecked,
          CheckedState.isTrue,
        );
        expect(
          _node('Lake loop').getSemanticsData().flagsCollection.isChecked,
          CheckedState.isFalse,
        );
        if (slug == 'good-widgets') {
          expect(
            dataById(_id(slug, 'move')).label,
            'Move Fern walk to Saturday',
          );
        } else {
          expect(dataById(_id(slug, 'up')).label, 'Move Fern walk up');
          expect(dataById(_id(slug, 'down')).label, 'Move Fern walk down');
        }
        expect(_status(tester, slug), 'Nothing moved yet');
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('the same moves without dragging (2.5.7)', () {
    for (final slug in _oneList) {
      // FL-001: a disabled CupertinoButton reports no disabled state.
      final reports = slug == 'good-material';
      testWidgets('$slug: single taps take the first trail to the end and '
          'back; at each end its button is disabled', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        Tristate enabled(String part) =>
            dataById(_id(slug, part)).flagsCollection.isEnabled;
        final off = reports ? Tristate.isFalse : Tristate.none;
        final on = reports ? Tristate.isTrue : Tristate.none;
        expect((enabled('up'), enabled('down')), (off, on));
        for (final (part, order, place) in [
          ('down', 'Mill path, Lake loop, Fern walk, Ridge way', 2),
          ('down', 'Mill path, Fern walk, Lake loop, Ridge way', 3),
          ('down', 'Mill path, Fern walk, Ridge way, Lake loop', 4),
          ('up', 'Mill path, Fern walk, Lake loop, Ridge way', 3),
          ('up', 'Mill path, Lake loop, Fern walk, Ridge way', 2),
          ('up', _start, 1),
        ]) {
          await tester.tap(byId(_id(slug, part)));
          await tester.pumpAndSettle();
          expect(_order(tester), order);
          expect(_status(tester, slug), 'Lake loop is now $place of 4');
          expect(
            (enabled('up'), enabled('down')),
            (place == 1 ? off : on, place == 4 ? off : on),
          );
        }
        // A press at the end does nothing.
        await tester.tap(byId(_id(slug, 'up')), warnIfMissed: false);
        await tester.pumpAndSettle();
        expect(_order(tester), _start);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: the list\'s own actions make the same moves', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (action, order, place) in [
          ('Move down', 'Mill path, Lake loop, Fern walk, Ridge way', 2),
          ('Move to the end', 'Mill path, Fern walk, Ridge way, Lake loop', 4),
          ('Move up', 'Mill path, Fern walk, Lake loop, Ridge way', 3),
          ('Move to the start', _start, 1),
        ]) {
          await _custom(tester, 'Lake loop', action);
          expect(_order(tester), order, reason: action);
          expect(_status(tester, slug), 'Lake loop is now $place of 4');
        }
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('good-widgets: single taps take the trail to the other list '
        'and back', (tester) async {
      _tall(tester);
      await _open(tester, 'good-widgets');
      expect(_order(tester), 'Lake loop, Mill path, Fern walk | Ridge way');
      for (final (order, list) in [
        ('Mill path, Fern walk | Ridge way, Lake loop', 'Saturday'),
        ('Mill path, Fern walk, Lake loop | Ridge way', 'Ideas'),
      ]) {
        await tester.tap(byId(_id('good-widgets', 'move')));
        await tester.pumpAndSettle();
        expect(_order(tester), order);
        expect(_status(tester, 'good-widgets'), 'Lake loop is now in $list');
      }
    }, variant: _platforms);

    for (final slug in [..._good, ..._bad]) {
      testWidgets('$slug: the status line, and only it, is a live region', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final live = semanticsNodes(tester)
            .where((d) => d.flagsCollection.isLiveRegion);
        expect(live.map((d) => d.identifier), [_id(slug, 'status')]);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('the drag', () {
    for (final slug in [..._oneList, 'bad-focus-lost']) {
      testWidgets('$slug: from the handle it moves the trail; from the name, '
          'at once or after a long press, it does not', (tester) async {
        _tall(tester);
        await _open(tester, slug);
        for (final hold in [Duration.zero, const Duration(seconds: 1)]) {
          await _drag(
            tester,
            tester.getCenter(find.text('Lake loop')),
            const Offset(0, 65),
            hold: hold,
          );
          expect(_order(tester), _start);
        }
        await _drag(tester, _handle(tester, 'Lake loop'), const Offset(0, 65));
        expect(_order(tester), 'Mill path, Lake loop, Fern walk, Ridge way');
        expect(_status(tester, slug), 'Lake loop is now 2 of 4');
      }, variant: _platforms);
    }

    for (final slug in ['good-widgets', 'bad-drag-only']) {
      testWidgets('$slug: from the handle to the other list it moves the '
          'trail; from the name it does not', (tester) async {
        _tall(tester);
        await _open(tester, slug);
        final by =
            tester.getCenter(find.text('Ridge way')) -
            tester.getCenter(find.text('Lake loop'));
        await _drag(
          tester,
          tester.getCenter(find.text('Lake loop')),
          Offset(0, by.dy),
        );
        expect(_order(tester), 'Lake loop, Mill path, Fern walk | Ridge way');
        await _drag(tester, _handle(tester, 'Lake loop'), Offset(-60, by.dy));
        expect(_order(tester), 'Mill path, Fern walk | Ridge way, Lake loop');
        expect(_status(tester, slug), 'Lake loop is now in Saturday');
      }, variant: _platforms);
    }

    testWidgets('bad-actions-only: a long press and drag moves the trail; a '
        'drag at once does not', (tester) async {
      _tall(tester);
      await _open(tester, 'bad-actions-only');
      final from = tester.getCenter(find.text('Lake loop'));
      await _drag(tester, from, const Offset(0, 75));
      expect(_order(tester), _start);
      await _drag(
        tester,
        from,
        const Offset(0, 75),
        hold: const Duration(seconds: 1),
      );
      expect(_order(tester), 'Mill path, Lake loop, Fern walk, Ridge way');
    }, variant: _platforms);
  });

  group('keyboard (2.1.1, 2.4.3)', () {
    for (final slug in _good) {
      final buttons = slug == 'good-widgets'
          ? ['Move Lake loop to Saturday']
          : ['Move Lake loop down'];
      testWidgets('$slug: Tab goes to Back, the chosen trail and the enabled '
          'buttons, and the arrow keys choose another trail', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final stops = <String>[];
        for (var i = 0; i < 2 + buttons.length; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
          stops.add(_stop(tester));
        }
        expect(stops, ['Back', 'Lake loop', ...buttons]);
        await _key(tester, LogicalKeyboardKey.tab);
        expect(_stop(tester), isNot(anyOf(trails.map(equals).toList())));
        await _tabTo(tester, 'Lake loop');
        await _key(tester, LogicalKeyboardKey.arrowDown);
        expect(_stop(tester), 'Mill path');
        expect(
          _node('Mill path').getSemanticsData().flagsCollection.isChecked,
          CheckedState.isTrue,
        );
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in _oneList) {
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        testWidgets(
          '$slug: ${key.keyLabel.trim().isEmpty ? 'Space' : key.keyLabel} on Move down moves the trail '
          'each time, with focus kept, until the end',
          (tester) async {
            final handle = tester.ensureSemantics();
            _tall(tester);
            await _open(tester, slug);
            await _tabTo(tester, 'Move Lake loop down');
            for (final place in [2, 3]) {
              await _key(tester, key);
              expect(_status(tester, slug), 'Lake loop is now $place of 4');
              expect(_stop(tester), 'Move Lake loop down');
            }
            // FL-633: at the end the button is disabled and focus goes to
            // the control focused before it, here the trail's own radio
            // button, on which the next press moves nothing.
            await _key(tester, key);
            expect(_status(tester, slug), 'Lake loop is now 4 of 4');
            expect(_stop(tester), 'Lake loop');
            await _key(tester, key);
            expect(
              _order(tester),
              'Mill path, Fern walk, Ridge way, Lake loop',
            );
            handle.dispose();
          },
          variant: _platforms,
        );
      }

      // FL-633, the other way there. Written to fail when focus stays.
      testWidgets('$slug: reached by Shift+Tab from Move down, Move up at '
          'the start hands focus back to it, and the next Enter moves the '
          'same trail back down', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        await _tabTo(tester, 'Move Lake loop down');
        await _key(tester, LogicalKeyboardKey.enter);
        await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
        await _key(tester, LogicalKeyboardKey.tab);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
        await tester.pumpAndSettle();
        expect(_stop(tester), 'Move Lake loop up');
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_order(tester), _start);
        expect(_stop(tester), 'Move Lake loop down');
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_status(tester, slug), 'Lake loop is now 2 of 4');
        handle.dispose();
      }, variant: _platforms);
    }

    // FL-633 as it is ordinarily met: a trail that was not first, and plain
    // Tab. Written to fail when focus stays on Move down.
    for (final slug in _oneList) {
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        final name = key == LogicalKeyboardKey.enter ? 'Enter' : 'Space';
        testWidgets('$slug: Mill path, chosen and moved with keys alone '
            '($name): at the end focus is on Move up, and the next press moves '
            'it back', (tester) async {
          final handle = tester.ensureSemantics();
          _tall(tester);
          await _open(tester, slug);
          await _tabTo(tester, 'Lake loop');
          await _key(tester, LogicalKeyboardKey.arrowDown);
          expect(_stop(tester), 'Mill path');
          for (final stop in ['Move Mill path up', 'Move Mill path down']) {
            await _key(tester, LogicalKeyboardKey.tab);
            expect(_stop(tester), stop);
          }
          await _key(tester, key);
          expect(_status(tester, slug), 'Mill path is now 3 of 4');
          expect(_stop(tester), 'Move Mill path down');
          await _key(tester, key);
          expect(_status(tester, slug), 'Mill path is now 4 of 4');
          expect(_order(tester), 'Lake loop, Fern walk, Ridge way, Mill path');
          expect(_stop(tester), 'Move Mill path up');
          await _key(tester, key);
          expect(_status(tester, slug), 'Mill path is now 3 of 4');
          expect(_order(tester), 'Lake loop, Fern walk, Mill path, Ridge way');
          handle.dispose();
        }, variant: _platforms);
      }
    }

    // At the start plain Tab has not reached Move down, and focus goes to the
    // radio button. Written to fail when the next press moves the trail.
    for (final slug in _oneList) {
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        final name = key == LogicalKeyboardKey.enter ? 'Enter' : 'Space';
        testWidgets('$slug: Mill path, moved up to the start with plain Tab '
            '($name): focus is on its radio button, and the next press moves '
            'nothing', (tester) async {
          final handle = tester.ensureSemantics();
          _tall(tester);
          await _open(tester, slug);
          await _tabTo(tester, 'Lake loop');
          await _key(tester, LogicalKeyboardKey.arrowDown);
          await _key(tester, LogicalKeyboardKey.tab);
          expect(_stop(tester), 'Move Mill path up');
          await _key(tester, key);
          for (final when in ['after the move', 'after one press more']) {
            expect(
              _status(tester, slug),
              'Mill path is now 1 of 4',
              reason: when,
            );
            expect(
              _order(tester),
              'Mill path, Lake loop, Fern walk, Ridge way',
              reason: when,
            );
            expect(_stop(tester), 'Mill path', reason: when);
            await _key(tester, key);
          }
          handle.dispose();
        }, variant: _platforms);
      }
    }

    testWidgets('good-widgets: Mill path, chosen and moved with keys alone', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'good-widgets');
      await _tabTo(tester, 'Lake loop');
      await _key(tester, LogicalKeyboardKey.arrowDown);
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester), 'Move Mill path to Saturday');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_status(tester, 'good-widgets'), 'Mill path is now in Saturday');
      expect(_order(tester), 'Lake loop, Fern walk | Ridge way, Mill path');
      expect(_stop(tester), 'Move Mill path to Ideas');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('good-widgets: Enter moves the trail there and back, with '
        'focus kept on the button', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'good-widgets');
      await _tabTo(tester, 'Move Lake loop to Saturday');
      for (final (list, name) in [
        ('Saturday', 'Move Lake loop to Ideas'),
        ('Ideas', 'Move Lake loop to Saturday'),
      ]) {
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_status(tester, 'good-widgets'), 'Lake loop is now in $list');
        expect(_stop(tester), name);
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('bad examples', () {
    // Written to fail when the list, or Draggable, gets a control or a key.
    for (final slug in ['bad-actions-only', 'bad-drag-only']) {
      testWidgets('$slug: no button and no keyboard stop but Back', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final nodes = semanticsNodes(tester);
        final controls = nodes.where(
          (d) =>
              d.flagsCollection.isButton ||
              d.flagsCollection.isFocused != Tristate.none ||
              d.hasAction(SemanticsAction.tap),
        );
        expect(controls.map((d) => d.tooltip), ['Back']);
        final stops = <String>[];
        for (var i = 0; i < 4; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
          stops.add(_stop(tester));
        }
        expect(stops.toSet().difference({'Back', 'none'}), isEmpty);
        expect(stops, contains('Back'));
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('bad-actions-only: the list\'s own actions are on each '
        'trail, and move it', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-actions-only');
      expect(_actions(_node('Mill path').getSemanticsData()), [
        'Move down',
        'Move to the end',
        'Move to the start',
        'Move up',
      ]);
      await _custom(tester, 'Mill path', 'Move up');
      expect(_order(tester), 'Mill path, Lake loop, Fern walk, Ridge way');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-drag-only: a trail has no action of any kind (FL-812)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-drag-only');
      for (final trail in trails) {
        final data = _node(trail).getSemanticsData();
        // A node of its own, as in the good example: the drag is the one
        // thing that is wrong here.
        expect(data.label, trail);
        expect(data.actions, 0, reason: trail);
      }
      handle.dispose();
    }, variant: _platforms);

    // FL-813. Written to fail when focus stays on the button pressed.
    testWidgets('bad-focus-lost: Enter on Move Fern walk up moves it, and '
        'focus goes to Move Lake loop down; the next Enter moves Lake loop', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-focus-lost');
      await _tabTo(tester, 'Move Fern walk up');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_order(tester), 'Lake loop, Fern walk, Mill path, Ridge way');
      expect(_stop(tester), 'Move Lake loop down');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_order(tester), 'Fern walk, Lake loop, Mill path, Ridge way');
      expect(_status(tester, 'bad-focus-lost'), 'Lake loop is now 2 of 4');
      handle.dispose();
    }, variant: _platforms);
  });

  group('what the limitation entries say', () {
    Future<void> list(WidgetTester tester, Widget Function(String) row) =>
        tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: RadioGroup<String>(
                groupValue: 'Lake loop',
                onChanged: (_) {},
                child: ReorderableListView(
                  onReorderItem: (_, _) {},
                  children: [for (final t in trails) row(t)],
                ),
              ),
            ),
          ),
        );

    /// The nodes that hold a list action, by their label.
    Iterable<String> withActions(WidgetTester tester) =>
        semanticsNodes(tester)
            .where((d) => _actions(d).isNotEmpty)
            .map((d) => d.label);

    for (final (name, row) in <(String, Widget Function(String))>[
      (
        'RadioListTile',
        (t) => RadioListTile(key: ValueKey(t), value: t, title: Text(t)),
      ),
      (
        'ListTile in a Card',
        (t) => Card(
          key: ValueKey(t),
          child: ListTile(title: Text(t)),
        ),
      ),
    ]) {
      testWidgets('FL-811: with a $name the list\'s actions are on a node '
          'with no name', (tester) async {
        final handle = tester.ensureSemantics();
        await list(tester, row);
        expect(withActions(tester), ['', '', '', '']);
        for (final t in trails) {
          expect(_actions(_node(t).getSemanticsData()), isEmpty);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('FL-811: the control, a ListTile, has them on its own node; '
        'with a Radio in it the radio button has no name', (tester) async {
      final handle = tester.ensureSemantics();
      await list(tester, (t) => ListTile(key: ValueKey(t), title: Text(t)));
      expect(withActions(tester), trails);
      await list(
        tester,
        (t) => ListTile(
          key: ValueKey(t),
          leading: Radio<String>(value: t),
          title: Text(t),
        ),
      );
      expect(withActions(tester), trails);
      expect(
        semanticsNodes(tester)
            .where((d) => d.flagsCollection.isInMutuallyExclusiveGroup)
            .map((d) => d.label),
        ['', '', '', ''],
      );
      // With an onTap, a CupertinoListTile does the same; without one the
      // radio button joins the tile's node (good-cupertino).
      await list(
        tester,
        (t) => CupertinoListTile(
          key: ValueKey(t),
          leading: CupertinoRadio<String>(value: t),
          title: Text(t),
          onTap: () {},
        ),
      );
      expect(withActions(tester), trails);
      expect(
        semanticsNodes(tester)
            .where((d) => d.flagsCollection.isInMutuallyExclusiveGroup)
            .map((d) => d.label),
        ['', '', '', ''],
      );
      handle.dispose();
    }, variant: _platforms);

    for (final slug in [..._oneList, 'bad-actions-only']) {
      testWidgets('FL-814: $slug: after a list action the trail\'s node is a '
          'new one; the control, a trail that did not move, keeps its own', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final (moved, still) = (_node('Lake loop').id, _node('Ridge way').id);
        await _custom(tester, 'Lake loop', 'Move down');
        expect(_node('Lake loop').id, isNot(moved));
        expect(_node('Ridge way').id, still);
        handle.dispose();
      }, variant: _platforms);
    }

    // FL-817, each part of the repair left out, on the app's own page colours.
    for (final brightness in Brightness.values) {
      testWidgets('FL-817: a CupertinoRadio that is not chosen: by default '
          'under 3:1; with inactiveColor 3:1 on a light page only; with a '
          'light CupertinoTheme round it as well, on both '
          '(${brightness.name})', (tester) async {
        _tallForPixels(tester);
        await _open(tester, 'good-cupertino', brightness: brightness);
        final colors = Theme.of(tester.element(find.text('Mill path')))
            .colorScheme;
        final byDefault = CupertinoRadio<String>(value: 'a');
        final coloured = CupertinoRadio<String>(
          value: 'b',
          inactiveColor: colors.outline,
        );
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(colorScheme: colors),
            home: Scaffold(
              body: RadioGroup<String>(
                groupValue: 'none',
                onChanged: (_) {},
                child: Column(
                  children: [
                    for (final radio in [
                      byDefault,
                      coloured,
                      CupertinoTheme(
                        data: const CupertinoThemeData(
                          brightness: Brightness.light,
                        ),
                        child: coloured,
                      ),
                    ])
                      SizedBox.square(dimension: 60, child: radio),
                  ],
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final radios = find.byType(CupertinoRadio<String>);
        // Every point of the default, its hairline too.
        expect(
          await _contrast(tester, radios.at(0), [
            for (var x = -9.0; x <= 9; x += 1 / 3)
              for (var y = -9.0; y <= 9; y += 1 / 3) Offset(x, y),
          ]),
          everyElement(lessThan(3)),
        );
        expect(
          await _contrast(tester, radios.at(1), _disc),
          everyElement(
            brightness == Brightness.light
                ? greaterThanOrEqualTo(3)
                : inInclusiveRange(1.2, 1.6),
          ),
        );
        expect(
          await _contrast(tester, radios.at(2), _disc),
          everyElement(greaterThanOrEqualTo(3)),
        );
        // FL-431: the default focus ring.
        await _key(tester, LogicalKeyboardKey.tab);
        expect(
          await _contrast(tester, radios.at(0), _ring),
          everyElement(
            brightness == Brightness.light
                ? inInclusiveRange(1.8, 2)
                : inInclusiveRange(4.4, 4.7),
          ),
        );
      });
    }

    testWidgets(
      'FL-816: on a desktop, a browser included, the default handle is '
      'drawn over a ListTile\'s trailing button',
      (tester) async {
        await list(
          tester,
          (t) => ListTile(
            key: ValueKey(t),
            title: Text(t),
            trailing: IconButton(
              tooltip: 'Move $t up',
              onPressed: () {},
              icon: const Icon(Icons.arrow_upward),
            ),
          ),
        );
        final button = tester.getRect(find.byTooltip('Move Lake loop up'));
        final handle = tester.getRect(find.byIcon(Icons.drag_handle).first);
        expect(button.overlaps(handle), isTrue);
      },
      variant: TargetPlatformVariant.desktop(),
    );
  });
}

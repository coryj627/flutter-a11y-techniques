import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c14_menu_button/c14_menu_button.dart';
import 'package:flutter_a11y_techniques/techniques/c14_menu_button/examples.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C14 Menu and menu button (docs/specs/C14-menu-button.md).
///
/// Every stop is named, never counted: after each key the test finds the
/// node whose semantics say it has keyboard focus and names it. Every
/// check that a key did nothing reads the menu and the stop again after a
/// second, and shows in the same test that a key acts elsewhere.
///
/// What Android's Back, the browser's Back, and VoiceOver's escape
/// gesture do is stood in for by `handlePopRoute`, the message the engines
/// send (I08).
final _openExample = exampleOpener(c14MenuButton);

/// Opens [slug] and scrolls Sort into view: on the test's 800 by 600
/// screen the lines above the example can push it below the bottom.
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
  await tester.ensureVisible(byId(_id(slug, 'open')));
  await tester.pumpAndSettle();
}

const _good = ['good-anchor', 'good-popup', 'good-cupertino'];
const _all = [..._good, 'bad-no-autofocus', 'bad-popup-child'];

/// The examples whose menu is a `PopupMenuButton`'s route.
const _popups = ['good-popup', 'bad-popup-child'];

/// The examples whose menu is an anchor's overlay.
const _anchors = ['good-anchor', 'good-cupertino', 'bad-no-autofocus'];

/// The examples whose first item takes keyboard focus when the menu opens.
const _autofocus = ['good-anchor', 'good-cupertino'];

/// The keyboard is checked as Android and as iOS, as in I08.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c14-$slug-$part';

/// The part of the identifier of each item.
String _part(String choice) => choice.toLowerCase();

/// What the status line says the list is sorted by.
String _sortedBy(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'status')),
        matching: find.byType(Text),
      ),
    )
    .data!
    .split(': ')
    .last;

/// Whether the menu is shown: its three items are there.
bool _shown(String slug) =>
    sortChoices.every((c) => byId(_id(slug, _part(c))).evaluate().isNotEmpty);

/// Whether the menu is gone: none of its items is there.
bool _gone(String slug) =>
    sortChoices.every((c) => byId(_id(slug, _part(c))).evaluate().isEmpty);

/// Where keyboard focus is: 'back', a part of the example ('next', 'open',
/// 'name', 'date', 'size'), 'none', or what else it is.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final part in ['next', 'open', ...sortChoices.map(_part)]) {
    if (node.identifier == _id(slug, part)) return part;
  }
  return 'other: ${node.identifier} ${node.label}';
}

/// Presses [key] (with Shift when [shift]) and returns whether anything in
/// the app handled it.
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

/// Presses [key] [n] times and names the stop after each.
Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key,
  int n, {
  bool shift = false,
}) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await _key(tester, key, shift: shift);
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// Opens the example and tabs to Sort (Back and Share first).
Future<void> _tabToSort(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 3), [
    'back',
    'next',
    'open',
  ]);
}

/// Opens the example, tabs to Sort, and presses [key] (Enter by default):
/// the menu must show.
Future<void> _showByKeyboard(
  WidgetTester tester,
  String slug, {
  LogicalKeyboardKey key = LogicalKeyboardKey.enter,
}) async {
  await _tabToSort(tester, slug);
  await _key(tester, key);
  expect(_shown(slug), isTrue, reason: '${key.keyLabel} on Sort shows it');
}

/// Opens the example and taps Sort.
Future<void> _showByTap(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  await tester.tap(byId(_id(slug, 'open')));
  await tester.pumpAndSettle();
  expect(_shown(slug), isTrue, reason: 'a tap on Sort shows it');
}

/// Expects the menu to be closed on the example's screen, the list sorted
/// by [sortedBy], and keyboard focus on [stop].
void _expectClosed(
  WidgetTester tester,
  String slug, {
  String sortedBy = 'Name',
  String stop = 'open',
}) {
  expect(_gone(slug), isTrue, reason: 'the menu is still shown');
  expect(byId(_id(slug, 'status')), findsOneWidget, reason: 'the screen left');
  expect(_sortedBy(tester, slug), sortedBy);
  expect(_stop(tester, slug), stop);
}

/// Expects the menu to be still shown after a second, with nothing chosen.
Future<void> _expectStillShown(WidgetTester tester, String slug) async {
  await tester.pump(const Duration(seconds: 1));
  await tester.pumpAndSettle();
  expect(_shown(slug), isTrue, reason: 'the menu closed');
  expect(_sortedBy(tester, slug), 'Name');
}

/// The labels (or tooltips) of the named nodes after the "Example"
/// heading and before the platforms' notes, in traversal order, each with
/// its role and its identifier when it has them. With [whole], every named
/// node of the screen: a popup menu's route takes the page, heading and
/// all, out of the tree.
List<String> _nodes(WidgetTester tester, {bool whole = false}) {
  final out = <SemanticsData>[];
  void visit(SemanticsNode node) {
    if (node.isMergedIntoParent) return;
    out.add(node.getSemanticsData());
    for (final child in node.debugListChildrenInOrder(
      DebugSemanticsDumpOrder.traversalOrder,
    )) {
      visit(child);
    }
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  final start = whole ? -1 : out.indexWhere((n) => n.label == 'Example');
  if (!whole) expect(start, isNonNegative, reason: 'the Example heading');
  final end = out.indexWhere(
    (n) => n.label.startsWith('Android: ') || n.label.startsWith('4.1.2'),
    start,
  );
  return [
    for (final n in out.sublist(start + 1, end < 0 ? out.length : end))
      if (n.label.isNotEmpty ||
          n.tooltip.isNotEmpty ||
          n.role != SemanticsRole.none)
        [
          if (n.role != SemanticsRole.none) n.role.name,
          if (n.identifier.isNotEmpty) n.identifier,
          '"${n.label.isEmpty ? n.tooltip : n.label}"',
        ].join(' '),
  ];
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c14MenuButton.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c14MenuButton.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // Flutter's widgets, through their own parameters: no good example is
    // a custom solution.
    expect(
      c14MenuButton.examples.where((e) => e.customSolution != null),
      isEmpty,
    );
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the menu shown', (tester) async {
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
          await tester.tap(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          expect(_shown(slug), isTrue);
          await check();
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone, and its '
          'last item can be chosen', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'size')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'size')));
        await tester.pumpAndSettle();
        expect(_gone(slug), isTrue);
        expect(_sortedBy(tester, slug), 'Size');
      });
    }
  });

  group('what each example exposes (4.1.2)', () {
    // The card, then the menu's button; once open, the menu's items. What
    // no widget gives is pinned here, so that a test fails when Flutter
    // gives it: no node says the button opens a menu (FL-775); an anchor's
    // button has no expanded state and its items no role (FL-776); a
    // PopupMenuButton's button leaves the tree while its menu is open
    // (FL-777).
    for (final slug in _all) {
      testWidgets('$slug: the button and the menu', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final card = [
          '"Trip photos"',
          '${_id(slug, 'status')} "Sorted by: Name"',
          '${_id(slug, 'next')} "Share"',
        ];
        final popup = _popups.contains(slug);
        expect(_nodes(tester), [...card, '${_id(slug, 'open')} "Sort"']);
        final button = dataById(_id(slug, 'open'));
        // good-popup is named by its tooltip; bad-popup-child by its text,
        // with the tooltip "Show menu" after it.
        expect(button.label, slug == 'good-popup' ? '' : 'Sort');
        expect(button.tooltip, switch (slug) {
          'good-popup' => 'Sort',
          'bad-popup-child' => 'Show menu',
          _ => '',
        });
        expect(button.flagsCollection.isButton, slug != 'bad-popup-child');
        expect(
          button.flagsCollection.isExpanded,
          popup ? Tristate.isFalse : Tristate.none,
        );
        expect(button.role, SemanticsRole.none);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final items = [
          for (final c in sortChoices)
            '${popup ? 'menuItem ' : ''}${_id(slug, _part(c))} "$c"',
        ];
        if (popup) {
          // The menu is a route: the screen under it leaves the tree, the
          // button with it, so its expanded state is never true (FL-777).
          expect(_nodes(tester, whole: true), [
            'menu "${defaultTargetPlatform == TargetPlatform.android ? 'Popup menu' : ''}"',
            ...items,
            // The route's barrier, which a tap closes the menu on.
            '"Dismiss menu"',
          ]);
          expect(nodeById(_id(slug, 'open')), findsNothing);
          for (final c in sortChoices) {
            expect(
              dataById(_id(slug, _part(c))).flagsCollection.isButton,
              isTrue,
            );
          }
        } else {
          expect(_nodes(tester), [
            ...card,
            '${_id(slug, 'open')} "Sort"',
            ...items,
          ]);
          expect(
            dataById(_id(slug, 'open')).flagsCollection.isExpanded,
            Tristate.none,
          );
          for (final c in sortChoices) {
            final item = dataById(_id(slug, _part(c)));
            expect(item.role, SemanticsRole.none);
            expect(item.flagsCollection.isButton, isFalse);
          }
        }
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect. Written to fail when the button becomes a button: the
    // same read finds good-popup's.
    testWidgets('bad-popup-child: the button is not a button (FL-401)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-popup-child');
      final data = dataById(_id('bad-popup-child', 'open'));
      expect(data.flagsCollection.isButton, isFalse);
      expect(data.hasAction(SemanticsAction.tap), isTrue);
      await tester.pumpWidget(const SizedBox());
      await _open(tester, 'good-popup');
      expect(
        dataById(_id('good-popup', 'open')).flagsCollection.isButton,
        isTrue,
      );
      handle.dispose();
    }, variant: _platforms);
  });

  group('the keyboard (2.1.1)', () {
    for (final slug in _autofocus) {
      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        testWidgets('$slug: ${key.keyLabel} opens the menu on its first item; '
            'Down and Up move', (tester) async {
          final handle = tester.ensureSemantics();
          await _showByKeyboard(tester, slug, key: key);
          expect(_stop(tester, slug), 'name');
          expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 2), [
            'date',
            'size',
          ]);
          expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 2), [
            'date',
            'name',
          ]);
          handle.dispose();
        }, variant: _platforms);
      }
    }

    // PopupMenuButton opens its menu with focus on the menu's route, on no
    // item: Down then goes to the first, Up to the last (FL-780).
    for (final slug in _popups) {
      testWidgets('$slug: Enter opens the menu with focus on no item, '
          'Down goes to the first and on, and Up back', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'none');
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 3), [
          'name',
          'date',
          'size',
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 2), [
          'date',
          'name',
        ]);
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in [..._autofocus, ..._popups]) {
      testWidgets('$slug: Enter on an item chooses it, closes the menu, and '
          'focus goes back to Sort', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _keys(
          tester,
          slug,
          LogicalKeyboardKey.arrowDown,
          _autofocus.contains(slug) ? 1 : 2,
        );
        expect(_stop(tester, slug), 'date');
        await _key(tester, LogicalKeyboardKey.enter);
        _expectClosed(tester, slug, sortedBy: 'Date');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Space on an item chooses it', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _keys(
          tester,
          slug,
          LogicalKeyboardKey.arrowDown,
          _autofocus.contains(slug) ? 2 : 3,
        );
        expect(_stop(tester, slug), 'size');
        await _key(tester, LogicalKeyboardKey.space);
        _expectClosed(tester, slug, sortedBy: 'Size');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Escape closes the menu and focus goes back to '
          'Sort', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 1);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug);
        handle.dispose();
      }, variant: _platforms);

      // APG: Tab leaves the menu and closes it. Here it moves between the
      // items and the menu stays open (FL-781).
      testWidgets('$slug: Tab stays in the open menu (FL-781)', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _keys(
          tester,
          slug,
          LogicalKeyboardKey.arrowDown,
          _autofocus.contains(slug) ? 0 : 1,
        );
        expect(_stop(tester, slug), 'name');
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
          'date',
          'size',
        ]);
        expect(_shown(slug), isTrue);
        handle.dispose();
      }, variant: _platforms);
    }

    // APG: Home and End move to the first and last item. In MenuAnchor's
    // and PopupMenuButton's menus they do nothing (FL-782).
    for (final slug in ['good-anchor', 'good-popup']) {
      testWidgets('$slug: Home and End do nothing (FL-782)', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _keys(
          tester,
          slug,
          LogicalKeyboardKey.arrowDown,
          slug == 'good-anchor' ? 1 : 2,
        );
        expect(_stop(tester, slug), 'date');
        expect(await _keys(tester, slug, LogicalKeyboardKey.end, 1), ['date']);
        expect(await _keys(tester, slug, LogicalKeyboardKey.home, 1), ['date']);
        // The positive control: the arrow keys still move.
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 1), [
          'size',
        ]);
        handle.dispose();
      }, variant: _platforms);
    }

    // CupertinoMenuAnchor's panel does what the APG pattern says for Home
    // and End (the probe's m12 measured End). Opened with Space, which
    // opens it on every platform (Enter does not on the web, FL-002).
    testWidgets('good-cupertino: End goes to the last item and Home to the '
        'first', (tester) async {
      const slug = 'good-cupertino';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug, key: LogicalKeyboardKey.space);
      expect(_stop(tester, slug), 'name');
      expect(await _keys(tester, slug, LogicalKeyboardKey.end, 1), ['size']);
      expect(await _keys(tester, slug, LogicalKeyboardKey.home, 1), ['name']);
      handle.dispose();
    }, variant: _platforms);

    // The defect. Enter and Space open the menu and leave focus on Sort, and
    // ten Tabs never enter it: the menu's panel is a focus scope of its own
    // (FL-778). Then, in the same test, the positive control: Escape from
    // Sort closes the menu, so keys arrive and the menu was there. Written
    // to fail when focus moves into the menu or Tab reaches an item.
    for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
      testWidgets('bad-no-autofocus: ${key.keyLabel} leaves focus on Sort, '
          'and Tab never reaches an item (FL-778)', (tester) async {
        const slug = 'bad-no-autofocus';
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug, key: key);
        expect(_stop(tester, slug), 'open');
        final items = sortChoices.map(_part).toSet();
        final tabs = await _keys(tester, slug, LogicalKeyboardKey.tab, 10);
        expect(tabs.toSet().intersection(items), isEmpty, reason: '$tabs');
        expect(tabs, contains('open'));
        await _expectStillShown(tester, slug);
        for (var i = 0; i < 10 && _stop(tester, slug) != 'open'; i++) {
          await _key(tester, LogicalKeyboardKey.tab);
        }
        expect(_stop(tester, slug), 'open');
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug);
        handle.dispose();
      }, variant: _platforms);
    }

    // The arrow keys move by the screen's geometry, not by the menu: Up
    // from Sort goes to Share, above it, and Down goes to Name only where
    // the menu is what is nearest below Sort. Which it is depends on where
    // Sort is on the screen, so the test reads it from the items' places:
    // the probe's m01, with a button between, went to that button.
    testWidgets('bad-no-autofocus: the arrow keys from Sort go by the '
        'screen, not by the menu (FL-778)', (tester) async {
      const slug = 'bad-no-autofocus';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.arrowUp, 1), [
        'next',
      ]);
      await _expectStillShown(tester, slug);
      await _key(tester, LogicalKeyboardKey.tab);
      expect(_stop(tester, slug), 'open');
      final sort = tester.getRect(byId(_id(slug, 'open')));
      final name = tester.getRect(byId(_id(slug, 'name')));
      final below = name.top >= sort.center.dy;
      final down = await _keys(tester, slug, LogicalKeyboardKey.arrowDown, 1);
      expect(down.single == 'name', below, reason: '$down; $sort; $name');
      handle.dispose();
    }, variant: _platforms);

    // FL-778: once focus has left Sort, Escape closes nothing.
    testWidgets('bad-no-autofocus: Escape from Share leaves the menu open', (
      tester,
    ) async {
      const slug = 'bad-no-autofocus';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(
        await _keys(tester, slug, LogicalKeyboardKey.tab, 1, shift: true),
        ['next'],
      );
      expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
      await _expectStillShown(tester, slug);
      handle.dispose();
    }, variant: _platforms);

    // bad-popup-child's defect is its role: its keys are good-popup's.
    testWidgets('bad-popup-child: Tab reaches the button, and Escape closes '
        'its menu with focus back on it', (tester) async {
      const slug = 'bad-popup-child';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
      _expectClosed(tester, slug);
      handle.dispose();
    }, variant: _platforms);
  });

  group('the pointer', () {
    for (final slug in _all) {
      testWidgets('$slug: a tap on an item chooses it and closes the menu', (
        tester,
      ) async {
        await _showByTap(tester, slug);
        await tester.tap(byId(_id(slug, 'date')));
        await tester.pumpAndSettle();
        expect(_gone(slug), isTrue);
        expect(_sortedBy(tester, slug), 'Date');
      });
    }
  });

  group('Back and the escape gesture (popRoute)', () {
    // PopupMenuButton's menu is a route: popRoute closes it, and the
    // screen stays.
    for (final slug in _popups) {
      testWidgets('$slug: popRoute closes the menu and the screen stays', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        _expectClosed(tester, slug);
        handle.dispose();
      });
    }

    // An anchor's menu is an overlay that is not a route: popRoute takes
    // the user off the screen with the menu open (FL-481). First, in the
    // same test, Escape closes the menu on the example's screen.
    for (final slug in _anchors) {
      testWidgets('$slug: popRoute leaves the screen with the menu open '
          '(FL-481)', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug);
        await _key(tester, LogicalKeyboardKey.enter);
        expect(_shown(slug), isTrue);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(byId(_id(slug, 'status')), findsNothing);
        expect(_gone(slug), isTrue);
        expect(find.text('Good examples'), findsOneWidget);
        handle.dispose();
      });
    }
  });
}

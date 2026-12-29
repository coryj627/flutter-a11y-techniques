import 'dart:math' as math;

import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i14_scrolling_regions/examples.dart';
import 'package:flutter_a11y_techniques/techniques/i14_scrolling_regions/i14_scrolling_regions.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I14 Scrolling regions (docs/specs/I14-scrolling-regions.md,
/// section 6): which keys scroll which view, what Tab reaches, what a tap on
/// the scrollbar's track does, and what the framework does not offer
/// (FL-820, FL-821, FL-822), each written to fail when Flutter changes it.
/// The keys here are the framework's own maps for Android and iOS; the map a
/// browser gets, and which view is primary there, are measured in the web
/// spec.
final _open = exampleOpener(i14ScrollingRegions);

const _good = [
  'good-material',
  'good-cupertino',
  'good-controls-inside',
  'good-sideways-cards',
];
const _all = [..._good, 'bad-text-box', 'bad-own-controller'];

/// The examples that open a screen of their own.
const _screens = {'good-material', 'good-cupertino', 'bad-own-controller'};

const _phones = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

/// The identifiers of the parts of the terms on a screen of its own.
final _screenParts = [
  for (final part in [...terms, ...moreTerms])
    part.$1.toLowerCase().split(' ').first,
];

Finder _part(String slug, String name) => find.byWidgetPredicate(
  (w) => w is Semantics && w.properties.identifier == 'i14-$slug-$name',
);

/// The position of the scroll view inside [within], or of the only one of
/// the route on top.
ScrollPosition _position(WidgetTester tester, Finder within) => tester
    .state<ScrollableState>(
      find.descendant(of: within, matching: find.byType(Scrollable)).last,
    )
    .position;

/// The scroll view of the terms: on the screen the example opened, or in
/// its box.
ScrollPosition _terms(WidgetTester tester, String slug) =>
    Scrollable.of(tester.element(_part(slug, 'booking'))).position;

Future<void> _openScreen(WidgetTester tester, String slug) async {
  await tester.ensureVisible(byId('i14-$slug-open'));
  await tester.pumpAndSettle();
  await tester.tap(byId('i14-$slug-open'));
  await tester.pumpAndSettle();
  expect(_part(slug, 'booking'), findsOneWidget, reason: '$slug opened');
}

Future<void> _press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

/// Command+Down or Command+Up: iOS's keys for scrolling by a line.
Future<void> _pressWithCommand(
  WidgetTester tester,
  LogicalKeyboardKey key,
) async {
  await tester.sendKeyDownEvent(LogicalKeyboardKey.metaLeft);
  await tester.sendKeyEvent(key);
  await tester.sendKeyUpEvent(LogicalKeyboardKey.metaLeft);
  await tester.pumpAndSettle();
}

/// The test identifier of what has focus, or null.
String? _focused() {
  final context = FocusManager.instance.primaryFocus?.context;
  String? id;
  context?.visitAncestorElements((e) {
    final key = e.widget.key;
    if (key is ValueKey<String> && key.value.startsWith('i14-')) {
      id = key.value;
      return false;
    }
    return true;
  });
  return id;
}

/// Whether focus is on the shown screen's Back button.
bool _onBack() {
  final context = FocusManager.instance.primaryFocus?.context;
  return context != null &&
      (context.findAncestorWidgetOfExactType<BackButton>() != null ||
          context
                  .findAncestorWidgetOfExactType<
                    CupertinoNavigationBarBackButton
                  >() !=
              null);
}

/// How much of something is in view.
enum _Seen { whole, cut, none }

/// How much of [part], a control's full rectangle, is inside every one of
/// [clips], to a pixel.
_Seen _seen(Rect part, List<Rect> clips) {
  final left = clips.fold(part, (a, b) => a.intersect(b));
  if (part.isEmpty || left.width <= 0 || left.height <= 0) return _Seen.none;
  return left.width >= part.width - 1 && left.height >= part.height - 1
      ? _Seen.whole
      : _Seen.cut;
}

/// Whether [part] is out of [view] because the view was scrolled: the view
/// itself is all in view, inside [clips].
bool _scrolledAway(Rect part, Rect view, List<Rect> clips) =>
    _seen(view, clips) == _Seen.whole && _seen(part, [view]) == _Seen.none;

/// Whether the stretches [pieces] of something, each from and to, are
/// together all of its [height], to a pixel.
bool _coverAll(List<(double, double)> pieces, double height) {
  var reach = 0.0;
  for (final (from, to) in [...pieces]..sort((a, b) => a.$1.compareTo(b.$1))) {
    if (from <= reach + 1) reach = math.max(reach, to);
  }
  return reach >= height - 1;
}

/// Every semantics node inside [node], in order, but for those merged into
/// another.
List<SemanticsNode> _inside(SemanticsNode node) {
  final found = <SemanticsNode>[];
  node.visitChildren((child) {
    if (!child.isMergedIntoParent) found.addAll([child, ..._inside(child)]);
    return true;
  });
  return found;
}

Rect _screen(WidgetTester tester) =>
    Offset.zero & tester.view.physicalSize / tester.view.devicePixelRatio;

Rect _rect(BuildContext context) {
  final box = context.findRenderObject()! as RenderBox;
  return MatrixUtils.transformRect(
    box.getTransformTo(null),
    Offset.zero & box.size,
  );
}

/// What clips [context]: the scroll views round it, the nearest first, and
/// the screen.
List<Rect> _clips(WidgetTester tester, BuildContext context) => [
  for (
    var view = Scrollable.maybeOf(context);
    view != null;
    view = Scrollable.maybeOf(view.context)
  )
    _rect(view.context),
  _screen(tester),
];

/// How much of what [finder] finds is in view.
_Seen _seenOf(WidgetTester tester, Finder finder) =>
    _seen(tester.getRect(finder), _clips(tester, tester.element(finder)));

/// How much of what has focus is in view.
_Seen _focusSeen(WidgetTester tester) {
  final node = FocusManager.instance.primaryFocus!;
  return _seen(node.rect, _clips(tester, node.context!));
}

/// Whether what has focus is out of its own scroll view, by its scrolling.
bool _focusScrolledAway(WidgetTester tester) {
  final node = FocusManager.instance.primaryFocus!;
  final [view, ...round] = _clips(tester, node.context!);
  return _scrolledAway(node.rect, view, round);
}

/// The rectangle of the scroll view round [finder].
Rect _view(WidgetTester tester, Finder finder) => tester.getRect(
  find.byWidget(Scrollable.of(tester.element(finder.first)).widget),
);

double _contrast(Color a, Color b) {
  final x = a.computeLuminance(), y = b.computeLuminance();
  return (math.max(x, y) + 0.05) / (math.min(x, y) + 0.05);
}

/// A bare app with [child], 400 by 600.
Future<void> _pumpBare(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(400, 600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
  await tester.pumpAndSettle();
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(i14ScrollingRegions.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in i14ScrollingRegions.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      i14ScrollingRegions.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
  });

  test('the checks of what is in view tell all of a control from a piece of '
      'it, and from what an edge round its view cuts', () {
    const view = Rect.fromLTWH(16, 200, 288, 240);
    const page = Rect.fromLTWH(0, 56, 320, 500);
    const screen = Rect.fromLTWH(0, 0, 320, 640);
    const wide = Rect.fromLTWH(-900, -900, 3000, 3000);
    const round = [view, page, screen];
    for (final size in const [Size(200, 96), Size(110, 48)]) {
      final Size(width: w, height: h) = size;
      _Seen seen(double left, double top, [List<Rect> clips = round]) =>
          _seen(Offset(left, top) & size, clips);
      expect(seen(28, 300), _Seen.whole, reason: '$size');
      expect(seen(16, 200), _Seen.whole, reason: "$size, at the view's corner");
      for (final (side, left, top) in [
        ('left', -4.0, 300.0),
        ('right', 304 - w + 20, 300.0),
        ('top', 28.0, 180.0),
        ('bottom', 28.0, 440 - h + 20),
      ]) {
        for (final (what, clips) in const [
          ('view', round),
          ('page round it', [wide, view, wide]),
          ('screen', [wide, view]),
        ]) {
          final reason = "$size past the $what's $side";
          expect(seen(left, top, clips), _Seen.cut, reason: reason);
        }
      }
      for (final (left, top) in [
        (-200.0, 300.0),
        (304.0, 300.0),
        (28.0, 100.0),
        (28.0, 440.0),
      ]) {
        expect(seen(left, top), _Seen.none, reason: '$size at $left, $top');
      }
      const below = Rect.fromLTWH(16, 700, 288, 240);
      expect(
        seen(28, 750, const [below, screen]),
        _Seen.none,
        reason: '$size in a view off the screen',
      );
      final part = const Offset(28, 1000) & size;
      expect(_scrolledAway(part, view, const [page, screen]), isTrue);
      expect(_scrolledAway(part, below, const [screen]), isFalse);
      expect(
        _scrolledAway(part, const Rect.fromLTWH(16, 500, 288, 240), round),
        isFalse,
        reason: 'the view is half off the page',
      );
      final piece = Offset(28, 201 - h) & size;
      expect(_scrolledAway(piece, view, const [page, screen]), isFalse);
    }
    expect(_seen(Rect.zero, const [screen]), _Seen.none);
    expect(_coverAll([(72, 96), (0, 72)], 96), isTrue);
    expect(_coverAll([(0, 40), (72, 96)], 96), isFalse);
    expect(_coverAll([(0, 72)], 96), isFalse);
    expect(_coverAll([(24, 96)], 96), isFalse);
    expect(_coverAll([], 96), isFalse);
  });

  group('every example', () {
    for (final slug in _all) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug: the example, and the screen it opens, meet the '
            'guidelines (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check({bool labeled = true}) async {
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
            if (labeled) {
              await expectLater(
                tester,
                meetsGuideline(labeledTapTargetGuideline),
              );
            }
            await expectLater(tester, meetsGuideline(textContrastGuideline));
          }

          await check();
          if (_screens.contains(slug)) {
            await _openScreen(tester, slug);
            // Cupertino's own Back button takes the tap on a node with no
            // name (FL-303, asserted in S06).
            await check(labeled: slug != 'good-cupertino');
          }
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen nothing '
          'overflows', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        if (_screens.contains(slug)) await _openScreen(tester, slug);
        expect(tester.takeException(), isNull);
      });
    }
  });

  // The defect of bad-text-box is here: no control in the box. That of
  // bad-own-controller is not: its semantics are good-material's, and only
  // the keys tell the two apart (R1, below).
  group('semantics', () {
    Matcher text((String, String) part) => isSemantics(
      label: '${part.$1}\n${part.$2}',
      isButton: false,
      isFocusable: false,
      hasTapAction: false,
    );
    Matcher button(String name) => isSemantics(
      label: name,
      isButton: true,
      isFocusable: true,
      isEnabled: true,
      hasTapAction: true,
    );
    const boats = ['Alder', 'Birch', 'Cedar', 'Elm', 'Fern', 'Hazel'];
    for (final (slug, what, inside) in [
      for (final slug in _screens)
        (slug, 'text alone', [...terms, ...moreTerms].map(text)),
      (
        'good-controls-inside',
        'a named button after each part',
        [
          for (final part in terms) ...[text(part), button('Save ${part.$1}')],
        ],
      ),
      (
        'good-sideways-cards',
        'a named button for each card',
        boats.map(button),
      ),
      ('bad-text-box', 'text and no control', terms.map(text)),
    ]) {
      testWidgets('$slug: the scroll view can be scrolled on from its start, '
          'has no name and takes no focus (FL-820), and holds $what', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        if (_screens.contains(slug)) await _openScreen(tester, slug);
        final sideways = slug == 'good-sideways-cards';
        final first = nodeById('i14-$slug-${sideways ? 'alder' : 'booking'}');
        final view = first.evaluate().single.parent!;
        expect(
          view,
          isSemantics(
            label: '',
            isFocusable: false,
            hasScrollUpAction: !sideways,
            hasScrollDownAction: false,
            hasScrollLeftAction: sideways,
            hasScrollRightAction: false,
          ),
        );
        expect(_inside(view), inside.toList());
        handle.dispose();
      }, variant: _phones);
    }
  });

  group('a screen of text (R1)', () {
    for (final slug in ['good-material', 'good-cupertino']) {
      testWidgets('$slug: Page Down brings every part into view and Page Up '
          'goes back, with focus nowhere, on Back, and on Done', (
        tester,
      ) async {
        await _open(tester, slug);
        await _openScreen(tester, slug);
        final terms = _terms(tester, slug);
        expect(terms.maxScrollExtent, greaterThan(100));

        Future<void> through(String where) async {
          final seen = <String>{};
          for (var i = 0; i < 12; i++) {
            for (final name in _screenParts) {
              if (_seenOf(tester, _part(slug, name)) == _Seen.whole) {
                seen.add(name);
              }
            }
            if (terms.pixels == terms.maxScrollExtent) break;
            await _press(tester, LogicalKeyboardKey.pageDown);
          }
          expect(terms.pixels, terms.maxScrollExtent, reason: where);
          expect(seen, _screenParts.toSet(), reason: where);
          for (var i = 0; i < 12 && terms.pixels > 0; i++) {
            await _press(tester, LogicalKeyboardKey.pageUp);
          }
          expect(terms.pixels, 0, reason: where);
        }

        await through('focus nowhere');
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_onBack(), isTrue);
        await through('focus on Back');
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-$slug-done');
        await through('focus on Done');
        // Done closes the screen.
        await _press(tester, LogicalKeyboardKey.enter);
        expect(_part(slug, 'booking'), findsNothing);
      }, variant: _phones);

      testWidgets('$slug: Command+Down and Command+Up scroll it on iOS', (
        tester,
      ) async {
        await _open(tester, slug);
        await _openScreen(tester, slug);
        final terms = _terms(tester, slug);
        await _pressWithCommand(tester, LogicalKeyboardKey.arrowDown);
        expect(terms.pixels, 50);
        await _pressWithCommand(tester, LogicalKeyboardKey.arrowUp);
        expect(terms.pixels, 0);
      }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
    }

    testWidgets('bad-own-controller: no scroll key moves the text, with '
        'focus nowhere, on Back, or on Done; a drag does', (tester) async {
      const slug = 'bad-own-controller';
      await _open(tester, slug);
      await _openScreen(tester, slug);
      final terms = _terms(tester, slug);
      expect(terms.maxScrollExtent, greaterThan(100));
      for (var stop = 0; stop < 3; stop++) {
        if (stop == 1) {
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_onBack(), isTrue);
        }
        if (stop == 2) {
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-$slug-done');
        }
        // Not the arrows alone, which move focus on a phone.
        for (final key in [
          LogicalKeyboardKey.pageDown,
          LogicalKeyboardKey.end,
        ]) {
          await _press(tester, key);
          expect(terms.pixels, 0, reason: 'stop $stop, ${key.keyLabel}');
        }
        await _pressWithCommand(tester, LogicalKeyboardKey.arrowDown);
        expect(terms.pixels, 0, reason: 'stop $stop, Command+Down');
        await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
        await tester.pumpAndSettle();
        expect(terms.pixels, 0, reason: 'stop $stop, Control+Down');
      }
      await tester.drag(_part(slug, 'booking'), const Offset(0, -200));
      await tester.pumpAndSettle();
      expect(terms.pixels, greaterThan(100), reason: 'the view can scroll');
    }, variant: _phones);

    testWidgets(
      'by default a scroll view is the primary one on a phone and '
      'not on a desktop platform, where primary: true makes it so',
      (tester) async {
        final phone = defaultTargetPlatform == TargetPlatform.android;
        Future<double> pageDown({required bool? primary}) async {
          await _pumpBare(
            tester,
            SingleChildScrollView(
              key: ValueKey(primary),
              primary: primary,
              child: const SizedBox(height: 3000, width: 300),
            ),
          );
          await _press(tester, LogicalKeyboardKey.pageDown);
          return _position(tester, find.byType(Scaffold)).pixels;
        }

        expect(await pageDown(primary: null), phone ? greaterThan(100) : 0);
        expect(await pageDown(primary: true), greaterThan(100));
      },
      variant: const TargetPlatformVariant({
        TargetPlatform.android,
        TargetPlatform.macOS,
        TargetPlatform.windows,
        TargetPlatform.linux,
      }),
    );
  });

  group('a box of text on a page (R1)', () {
    testWidgets('good-controls-inside: Tab goes through the box button by '
        'button, each scrolled into view, and then to Continue', (
      tester,
    ) async {
      const slug = 'good-controls-inside';
      await _open(tester, slug);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_onBack(), isTrue);
      final box = _terms(tester, slug);
      for (final part in terms) {
        await _press(tester, LogicalKeyboardKey.tab);
        final id = 'i14-$slug-save-${part.$1.toLowerCase()}';
        expect(_focused(), id);
        expect(
          // What takes focus, without the room round it that makes the
          // button's touch target 48 pixels high.
          _focusSeen(tester),
          _Seen.whole,
          reason: '$id is in view',
        );
      }
      expect(box.pixels, greaterThan(100));
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-$slug-continue');
      await _press(tester, LogicalKeyboardKey.enter);
      expect(find.text('Last pressed: Continue'), findsOneWidget);
    }, variant: _phones);

    testWidgets('good-controls-inside: with focus on a button in the box '
        'Page Down brings every part into view', (tester) async {
      const slug = 'good-controls-inside';
      await _open(tester, slug);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-$slug-save-booking');
      final box = _terms(tester, slug);
      // A part may be cut at one stop and go on at the next: what is seen of
      // each, from its top.
      final view = _view(tester, _part(slug, 'booking'));
      expect(_seen(view, [_screen(tester)]), _Seen.whole);
      final seen = {for (final part in terms) part.$1: <(double, double)>[]};
      Rect partRect(String name) =>
          tester.getRect(_part(slug, name.toLowerCase()));
      for (var i = 0; i < 12; i++) {
        for (final name in seen.keys) {
          final part = partRect(name);
          expect(part.left, greaterThanOrEqualTo(view.left));
          expect(part.right, lessThanOrEqualTo(view.right));
          if (_seen(part, [view]) == _Seen.none) continue;
          seen[name]!.add((
            math.max(0, view.top - part.top),
            math.min(part.height, view.bottom - part.top),
          ));
        }
        if (box.pixels == box.maxScrollExtent) break;
        await _press(tester, LogicalKeyboardKey.pageDown);
      }
      expect(box.pixels, box.maxScrollExtent);
      for (final MapEntry(key: name, value: pieces) in seen.entries) {
        expect(
          _coverAll(pieces, partRect(name).height),
          isTrue,
          reason: 'all of $name: $pieces',
        );
      }
    }, variant: _phones);

    testWidgets('bad-text-box: Tab goes past the box to Continue and back, '
        'and no key scrolls it; a drag does (FL-820)', (tester) async {
      const slug = 'bad-text-box';
      await _open(tester, slug);
      final box = _terms(tester, slug);
      expect(box.maxScrollExtent, greaterThan(100));
      Future<void> keys(String where) async {
        await _press(tester, LogicalKeyboardKey.pageDown);
        expect(box.pixels, 0, reason: '$where, Page Down');
        await _press(tester, LogicalKeyboardKey.pageUp);
        await _pressWithCommand(tester, LogicalKeyboardKey.arrowDown);
        expect(box.pixels, 0, reason: '$where, Command+Down');
        await _pressWithCommand(tester, LogicalKeyboardKey.arrowUp);
      }

      await keys('focus nowhere');
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_onBack(), isTrue);
      await keys('focus on Back');
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-$slug-continue', reason: 'past the box');
      await keys('focus on Continue');
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await _press(tester, LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(_onBack(), isTrue, reason: 'past the box again');
      expect(box.pixels, 0);
      await tester.ensureVisible(byId('i14-$slug-continue'));
      await tester.pumpAndSettle();
      await tester.dragFrom(
        _view(tester, _part(slug, 'booking')).center,
        const Offset(0, -150),
      );
      await tester.pumpAndSettle();
      expect(box.pixels, greaterThan(100), reason: 'the box can scroll');
    }, variant: _phones);
  });

  group('sideways cards (R3, R4)', () {
    const slug = 'good-sideways-cards';
    const boats = ['alder', 'birch', 'cedar', 'elm', 'fern', 'hazel'];

    testWidgets('Tab brings every card wholly into view on a 320 pixel '
        'screen, and each fits it', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug);
      await _press(tester, LogicalKeyboardKey.tab);
      for (final boat in boats) {
        await _press(tester, LogicalKeyboardKey.tab);
        final id = 'i14-$slug-$boat';
        expect(_focused(), id);
        final card = tester.getRect(byId(id));
        expect(card.width, lessThanOrEqualTo(288));
        expect(_seenOf(tester, byId(id)), _Seen.whole, reason: id);
      }
      await _press(tester, LogicalKeyboardKey.enter);
      expect(find.text('Chosen boat: Hazel'), findsOneWidget);
    }, variant: _phones);

    testWidgets('one tap on the scrollbar\'s track moves the row by most of '
        'its width, to the end and back', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug);
      await tester.ensureVisible(byId('i14-$slug-alder'));
      await tester.pumpAndSettle();
      final row = Scrollable.of(tester.element(byId('i14-$slug-alder')))
          .position;
      final bar = tester.getRect(find.byType(RawScrollbar).last);
      final right = bar.bottomRight + const Offset(-4, -8);
      final left = bar.bottomLeft + const Offset(4, -8);
      expect(row.maxScrollExtent, greaterThan(100));
      var taps = 0;
      while (row.pixels < row.maxScrollExtent && taps < 9) {
        final from = row.pixels;
        await tester.tapAt(right);
        await tester.pumpAndSettle();
        taps++;
        expect(
          row.pixels - from,
          closeTo(
            math.min(row.viewportDimension * 0.8, row.maxScrollExtent - from),
            1,
          ),
        );
      }
      expect(row.pixels, row.maxScrollExtent);
      while (row.pixels > 0 && taps < 18) {
        await tester.tapAt(left);
        await tester.pumpAndSettle();
        taps++;
      }
      expect(row.pixels, 0);
      expect(find.text('Chosen boat: none'), findsOneWidget);
      // A tap on a card, next to the bar's room, is the card's.
      await tester.tapAt(
        tester.getRect(byId('i14-$slug-alder')).bottomCenter -
            const Offset(0, 2),
      );
      await tester.pumpAndSettle();
      expect(find.text('Chosen boat: Alder'), findsOneWidget);
    }, variant: _phones);

    for (final brightness in Brightness.values) {
      testWidgets('the scrollbar\'s thumb, and its track\'s edge, are 3:1 '
          'against what is next to them (${brightness.name})', (tester) async {
        await _open(tester, slug, brightness: brightness);
        final bar = tester.widget<RawScrollbar>(find.byType(RawScrollbar).last);
        final page = Theme.of(tester.element(byId('i14-$slug-alder')))
            .colorScheme
            .surface;
        expect(
          _contrast(bar.thumbColor!, bar.trackColor!),
          greaterThanOrEqualTo(3),
        );
        expect(_contrast(bar.trackBorderColor!, page), greaterThanOrEqualTo(3));
      });
    }
  });

  group('after the view was scrolled away from focus (FL-826)', () {
    /// The rectangle of what has focus.
    Rect focus() => FocusManager.instance.primaryFocus!.rect;

    Future<void> shiftTab(WidgetTester tester) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await _press(tester, LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    }

    /// The mouse's wheel over [at], until [view] is at its end or its start.
    Future<void> wheel(
      WidgetTester tester,
      Offset at,
      ScrollPosition view, {
      required bool toEnd,
    }) async {
      final by = toEnd ? 4000.0 : -4000.0;
      await tester.sendEventToBinding(
        PointerScrollEvent(
          position: at,
          scrollDelta: view.axis == Axis.vertical
              ? Offset(0, by)
              : Offset(by, 0),
        ),
      );
      await tester.pumpAndSettle();
      expect(view.pixels, toEnd ? view.maxScrollExtent : 0);
    }

    for (final how in ['the scroll keys', 'the wheel']) {
      testWidgets('good-controls-inside: after $how Tab and Shift+Tab bring '
          'the next button into view', (tester) async {
        const slug = 'good-controls-inside';
        await _open(tester, slug);
        await tester.ensureVisible(byId('i14-$slug-continue'));
        await tester.pumpAndSettle();
        final box = _terms(tester, slug);
        final view = _view(tester, _part(slug, 'booking'));
        Future<void> scroll({required bool toEnd}) async {
          if (how == 'the wheel') {
            return wheel(tester, view.center, box, toEnd: toEnd);
          }
          for (var i = 0; i < 12; i++) {
            await _press(
              tester,
              toEnd ? LogicalKeyboardKey.pageDown : LogicalKeyboardKey.pageUp,
            );
          }
          expect(box.pixels, toEnd ? box.maxScrollExtent : 0);
        }

        await _press(tester, LogicalKeyboardKey.tab);
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-$slug-save-booking');
        await scroll(toEnd: true);
        expect(_focusScrolledAway(tester), isTrue, reason: 'scrolled away');
        for (final part in terms.skip(1)) {
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-$slug-save-${part.$1.toLowerCase()}');
          expect(_focusSeen(tester), _Seen.whole, reason: 'Tab, ${part.$1}');
        }
        await scroll(toEnd: false);
        expect(_focusScrolledAway(tester), isTrue, reason: 'scrolled away');
        for (final part in terms.reversed.skip(1)) {
          await shiftTab(tester);
          expect(_focused(), 'i14-$slug-save-${part.$1.toLowerCase()}');
          expect(
            _focusSeen(tester),
            _Seen.whole,
            reason: 'Shift+Tab, ${part.$1}',
          );
        }
      }, variant: _phones);
    }

    // A small screen and large text, so that the page scrolls well past the
    // box: bringing the box's button into the box moves it down the page.
    for (final toEnd in [true, false]) {
      final key = toEnd ? 'Tab' : 'Shift+Tab';
      testWidgets(
        'good-controls-inside: with the box scrolled away from focus and the '
        'page at its ${toEnd ? 'start' : 'end'}, $key shows the next button in '
        'the box and on the page',
        (tester) async {
          const slug = 'good-controls-inside';
          tester.view.physicalSize = const Size(320, 568);
          tester.view.devicePixelRatio = 1;
          addTearDown(tester.view.reset);
          await _open(tester, slug, textScale: 2);
          final box = _terms(tester, slug);
          final boxed = find.byWidget(
            Scrollable.of(tester.element(_part(slug, 'booking'))).widget,
          );
          final page = Scrollable.of(tester.element(boxed));
          final pageView = tester.getRect(find.byWidget(page.widget));
          final saves = [
            for (final part in toEnd ? terms : terms.reversed)
              'i14-$slug-save-${part.$1.toLowerCase()}',
          ];
          for (var i = 0; _focused() != saves.first; i++) {
            expect(i, lessThan(10));
            await _press(tester, LogicalKeyboardKey.tab);
          }
          for (var i = 0; i < 40; i++) {
            await _press(
              tester,
              toEnd ? LogicalKeyboardKey.pageDown : LogicalKeyboardKey.pageUp,
            );
          }
          expect(box.pixels, toEnd ? box.maxScrollExtent : 0);
          for (final save in saves.skip(1)) {
            // Over the page's margin, beside the box.
            await wheel(
              tester,
              Offset(4, pageView.center.dy),
              page.position,
              toEnd: !toEnd,
            );
            toEnd
                ? await _press(tester, LogicalKeyboardKey.tab)
                : await shiftTab(tester);
            expect(_focused(), save);
            expect(
              _focusSeen(tester),
              _Seen.whole,
              reason:
                  '$save in the box and on the page: ${focus()} of '
                  '${tester.getRect(boxed)} and $pageView',
            );
          }
        },
        variant: _phones,
      );
    }

    testWidgets('good-sideways-cards: after the wheel Tab and Shift+Tab bring '
        'the next card into view', (tester) async {
      const slug = 'good-sideways-cards';
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug);
      final first = byId('i14-$slug-alder');
      await tester.ensureVisible(first);
      await tester.pumpAndSettle();
      final row = Scrollable.of(tester.element(first)).position;
      final view = _view(tester, first);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-$slug-alder');
      await wheel(tester, view.center, row, toEnd: true);
      expect(_focusScrolledAway(tester), isTrue, reason: 'scrolled away');
      for (final boat in ['birch', 'cedar', 'elm', 'fern', 'hazel']) {
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-$slug-$boat');
        expect(_focusSeen(tester), _Seen.whole, reason: 'Tab, $boat');
      }
      await wheel(tester, view.center, row, toEnd: false);
      expect(_focusScrolledAway(tester), isTrue, reason: 'scrolled away');
      for (final boat in ['fern', 'elm', 'cedar', 'birch', 'alder']) {
        await shiftTab(tester);
        expect(_focused(), 'i14-$slug-$boat');
        expect(_focusSeen(tester), _Seen.whole, reason: 'Shift+Tab, $boat');
      }
    }, variant: _phones);

    /// A page with a button, a box of eight controls [height] high, and
    /// another button, with [focusInView] on the box's group and on the
    /// page's, or the default.
    Future<ScrollPosition> pumpBox(
      WidgetTester tester, {
      required bool inBox,
      required bool onPage,
      double height = 48,
    }) async {
      FocusTraversalPolicy policy(bool ours) => ReadingOrderTraversalPolicy(
        requestFocusCallback: ours ? focusInView : null,
      );
      Widget button(String name, double height) => SizedBox(
        height: height,
        child: TextButton(
          key: ValueKey('i14-$name'),
          onPressed: () {},
          child: Text(name),
        ),
      );
      await _pumpBare(
        tester,
        FocusTraversalGroup(
          policy: policy(onPage),
          child: Column(
            children: [
              button('before', 48),
              SizedBox(
                height: 200,
                child: FocusTraversalGroup(
                  policy: policy(inBox),
                  child: SingleChildScrollView(
                    child: Column(
                      children: [
                        for (var i = 1; i <= 8; i++) ...[
                          button('in$i', height),
                          const SizedBox(height: 100),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
              button('after', 48),
            ],
          ),
        ),
      );
      return _position(tester, find.byType(Scaffold));
    }

    for (final (inBox, onPage, inside, outside) in [
      (false, false, false, false),
      (true, false, true, false),
      (false, true, false, true),
      (true, true, true, true),
    ]) {
      testWidgets(
        'FL-826: with the callback on ${[if (inBox) 'the box', if (onPage) 'the page'].join(' and ')}'
        '${!inBox && !onPage ? 'neither group' : ''} focus is in view '
        '${inside ? '' : 'not '}inside the box and '
        '${outside ? '' : 'not '}coming into it',
        (tester) async {
          final box = await pumpBox(tester, inBox: inBox, onPage: onPage);
          final view = _view(tester, find.text('in1'));
          void expectFocus(bool inView, String reason) => inView
              ? expect(_focusSeen(tester), _Seen.whole, reason: reason)
              : expect(_focusScrolledAway(tester), isTrue, reason: reason);
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-before');
          await wheel(tester, view.center, box, toEnd: true);
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-in1');
          expectFocus(outside, 'Tab into the box');
          await wheel(tester, view.center, box, toEnd: true);
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-in2');
          expectFocus(inside, 'Tab in the box');
          for (var i = 3; i <= 9; i++) {
            await _press(tester, LogicalKeyboardKey.tab);
          }
          expect(_focused(), 'i14-after');
          await wheel(tester, view.center, box, toEnd: false);
          await shiftTab(tester);
          expect(_focused(), 'i14-in8');
          expectFocus(outside, 'Shift+Tab into it');
          await wheel(tester, view.center, box, toEnd: false);
          await shiftTab(tester);
          expect(_focused(), 'i14-in7');
          expectFocus(inside, 'Shift+Tab in the box');
        },
        variant: _phones,
      );
    }

    testWidgets('focusInView shows the start of a control taller than the '
        'view, with Tab and with Shift+Tab', (tester) async {
      final box = await pumpBox(tester, inBox: true, onPage: true, height: 300);
      final view = _view(tester, find.text('in1'));
      expect(_seen(view, [_screen(tester)]), _Seen.whole);
      await _press(tester, LogicalKeyboardKey.tab);
      for (var i = 1; i <= 3; i++) {
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-in$i');
        expect(focus().top, closeTo(view.top, 1), reason: 'Tab, in$i');
      }
      await wheel(tester, view.center, box, toEnd: false);
      await shiftTab(tester);
      expect(_focused(), 'i14-in2');
      expect(focus().top, closeTo(view.top, 1), reason: 'Shift+Tab');
    }, variant: _phones);
  });

  group('FL-820: no scroll view takes keyboard focus', () {
    const text = Text('Only text');
    final views = <String, Widget>{
      'SingleChildScrollView': const SingleChildScrollView(
        child: SizedBox(height: 900, child: text),
      ),
      'ListView': ListView(
        children: const [SizedBox(height: 900, child: text)],
      ),
      'GridView': GridView.count(
        crossAxisCount: 1,
        children: const [text, text, text],
      ),
      'CustomScrollView': const CustomScrollView(
        slivers: [
          SliverToBoxAdapter(child: SizedBox(height: 900, child: text)),
        ],
      ),
      'PageView': PageView(children: const [text, text]),
      'SingleChildScrollView in a Scrollbar': Scrollbar(
        child: ListView(children: const [SizedBox(height: 900, child: text)]),
      ),
      'NestedScrollView': NestedScrollView(
        headerSliverBuilder: (_, _) => const [SliverToBoxAdapter(child: text)],
        body: ListView(children: const [SizedBox(height: 900, child: text)]),
      ),
      'DraggableScrollableSheet': DraggableScrollableSheet(
        builder: (_, controller) => ListView(
          controller: controller,
          children: const [SizedBox(height: 900, child: text)],
        ),
      ),
      'ListWheelScrollView': ListWheelScrollView(
        itemExtent: 40,
        children: const [text, text, text],
      ),
      'InteractiveViewer': InteractiveViewer(
        constrained: false,
        child: const SizedBox(height: 900, child: text),
      ),
    };
    for (final MapEntry(key: name, value: view) in views.entries) {
      testWidgets('$name with text alone: Tab goes from the button before it '
          'to the button after it', (tester) async {
        await _pumpBare(
          tester,
          Column(
            children: [
              TextButton(
                key: const ValueKey('i14-before'),
                onPressed: () {},
                child: const Text('Before'),
              ),
              SizedBox(height: 200, child: view),
              TextButton(
                key: const ValueKey('i14-after'),
                onPressed: () {},
                child: const Text('After'),
              ),
            ],
          ),
        );
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-before');
        await _press(tester, LogicalKeyboardKey.tab);
        expect(_focused(), 'i14-after');
      });
    }
  });

  // Not scroll views: Flutter's widgets for text that can be selected, which
  // scroll their own lines. What each costs a screen reader is in FL-820.
  group('FL-820: text widgets that take focus and scroll their text', () {
    final terms = [
      for (var i = 1; i <= 40; i++) 'Line $i of the fictional terms',
    ].join('\n');

    Future<void> pumpBetween(WidgetTester tester, Widget box) => _pumpBare(
      tester,
      Column(
        children: [
          TextButton(
            key: const ValueKey('i14-before'),
            onPressed: () {},
            child: const Text('Before'),
          ),
          KeyedSubtree(key: const ValueKey('i14-box'), child: box),
          TextButton(
            key: const ValueKey('i14-after'),
            onPressed: () {},
            child: const Text('After'),
          ),
        ],
      ),
    );

    for (final name in [
      'SelectableText with a focusNode',
      'a read-only TextField',
      'a read-only CupertinoTextField',
    ]) {
      testWidgets(
        '$name is a stop of Tab, the page keys take it to its end and back, '
        'and Arrow Up brings every line into view',
        (tester) async {
          final node = FocusNode();
          final controller = TextEditingController(text: terms);
          addTearDown(node.dispose);
          addTearDown(controller.dispose);
          await pumpBetween(tester, switch (name) {
            'a read-only TextField' => TextField(
              controller: controller,
              readOnly: true,
              maxLines: 6,
            ),
            'a read-only CupertinoTextField' => CupertinoTextField(
              controller: controller,
              readOnly: true,
              maxLines: 6,
            ),
            _ => SelectableText(terms, maxLines: 6, focusNode: node),
          });
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-before');
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-box');
          final position = _position(tester, find.byType(EditableText));
          expect(position.pixels, 0);
          // Tab leaves the caret at the end of the text. On Android the page
          // keys move the caret, so the first Page Down goes to the end and
          // Page Up may pass over a line; Arrow Up goes line by line.
          for (final (key, times) in [
            (LogicalKeyboardKey.pageDown, 20),
            (LogicalKeyboardKey.pageUp, 20),
            (LogicalKeyboardKey.pageDown, 20),
            (LogicalKeyboardKey.arrowUp, 90),
          ]) {
            var largest = 0.0;
            for (var i = 0; i < times; i++) {
              final before = position.pixels;
              await _press(tester, key);
              largest = math.max(largest, (position.pixels - before).abs());
            }
            expect(
              position.pixels,
              key == LogicalKeyboardKey.pageDown ? position.maxScrollExtent : 0,
              reason: key.keyLabel,
            );
            if (key == LogicalKeyboardKey.arrowUp) {
              expect(largest, lessThan(position.viewportDimension / 2));
            }
          }
          await _press(tester, LogicalKeyboardKey.tab);
          expect(_focused(), 'i14-after');
        },
        variant: _phones,
      );
    }

    // The iOS status, and part of the Android one, lean on this.
    testWidgets('FL-820: a read-only TextField takes focus by Tab, the arrow '
        'keys bring its last line into view and back, and all of its text is '
        'in the semantics', (tester) async {
      final semantics = tester.ensureSemantics();
      // With no selection the caret would start at the end of the text, and
      // the first key would go there.
      final controller = TextEditingController.fromValue(
        TextEditingValue(
          text: terms,
          selection: const TextSelection.collapsed(offset: 0),
        ),
      );
      addTearDown(controller.dispose);
      await pumpBetween(
        tester,
        TextField(
          controller: controller,
          readOnly: true,
          maxLines: 6,
          decoration: const InputDecoration(labelText: 'Terms'),
        ),
      );
      void expectAllRead({required bool focused}) => expect(
        tester.getSemantics(find.byType(EditableText)),
        isSemantics(
          label: 'Terms',
          value: terms,
          isReadOnly: true,
          isFocused: focused,
        ),
      );
      expectAllRead(focused: false);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-box');
      expectAllRead(focused: true);
      final position = _position(tester, find.byType(EditableText));
      final end = position.maxScrollExtent;
      expect(end, greaterThan(position.viewportDimension));
      for (final (key, there) in [
        (LogicalKeyboardKey.arrowDown, end),
        (LogicalKeyboardKey.arrowUp, 0.0),
      ]) {
        for (var i = 0; i < 100; i++) {
          final before = position.pixels;
          await _press(tester, key);
          expect(
            (position.pixels - before).abs(),
            lessThan(position.viewportDimension),
            reason: 'no line is passed over',
          );
        }
        expect(position.pixels, there, reason: key.keyLabel);
      }
      semantics.dispose();
    }, variant: _phones);

    testWidgets('a SelectionArea in a scroll view takes focus and throws the '
        'box to its end, and Page Up and Page Down then move it', (
      tester,
    ) async {
      final node = FocusNode();
      final own = ScrollController();
      addTearDown(node.dispose);
      addTearDown(own.dispose);
      await pumpBetween(
        tester,
        SizedBox(
          height: 160,
          child: FocusTraversalGroup(
            child: SingleChildScrollView(
              controller: own,
              child: SelectionArea(focusNode: node, child: Text(terms)),
            ),
          ),
        ),
      );
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-before');
      expect(own.offset, 0);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(node.hasPrimaryFocus, isTrue);
      final end = own.position.maxScrollExtent;
      expect(own.offset, end);
      for (final key in [
        LogicalKeyboardKey.pageUp,
        LogicalKeyboardKey.pageDown,
      ]) {
        for (var i = 0; i < 20; i++) {
          final before = own.offset;
          await _press(tester, key);
          expect((own.offset - before).abs(), lessThan(160));
        }
        expect(own.offset, key == LogicalKeyboardKey.pageUp ? 0 : end);
      }
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-after');
    }, variant: _phones);

    testWidgets('SelectableText with no focusNode is passed by Tab', (
      tester,
    ) async {
      await pumpBetween(tester, SelectableText(terms, maxLines: 6));
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-before');
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-after');
    }, variant: _phones);
  });

  group('FL-821: a scroll key goes to the nearest scroll view only', () {
    /// A button above a box, the box with a button in it, and room to
    /// scroll the page.
    Future<void> pump(WidgetTester tester, Axis axis) => _pumpBare(
      tester,
      SingleChildScrollView(
        primary: true,
        child: Column(
          children: [
            TextButton(
              key: const ValueKey('i14-outside'),
              onPressed: () {},
              child: const Text('Outside'),
            ),
            SizedBox(
              height: 200,
              width: 300,
              child: SingleChildScrollView(
                key: const ValueKey('box'),
                scrollDirection: axis,
                child: Flex(
                  direction: axis,
                  children: [
                    TextButton(
                      key: const ValueKey('i14-inside'),
                      onPressed: () {},
                      child: const Text('Inside'),
                    ),
                    const SizedBox(width: 500, height: 500),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 3000),
          ],
        ),
      ),
    );

    ScrollPosition page(WidgetTester tester) =>
        Scrollable.of(tester.element(find.byKey(const ValueKey('i14-outside'))))
            .position;
    ScrollPosition box(WidgetTester tester) =>
        Scrollable.of(tester.element(find.byKey(const ValueKey('i14-inside'))))
            .position;

    testWidgets('in a sideways view Page Down does nothing, to it or to the '
        'page; outside it, it scrolls the page', (tester) async {
      await pump(tester, Axis.horizontal);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-inside');
      await _press(tester, LogicalKeyboardKey.pageDown);
      expect(box(tester).pixels, 0);
      expect(page(tester).pixels, 0);
      await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
      await _press(tester, LogicalKeyboardKey.tab);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
      expect(_focused(), 'i14-outside');
      await _press(tester, LogicalKeyboardKey.pageDown);
      expect(page(tester).pixels, greaterThan(100));
    }, variant: _phones);

    testWidgets('at the end of a box Page Down does not go on to the page', (
      tester,
    ) async {
      await pump(tester, Axis.vertical);
      await _press(tester, LogicalKeyboardKey.tab);
      await _press(tester, LogicalKeyboardKey.tab);
      expect(_focused(), 'i14-inside');
      for (var i = 0; i < 6; i++) {
        await _press(tester, LogicalKeyboardKey.pageDown);
      }
      expect(box(tester).pixels, box(tester).maxScrollExtent);
      expect(page(tester).pixels, 0);
    }, variant: _phones);
  });

  group('FL-822: Material\'s and Cupertino\'s scrollbars on iOS', () {
    Future<double> tapTrack(
      WidgetTester tester,
      Widget Function(ScrollController, Widget) bar,
    ) async {
      final controller = ScrollController();
      addTearDown(controller.dispose);
      await _pumpBare(
        tester,
        Align(
          alignment: Alignment.topCenter,
          child: SizedBox(
            width: 300,
            height: 100,
            child: bar(
              controller,
              SingleChildScrollView(
                controller: controller,
                scrollDirection: Axis.horizontal,
                child: const SizedBox(width: 1500, height: 100),
              ),
            ),
          ),
        ),
      );
      // As a mouse, whose reach is the bar alone, and as a finger.
      for (final kind in [PointerDeviceKind.mouse, PointerDeviceKind.touch]) {
        for (final up in [3.0, 6.0, 10.0]) {
          await tester.tapAt(Offset(340, 100 - up), kind: kind);
          await tester.pumpAndSettle();
        }
      }
      return controller.offset;
    }

    testWidgets('a tap on the track of a Scrollbar or a CupertinoScrollbar '
        'does nothing on iOS; on Android a Scrollbar with interactive: true, '
        'and on both a RawScrollbar, page', (tester) async {
      final ios = defaultTargetPlatform == TargetPlatform.iOS;
      final material = await tapTrack(
        tester,
        (c, child) => Scrollbar(
          controller: c,
          thumbVisibility: true,
          trackVisibility: true,
          interactive: true,
          child: child,
        ),
      );
      expect(material, ios ? 0 : greaterThan(100));
      final cupertino = await tapTrack(
        tester,
        (c, child) => CupertinoScrollbar(
          controller: c,
          thumbVisibility: true,
          child: child,
        ),
      );
      expect(cupertino, ios ? 0 : greaterThan(100));
      final raw = await tapTrack(
        tester,
        (c, child) => RawScrollbar(
          controller: c,
          thumbVisibility: true,
          trackVisibility: true,
          interactive: true,
          child: child,
        ),
      );
      expect(raw, greaterThan(100));
    }, variant: _phones);
  });
}

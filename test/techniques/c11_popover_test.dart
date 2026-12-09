import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c11_popover/c11_popover.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C11 Popover (docs/specs/C11-popover.md).
///
/// Every stop is named, never counted: after each key the test finds the
/// node whose semantics say it has keyboard focus and names it. Every check
/// that a key or a command did nothing checks, after a second, that the
/// popover is still shown and nothing was closed, and shows in the same
/// test that the same key or command acts elsewhere.
///
/// What Android's Back, the browser's Back, and VoiceOver's escape gesture
/// made outside the popover do is stood in for by `handlePopRoute`, the
/// message the engines send (I08); TalkBack's Dismiss action and
/// VoiceOver's escape gesture made in the popover by
/// `SemanticsAction.dismiss`.
final _openExample = exampleOpener(c11Popover);

/// Opens [slug] and scrolls Difficulty into view: on the test's 800 by 600
/// screen the note above a good example can push it below the bottom.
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

const _good = ['good-material', 'good-widgets'];
const _all = [..._good, 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];

/// The examples whose anchor is `MenuAnchor`; the others' is
/// `RawMenuAnchor`.
const _material = ['good-material', 'bad-tab-skips'];

/// Escape is checked as Android and as iOS, as in I08: the simulator's
/// Escape is sent as Command+period there.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c11-$slug-$part';

/// The number in "Closed: n", the times the popover has closed.
int _closed(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'count'));

/// Whether the popover is shown: its node and its Close button are there.
bool _shown(String slug) =>
    nodeById(_id(slug, 'popover')).evaluate().isNotEmpty &&
    byId(_id(slug, 'close')).evaluate().isNotEmpty;

/// Where keyboard focus is: 'back', a part of the example ('next',
/// 'open', 'close'), 'none', or what else it is.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final part in ['next', 'open', 'close']) {
    if (node.identifier == _id(slug, part)) return part;
  }
  return 'other: ${node.identifier} ${node.label}';
}

/// Presses [key] (with Shift when [shift]) and returns whether anything
/// in the app handled it.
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

/// Presses Tab [n] times and names the stop after each.
Future<List<String>> _tabs(
  WidgetTester tester,
  String slug,
  int n, {
  bool shift = false,
}) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await _key(tester, LogicalKeyboardKey.tab, shift: shift);
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// Opens the example, tabs to Difficulty (Back and Directions first), and
/// presses Enter.
Future<void> _showByKeyboard(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  expect(await _tabs(tester, slug, 3), ['back', 'next', 'open']);
  await _key(tester, LogicalKeyboardKey.enter);
  expect(_shown(slug), isTrue, reason: 'Enter on Difficulty shows it');
}

/// Opens the example and taps Difficulty.
Future<void> _showByTap(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  await tester.tap(byId(_id(slug, 'open')));
  await tester.pumpAndSettle();
  expect(_shown(slug), isTrue, reason: 'a tap on Difficulty shows it');
}

/// Expects the popover to be closed, the screen to be the example's, the
/// count to say [closed], and keyboard focus to be on [stop].
void _expectClosed(
  WidgetTester tester,
  String slug,
  int closed, {
  String stop = 'open',
}) {
  expect(_shown(slug), isFalse, reason: 'the popover is still shown');
  expect(byId(_id(slug, 'count')), findsOneWidget, reason: 'the screen left');
  expect(_closed(tester, slug), closed);
  expect(_stop(tester, slug), stop);
}

/// Expects the popover to be still shown after a second, with nothing
/// closed.
Future<void> _expectStillShown(WidgetTester tester, String slug) async {
  await tester.pump(const Duration(seconds: 1));
  await tester.pumpAndSettle();
  expect(_shown(slug), isTrue, reason: 'the popover closed');
  expect(_closed(tester, slug), 0);
}

/// Taps the screen beside Difficulty, right of it: outside the popover,
/// which is over or under the button, and on no control.
Future<void> _tapOutside(WidgetTester tester, String slug) async {
  final button = tester.getRect(byId(_id(slug, 'open')));
  await tester.tapAt(
    Offset(
      tester.view.physicalSize.width / tester.view.devicePixelRatio - 24,
      button.center.dy,
    ),
  );
  await tester.pumpAndSettle();
}

/// The labels of the named nodes after the "Example" heading, in traversal
/// order, each with its identifier when it has one.
List<String> _nodes(WidgetTester tester) {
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
  final start = out.indexWhere((n) => n.label == 'Example');
  expect(start, isNonNegative, reason: 'the Example heading');
  return [
    for (final n in out.skip(start + 1))
      if (n.label.isNotEmpty)
        n.identifier.isEmpty ? '"${n.label}"' : '${n.identifier} "${n.label}"',
  ];
}

/// Whether the framework reads [slug]'s popover before Difficulty
/// (FL-760): the overlay's node covers the screen, and the framework puts
/// it first when the direction from the screen's centre to Difficulty's is
/// within 45 degrees of right-and-down, the sum of the two offsets
/// positive (`sortedWithinKnot` in `semantics/semantics.dart`). Fails where
/// Difficulty is too near the line where the order turns to tell.
bool _popoverReadFirst(WidgetTester tester, String slug) {
  final screen = tester.view.physicalSize / tester.view.devicePixelRatio;
  final d =
      tester.getCenter(byId(_id(slug, 'open'))) - screen.center(Offset.zero);
  expect(
    (d.dx + d.dy).abs(),
    greaterThan(24),
    reason: 'Difficulty is clear of the line where the order turns',
  );
  return d.dx + d.dy > 0;
}

/// The node with the semantics data [label] and no identifier.
SemanticsNode _nodeLabelled(String label) => find.semantics
    .byPredicate(
      (n) => !n.isMergedIntoParent && n.getSemanticsData().label == label,
    )
    .evaluate()
    .single;

/// Whether [node] or one of its ancestors has the dismiss action: where
/// VoiceOver's escape gesture on it is taken (I08).
bool _escapeTakenAt(SemanticsNode node) {
  for (SemanticsNode? n = node; n != null; n = n.parent) {
    if (n.getSemanticsData().hasAction(SemanticsAction.dismiss)) return true;
  }
  return false;
}

/// Performs [action] on [node], as a screen reader does.
void _perform(
  WidgetTester tester,
  SemanticsNode node,
  SemanticsAction action,
) => tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
  node.id,
  action,
);

/// Records the node of every "focus" event the app sends the platform: a
/// `FocusSemanticEvent`, which moves VoiceOver and TalkBack.
List<int> _recordFocusRequests(WidgetTester tester) {
  final requests = <int>[];
  tester.binding.defaultBinaryMessenger.setMockDecodedMessageHandler<Object?>(
    SystemChannels.accessibility,
    (message) async {
      final map = message! as Map<Object?, Object?>;
      if (map['type'] == 'focus') requests.add(map['nodeId']! as int);
      return null;
    },
  );
  addTearDown(
    () => tester.binding.defaultBinaryMessenger
        .setMockDecodedMessageHandler<Object?>(
          SystemChannels.accessibility,
          null,
        ),
  );
  return requests;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c11Popover.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c11Popover.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the popover shown', (tester) async {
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

      testWidgets('$slug does not overflow at 200% text on a phone, and '
          'its Close button can be reached', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'close')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'close')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
      });
    }
  });

  group('what each example exposes', () {
    // The popover's nodes are read together, next to Difficulty: the
    // anchor's overlay is put in the semantics tree where the anchor is
    // (FL-483). Whether before Difficulty or after it depends on where
    // Difficulty is on the screen (FL-760, and its test under "the SDK on
    // its own"), which here depends on the length of the note above the
    // example and the size of the screen. Here the geometry is the test's:
    // on a tall screen Difficulty is above the screen's centre, and the
    // popover is read after it; on a small one, with Difficulty scrolled to
    // the bottom, it is below and right of the line where the order turns,
    // and the popover is read before it. Each side is pinned, and checked
    // against the rule (_popoverReadFirst).
    for (final (placement, size, first) in [
      ('a tall screen', const Size(800, 1600), false),
      ('a small screen, Difficulty at the bottom', const Size(360, 640), true),
    ]) {
      for (final slug in _all) {
        testWidgets('$slug, on $placement: the card, and the popover read '
            'together ${first ? 'before' : 'after'} Difficulty', (
          tester,
        ) async {
          tester.view.physicalSize = size;
          tester.view.devicePixelRatio = 1;
          addTearDown(tester.view.reset);
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await Scrollable.ensureVisible(
            tester.element(byId(_id(slug, 'open'))),
            alignment: 1,
          );
          await tester.pumpAndSettle();
          final card = [
            '"Ridge loop"',
            '"8 km, about three hours."',
            '${_id(slug, 'count')} "Closed: 0"',
            '${_id(slug, 'next')} "Directions"',
          ];
          final button = '${_id(slug, 'open')} "Difficulty"';
          expect(_nodes(tester), [...card, button]);
          expect(dataById(_id(slug, 'open')).flagsCollection.isButton, isTrue);
          await tester.tap(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          final popover = [
            '"Moderate"',
            '"300 m of climbing."',
            '${_id(slug, 'close')} "Close"',
          ];
          expect(_popoverReadFirst(tester, slug), first);
          expect(
            _nodes(tester),
            first
                ? [...card, ...popover, button]
                : [...card, button, ...popover],
          );
          // A level, which the engines read (FL-003, FL-005).
          expect(_nodeLabelled('Moderate').getSemanticsData().headingLevel, 3);
          expect(dataById(_id(slug, 'close')).flagsCollection.isButton, isTrue);
          handle.dispose();
        });
      }
    }

    for (final slug in _all.where((s) => s != 'bad-no-state')) {
      testWidgets('$slug: Difficulty says whether the popover is shown', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final ios = defaultTargetPlatform == TargetPlatform.iOS;
        void expectState(bool open) {
          final data = dataById(_id(slug, 'open'));
          expect(
            data.flagsCollection.isExpanded,
            open ? Tristate.isTrue : Tristate.isFalse,
          );
          expect(data.value, ios ? (open ? 'expanded' : 'collapsed') : '');
          expect(data.label, 'Difficulty');
        }

        expectState(false);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expectState(true);
        await tester.tap(byId(_id(slug, 'close')));
        await tester.pumpAndSettle();
        expectState(false);
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect. Written to fail when the button gets a state.
    testWidgets('bad-no-state: Difficulty is the same open and closed', (
      tester,
    ) async {
      const slug = 'bad-no-state';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      final closed = dataById(_id(slug, 'open'));
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue);
      final open = dataById(_id(slug, 'open'));
      for (final data in [closed, open]) {
        expect(data.flagsCollection.isExpanded, Tristate.none);
        expect(data.value, '');
      }
      // The positive control: the same read finds good-widgets' state.
      await tester.pumpWidget(const SizedBox());
      await _showByTap(tester, 'good-widgets');
      expect(
        dataById(_id('good-widgets', 'open')).flagsCollection.isExpanded,
        Tristate.isTrue,
      );
      handle.dispose();
    });
  });

  group('the keyboard (2.4.3)', () {
    // Both anchors' popovers here are focus scopes of their own: focus goes
    // into them with autofocus, and Tab stays in them until they close.
    for (final slug in _all.where((s) => s != 'bad-tab-skips')) {
      testWidgets('$slug: Enter shows the popover and puts focus on Close; '
          'Tab and Shift+Tab stay there', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'close');
        expect(await _tabs(tester, slug, 2), ['close', 'close']);
        expect(await _tabs(tester, slug, 2, shift: true), ['close', 'close']);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Enter on Close closes the popover and focus goes '
          'back to Difficulty', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'close');
        await _key(tester, LogicalKeyboardKey.enter);
        _expectClosed(tester, slug, 1);
        handle.dispose();
      });
    }

    // The defect. Focus stays on Difficulty, and ten Tabs go round the
    // rest of the screen and never reach Close; Escape from Directions,
    // outside the anchor, does nothing (as C14's probe found for menus).
    // Then, in the same test, the positive control: Escape from Difficulty
    // closes the popover, so keys arrive and the popover is there. Written
    // to fail when Tab reaches it.
    testWidgets('bad-tab-skips: Enter leaves focus on Difficulty, and Tab '
        'never reaches the popover', (tester) async {
      const slug = 'bad-tab-skips';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(_stop(tester, slug), 'open');
      final stops = await _tabs(tester, slug, 10);
      expect(stops.toSet(), {'back', 'next', 'open'});
      expect(_shown(slug), isTrue);
      expect(await _tabs(tester, slug, 1), ['next']);
      expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
      await _expectStillShown(tester, slug);
      expect(await _tabs(tester, slug, 1), ['open']);
      expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
      _expectClosed(tester, slug, 1);
      handle.dispose();
    }, variant: _platforms);

    for (final slug in _all) {
      testWidgets('$slug: Escape closes the popover and focus goes back to '
          'Difficulty', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug, 1);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('the pointer', () {
    for (final slug in _all) {
      testWidgets('$slug: a tap in the popover keeps it; a tap outside it '
          'closes it', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByTap(tester, slug);
        await tester.tap(find.text('300 m of climbing.'));
        await tester.pumpAndSettle();
        await _expectStillShown(tester, slug);
        await _tapOutside(tester, slug);
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
        handle.dispose();
      });

      testWidgets('$slug: a second tap on Difficulty closes it', (
        tester,
      ) async {
        await _showByTap(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
      });
    }
  });

  group('Back and the escape gesture outside the popover (popRoute)', () {
    for (final slug in _all.where((s) => s != 'bad-back-leaves')) {
      testWidgets('$slug: popRoute closes the popover and the screen stays', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        _expectClosed(tester, slug, 1);
        // Once it is closed, the next popRoute leaves the screen.
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(byId(_id(slug, 'count')), findsNothing);
        handle.dispose();
      });
    }

    // The defect. First the positive control, in the same test: Escape
    // closes the popover and the screen is the example's. Then popRoute
    // with the popover shown takes the user off the screen. Written to fail
    // when popRoute closes it.
    testWidgets('bad-back-leaves: popRoute leaves the screen with the '
        'popover shown (FL-481)', (tester) async {
      const slug = 'bad-back-leaves';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
      _expectClosed(tester, slug, 1);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_shown(slug), isTrue);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(byId(_id(slug, 'count')), findsNothing);
      expect(_shown(slug), isFalse);
      // The technique's screen, with its list of examples.
      expect(find.text('Good examples'), findsOneWidget);
      expect(find.text('A popover that Back goes past'), findsOneWidget);
      handle.dispose();
    });
  });

  group('a screen reader\'s dismiss action', () {
    for (final slug in _all) {
      testWidgets('$slug: the popover has the dismiss action, and it closes '
          'the popover', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByTap(tester, slug);
        final popover = nodeById(_id(slug, 'popover')).evaluate().single;
        expect(
          popover.getSemanticsData().hasAction(SemanticsAction.dismiss),
          isTrue,
        );
        _perform(tester, popover, SemanticsAction.dismiss);
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
        handle.dispose();
      });

      // VoiceOver's escape gesture on a node of the popover is taken by the
      // popover's own node; on Difficulty, by no node, so the engine sends
      // popRoute (above).
      testWidgets('$slug: the escape gesture in the popover is taken by it, '
          'on Difficulty by no node', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByTap(tester, slug);
        for (final node in [
          _nodeLabelled('Moderate'),
          _nodeLabelled('300 m of climbing.'),
          nodeById(_id(slug, 'close')).evaluate().single,
        ]) {
          expect(_escapeTakenAt(node), isTrue, reason: node.label);
        }
        expect(
          _escapeTakenAt(nodeById(_id(slug, 'open')).evaluate().single),
          isFalse,
        );
        handle.dispose();
      });
    }
  });

  group('VoiceOver is sent into the popover and back (iOS)', () {
    for (final slug in _all) {
      testWidgets('$slug: on iOS, to the heading when it opens, and to '
          'Difficulty when Close closes it', (tester) async {
        final handle = tester.ensureSemantics();
        final requests = _recordFocusRequests(tester);
        await _showByTap(tester, slug);
        final heading = _nodeLabelled('Moderate').id;
        final button = nodeById(_id(slug, 'open')).evaluate().single.id;
        expect(requests, [heading]);
        await tester.tap(byId(_id(slug, 'close')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(requests, [heading, button]);
        handle.dispose();
      }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
    }

    // A tap outside closes it from wherever the user is: VoiceOver stays
    // there. Both anchors' tap handlers run, the anchor's own first.
    for (final slug in ['good-widgets', ..._material]) {
      testWidgets('$slug: on iOS, a tap outside closes it and sends '
          'VoiceOver nowhere', (tester) async {
        final handle = tester.ensureSemantics();
        final requests = _recordFocusRequests(tester);
        await _showByTap(tester, slug);
        expect(requests, hasLength(1));
        await _tapOutside(tester, slug);
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(requests, hasLength(1));
        handle.dispose();
      }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
    }

    testWidgets('on Android nothing is sent', (tester) async {
      const slug = 'good-widgets';
      final handle = tester.ensureSemantics();
      final requests = _recordFocusRequests(tester);
      await _showByTap(tester, slug);
      await tester.tap(byId(_id(slug, 'close')));
      await tester.pumpAndSettle();
      expect(_closed(tester, slug), 1);
      expect(requests, isEmpty);
      handle.dispose();
    }, variant: TargetPlatformVariant.only(TargetPlatform.android));
  });

  group('the SDK on its own', () {
    // FL-760. An OverlayPortal's overlay is read next to its child, before
    // or after it by where the child is on the screen: the overlay's node
    // covers the whole screen, and the framework orders the two by the
    // direction from one's centre to the other's. The same anchor and
    // overlay, with the anchor at the top left of the screen and at the
    // bottom right.
    for (final top in [true, false]) {
      testWidgets('an OverlayPortal anchored at the '
          '${top ? 'top left' : 'bottom right'} of the screen is read '
          '${top ? 'after' : 'before'} its child', (tester) async {
        final handle = tester.ensureSemantics();
        final controller = OverlayPortalController();
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Align(
                alignment: top ? Alignment.topLeft : Alignment.bottomRight,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: OverlayPortal(
                    controller: controller,
                    overlayChildBuilder: (_) => const Positioned(
                      left: 16,
                      top: 200,
                      child: Text('Popover'),
                    ),
                    child: TextButton(
                      onPressed: () {},
                      child: const Text('Anchor'),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
        controller.show();
        await tester.pumpAndSettle();
        final order = <String>[];
        void visit(SemanticsNode node) {
          if (node.isMergedIntoParent) return;
          final label = node.getSemanticsData().label;
          if (label == 'Anchor' || label == 'Popover') order.add(label);
          for (final child in node.debugListChildrenInOrder(
            DebugSemanticsDumpOrder.traversalOrder,
          )) {
            visit(child);
          }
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
        expect(order, top ? ['Anchor', 'Popover'] : ['Popover', 'Anchor']);
        handle.dispose();
      });
    }
  });
}

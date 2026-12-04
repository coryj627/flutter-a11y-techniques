import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v07_device_orientation/examples.dart';
import 'package:flutter_a11y_techniques/techniques/v07_device_orientation/v07_device_orientation.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V07 Device orientation (docs/specs/V07-device-orientation.md,
/// section 6).
///
/// A turn of the device is, to the framework, a change of the view's size:
/// portrait is 320 by 640 logical pixels (a device pixel ratio of 1), and
/// the turn makes it 640 by 320, as the Android emulator at 320 by 640 dp
/// gives it (the probe). Each turn is witnessed by the screen's
/// `MediaQuery`: its size exactly the one set and its orientation the one
/// claimed (`_screenIs`), a witness that refuses the other orientation and a
/// square screen. What a device does with a lock is not seen here, where no
/// engine runs: a widget test shows only the message the app sends
/// (`SystemChrome.setPreferredOrientations`). The device layers measure the
/// turn itself.
const _good = ['good-follows-device'];
const _bad = ['bad-locked-portrait', 'bad-rotated', 'bad-portrait-message'];
const _all = [..._good, ..._bad];

const _portrait = Size(320, 640);
const _landscape = Size(640, 320);

/// Opens [slug] in the real app on a screen of [size], at [textScale] and
/// [brightness], recording every orientation message the app sends to the
/// platform in [messages]. Returns the layout errors reported while it
/// opened. The size is witnessed.
Future<List<String>> _open(
  WidgetTester tester,
  String slug, {
  Size size = _portrait,
  double textScale = 1,
  Brightness brightness = Brightness.light,
  List<String>? messages,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  tester.platformDispatcher.platformBrightnessTestValue = brightness;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
    SystemChannels.platform,
    (call) async {
      if (call.method == 'SystemChrome.setPreferredOrientations') {
        messages?.add('${call.arguments}');
      }
      return null;
    },
  );
  addTearDown(
    () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      null,
    ),
  );
  await tester.pumpWidget(
    A11yTechniquesApp(
      registry: TechniqueRegistry([v07DeviceOrientation]),
      platform: AppPlatform.android,
      initialRoute: '/t/V07/$slug',
    ),
  );
  await tester.pumpAndSettle();
  final errors = _errors(tester);
  expect(_screenIs(tester, size), isTrue, reason: 'the screen is $size');
  return errors;
}

List<String> _errors(WidgetTester tester) {
  final errors = <String>[];
  for (
    Object? e = tester.takeException();
    e != null;
    e = tester.takeException()
  ) {
    errors.add(e.toString().split('\n').first);
  }
  return errors;
}

/// Turns the device: the view becomes [size], and the frame after it is
/// drawn. Returns the layout errors reported. The turn is witnessed.
Future<List<String>> _turn(WidgetTester tester, Size size) async {
  tester.view.physicalSize = size;
  await tester.pumpAndSettle();
  final errors = _errors(tester);
  expect(_screenIs(tester, size), isTrue, reason: 'the screen turned to $size');
  return errors;
}

/// The witness of a screen's size and orientation: the example screen's
/// `MediaQuery` size is exactly [size], and its orientation is landscape
/// exactly when [size] is wider than it is tall.
bool _screenIs(WidgetTester tester, Size size) {
  final context = tester.element(find.byType(ExampleScreen));
  final want = size.width > size.height
      ? Orientation.landscape
      : Orientation.portrait;
  return MediaQuery.sizeOf(context) == size &&
      MediaQuery.orientationOf(context) == want;
}

/// The rectangle [id]'s node covers on the screen, through every transform
/// above it (a `RotatedBox`'s included): the bounding box of its corners.
Rect _rect(WidgetTester tester, String id) {
  final box = tester.renderObject<RenderBox>(byId(id));
  return MatrixUtils.transformRect(
    box.getTransformTo(null),
    Offset.zero & box.size,
  );
}

/// The page's own scroll position: the example screen's vertical scroll
/// view.
ScrollPosition _page(WidgetTester tester) => tester
    .state<ScrollableState>(
      find
          .descendant(
            of: find.byType(ExampleScreen),
            matching: find.byType(Scrollable),
          )
          .first,
    )
    .position;

/// Whether the button of [slug] has keyboard focus.
bool _focused(String slug) =>
    dataById('v07-$slug-add').flagsCollection.isFocused == Tristate.isTrue;

/// The labels of the named nodes after the "Example" heading, in traversal
/// order, each with its identifier.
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

/// A card's nodes, in the order the card lays them out.
List<String> _card(String slug, {int count = 0}) => [
  'v07-$slug-map "$mapLabel"',
  'v07-$slug-line "$routeLine"',
  'v07-$slug-count "Stops added: $count"',
  'v07-$slug-add "Add a stop"',
];

/// The example's own widget.
Finder _example(WidgetTester tester, String slug) {
  final e = v07DeviceOrientation.example(slug)!;
  final widget = e.builder(tester.element(find.byType(ExampleScreen)));
  return find.byType(widget.runtimeType);
}

/// Every paragraph under the example whose box is shorter than its lines,
/// or that hit a line limit, or that runs past the screen's right or
/// bottom edge... the bottom only where the page cannot scroll to it.
List<String> _cut(WidgetTester tester, String slug) {
  final example = _example(tester, slug);
  final out = <String>[];
  for (final p in tester.renderObjectList<RenderParagraph>(
    find.descendant(of: example, matching: find.byType(RichText)),
  )) {
    final painter = TextPainter(
      text: p.text,
      textDirection: p.textDirection,
      textScaler: p.textScaler,
    )..layout(maxWidth: p.size.width);
    final short = p.size.height + 0.5 < painter.height;
    painter.dispose();
    final r = MatrixUtils.transformRect(
      p.getTransformTo(null),
      Offset.zero & p.size,
    );
    final width = MediaQuery.sizeOf(tester.element(example)).width;
    if (p.didExceedMaxLines || short || r.right > width + 0.5) {
      out.add(p.text.toPlainText());
    }
  }
  return out;
}

/// Presses the button of [slug] twice, puts keyboard focus on it with Tab,
/// and scrolls the page to [offset] (or its end, if that is less). Returns
/// the page's offset then.
Future<double> _use(WidgetTester tester, String slug, double offset) async {
  final button = byId('v07-$slug-add');
  await tester.ensureVisible(button);
  await tester.pumpAndSettle();
  await tester.tap(button);
  await tester.pump();
  await tester.tap(button);
  await tester.pump();
  await tabTo(tester, 'v07-$slug-add');
  final page = _page(tester);
  page.jumpTo(offset.clamp(0, page.maxScrollExtent));
  await tester.pumpAndSettle();
  expect(countOf(tester, 'v07-$slug-count'), 2);
  expect(_focused(slug), isTrue);
  return page.pixels;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v07DeviceOrientation.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in v07DeviceOrientation.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      v07DeviceOrientation.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
    expect(v07DeviceOrientation.wcag.map((c) => c.number), ['1.3.4']);
  });

  group('the turn\'s witness', () {
    // The witness refuses the other orientation and a square screen, where
    // MediaQuery says portrait (it is landscape only when wider than tall).
    testWidgets('it refuses the other orientation and a square', (
      tester,
    ) async {
      await _open(tester, 'good-follows-device');
      expect(_screenIs(tester, _portrait), isTrue);
      expect(_screenIs(tester, _landscape), isFalse);
      await _turn(tester, _landscape);
      expect(_screenIs(tester, _portrait), isFalse);
      await _turn(tester, const Size(640, 640));
      expect(_screenIs(tester, const Size(640, 640)), isTrue);
      expect(
        MediaQuery.orientationOf(tester.element(find.byType(ExampleScreen))),
        Orientation.portrait,
        reason: 'a square screen is portrait to MediaQuery',
      );
      expect(_screenIs(tester, _landscape), isFalse);
    });
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final size in [_portrait, _landscape]) {
        final name = size == _portrait ? 'portrait' : 'landscape';
        for (final brightness in Brightness.values) {
          testWidgets(
            '$slug meets the guidelines in $name (${brightness.name})',
            (tester) async {
              final handle = tester.ensureSemantics();
              await _open(tester, slug, size: size, brightness: brightness);
              expect(
                Theme.of(tester.element(_example(tester, slug))).brightness,
                brightness,
              );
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
              handle.dispose();
            },
          );
        }

        // At 200% text: nothing overflows and nothing is cut, in portrait
        // at 320 by 640 and in landscape at 640 by 320, the landscape
        // screen 320 high.
        testWidgets(
          '$slug: at 200% text in $name nothing overflows and no text is cut',
          (tester) async {
            final errors = await _open(tester, slug, size: size, textScale: 2);
            expect(
              MediaQuery.textScalerOf(tester.element(_example(tester, slug)))
                  .scale(14),
              28,
            );
            expect(errors, isEmpty);
            expect(_cut(tester, slug), isEmpty);
            // Every part can be scrolled to and is then wholly on the
            // screen, below the app bar.
            for (final part in ['map', 'line', 'count', 'add']) {
              await tester.ensureVisible(byId('v07-$slug-$part'));
              await tester.pumpAndSettle();
              final r = _rect(tester, 'v07-$slug-$part');
              expect(
                r.top >= 56 && r.bottom <= size.height && r.right <= size.width,
                isTrue,
                reason: '$part at $r on a screen of $size',
              );
            }
          },
        );
      }
    }
  });

  group('what each example exposes', () {
    // What is read after the "Example" heading, in the framework's
    // traversal order, in each orientation. Every example reads its card in
    // order, bad-rotated's on its side too (its text column is a semantics
    // container, sorted in its own frame, which the quarter turn turns with
    // it), but for bad-portrait-message in landscape, which reads the
    // message alone.
    for (final slug in _all) {
      for (final size in [_portrait, _landscape]) {
        final card = _card(slug);
        final want = switch ((slug, size)) {
          ('bad-portrait-message', _landscape) => [
            'v07-bad-portrait-message-message "$turnMessage"',
          ],
          _ => card,
        };
        final name = size == _portrait ? 'portrait' : 'landscape';
        testWidgets('$slug: its nodes after the Example heading in $name', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, size: size);
          expect(_nodes(tester), want);
          if (want.length == 4) {
            expect(dataById('v07-$slug-add').flagsCollection.isButton, isTrue);
          }
          // The same after a turn there from the other orientation.
          await _turn(tester, size.flipped);
          await _turn(tester, size);
          expect(_nodes(tester), want, reason: 'after two turns');
          handle.dispose();
        });
      }
    }

    // FL-420, in the SDK alone: a picture beside a column of three lines,
    // taller than the column, as the card in landscape. Without a semantics
    // container round the column the framework reads the column's second
    // and third lines before its first; with one (the control, and what the
    // card has), in order.
    for (final container in [false, true]) {
      testWidgets(
        'FL-420: a column beside a taller picture, '
        '${container ? 'in a semantics container, read in order' : 'read out of order'}',
        (tester) async {
          final handle = tester.ensureSemantics();
          tester.view.physicalSize = _landscape;
          tester.view.devicePixelRatio = 1;
          addTearDown(tester.view.reset);
          final column = Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Each a node of its own, as TestId makes the card's.
              const MergeSemantics(child: Text(routeLine)),
              const SizedBox(height: 8),
              const MergeSemantics(child: Text('Stops added: 0')),
              const SizedBox(height: 8),
              FilledButton(onPressed: () {}, child: const Text('Add a stop')),
            ],
          );
          await tester.pumpWidget(
            MaterialApp(
              home: Scaffold(
                body: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      Icons.map_outlined,
                      size: 96,
                      semanticLabel: mapLabel,
                    ),
                    const SizedBox(width: 16),
                    Flexible(
                      child: container
                          ? Semantics(
                              container: true,
                              explicitChildNodes: true,
                              child: column,
                            )
                          : column,
                    ),
                  ],
                ),
              ),
            ),
          );
          final order = <String>[];
          void visit(SemanticsNode node) {
            final label = node.getSemanticsData().label;
            if (label.isNotEmpty) order.add(label);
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
          expect(
            order,
            container
                ? [mapLabel, routeLine, 'Stops added: 0', 'Add a stop']
                : [mapLabel, 'Stops added: 0', 'Add a stop', routeLine],
          );
          handle.dispose();
        },
      );
    }
  });

  group('the turn', () {
    // good-follows-device follows the turn: its picture above the text in
    // portrait, beside it in landscape; the count, the button's keyboard
    // focus and the page's scroll position are what they were. At 200%
    // text, so that the page scrolls in portrait too (at 100% it fits).
    testWidgets(
      'good-follows-device: laid out for each orientation, its state kept',
      (tester) async {
        const slug = 'good-follows-device';
        await _open(tester, slug, textScale: 2);
        Rect map() => _rect(tester, 'v07-$slug-map');
        Rect line() => _rect(tester, 'v07-$slug-line');
        expect(line().top, greaterThanOrEqualTo(map().bottom), reason: 'below');
        final offset = await _use(tester, slug, 40);
        expect(offset, greaterThan(0), reason: 'the page scrolled');
        for (final size in [_landscape, _portrait, _landscape]) {
          expect(await _turn(tester, size), isEmpty);
          if (size == _landscape) {
            expect(
              line().left,
              greaterThanOrEqualTo(map().right),
              reason: 'the line beside the picture: ${line()}, ${map()}',
            );
            expect(line().top, lessThan(map().bottom));
          } else {
            expect(line().top, greaterThanOrEqualTo(map().bottom));
          }
          expect(countOf(tester, 'v07-$slug-count'), 2);
          expect(_focused(slug), isTrue, reason: 'focus kept at $size');
          expect(_page(tester).pixels, offset, reason: 'scroll kept at $size');
          expect(_cut(tester, slug), isEmpty);
        }
        // The button still works from the keyboard after the turns.
        await tester.sendKeyEvent(LogicalKeyboardKey.space);
        await tester.pumpAndSettle();
        expect(countOf(tester, 'v07-$slug-count'), 3);
      },
    );

    // bad-locked-portrait asks the platform for portrait alone when it
    // opens, and for the platform's default (the empty list) when it
    // closes. good-follows-device, the control, sends nothing. The
    // device's answer is the device layers'.
    for (final (slug, sent) in [
      ('bad-locked-portrait', true),
      ('good-follows-device', false),
    ]) {
      testWidgets(
        '$slug: ${sent ? 'locks to portrait while open, and lets go when closed' : 'sends no orientation'}',
        (tester) async {
          final messages = <String>[];
          await _open(tester, slug, messages: messages);
          expect(messages, sent ? ['[DeviceOrientation.portraitUp]'] : isEmpty);
          await tester.tap(find.byTooltip('Back'));
          await tester.pumpAndSettle();
          expect(find.byType(ExampleScreen), findsNothing);
          expect(
            messages,
            sent ? ['[DeviceOrientation.portraitUp]', '[]'] : isEmpty,
          );
        },
      );
    }

    // bad-rotated in portrait: its card is turned a quarter, so each part
    // covers a box taller than it is wide where the good example's is
    // wider; in landscape (the control) it is laid out as the good
    // example is, unturned.
    for (final (slug, size, turned) in [
      ('bad-rotated', _portrait, true),
      ('bad-rotated', _landscape, false),
      ('good-follows-device', _portrait, false),
    ]) {
      testWidgets(
        '$slug in ${size == _portrait ? 'portrait' : 'landscape'}: the line ${turned ? 'on its side' : 'upright'}',
        (tester) async {
          await _open(tester, slug, size: size);
          final quarter = find.descendant(
            of: _example(tester, slug),
            matching: find.byType(RotatedBox),
          );
          final line = _rect(tester, 'v07-$slug-line');
          final add = _rect(tester, 'v07-$slug-add');
          if (turned) {
            expect(tester.widget<RotatedBox>(quarter).quarterTurns, 1);
            expect(line.height, greaterThan(line.width), reason: '$line');
            expect(add.height, greaterThan(add.width), reason: '$add');
          } else {
            if (slug == 'bad-rotated') {
              expect(tester.widget<RotatedBox>(quarter).quarterTurns, 0);
            }
            expect(line.width, greaterThan(line.height), reason: '$line');
            expect(add.width, greaterThan(add.height), reason: '$add');
          }
          expect(_cut(tester, slug), isEmpty);
        },
      );
    }

    // bad-portrait-message: in landscape the card is gone and the message
    // is there; nothing can be pressed. Turned back, the card is there
    // with its count, and the button has lost its focus, which went with
    // it. good-follows-device, the control, keeps both (above).
    testWidgets(
      'bad-portrait-message: replaced in landscape, its focus lost on the way',
      (tester) async {
        const slug = 'bad-portrait-message';
        await _open(tester, slug);
        await _use(tester, slug, 40);
        await _turn(tester, _landscape);
        expect(byId('v07-$slug-message'), findsOneWidget);
        for (final part in ['map', 'line', 'count', 'add']) {
          expect(byId('v07-$slug-$part'), findsNothing, reason: part);
        }
        expect(find.text('Add a stop'), findsNothing);
        await _turn(tester, _portrait);
        expect(byId('v07-$slug-message'), findsNothing);
        expect(countOf(tester, 'v07-$slug-count'), 2);
        expect(_focused(slug), isFalse, reason: 'its focus went with it');
      },
    );

    // Keyboard: in each orientation the button of every example but
    // bad-portrait-message's in landscape is reached by Tab and pressed by
    // Space.
    for (final slug in _all) {
      for (final size in [_portrait, _landscape]) {
        final reachable =
            !(slug == 'bad-portrait-message' && size == _landscape);
        testWidgets(
          '$slug in ${size == _portrait ? 'portrait' : 'landscape'}: '
          '${reachable ? 'Tab reaches the button and Space presses it' : 'Tab finds no button in a whole cycle'}',
          (tester) async {
            final handle = tester.ensureSemantics();
            await _open(tester, slug, size: size);
            if (reachable) {
              await tabTo(tester, 'v07-$slug-add');
              await tester.sendKeyEvent(LogicalKeyboardKey.space);
              await tester.pumpAndSettle();
              expect(countOf(tester, 'v07-$slug-count'), 1);
            } else {
              // A whole cycle of Tab: back to the first stop, never on a
              // button of the example.
              final stops = <String>[];
              for (var i = 0; i < 6; i++) {
                await tester.sendKeyEvent(LogicalKeyboardKey.tab);
                await tester.pump();
                final f = FocusManager.instance.primaryFocus;
                stops.add(f?.context?.widget.runtimeType.toString() ?? '');
              }
              expect(find.text('Add a stop'), findsNothing);
              expect(
                stops.toSet().length,
                lessThan(stops.length),
                reason: 'the cycle came round: $stops',
              );
            }
            handle.dispose();
          },
        );
      }
    }
  });
}

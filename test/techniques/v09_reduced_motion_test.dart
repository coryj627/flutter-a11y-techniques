import 'dart:math' as math;
import 'dart:ui' show AccessibilityFeatures, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v09_reduced_motion/examples.dart';
import 'package:flutter_a11y_techniques/techniques/v09_reduced_motion/v09_reduced_motion.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V09 Reduced motion and animation control
/// (docs/specs/V09-reduced-motion.md, section 6).
///
/// Motion is judged from frames sampled over time, never from one: a frame
/// every 1/60 s, for longer than a whole cycle where stillness is claimed.
/// The van's place is its icon's rectangle; the light's level is the
/// opacity it is drawn with, turned into the relative luminance of the
/// light over the page.
///
/// Every state a test claims is set and witnessed by something other than
/// the motion measured: the platform's request for less motion by what the
/// example screen is told (`MediaQuery.disableAnimationsOf`, the platform's
/// `AccessibilityFeatures.reduceMotion`) and by what `AnimationController`
/// reads (`SemanticsBinding.disableAnimations`); a pause by the button's
/// own name; a theme by the page's colour. The accessibility features are
/// test values on the test's platform dispatcher, whose setter calls the
/// change callback as the engine does; each test clears them
/// (`clearAllTestValues`) and the view is reset.
const _good = ['good-pause', 'good-blink'];
const _vans = ['good-pause', 'bad-no-pause', 'bad-ignores-setting'];
const _lights = ['good-blink', 'bad-fast-flash'];
const _all = [..._vans, ..._lights];

/// The examples that follow the platform's request for less motion.
const _following = [
  'good-pause',
  'good-blink',
  'bad-no-pause',
  'bad-fast-flash',
];

const _none = FakeAccessibilityFeatures();
const _disable = FakeAccessibilityFeatures(disableAnimations: true);
const _reduce = FakeAccessibilityFeatures(reduceMotion: true);
const _both = FakeAccessibilityFeatures(
  disableAnimations: true,
  reduceMotion: true,
);

/// Each way a platform asks for less motion, as V12 measured it: Android's
/// Remove animations and the web's `prefers-reduced-motion` set
/// `disableAnimations` (the web sets `reduceMotion` too); iOS's Reduce
/// Motion sets `reduceMotion` alone.
const _requests = <(String, FakeAccessibilityFeatures)>[
  ('disableAnimations alone (Android)', _disable),
  ('reduceMotion alone (iOS)', _reduce),
  ('both (the web)', _both),
];

/// A frame at 60 Hz.
const _frame = Duration(microseconds: 16667);

/// Opens [slug] in the real app with [features] and [brightness], on a
/// screen of [size] at a pixel ratio of 1, and pumps two frames: an
/// example that moves never settles, so the app is not settled. Checks the
/// request for less motion reached the screen as [features] says.
Future<void> _open(
  WidgetTester tester,
  String slug, {
  AccessibilityFeatures features = _none,
  Brightness brightness = Brightness.light,
  double textScale = 1,
  Size size = const Size(320, 640),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  tester.platformDispatcher.platformBrightnessTestValue = brightness;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  tester.platformDispatcher.accessibilityFeaturesTestValue = features;
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  // A screen opened before in the same test is taken down first, so that
  // the new route is built afresh.
  await tester.pumpWidget(const SizedBox());
  await tester.pumpWidget(
    A11yTechniquesApp(
      registry: TechniqueRegistry([v09ReducedMotion]),
      platform: AppPlatform.android,
      initialRoute: '/t/V09/$slug',
    ),
  );
  await tester.pump();
  await tester.pump(_frame);
  _expectTold(tester, features);
}

/// The witness of the request for less motion, two-sided: what the example
/// screen is told and what `AnimationController` reads are exactly what
/// [features] says.
void _expectTold(WidgetTester tester, AccessibilityFeatures features) {
  final context = tester.element(find.byType(ExampleScreen));
  expect(
    (
      MediaQuery.disableAnimationsOf(context),
      View.of(context).platformDispatcher.accessibilityFeatures.reduceMotion,
      SemanticsBinding.instance.disableAnimations,
    ),
    (
      features.disableAnimations,
      features.reduceMotion,
      features.disableAnimations,
    ),
    reason: 'the request for less motion the screen is told',
  );
}

/// Changes the platform's request while the example is open, and pumps a
/// frame for the change to be built.
Future<void> _set(WidgetTester tester, AccessibilityFeatures features) async {
  tester.platformDispatcher.accessibilityFeaturesTestValue = features;
  await tester.pump();
  await tester.pump(_frame);
  _expectTold(tester, features);
}

/// The van's left edge now.
double _vanX(WidgetTester tester, String slug) => tester
    .getRect(
      find.descendant(
        of: byId('v09-$slug-track'),
        matching: find.byIcon(Icons.local_shipping_outlined),
      ),
    )
    .left;

/// The opacity the light is drawn with now.
double _lightOpacity(WidgetTester tester, String slug) => tester
    .widget<Opacity>(
      find.descendant(
        of: byId('v09-$slug-status'),
        matching: find.byType(Opacity),
      ),
    )
    .opacity;

/// The example's moving value now: the van's place or the light's opacity.
double _value(WidgetTester tester, String slug) =>
    _vans.contains(slug) ? _vanX(tester, slug) : _lightOpacity(tester, slug);

/// The example's value at every frame for [span], pumping a frame each
/// time.
Future<List<double>> _samples(
  WidgetTester tester,
  String slug, {
  Duration span = const Duration(seconds: 3),
}) async {
  final out = <double>[_value(tester, slug)];
  final frames = span.inMicroseconds ~/ _frame.inMicroseconds;
  for (var i = 0; i < frames; i++) {
    await tester.pump(_frame);
    out.add(_value(tester, slug));
  }
  return out;
}

/// Whether [samples] show motion: at least ten different values over a
/// range of at least [range] (the van crosses a track over 200 wide; the
/// light goes from 1 to 0).
bool _moves(List<double> samples, {required double range}) {
  final distinct = samples.map((v) => v.toStringAsFixed(4)).toSet().length;
  final spread = samples.reduce(math.max) - samples.reduce(math.min);
  return distinct >= 10 && spread >= range;
}

double _rangeOf(String slug) => _vans.contains(slug) ? 150 : 0.9;

/// Whether every one of [samples] is the same value.
bool _still(List<double> samples) => samples.every((v) => v == samples.first);

/// Five seconds: longer than one whole cycle of the van (two seconds each
/// way) and of either light.
const _longerThanACycle = Duration(seconds: 5);

/// Each example's own widget.
const _types = {
  'good-pause': GoodPause,
  'good-blink': GoodBlink,
  'bad-no-pause': BadNoPause,
  'bad-ignores-setting': BadIgnoresSetting,
  'bad-fast-flash': BadFastFlash,
};

/// The example's button: its label now.
String _button(String slug) => dataById('v09-$slug-button').label;

Future<void> _press(WidgetTester tester, String slug) async {
  await tester.tap(byId('v09-$slug-button'));
  await tester.pump();
  await tester.pump(_frame);
}

String _what(String slug) => _vans.contains(slug) ? 'animation' : 'blinking';

/// The labels of the named nodes after the "Example" heading, in traversal
/// order, each with its identifier and, for a button, its flags.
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
        '${n.identifier} "${n.label}"'
            '${n.flagsCollection.isButton ? ' button' : ''}'
            '${n.flagsCollection.isFocused != Tristate.none ? ' focusable' : ''}'
            '${n.hasAction(SemanticsAction.tap) ? ' tap' : ''}',
  ];
}

// --- WCAG 2.3.1: flashes counted from frames -------------------------------

/// The relative luminance of the light at [opacity] over the page: the
/// light's colour (the theme's `onSurface`) laid over the page's.
double _luminance(Color light, Color page, double opacity) =>
    Color.lerp(page, light, opacity)!.computeLuminance();

/// The times of the changes in [levels] (relative luminance, one a frame)
/// that WCAG 2.3.1's definition of a flash counts: a change of 0.10 or more
/// from the last turning point, against the direction of the change before
/// it, where the darker of the two is under 0.80. A flash is a pair of
/// such changes.
List<int> _opposingChanges(List<double> levels) {
  final out = <int>[];
  var extreme = levels.first;
  int? direction; // 1 rising, -1 falling
  for (var i = 1; i < levels.length; i++) {
    final v = levels[i];
    if (direction == null) {
      if ((v - extreme).abs() >= 0.10 && math.min(v, extreme) < 0.80) {
        direction = v > extreme ? 1 : -1;
        out.add(i);
        extreme = v;
      } else if ((v - extreme).abs() < 0.10) {
        // still near the start
      }
      continue;
    }
    if (direction == 1 ? v > extreme : v < extreme) {
      extreme = v;
    } else if ((v - extreme).abs() >= 0.10 && math.min(v, extreme) < 0.80) {
      direction = -direction;
      out.add(i);
      extreme = v;
    }
  }
  return out;
}

/// The most flashes in any one second of frames: half the opposing
/// changes in the busiest 60 frames.
int _flashesInAnySecond(List<double> levels) {
  final changes = _opposingChanges(levels);
  var most = 0;
  for (var i = 0; i < changes.length; i++) {
    final inSecond = changes.where(
      (c) => c >= changes[i] && c < changes[i] + 60,
    );
    most = math.max(most, inSecond.length);
  }
  return most ~/ 2;
}

/// A quarter of the 341 by 256 pixels WCAG 2.3.1 gives a 10 degree visual
/// field at 1024 by 768: a flash smaller than this in total is under the
/// threshold whatever its rate.
const _flashAreaThreshold = 341 * 256 / 4;

void main() {
  group('the request for less motion reaches the screen (the witness)', () {
    testWidgets('each flag is told as set, and refused as the other', (
      tester,
    ) async {
      for (final (_, features) in [('none', _none), ..._requests]) {
        await _open(tester, 'good-pause', features: features);
      }
      // The witness is two-sided: a capture of the neighbouring state fails.
      await _open(tester, 'good-pause', features: _reduce);
      expect(() => _expectTold(tester, _disable), throwsA(isA<TestFailure>()));
      expect(() => _expectTold(tester, _none), throwsA(isA<TestFailure>()));
    });
  });

  group('guidelines and text size', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines, ${brightness.name}', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(
            tester,
            slug,
            brightness: brightness,
            size: const Size(800, 600),
          );
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }
    }

    for (final slug in _all) {
      testWidgets('$slug at 200% text on 320 by 640 overflows nothing', (
        tester,
      ) async {
        await _open(tester, slug, textScale: 2);
        await tester.pump(const Duration(seconds: 1));
        expect(tester.takeException(), isNull);
        final screen = tester.getRect(find.byType(ExampleScreen));
        final paragraphs = tester.renderObjectList<RenderParagraph>(
          find.descendant(
            of: find.byType(_types[slug]!),
            matching: find.byType(RichText),
          ),
        );
        expect(paragraphs, isNotEmpty);
        for (final p in paragraphs) {
          final rect = MatrixUtils.transformRect(
            p.getTransformTo(null),
            Offset.zero & p.size,
          );
          expect(rect.right, lessThanOrEqualTo(screen.right + 0.01));
          expect(p.didExceedMaxLines, isFalse);
          expect(p.size.height, greaterThanOrEqualTo(p.textSize.height - 0.01));
        }
      });
    }
  });

  group('semantics', () {
    testWidgets('each example\'s nodes after the Example heading', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      const button = 'button focusable tap';
      final expected = {
        'good-pause': [
          'v09-good-pause-track "Delivery van"',
          'v09-good-pause-button "Pause animation" $button',
        ],
        'good-blink': [
          'v09-good-blink-status "Live: the match has started."',
          'v09-good-blink-button "Pause blinking" $button',
        ],
        'bad-no-pause': ['v09-bad-no-pause-track "Delivery van"'],
        'bad-ignores-setting': [
          'v09-bad-ignores-setting-track "Delivery van"',
          'v09-bad-ignores-setting-button "Pause animation" $button',
        ],
        'bad-fast-flash': [
          'v09-bad-fast-flash-status "Live: the match has started."',
          'v09-bad-fast-flash-button "Pause blinking" $button',
        ],
      };
      for (final MapEntry(key: slug, value: nodes) in expected.entries) {
        await _open(tester, slug);
        expect(_nodes(tester), nodes, reason: slug);
      }
      handle.dispose();
    });
  });

  group('WCAG 2.2.2: moves, and a button pauses it', () {
    for (final slug in _all) {
      testWidgets('$slug moves at the baseline, over frames', (tester) async {
        await _open(tester, slug);
        final samples = await _samples(tester, slug);
        expect(
          _moves(samples, range: _rangeOf(slug)),
          isTrue,
          reason: '$samples',
        );
      });
    }

    for (final slug in [..._good, 'bad-ignores-setting', 'bad-fast-flash']) {
      testWidgets('$slug: the button pauses it and plays it again', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(_button(slug), 'Pause ${_what(slug)}');
        await tester.pump(const Duration(milliseconds: 700));
        await _press(tester, slug);
        expect(_button(slug), 'Play ${_what(slug)}');
        final paused = await _samples(tester, slug, span: _longerThanACycle);
        expect(_still(paused), isTrue, reason: 'paused: $paused');
        await _press(tester, slug);
        expect(_button(slug), 'Pause ${_what(slug)}');
        final again = await _samples(tester, slug);
        expect(_moves(again, range: _rangeOf(slug)), isTrue, reason: '$again');
        handle.dispose();
      });

      testWidgets('$slug: Tab reaches the button, Space and Enter work it', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, 'v09-$slug-button');
        await tester.sendKeyEvent(LogicalKeyboardKey.space);
        await tester.pump();
        await tester.pump(_frame);
        expect(_button(slug), 'Play ${_what(slug)}');
        expect(
          _still(await _samples(tester, slug, span: _longerThanACycle)),
          isTrue,
        );
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pump();
        await tester.pump(_frame);
        expect(_button(slug), 'Pause ${_what(slug)}');
        expect(
          _moves(await _samples(tester, slug), range: _rangeOf(slug)),
          isTrue,
        );
        handle.dispose();
      });
    }

    testWidgets('bad-no-pause has no control, and still moves after five '
        'seconds; good-pause, its control, has one', (tester) async {
      await _open(tester, 'bad-no-pause');
      final example = find.descendant(
        of: find.byType(BadNoPause),
        matching: find.byWidgetPredicate(
          (w) => w is ButtonStyleButton || w is IconButton || w is Switch,
        ),
      );
      expect(example, findsNothing);
      await tester.pump(const Duration(seconds: 5));
      final after = await _samples(tester, 'bad-no-pause');
      expect(_moves(after, range: 150), isTrue, reason: '$after');
      await _open(tester, 'good-pause');
      expect(
        find.descendant(
          of: find.byType(GoodPause),
          matching: find.byType(OutlinedButton),
        ),
        findsOneWidget,
      );
    });
  });

  group('the platform asks for less motion', () {
    for (final (name, features) in _requests) {
      for (final slug in _all) {
        final follows = _following.contains(slug);
        testWidgets('$slug opened with $name: '
            '${follows ? 'still' : 'moves (its defect)'}', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, features: features);
          final samples = await _samples(tester, slug, span: _longerThanACycle);
          if (follows) {
            expect(_still(samples), isTrue, reason: '$samples');
            if (_lights.contains(slug)) {
              expect(samples.first, 1, reason: 'the light is shown whole');
            }
            if (slug != 'bad-no-pause') {
              expect(_button(slug), 'Play ${_what(slug)}');
            }
          } else {
            expect(_moves(samples, range: 150), isTrue, reason: '$samples');
            expect(_button(slug), 'Pause animation');
          }
          handle.dispose();
        });

        testWidgets('$slug, $name turned on and off while it is open', (
          tester,
        ) async {
          await _open(tester, slug);
          expect(
            _moves(await _samples(tester, slug), range: _rangeOf(slug)),
            isTrue,
            reason: 'the baseline',
          );
          await _set(tester, features);
          final during = await _samples(tester, slug, span: _longerThanACycle);
          expect(
            follows ? _still(during) : _moves(during, range: 150),
            isTrue,
            reason: '$during',
          );
          await _set(tester, _none);
          expect(
            _moves(await _samples(tester, slug), range: _rangeOf(slug)),
            isTrue,
            reason: 'moves again once the request is gone',
          );
        });
      }
    }

    testWidgets('good-pause: Play while the platform asks for less motion '
        'moves it, and the choice holds when the request goes', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-pause', features: _reduce);
      expect(_still(await _samples(tester, 'good-pause')), isTrue);
      await _press(tester, 'good-pause');
      expect(_button('good-pause'), 'Pause animation');
      expect(_moves(await _samples(tester, 'good-pause'), range: 150), isTrue);
      await _set(tester, _none);
      expect(_moves(await _samples(tester, 'good-pause'), range: 150), isTrue);
      await _set(tester, _reduce);
      expect(
        _moves(await _samples(tester, 'good-pause'), range: 150),
        isTrue,
        reason: 'the user\'s own choice holds',
      );
      await _press(tester, 'good-pause');
      expect(
        _still(await _samples(tester, 'good-pause', span: _longerThanACycle)),
        isTrue,
      );
      handle.dispose();
    });
  });

  group('WCAG 2.3.1: flashes', () {
    /// The light's levels at every frame for three seconds: its relative
    /// luminance over the page.
    Future<List<double>> levels(WidgetTester tester, String slug) async {
      final context = tester.element(find.byType(ExampleScreen));
      final scheme = Theme.of(context).colorScheme;
      expect(
        Theme.of(context).scaffoldBackgroundColor,
        scheme.surface,
        reason: 'the page is the surface colour',
      );
      final opacities = await _samples(tester, slug);
      return [
        for (final o in opacities)
          _luminance(scheme.onSurface, scheme.surface, o),
      ];
    }

    RepeatingAnimationBuilder<double> declared(
      WidgetTester tester,
      String slug,
    ) => tester.widget<RepeatingAnimationBuilder<double>>(
      find.descendant(
        of: byId('v09-$slug-status'),
        matching: find.byType(RepeatingAnimationBuilder<double>),
      ),
    );

    for (final brightness in Brightness.values) {
      testWidgets('good-blink flashes once a second, ${brightness.name}: '
          'declared and counted from frames', (tester) async {
        await _open(tester, 'good-blink', brightness: brightness);
        final b = declared(tester, 'good-blink');
        expect((b.duration, b.repeatMode), (slowHalf, RepeatMode.reverse));
        expect(1000 / (2 * b.duration.inMilliseconds), 1);
        final flashes = _flashesInAnySecond(await levels(tester, 'good-blink'));
        expect(flashes, inInclusiveRange(1, 3));
        expect(flashes, 1);
      });

      testWidgets('bad-fast-flash flashes four times a second, '
          '${brightness.name}: declared and counted from frames', (
        tester,
      ) async {
        await _open(tester, 'bad-fast-flash', brightness: brightness);
        final b = declared(tester, 'bad-fast-flash');
        expect((b.duration, b.repeatMode), (fastHalf, RepeatMode.reverse));
        expect(1000 / (2 * b.duration.inMilliseconds), 4);
        final flashes = _flashesInAnySecond(
          await levels(tester, 'bad-fast-flash'),
        );
        expect(flashes, greaterThan(3), reason: 'over WCAG 2.3.1\'s three');
        expect(flashes, 4);
      });
    }

    testWidgets('each light is drawn under the area 2.3.1 counts', (
      tester,
    ) async {
      for (final slug in _lights) {
        await _open(tester, slug);
        final light = tester.getSize(
          find.descendant(
            of: byId('v09-$slug-status'),
            matching: find.byType(DecoratedBox),
          ),
        );
        expect(light, const Size(24, 24));
        expect(light.width * light.height, lessThan(_flashAreaThreshold));
      }
    });

    test('the flash count: controls on made-up levels', () {
      List<double> square(int framesPerHalf, int frames) => [
        for (var i = 0; i < frames; i++)
          (i ~/ framesPerHalf).isEven ? 0.9 : 0.05,
      ];
      expect(_flashesInAnySecond(square(30, 180)), 1);
      expect(_flashesInAnySecond(square(10, 180)), 3);
      expect(_flashesInAnySecond(square(7, 180)), 4);
      // A change under 0.10 is no flash.
      expect(
        _flashesInAnySecond([
          for (var i = 0; i < 180; i++) i.isEven ? 0.5 : 0.45,
        ]),
        0,
      );
      // Both levels at 0.80 or over: no flash.
      expect(
        _flashesInAnySecond([
          for (var i = 0; i < 180; i++) i.isEven ? 0.95 : 0.8,
        ]),
        0,
      );
      // A still light: none.
      expect(_flashesInAnySecond(List.filled(180, 0.2)), 0);
    });
  });

  group('the framework (limitations)', () {
    testWidgets('FL-590: a repeating animation does not stop for '
        'disableAnimations; paused and TickerMode do stop it', (tester) async {
      tester.platformDispatcher.accessibilityFeaturesTestValue = _disable;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      expect(SemanticsBinding.instance.disableAnimations, isTrue);
      final values = <String, List<double>>{};
      Widget rab(String id, {bool paused = false}) =>
          RepeatingAnimationBuilder<double>(
            animatable: Tween(begin: 0, end: 1),
            duration: const Duration(seconds: 1),
            paused: paused,
            builder: (_, v, _) {
              (values[id] ??= []).add(v);
              return const SizedBox();
            },
          );
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: Column(
            children: [
              rab('repeat'),
              rab('paused', paused: true),
              TickerMode(enabled: false, child: rab('tickermode-off')),
              const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(),
              ),
            ],
          ),
        ),
      );
      CustomPainter painter() => tester
          .widget<CustomPaint>(
            find.descendant(
              of: find.byType(CircularProgressIndicator),
              matching: find.byType(CustomPaint),
            ),
          )
          .painter!;
      final painters = <CustomPainter>[painter()];
      for (var i = 0; i < 60; i++) {
        await tester.pump(_frame);
        painters.add(painter());
      }
      expect(values['repeat']!.toSet().length, greaterThan(30));
      expect(values['paused']!.toSet(), {0});
      expect(values['tickermode-off']!.toSet(), {0});
      var repaints = 0;
      for (var i = 1; i < painters.length; i++) {
        if (painters[i].shouldRepaint(painters[i - 1])) repaints++;
      }
      expect(repaints, greaterThan(30), reason: 'the spinner keeps turning');
    });

    testWidgets('FL-591: a loop built from forward and reverse runs at 5% '
        'of its duration with disableAnimations (never drawn)', (tester) async {
      Future<int> ends(AccessibilityFeatures features) async {
        tester.platformDispatcher.accessibilityFeaturesTestValue = features;
        expect(
          SemanticsBinding.instance.disableAnimations,
          features.disableAnimations,
        );
        final c = AnimationController(
          vsync: const TestVSync(),
          duration: const Duration(milliseconds: 500),
        );
        var count = 0;
        c.addStatusListener((s) {
          if (s == AnimationStatus.completed) {
            count++;
            c.reverse();
          } else if (s == AnimationStatus.dismissed) {
            count++;
            c.forward();
          }
        });
        c.forward();
        // Two seconds and a frame.
        for (var i = 0; i < 121; i++) {
          await tester.pump(_frame);
        }
        c.dispose();
        return count;
      }

      addTearDown(tester.platformDispatcher.clearAllTestValues);
      await tester.pumpWidget(const SizedBox());
      final normal = await ends(_none);
      final disabled = await ends(_disable);
      final reduceOnly = await ends(_reduce);
      // Two seconds: 4 ends at 500 ms; at 25 ms (5%), one a frame or two.
      expect(normal, 4);
      expect(disabled, greaterThan(40));
      expect(reduceOnly, 4, reason: 'reduceMotion alone changes nothing');
    });

    testWidgets('a forward animation runs at 5% with disableAnimations, and '
        'not with reduceMotion alone (FL-502)', (tester) async {
      /// The frames a 300 ms forward animation takes to complete.
      Future<int> forward(AccessibilityFeatures features) async {
        tester.platformDispatcher.accessibilityFeaturesTestValue = features;
        final c = AnimationController(
          vsync: const TestVSync(),
          duration: const Duration(milliseconds: 300),
        );
        c.forward();
        var frames = 0;
        while (!c.isCompleted && frames < 60) {
          await tester.pump(_frame);
          frames++;
        }
        c.dispose();
        return frames;
      }

      addTearDown(tester.platformDispatcher.clearAllTestValues);
      await tester.pumpWidget(const SizedBox());
      // 300 ms is 18 frames at 60 Hz, and 5% of it one frame.
      expect(await forward(_none), inInclusiveRange(18, 19));
      expect(await forward(_disable), lessThanOrEqualTo(2));
      expect(await forward(_reduce), inInclusiveRange(18, 19));
    });
  });
}

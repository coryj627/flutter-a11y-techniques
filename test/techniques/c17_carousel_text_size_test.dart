// L1 for C17 Carousel: at the largest text size no slide cuts its text off
// with nothing to scroll it. Apart from c17_carousel_test.dart because it
// loads Roboto, which stays loaded: the letters of the test font are wider.
import 'dart:io';
import 'dart:ui' show lerpDouble;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c17_carousel/c17_carousel.dart';
import 'package:flutter_a11y_techniques/techniques/c17_carousel/examples.dart';
import 'package:flutter_test/flutter_test.dart';

/// Android 17's font size 200%, as V05 measured it on the emulator
/// (docs/evidence/probes/v05/android_analysis.txt: s12, s14, s17, s22, s24,
/// s100), with a straight line between two sizes. Above 100 nothing grows.
class _Android200 extends TextScaler {
  const _Android200();

  static const _sizes = [
    (0.0, 0.0),
    (12.0, 24.0),
    (14.0, 26.0),
    (17.0, 29.0),
    (22.0, 35.0),
    (24.0, 36.0),
    (100.0, 100.0),
  ];

  @override
  double scale(double fontSize) {
    for (var i = 1; i < _sizes.length; i++) {
      final ((from, a), (to, b)) = (_sizes[i - 1], _sizes[i]);
      if (fontSize <= to) {
        return lerpDouble(a, b, (fontSize - from) / (to - from))!;
      }
    }
    return fontSize;
  }

  @override
  double get textScaleFactor => 2;
}

Future<void> _loadRoboto() async {
  final fonts =
      '${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts';
  final loader = FontLoader('Roboto');
  for (final weight in ['Regular', 'Medium']) {
    final bytes = File('$fonts/Roboto-$weight.ttf').readAsBytesSync();
    loader.addFont(Future.value(ByteData.sublistView(bytes)));
  }
  await loader.load();
}

void main() {
  setUpAll(_loadRoboto);

  final view = find.byWidgetPredicate(
    (w) => w is PageView || w is CarouselView,
  );

  for (final (name, scaler, height) in [
    ('linear 200%', const TextScaler.linear(2), 352.0),
    ('Android 200%', const _Android200(), 176 * 26 / 14),
    ('100%', TextScaler.noScaling, 176.0),
  ]) {
    for (final slug in c17Carousel.examples.map((e) => e.slug)) {
      testWidgets('$slug, $name, 320 by 640: no slide cuts its text off with '
          'nothing to scroll it', (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(320, 640);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          Builder(
            builder: (context) => MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: scaler),
              child: A11yTechniquesApp(
                registry: TechniqueRegistry([c17Carousel]),
                platform: AppPlatform.android,
                initialRoute: '/t/C17/$slug',
              ),
            ),
          ),
        );
        // Not to rest: the slides of bad-no-stop move every four seconds.
        Future<void> pass() async {
          for (var i = 0; i < 4; i++) {
            await tester.pump(const Duration(milliseconds: 100));
          }
        }

        await pass();
        expect(tester.getSize(view).height, moreOrLessEquals(height));
        for (final (i, (title, _)) in recipes.indexed) {
          switch (tester.widget(view)) {
            case PageView(:final controller):
              controller!.jumpToPage(i);
            case CarouselView(:final controller):
              controller!.jumpTo(i * tester.getSize(view).width);
          }
          await pass();
          final box = tester.getRect(view);
          Rect rect(RenderBox r) => r.localToGlobal(Offset.zero) & r.size;
          // The slide's own scroll view, if it has one: it clips the text,
          // and goes down by what it can scroll.
          final inner = tester
              .stateList<ScrollableState>(
                find.descendant(of: view, matching: find.byType(Scrollable)),
              )
              .where((s) => s.position.axis == Axis.vertical)
              .map((s) => (s.context.findRenderObject()! as RenderBox, s))
              .where((s) => rect(s.$1).left == box.left)
              .firstOrNull;
          final clip = inner == null ? box : rect(inner.$1);
          final scrolls = inner?.$2.position.maxScrollExtent ?? 0.0;
          expect(box.expandToInclude(clip), box, reason: '$title: its clip');
          final texts = tester
              .renderObjectList<RenderParagraph>(
                find.descendant(of: view, matching: find.byType(RichText)),
              )
              .where(
                (p) => rect(p).right > box.left && rect(p).left < box.right,
              )
              .toList();
          expect(
            texts.map((p) => p.text.toPlainText()).join(' '),
            contains(title),
          );
          for (final p in texts) {
            // Every letter within the width, the longest word too.
            expect(
              p.getMinIntrinsicWidth(double.infinity),
              lessThanOrEqualTo(p.size.width),
              reason: '$title: "${p.text.toPlainText()}" is wider',
            );
            expect(rect(p).left, greaterThanOrEqualTo(clip.left));
            expect(rect(p).right, lessThanOrEqualTo(clip.right));
            expect(rect(p).top, greaterThanOrEqualTo(clip.top));
            // What the text needs at its width, whatever height it was given.
            final needs = p.getMaxIntrinsicHeight(p.size.width);
            // A paragraph given less than that clips itself.
            expect(
              p.size.height,
              greaterThanOrEqualTo(needs),
              reason: '$title: "${p.text.toPlainText()}" is cut',
            );
            expect(
              rect(p).top + needs - scrolls,
              lessThanOrEqualTo(clip.bottom),
              reason: '$title: "${p.text.toPlainText()}" needs $needs',
            );
          }
        }
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
}

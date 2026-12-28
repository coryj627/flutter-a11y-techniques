// L1 for C07 Tabs: at the largest text size the panels' box grows with the
// text, and no panel cuts its text off with nothing to scroll it. Apart from c07_tabs_test.dart because it loads
// Roboto, which stays loaded: the letters of the test font are wider.
import 'dart:io';
import 'dart:ui' show lerpDouble;

import 'package:flutter/cupertino.dart' show CupertinoTabBar;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c07_tabs/c07_tabs.dart';
import 'package:flutter_a11y_techniques/techniques/c07_tabs/examples.dart';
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

Rect _rect(RenderBox r) => r.localToGlobal(Offset.zero) & r.size;

void main() {
  setUpAll(_loadRoboto);

  final panel = find.byType(PanelBox);

  for (final (name, scaler, height) in [
    ('linear 200%', const TextScaler.linear(2), 320.0),
    ('Android 200%', const _Android200(), 300.0),
    ('100%', TextScaler.noScaling, 180.0),
  ]) {
    for (final slug in c07Tabs.examples.map((e) => e.slug)) {
      testWidgets('$slug, $name, 320 by 640: the box grows with the text, and '
          'no panel cuts its text off', (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(320, 640);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          Builder(
            builder: (context) => MediaQuery(
              data: MediaQuery.of(context).copyWith(textScaler: scaler),
              child: A11yTechniquesApp(
                registry: TechniqueRegistry([c07Tabs]),
                platform: AppPlatform.android,
                initialRoute: '/t/C07/$slug',
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final sections = slug == 'good-scrollable-icons'
            ? const [overview, messages, activity, files, people]
            : const [overview, activity, files];
        for (final (i, section) in sections.indexed) {
          if (slug == 'bad-cupertino-tab-bar') {
            tester.widget<CupertinoTabBar>(find.byType(CupertinoTabBar)).onTap!(
              i,
            );
          } else {
            tester
                    .widget<TabBarView>(find.byType(TabBarView))
                    .controller!
                    .index =
                i;
          }
          await tester.pumpAndSettle();
          final box = tester.getRect(panel);
          expect(
            box.height,
            moreOrLessEquals(height),
            reason: "the box's height",
          );
          // The panel's own scroll view, if it has one: it clips the text,
          // and goes down by what it can scroll.
          final inner = tester
              .stateList<ScrollableState>(
                find.descendant(of: panel, matching: find.byType(Scrollable)),
              )
              .where((s) => s.position.axis == Axis.vertical)
              .singleOrNull;
          final clip = inner == null
              ? box
              : _rect(inner.context.findRenderObject()! as RenderBox);
          final scrolls = inner?.position.maxScrollExtent ?? 0.0;
          expect(
            box.expandToInclude(clip),
            box,
            reason: '${section.name}: its clip',
          );
          final texts = tester
              .renderObjectList<RenderParagraph>(
                find.descendant(of: panel, matching: find.byType(RichText)),
              )
              .toList();
          final (heading, first, second) = section.texts;
          expect(texts.map((p) => p.text.toPlainText()), [
            heading,
            first,
            second,
            section.action,
          ]);
          for (final p in texts) {
            final text = '${section.name}: "${p.text.toPlainText()}"';
            // Every letter within the width, the longest word too.
            expect(
              p.getMinIntrinsicWidth(double.infinity),
              lessThanOrEqualTo(p.size.width),
              reason: '$text is wider',
            );
            expect(_rect(p).left, greaterThanOrEqualTo(clip.left));
            expect(_rect(p).right, lessThanOrEqualTo(clip.right));
            expect(_rect(p).top, greaterThanOrEqualTo(clip.top));
            // What the text needs at its width, whatever height it was given:
            // a paragraph given less than that clips itself.
            final needs = p.getMaxIntrinsicHeight(p.size.width);
            expect(
              p.size.height,
              greaterThanOrEqualTo(needs),
              reason: '$text is cut',
            );
            expect(
              _rect(p).top + needs - scrolls,
              lessThanOrEqualTo(clip.bottom),
              reason: '$text needs $needs',
            );
          }
        }
        expect(tester.takeException(), isNull);
      });
    }
  }
}

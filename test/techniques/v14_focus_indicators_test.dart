import 'dart:convert';
import 'dart:io';
import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v14_focus_indicators/v14_focus_indicators.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';
import '../support/focus_measure.dart';

/// L1 for V14 Focus indicators (docs/specs/V14-focus-indicators.md).
///
/// What a focus indicator is, here, is read from the pixels Flutter draws:
/// the screen is captured before a control has focus and twice after Tab
/// has put focus on it, and the indicator is every pixel round the control
/// that changed in both captures and is the same in both. Its contrast is
/// taken against the colours next to it in the focused capture (see
/// [compareShots]), never from the theme. The other layers do the same with the
/// platform's own screenshots.
final _open = exampleOpener(v14FocusIndicators);

const _good = [
  'good-material',
  'good-cupertino',
  'good-widgets',
  'good-notice-below',
];
const _bad = [
  'bad-indicator-removed',
  'bad-checked-checkbox',
  'bad-cupertino-ring',
  'bad-notice-over-list',
];
const _all = [..._good, ..._bad];

/// The controls of each example that are not in a scrolling list, in Tab
/// order, with their names.
const _controls = <String, List<(String, String)>>{
  'good-material': [('alerts', 'Weather alerts'), ('save', 'Save')],
  'good-cupertino': [('alerts', 'Weather alerts'), ('save', 'Save')],
  'good-widgets': [('trail', 'Ridge trail')],
  'bad-indicator-removed': [('save', 'Save')],
  'bad-checked-checkbox': [('alerts', 'Weather alerts')],
  'bad-cupertino-ring': [('save', 'Save')],
};

const _trails = [
  'Ridge trail',
  'Lake loop',
  'Summit path',
  'Forest walk',
  'River run',
  'Canyon climb',
];

String _id(String slug, String control) => 'v14-$slug-$control';

String _lastUsed(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(of: byId('v14-$slug-count'), matching: find.byType(Text)),
    )
    .data!;

/// The control with keyboard focus, by its identifier's last part, "back",
/// or "none".
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  if (focused.isEmpty) return 'none';
  expect(focused, hasLength(1), reason: 'more than one node has focus');
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  final prefix = 'v14-$slug-';
  if (node.identifier.startsWith(prefix)) {
    return node.identifier.substring(prefix.length);
  }
  return 'other: ${node.identifier} ${node.label}';
}

Future<void> _tab(WidgetTester tester) async {
  await tester.sendKeyEvent(LogicalKeyboardKey.tab);
  await tester.pumpAndSettle();
}

/// Opens [slug] on a screen read pixel for pixel: 800 by 1000 logical
/// pixels at a device pixel ratio of 1.
Future<void> _openForPixels(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
}) async {
  tester.view.physicalSize = const Size(800, 1000);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await _open(tester, slug, brightness: brightness);
}

/// The measure's cases, shared with the other layers.
const _casesFile = 'test/techniques/v14_focus_indicators_measure_cases.json';
const _androidFile =
    'android/app/src/androidTest/kotlin/dev/fluttera11y/'
    'flutter_a11y_techniques/V14FocusIndicatorsTest.kt';

int _colour(dynamic hex) => int.parse((hex as String).substring(1), radix: 16);

/// A case's picture, its [layers] painted in order on white at pixel ratio
/// [s] (the case file says how).
Shot _paint(List<dynamic> layers, int width, int height, int s) {
  final px = List<int>.filled(width * height, 0xFFFFFF);
  for (final layer in layers.cast<Map<String, dynamic>>()) {
    final rect = [
      for (final v in (layer['rect'] as List<dynamic>? ?? [0, 0, 0, 0]))
        (v as int) * s,
    ];
    final (l, t) = layer.containsKey('rect') ? (rect[0], rect[1]) : (0, 0);
    final (r, b) = layer.containsKey('rect')
        ? (rect[2], rect[3])
        : (width, height);
    final ring = ((layer['ring'] as int?) ?? 0) * s;
    for (var y = t; y < b; y++) {
      for (var x = l; x < r; x++) {
        if (ring > 0 &&
            x >= l + ring &&
            x < r - ring &&
            y >= t + ring &&
            y < b - ring) {
          continue;
        }
        final along = layer['axis'] == 'y' ? y - t : x - l;
        final length = layer['axis'] == 'y' ? b - t : r - l;
        int c;
        if (layer['checker'] case final List<dynamic> pair) {
          final period = (layer['period'] as int) * s;
          c = _colour(pair[((x - l) ~/ period + (y - t) ~/ period) % 2]);
        } else if (layer['stripes'] case final List<dynamic> stripes) {
          final period = (layer['period'] as int) * s;
          c = _colour(stripes[(along ~/ period) % stripes.length]);
        } else if (layer['gradient'] case final List<dynamic> ends) {
          final a = _colour(ends[0]), z = _colour(ends[1]);
          final n = length - 1;
          c = 0;
          for (final sh in [16, 8, 0]) {
            final v =
                (((a >> sh) & 255) * (n - along) +
                    ((z >> sh) & 255) * along +
                    n ~/ 2) ~/
                n;
            c |= v << sh;
          }
        } else {
          c = _colour(layer['colour'] ?? layer['fill']);
        }
        px[y * width + x] = c;
      }
    }
  }
  return Shot(width, height, (x, y) => px[y * width + x]);
}

/// What a case's measure at pixel ratio [s] gets wrong: none, if it passes.
List<String> _checkCase(Map<String, dynamic> c, int s) {
  final size = (c['size'] as List<dynamic>).cast<int>();
  final w = size[0] * s, h = size[1] * s;
  final u = _paint(c['before'] as List<dynamic>, w, h, s);
  final f1 = _paint(c['after'] as List<dynamic>, w, h, s);
  final f2 = c.containsKey('after2')
      ? _paint(c['after2'] as List<dynamic>, w, h, s)
      : f1;
  final ind = compareShots(u, f1, f2, Rect.fromLTWH(0, 0, w * 1.0, h * 1.0));
  final e = c['expect'] as Map<String, dynamic>;
  final problems = <String>[];
  void want(bool ok, String what) {
    if (!ok) problems.add('$what: $ind');
  }

  bool some(String v, int n) => v == 'none' ? n == 0 : n > 0;
  if (e['changed'] case final String v) {
    want(some(v, ind.changed), 'changed $v');
  }
  if (e['unstable'] case final String v) {
    want(some(v, ind.unstable), 'unstable $v');
  }
  if (e['moved'] case final bool v) want(ind.moved == v, 'moved $v');
  switch (e['strong']) {
    case 'all':
      want(ind.flat > 0 && ind.strong == ind.flat, 'strong all');
    case 'none':
      want(ind.strong == 0, 'strong none');
    case 'some':
      want(ind.strong > 0 && ind.strong < ind.flat, 'strong some');
  }
  if (e['strongPixels'] case final int n) {
    want(ind.strong == n * s * s, 'strong pixels ${n * s * s}');
  }
  if (e['ratio'] case [final num v, final num tolerance]) {
    want((ind.ratio - v).abs() <= tolerance, 'ratio $v');
  }
  if (e['ratioBelow'] case final num v) want(ind.ratio < v, 'ratio below $v');
  if (e['onPage'] case final bool v) {
    want(ind.bands.isNotEmpty && ind.bands.first.onPage == v, 'on the page $v');
  }
  return problems;
}

/// Brings [control] wholly into view, captures the screen, presses Tab,
/// checks that the stop is [stop] and that the control has not moved, and
/// captures it twice more, 700 ms apart; returns what changed round it. A
/// control that moved (scrolled into view by Tab, say) would show its own
/// drawing moved as a change, so the test fails instead.
Future<FocusIndicator> _tabAndMeasure(
  WidgetTester tester,
  String slug,
  String stop,
  Finder control,
) async {
  await tester.ensureVisible(control);
  await tester.pumpAndSettle();
  final where = tester.getRect(control);
  final before = await takeShot(tester);
  await _tab(tester);
  expect(_stop(tester, slug), stop, reason: 'Tab stops on $stop');
  expect(tester.getRect(control), where, reason: '$stop did not move');
  final f1 = await takeShot(tester);
  await tester.pump(const Duration(milliseconds: 700));
  final f2 = await takeShot(tester);
  final ind = compareShots(before, f1, f2, focusRegion(where));
  expect(ind.moved, isFalse, reason: 'the drawing moved: $ind');
  return ind;
}

/// Tabs until the stop before [control], so that the next Tab reaches it.
Future<void> _tabToBefore(
  WidgetTester tester,
  String slug,
  String control,
) async {
  final order = ['back', for (final (c, _) in _controls[slug]!) c];
  final before = order[order.indexOf(control) - 1];
  for (var i = 0; i < 8 && _stop(tester, slug) != before; i++) {
    await _tab(tester);
  }
  expect(_stop(tester, slug), before);
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v14FocusIndicators.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in v14FocusIndicators.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
  });

  test('the contrast ratio is WCAG\'s', () {
    expect(contrastRatio(0xFFFFFF, 0x000000), closeTo(21, 0.001));
    expect(contrastRatio(0x767676, 0xFFFFFF), closeTo(4.54, 0.01));
    expect(contrastRatio(0x949494, 0xFFFFFF), closeTo(3.03, 0.01));
  });

  // The measure itself, on the cases of
  // v14_focus_indicators_measure_cases.json, which the web spec, the iOS
  // UI tests, and the probe analyser read too, and the Android test holds
  // a copy of: among them the pass and fail figures of Understanding
  // 1.4.11's section on focus indicators, the first review's reproductions,
  // and the measure's known limits.
  group('the measure', () {
    final cases =
        (jsonDecode(File(_casesFile).readAsStringSync())
                as Map<String, dynamic>)['cases']
            as List<dynamic>;
    for (final c in cases.cast<Map<String, dynamic>>()) {
      for (final s in (c['scales'] as List<dynamic>).cast<int>()) {
        test('${c['name']} (pixel ratio $s)', () {
          expect(_checkCase(c, s), isEmpty);
        });
      }
    }

    test('the Android test holds the same cases', () {
      final kotlin = File(_androidFile).readAsStringSync();
      final from = kotlin.indexOf('CASES = """') + 'CASES = """'.length;
      final to = kotlin.indexOf('"""', from);
      expect(
        kotlin.substring(from, to).trim(),
        File(_casesFile).readAsStringSync().trim(),
      );
    });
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
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone', (
        tester,
      ) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('names, roles, and keys', () {
    for (final MapEntry(key: slug, value: controls) in _controls.entries) {
      testWidgets('$slug: each control has its name and takes focus, in '
          'order after Back, and Space uses it', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (c, name) in controls) {
          final data = dataById(_id(slug, c));
          // An IconButton's name is its tooltip.
          expect(data.label.isEmpty ? data.tooltip : data.label, name);
          expect(data.flagsCollection.isFocused, Tristate.isFalse);
        }
        await _tab(tester);
        expect(_stop(tester, slug), 'back');
        for (final (c, name) in controls) {
          await _tab(tester);
          expect(_stop(tester, slug), c);
          await tester.sendKeyEvent(LogicalKeyboardKey.space);
          await tester.pumpAndSettle();
          expect(_lastUsed(tester, slug), 'Last used: $name');
        }
        handle.dispose();
      });
    }

    for (final slug in ['good-notice-below', 'bad-notice-over-list']) {
      testWidgets('$slug: six trail buttons, reached in order after Back', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _tab(tester);
        expect(_stop(tester, slug), 'back');
        for (var i = 1; i <= 6; i++) {
          expect(dataById(_id(slug, 'trail$i')).label, _trails[i - 1]);
          expect(dataById(_id(slug, 'trail$i')).flagsCollection.isButton, true);
          await _tab(tester);
          expect(_stop(tester, slug), 'trail$i');
        }
        await tester.sendKeyEvent(LogicalKeyboardKey.space);
        await tester.pumpAndSettle();
        expect(_lastUsed(tester, slug), 'Last used: Canyon climb');
        handle.dispose();
      });
    }

    for (final (slug, c, role) in [
      ('good-material', 'alerts', 'checkbox'),
      ('good-cupertino', 'alerts', 'switch'),
      ('bad-checked-checkbox', 'alerts', 'checked checkbox'),
      ('good-material', 'save', 'button'),
      ('good-cupertino', 'save', 'button'),
      ('good-widgets', 'trail', 'button'),
      ('bad-indicator-removed', 'save', 'button'),
      ('bad-cupertino-ring', 'save', 'button'),
    ]) {
      testWidgets('$slug: $c is a $role', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final flags = dataById(_id(slug, c)).flagsCollection;
        switch (role) {
          case 'checked checkbox':
            expect(flags.isChecked, CheckedState.isTrue);
          case 'checkbox':
            expect(flags.isChecked, CheckedState.isFalse);
          case 'switch':
            expect(flags.isToggled, Tristate.isFalse);
          default:
            expect(flags.isButton, isTrue);
        }
        handle.dispose();
      });
    }
  });

  group('focus indicators, measured from the pixels', () {
    // Every good control: Tab draws a band of 3:1 or more against what it
    // must contrast with, of the tests' minimum size, in light and dark;
    // and it goes when Tab moves on.
    for (final slug in ['good-material', 'good-cupertino', 'good-widgets']) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug (${brightness.name}): each control draws an '
            'indicator of 3:1 or more against the page, which goes when '
            'focus moves on', (tester) async {
          final handle = tester.ensureSemantics();
          await _openForPixels(tester, slug, brightness: brightness);
          final controls = _controls[slug]!;
          await _tabToBefore(tester, slug, controls.first.$1);
          Shot? lastBefore;
          for (final (c, _) in controls) {
            lastBefore = await takeShot(tester);
            final ind = await _tabAndMeasure(
              tester,
              slug,
              c,
              byId(_id(slug, c)),
            );
            debugPrint('V14 $slug ${brightness.name} $c: $ind');
            // What is drawn includes a ring (and, on the checkbox tile, the
            // tile's own faint tint as well): enough pixels of 3:1 or more
            // against what is next to them for a line all round the
            // control.
            expect(
              ind.strong,
              greaterThan(minimumIndicator),
              reason: '$c: $ind',
            );
            if (slug == 'good-material' && c == 'alerts') {
              // With highlights on, the tile's own focus tint is drawn as
              // well, and is most of what changes. With highlights off, as
              // after a key from Android's virtual keyboard (FL-433), only
              // the ring would be.
              expect(ind.ratio, lessThan(1.5), reason: '$c: $ind');
            }
          }
          // And off again: Tab on from the last control, and its region is
          // as it was before it had focus.
          await _tab(tester);
          expect(_stop(tester, slug), isNot(controls.last.$1));
          final off = await takeShot(tester);
          final gone = compareShots(
            lastBefore!,
            off,
            off,
            focusRegion(tester.getRect(byId(_id(slug, controls.last.$1)))),
          );
          expect(gone.changed, 0, reason: 'after focus left: $gone');
          handle.dispose();
        });
      }
    }

    testWidgets('bad-indicator-removed: Tab to Save changes no pixel; Tab to '
        'Back, the positive control, does', (tester) async {
      final handle = tester.ensureSemantics();
      await _openForPixels(tester, 'bad-indicator-removed');
      final back = find.byType(BackButton);
      final onBack = await _tabAndMeasure(
        tester,
        'bad-indicator-removed',
        'back',
        back,
      );
      debugPrint('V14 bad-indicator-removed back: $onBack');
      expect(onBack.indicator, greaterThan(100), reason: 'Back: $onBack');
      final onSave = await _tabAndMeasure(
        tester,
        'bad-indicator-removed',
        'save',
        byId(_id('bad-indicator-removed', 'save')),
      );
      debugPrint('V14 bad-indicator-removed save: $onSave');
      // Written to fail if a FilledButton starts to show focus some other
      // way than its overlay.
      expect(onSave.changed, 0, reason: 'Save: $onSave');
      expect(onSave.unstable, 0, reason: 'Save: $onSave');
      // Focus is on Save all the same.
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pumpAndSettle();
      expect(_lastUsed(tester, 'bad-indicator-removed'), 'Last used: Save');
      handle.dispose();
    });

    for (final brightness in Brightness.values) {
      testWidgets('bad-checked-checkbox (${brightness.name}): the halo is '
          'drawn on the page, under 3:1 against it, and nothing else changes', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _openForPixels(
          tester,
          'bad-checked-checkbox',
          brightness: brightness,
        );
        await _tabToBefore(tester, 'bad-checked-checkbox', 'alerts');
        final ind = await _tabAndMeasure(
          tester,
          'bad-checked-checkbox',
          'alerts',
          find.byType(Checkbox),
        );
        debugPrint('V14 bad-checked-checkbox ${brightness.name}: $ind');
        expect(ind.indicator, greaterThan(500), reason: '$ind');
        // The halo is drawn where the page was, round the box.
        expect(ind.bands.first.onPage, isTrue, reason: '$ind');
        // Written to fail if Flutter makes the halo stand out, or adds
        // anything else at 3:1 (as it does, a darker border, when the box
        // is not checked: the test below).
        expect(ind.ratio, lessThan(1.5), reason: '$ind');
        expect(ind.strong, lessThan(ind.indicator * 0.02), reason: '$ind');
        handle.dispose();
      });

      testWidgets('a Checkbox that is not checked (${brightness.name}): its '
          'border, darker with focus, is 3:1 or more against the halo next '
          'to it', (tester) async {
        var value = false;
        tester.view.physicalSize = const Size(400, 400);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(colorSchemeSeed: Colors.indigo),
            darkTheme: ThemeData(
              colorSchemeSeed: Colors.indigo,
              brightness: Brightness.dark,
            ),
            themeMode: brightness == Brightness.light
                ? ThemeMode.light
                : ThemeMode.dark,
            home: Scaffold(
              body: Center(
                child: StatefulBuilder(
                  builder: (context, set) => Checkbox(
                    value: value,
                    onChanged: (v) => set(() => value = v!),
                  ),
                ),
              ),
            ),
          ),
        );
        final box = find.byType(Checkbox);
        final where = tester.getRect(box);
        final before = await takeShot(tester);
        await _tab(tester);
        final f1 = await takeShot(tester);
        await tester.pump(const Duration(milliseconds: 700));
        final f2 = await takeShot(tester);
        expect(tester.getRect(box), where);
        final ind = compareShots(before, f1, f2, focusRegion(where));
        debugPrint('V14 unchecked Checkbox ${brightness.name}: $ind');
        expect(ind.moved, isFalse, reason: '$ind');
        // The halo is still the largest band, under 3:1 on the page ...
        expect(ind.bands.first.onPage, isTrue, reason: '$ind');
        expect(ind.ratio, lessThan(1.5), reason: '$ind');
        // ... and the border, on the control, is 3:1 or more against what
        // is next to it: 1.4.11 is met as written (FL-434).
        final border = ind.bands.where((b) => !b.onPage && b.contrast >= 3);
        expect(border, isNotEmpty, reason: '$ind');
      });

      testWidgets('bad-cupertino-ring (${brightness.name}): the ring is '
          '${brightness == Brightness.light ? 'under' : 'over'} 3:1 against '
          'the page', (tester) async {
        final handle = tester.ensureSemantics();
        await _openForPixels(
          tester,
          'bad-cupertino-ring',
          brightness: brightness,
        );
        await _tabToBefore(tester, 'bad-cupertino-ring', 'save');
        final ind = await _tabAndMeasure(
          tester,
          'bad-cupertino-ring',
          'save',
          byId(_id('bad-cupertino-ring', 'save')),
        );
        debugPrint('V14 bad-cupertino-ring ${brightness.name}: $ind');
        expect(ind.indicator, greaterThan(500), reason: '$ind');
        expect(ind.bands.first.onPage, isTrue, reason: '$ind');
        if (brightness == Brightness.light) {
          // The defect. Written to fail if Flutter darkens the ring, or
          // adds anything else at 3:1.
          expect(ind.ratio, lessThan(3), reason: '$ind');
          expect(ind.strong, lessThan(ind.indicator * 0.02), reason: '$ind');
        } else {
          // In dark mode the same ring passes; recorded, not the defect.
          expect(ind.ratio, greaterThanOrEqualTo(3), reason: '$ind');
          expect(ind.strong, greaterThan(minimumIndicator), reason: '$ind');
        }
        handle.dispose();
      });
    }
  });

  group('the focused trail and the notice (2.4.11)', () {
    /// How much of the focused trail is in sight: inside the scrolling box
    /// and not under the notice, as a fraction of its height.
    double visible(WidgetTester tester, String slug, int i) {
      final trail = tester.getRect(byId(_id(slug, 'trail$i')));
      final box = tester.getRect(find.byType(SingleChildScrollView).last);
      final notice = tester.getRect(
        find.byWidgetPredicate(
          (w) =>
              w is Semantics && w.properties.identifier == 'v14-$slug-notice',
        ),
      );
      final inBox = trail.intersect(box);
      if (inBox.height <= 0) return 0;
      final under = inBox.intersect(notice);
      final hidden = under.height > 0 && under.width > 0 ? under.height : 0.0;
      return (inBox.height - hidden) / trail.height;
    }

    testWidgets('good-notice-below: every trail Tab reaches is wholly in '
        'sight', (tester) async {
      final handle = tester.ensureSemantics();
      await _openForPixels(tester, 'good-notice-below');
      await _tab(tester);
      for (var i = 1; i <= 6; i++) {
        await _tab(tester);
        expect(_stop(tester, 'good-notice-below'), 'trail$i');
        expect(
          visible(tester, 'good-notice-below', i),
          closeTo(1, 0.01),
          reason: 'trail$i',
        );
      }
      handle.dispose();
    });

    testWidgets('bad-notice-over-list: Tab reaches trails 4 to 6 entirely '
        'under the notice; trails 1 and 2 are in sight', (tester) async {
      final handle = tester.ensureSemantics();
      await _openForPixels(tester, 'bad-notice-over-list');
      await _tab(tester);
      final seen = <double>[];
      for (var i = 1; i <= 6; i++) {
        await _tab(tester);
        expect(_stop(tester, 'bad-notice-over-list'), 'trail$i');
        seen.add(visible(tester, 'bad-notice-over-list', i));
      }
      debugPrint('V14 bad-notice-over-list visible: $seen');
      // The positive control, through the same measure: the first two are
      // in sight.
      expect(seen[0], closeTo(1, 0.01));
      expect(seen[1], closeTo(1, 0.01));
      // The defect. Written to fail if Flutter starts to scroll a focused
      // control out from under what is drawn over its view.
      for (final i in [4, 5, 6]) {
        expect(seen[i - 1], 0, reason: 'trail$i is entirely hidden');
      }
      handle.dispose();
    });

    testWidgets('bad-notice-over-list: what is on the screen where the '
        'focused trail is, is the notice', (tester) async {
      await _openForPixels(tester, 'bad-notice-over-list');
      for (var i = 0; i < 7; i++) {
        await _tab(tester);
      }
      // Focus is on trail 6 (the test above names every stop).
      final shot = await takeShot(tester);
      final trail = tester.getRect(byId(_id('bad-notice-over-list', 'trail6')));
      final notice = tester.getRect(
        find.byWidgetPredicate(
          (w) =>
              w is Semantics &&
              w.properties.identifier == 'v14-bad-notice-over-list-notice',
        ),
      );
      expect(
        notice.contains(trail.topLeft) &&
            notice.contains(trail.bottomRight - const Offset(1, 1)),
        isTrue,
      );
      final colours = <int>{};
      for (var y = trail.top.ceil(); y < trail.bottom.floor(); y++) {
        for (var x = trail.left.ceil(); x < trail.right.floor(); x++) {
          colours.add(shot.at(x, y));
        }
      }
      // The notice's background and its text, and nothing of the trail's
      // ring or label: compare with the notice drawn where no trail is.
      final noticeColours = <int>{};
      for (var y = notice.top.ceil(); y < notice.bottom.floor(); y++) {
        for (var x = notice.left.ceil(); x < notice.right.floor(); x++) {
          noticeColours.add(shot.at(x, y));
        }
      }
      expect(colours.difference(noticeColours), isEmpty);
      final ring = Theme.of(
        tester.element(byId(_id('bad-notice-over-list', 'trail6'))),
      ).colorScheme.onSurface;
      expect(colours.contains(ring.toARGB32() & 0xFFFFFF), isFalse);
    });

    testWidgets('a pinned header in the same scrolling view is allowed for: '
        'Shift+Tab up a list under a pinned SliverAppBar keeps each button '
        'in sight', (tester) async {
      final keys = [for (var i = 0; i < 12; i++) GlobalKey()];
      final view = GlobalKey();
      tester.view.physicalSize = const Size(400, 400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CustomScrollView(
              key: view,
              slivers: [
                const SliverAppBar(pinned: true, title: Text('Header')),
                SliverList.list(
                  children: [
                    for (var i = 0; i < 12; i++)
                      SizedBox(
                        height: 48,
                        child: TextButton(
                          key: keys[i],
                          onPressed: () {},
                          child: Text('B$i'),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      );
      for (var i = 0; i < 12; i++) {
        await _tab(tester);
      }
      final header = tester.getRect(find.byType(AppBar));
      for (var i = 10; i >= 0; i--) {
        await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
        await tester.pumpAndSettle();
        final b = tester.getRect(find.byKey(keys[i]));
        expect(b.top, greaterThanOrEqualTo(header.bottom - 0.5), reason: 'B$i');
      }
    });
  });

  group('the highlight mode', () {
    // Flutter shows most indicators only while the last input was a key
    // (FocusManager.highlightMode): a touch hides them with focus where it
    // was, and the next key brings them back.
    testWidgets('good-widgets: a touch hides the ring with focus kept, and '
        'a key brings it back', (tester) async {
      final handle = tester.ensureSemantics();
      await _openForPixels(tester, 'good-widgets');
      final control = byId(_id('good-widgets', 'trail'));
      await _tabToBefore(tester, 'good-widgets', 'trail');
      final ind = await _tabAndMeasure(
        tester,
        'good-widgets',
        'trail',
        control,
      );
      expect(ind.strong, greaterThan(minimumIndicator));
      final focused = await takeShot(tester);
      // A touch on an empty part of the screen.
      await tester.tapAt(const Offset(790, 990));
      await tester.pumpAndSettle();
      expect(FocusManager.instance.highlightMode, FocusHighlightMode.touch);
      expect(_stop(tester, 'good-widgets'), 'trail');
      final touched = await takeShot(tester);
      final hidden = compareShots(
        focused,
        touched,
        touched,
        focusRegion(tester.getRect(control)),
      );
      expect(
        hidden.changed,
        greaterThan(150),
        reason: 'the ring went: $hidden',
      );
      // Any key, here Shift alone, switches back to the keyboard's mode.
      await tester.sendKeyEvent(LogicalKeyboardKey.shiftLeft);
      await tester.pumpAndSettle();
      expect(
        FocusManager.instance.highlightMode,
        FocusHighlightMode.traditional,
      );
      final back = await takeShot(tester);
      final again = compareShots(
        focused,
        back,
        back,
        focusRegion(tester.getRect(control)),
      );
      expect(again.changed, 0, reason: 'the ring is back as it was: $again');
      handle.dispose();
    });
  });
}

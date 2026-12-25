import 'dart:math' as math;
import 'dart:ui' as ui;
import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c27_charts/c27_charts.dart';
import 'package:flutter_a11y_techniques/techniques/c27_charts/examples.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C27 Charts (docs/specs/C27-charts.md, section 6). These tests run
/// as Android: `kIsWeb` is false, so what the web engine makes of a point is
/// tested in web_tests/c27_charts.spec.js. Every contrast and every shape
/// here is read from the pixels Flutter draws, never from the code's
/// colours.
final _open = exampleOpener(c27Charts);

const _good = ['good-data-points', 'good-series-shapes'];
const _bad = [
  'bad-nothing-exposed',
  'bad-bare-values',
  'bad-colour-only',
  'bad-colour-in-alternative',
  'bad-stale-points',
];

/// The text under the bar charts, which gives the target's number.
const _legend =
    'The dashed line is the target, 40 orders. Red, hatched bars are below '
    'it.';

/// The same without the number, in `bad-colour-in-alternative` alone.
const _legendWithoutNumber =
    'The dashed line is the target. Red, hatched bars are below it.';

/// The numbers the charts show, as this file expects them, so that a wrong
/// number in the examples cannot be its own expected value.
const _orders = {
  2025: [20, 35, 50, 80],
  2024: [45, 15, 60, 30],
};

/// The points of the bar charts, each year, as [_describe] writes them.
const _points2025 = [
  'Q1, 20 orders, below target',
  'Q2, 35 orders, below target',
  'Q3, 50 orders',
  'Q4, 80 orders',
];
const _points2024 = [
  'Q1, 45 orders',
  'Q2, 15 orders, below target',
  'Q3, 60 orders',
  'Q4, 30 orders, below target',
];

/// The points of the line charts.
const _linePoints = [
  'Q1, this year 20, last year 45 orders',
  'Q2, this year 35, last year 15 orders',
  'Q3, this year 50, last year 60 orders',
  'Q4, this year 80, last year 30 orders',
];

/// The nodes under [root], in traversal order, with a label, a value, or an
/// action: what a screen reader moves through.
List<SemanticsData> _nodesUnder(SemanticsNode root) {
  final all = <SemanticsData>[];
  void visit(SemanticsNode node) {
    if (!node.isMergedIntoParent) all.add(node.getSemanticsData());
    node
        .debugListChildrenInOrder(DebugSemanticsDumpOrder.traversalOrder)
        .forEach(visit);
  }

  visit(root);
  return [
    for (final n in all)
      if (n.label.isNotEmpty || n.value.isNotEmpty || n.actions != 0) n,
  ];
}

SemanticsNode _root(WidgetTester tester) =>
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!;

/// The nodes of the example: those after the "Example" heading.
List<SemanticsData> _exampleNodes(WidgetTester tester) {
  final all = _nodesUnder(_root(tester));
  final start = all.indexWhere((n) => n.label == 'Example');
  expect(start, isNonNegative, reason: 'the Example heading');
  return all.sublist(start + 1);
}

/// One node as a line: its label, its value, its role, and its flags and
/// actions.
String _describe(SemanticsData n) => [
  n.label,
  if (n.value.isNotEmpty) 'value ${n.value}',
  if (n.role != SemanticsRole.none) 'role ${n.role.name}',
  if (n.flagsCollection.isButton) 'button',
  if (n.flagsCollection.isImage) 'image',
  if (n.flagsCollection.isHeader) 'header',
  if (n.hasAction(SemanticsAction.tap)) 'tap',
].join(' | ');

List<String> _said(WidgetTester tester) => [
  for (final n in _exampleNodes(tester)) _describe(n),
];

/// The chart of the example on the screen: its `CustomPaint`.
final _bars = find.byWidgetPredicate(
  (w) => w is CustomPaint && w.painter is OrderBars,
);
final _lines = find.byWidgetPredicate(
  (w) => w is CustomPaint && w.painter is OrderLines,
);

// --- Pixels ---------------------------------------------------------------

const _dpr = 3.0;

/// The page's colour in each mode, as V01 measured it.
const _pageColour = {Brightness.light: 0xFBF8FF, Brightness.dark: 0x121318};

class _Shot {
  _Shot(this.width, this.height, this.bytes);

  final int width;
  final int height;
  final ByteData bytes;

  int _pixel(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw RangeError('pixel ($x, $y) is not on the capture');
    }
    return bytes.getUint32((y * width + x) * 4) >> 8;
  }

  /// The colour, 0xRRGGBB, drawn at [p] in logical pixels.
  int at(Offset p) => _pixel((p.dx * _dpr).floor(), (p.dy * _dpr).floor());

  /// The colour of every pixel in [area], row by row.
  List<int> pixels(Rect area) => [
    for (
      var y = (area.top * _dpr).round();
      y < (area.bottom * _dpr).round();
      y++
    )
      for (
        var x = (area.left * _dpr).round();
        x < (area.right * _dpr).round();
        x++
      )
        _pixel(x, y),
  ];

  /// Every colour in [area] and how many pixels have it.
  Map<int, int> count(Rect area) {
    final counts = <int, int>{};
    for (final c in pixels(area)) {
      counts[c] = (counts[c] ?? 0) + 1;
    }
    return counts;
  }
}

/// Opens [slug] on a screen of 400 by 900 logical pixels at [_dpr] and
/// checks that it is drawn in [brightness].
Future<_Shot> _openForPixels(
  WidgetTester tester,
  String slug,
  Brightness brightness,
) async {
  tester.view.physicalSize = const Size(400 * _dpr, 900 * _dpr);
  tester.view.devicePixelRatio = _dpr;
  addTearDown(tester.view.reset);
  await _open(tester, slug, brightness: brightness);
  final shot = await _shoot(tester);
  expect(
    shot.at(const Offset(2, 450)),
    _pageColour[brightness],
    reason: 'the page is not drawn in ${brightness.name}',
  );
  return shot;
}

Future<_Shot> _shoot(WidgetTester tester) async {
  final layer = tester.binding.renderViews.first.debugLayer! as OffsetLayer;
  final image = await layer.toImage(Offset.zero & tester.view.physicalSize);
  final bytes = await tester.runAsync(
    () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
  );
  final shot = _Shot(image.width, image.height, bytes!);
  image.dispose();
  return shot;
}

/// The commonest colour in [area] that is not the page's.
int _drawnColour(_Shot shot, Rect area, int page) => (shot.count(
  area,
)..remove(page)).entries.reduce((a, b) => a.value >= b.value ? a : b).key;

double _ratio(int a, int b) {
  double lum(int c) => Color(0xFF000000 | c).computeLuminance();
  final la = lum(a), lb = lum(b);
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

/// The bar of quarter [i], as [OrderBars] draws it, on the screen, for
/// [orders] in [chart].
Rect _barRect(Rect chart, int i, int orders) {
  final slot = quarterSlot(i, chart.size).shift(chart.topLeft);
  return Rect.fromLTRB(
    slot.left + 8,
    chart.bottom - chart.height * orders / mostOrders,
    slot.right - 8,
    chart.bottom,
  );
}

/// Checks the height of each bar of the chart on the screen: a row of
/// pixels just under where its top belongs is all drawn, and one just over
/// it is all the page's. The rows are as wide as the bar, because a hatched
/// bar shows the page between its lines.
void _expectBars(
  WidgetTester tester,
  _Shot shot,
  int year, {
  Brightness brightness = Brightness.light,
}) {
  final chart = tester.getRect(_bars);
  final page = _pageColour[brightness]!;
  final orders = _orders[year]!;
  for (var i = 0; i < orders.length; i++) {
    final bar = _barRect(chart, i, orders[i]);
    List<int> row(double y) => [
      for (var x = bar.left + 1; x < bar.right - 1; x++) shot.at(Offset(x, y)),
    ];
    final name = 'Q${i + 1}, ${orders[i]} orders';
    expect(row(bar.top + 1), everyElement(isNot(page)), reason: name);
    if (orders[i] < mostOrders) {
      expect(row(bar.top - 2), everyElement(page), reason: 'over $name');
    }
  }
}

/// The visible texts of the example, whatever the semantics tree has.
List<String> _seen(WidgetTester tester, Finder card) => [
  for (final t in tester.widgetList<Text>(
    find.descendant(of: card, matching: find.byType(Text)),
  ))
    t.data!,
];

/// The centre of the marker of [orders] in quarter [i] of a line chart.
Offset _marker(Rect chart, int i, int orders) => Offset(
  quarterSlot(i, chart.size).shift(chart.topLeft).center.dx,
  chart.top + 8 + (chart.height - 16) * (1 - orders / mostOrders),
);

/// Whether the marker at [centre] is a square: its corner, 5 logical pixels
/// across and down, is in the marker's own colour. A circle of radius 6
/// does not reach it.
bool _isSquare(_Shot shot, Offset centre) {
  final colour = shot.at(centre);
  final corners = [
    for (final dx in [-5.0, 5.0])
      for (final dy in [-5.0, 5.0]) shot.at(centre + Offset(dx, dy)) == colour,
  ];
  return corners.every((c) => c);
}

/// How much of the line between two markers is drawn in [colour]: sampled
/// between their edges.
double _drawnShare(_Shot shot, Offset a, Offset b, int colour) {
  final length = (b - a).distance;
  final step = (b - a) / length;
  var drawn = 0, all = 0;
  for (var at = 12.0; at < length - 12; at += 0.5) {
    all++;
    if (shot.at(a + step * at) == colour) drawn++;
  }
  return drawn / all;
}

/// The drawn pixels, as a mask, of the key's mark in [area].
List<bool> _mask(_Shot shot, Rect area, int page) => [
  for (final c in shot.pixels(area)) c != page,
];

/// The marks that stand for a line: this year's and last year's, before
/// their rows of numbers, and then the same two in the key.
List<Rect> _keyMarks(WidgetTester tester) {
  final marks = find.byWidgetPredicate(
    (w) =>
        w is CustomPaint && w.size == const Size(48, 16) && w.painter != null,
  );
  expect(marks, findsNWidgets(4));
  return [for (var i = 0; i < 4; i++) tester.getRect(marks.at(i))];
}

// --- SDK alone ------------------------------------------------------------

/// A painter that draws [data] as bars and gives a point per bar, for the
/// tests of the framework's own behaviour, with none of this project's
/// code.
class _SdkPainter extends CustomPainter {
  _SdkPainter(
    this.data, {
    this.markers = false,
    this.sorted = false,
    super.repaint,
  });

  final List<int> Function() data;
  final bool markers;
  final bool sorted;

  @override
  void paint(Canvas canvas, Size size) {
    final values = data();
    for (var i = 0; i < values.length; i++) {
      canvas.drawRect(
        Rect.fromLTWH(i * 70 + 6, 100.0 - values[i], 58, values[i] * 1.0),
        Paint(),
      );
    }
  }

  @override
  SemanticsBuilderCallback get semanticsBuilder => (size) {
    final values = data();
    return [
      for (var i = 0; i < values.length; i++)
        CustomPainterSemantics(
          key: ValueKey(i),
          rect: markers
              ? Rect.fromCenter(
                  center: Offset(i * 70 + 35, 100.0 - values[i]),
                  width: 12,
                  height: 12,
                )
              : Rect.fromLTWH(i * 70, 0, 70, 100),
          properties: SemanticsProperties(
            label: 'Q${i + 1}',
            value: '${values[i]}',
            sortKey: sorted ? OrdinalSortKey(i.toDouble()) : null,
            textDirection: TextDirection.ltr,
          ),
        ),
    ];
  };

  @override
  bool shouldRepaint(_SdkPainter old) => true;
}

/// "Q1 20, Q2 35": the points on the screen in the order they are read.
String _sdkPoints(WidgetTester tester) => [
  for (final n in _nodesUnder(_root(tester)))
    if (n.label.startsWith('Q')) '${n.label} ${n.value}',
].join(', ');

Future<void> _pumpSdk(WidgetTester tester, Widget child, {Locale? locale}) =>
    tester.pumpWidget(
      Localizations(
        locale: locale ?? const Locale('en'),
        delegates: [
          if (locale?.languageCode == 'ar') const _RtlDelegate(),
          DefaultWidgetsLocalizations.delegate,
        ],
        child: Align(alignment: Alignment.topLeft, child: child),
      ),
    );

/// A right-to-left locale's widgets localizations.
class _RtlDelegate extends LocalizationsDelegate<WidgetsLocalizations> {
  const _RtlDelegate();

  @override
  bool isSupported(Locale locale) => true;

  @override
  Future<WidgetsLocalizations> load(Locale locale) =>
      SynchronousFuture(const _RtlLocalizations());

  @override
  bool shouldReload(_RtlDelegate old) => false;
}

class _RtlLocalizations extends DefaultWidgetsLocalizations {
  const _RtlLocalizations();

  @override
  TextDirection get textDirection => TextDirection.rtl;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c27Charts.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in c27Charts.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      c27Charts.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
  });

  test('the examples show the numbers this file expects', () {
    expect(ordersIn, _orders);
    expect(target, 40);
  });

  test('each point is under the 64 characters VoiceOver on iOS gives back', () {
    for (final p in [..._points2025, ..._points2024, ..._linePoints]) {
      expect(p.length, lessThan(64), reason: p);
    }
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

      testWidgets('$slug: a point has a name and nothing else: no value, '
          'no role, no action, no focus', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final q in quarters) {
          final point = dataById('c27-$slug-point-$q');
          expect(point.label, startsWith('$q, '));
          expect(point.value, isEmpty);
          expect(point.role, SemanticsRole.none);
          expect(point.actions, 0);
          expect(point.flagsCollection.isFocused, Tristate.none);
          expect(point.flagsCollection.isButton, isFalse);
          expect(point.flagsCollection.isImage, isFalse);
        }
        handle.dispose();
      });
    }

    testWidgets('good-data-points: the title, its point in words, the four '
        'quarters in order, what the marks mean, and the button', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-data-points');
      expect(_said(tester), [
        'Orders in 2025',
        'Q4 had the most orders.',
        ..._points2025,
        _legend,
        'Show the other year | button | tap',
      ]);
      handle.dispose();
    });

    for (final (how, press) in <(String, Future<void> Function(WidgetTester))>[
      ('a tap', (t) => t.tap(byId('c27-good-data-points-switch'))),
      (
        'the tap action',
        (t) async => t.semantics.tap(nodeById('c27-good-data-points-switch')),
      ),
      (
        'Tab and Enter',
        (t) async {
          await tabTo(t, 'c27-good-data-points-switch');
          await t.sendKeyEvent(LogicalKeyboardKey.enter);
        },
      ),
      (
        'Tab and Space',
        (t) async {
          await tabTo(t, 'c27-good-data-points-switch');
          await t.sendKeyEvent(LogicalKeyboardKey.space);
        },
      ),
    ]) {
      testWidgets('good-data-points: after $how on the button the bars and '
          'the points are the other year\'s', (tester) async {
        final handle = tester.ensureSemantics();
        final before = await _openForPixels(
          tester,
          'good-data-points',
          Brightness.light,
        );
        _expectBars(tester, before, 2025);
        await press(tester);
        await tester.pumpAndSettle();
        _expectBars(tester, await _shoot(tester), 2024);
        expect(_said(tester), [
          'Orders in 2024',
          'Q3 had the most orders.',
          ..._points2024,
          _legend,
          'Show the other year | button | tap',
        ]);
        handle.dispose();
      });
    }

    // The full data is in the page's visible text, for someone who uses no
    // screen reader (requirement R5).
    testWidgets('good-data-points: each quarter\'s number and the target\'s '
        'are visible text, in both years', (tester) async {
      await _open(tester, 'good-data-points');
      List<String> texts(int year) => [
        'Orders in $year',
        '${year == 2025 ? 'Q4' : 'Q3'} had the most orders.',
        for (final o in _orders[year]!) '$o',
        ...quarters,
        _legend,
        'Show the other year',
      ];
      expect(_seen(tester, find.byType(OrdersCard)), texts(2025));
      await tester.tap(byId('c27-good-data-points-switch'));
      await tester.pumpAndSettle();
      expect(_seen(tester, find.byType(OrdersCard)), texts(2024));
    });

    // The same card in both: in `bad-colour-only` nothing but colour may
    // say which row of numbers is which year's, so neither row has a name,
    // and the rows stand in the other order from the key.
    for (final slug in ['good-series-shapes', 'bad-colour-only']) {
      testWidgets('$slug: the eight numbers are visible text, each under its '
          'quarter, and each row begins with its line\'s mark and no name', (
        tester,
      ) async {
        await _open(tester, slug);
        expect(_seen(tester, find.byType(LinesCard)), [
          'Orders, this year and last year',
          '80',
          '0',
          ...quarters,
          for (final o in _orders[2024]!) '$o',
          for (final o in _orders[2025]!) '$o',
          'This year',
          'Last year',
        ]);
        final chart = tester.getRect(_lines);
        final rows = find.byType(QuarterTexts);
        expect(rows, findsNWidgets(3));
        final marks = _keyMarks(tester);
        for (var row = 0; row < 3; row++) {
          final texts = find.descendant(
            of: rows.at(row),
            matching: find.byType(Text),
          );
          for (var i = 0; i < 4; i++) {
            expect(
              tester.getCenter(texts.at(i)).dx,
              moreOrLessEquals(chart.left + (i + 0.5) * chart.width / 4),
            );
          }
          if (row > 0) {
            final numbers = tester.getRect(rows.at(row));
            final mark = marks[row - 1];
            expect(mark.right, lessThanOrEqualTo(numbers.left));
            expect(mark.center.dy, moreOrLessEquals(numbers.center.dy));
          }
        }
      });
    }

    testWidgets('good-data-points: Tab goes to Back, the button, and Back '
        'again, never to a point', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-data-points');
      final stops = <String>[];
      for (var i = 0; i < 3; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
        final focused = semanticsNodes(tester)
            .where((n) => n.flagsCollection.isFocused == Tristate.isTrue);
        stops.add(
          focused.map((n) => n.tooltip.isNotEmpty ? n.tooltip : n.label).single,
        );
      }
      expect(stops, ['Back', 'Show the other year', 'Back']);
      handle.dispose();
    });

    testWidgets('good-series-shapes: the title, the four quarters in order '
        'with both series named, and the key', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-series-shapes');
      expect(_said(tester), [
        'Orders, this year and last year',
        ..._linePoints,
        'This year',
        'Last year',
      ]);
      handle.dispose();
    });

    for (final brightness in Brightness.values) {
      testWidgets('good-data-points: a bar below the target is hatched, one '
          'on it is solid, and every mark is 3:1 or more on the page '
          '(${brightness.name})', (tester) async {
        final shot = await _openForPixels(
          tester,
          'good-data-points',
          brightness,
        );
        final page = _pageColour[brightness]!;
        final chart = tester.getRect(_bars);
        final orders = ordersIn[2025]!;
        for (var i = 0; i < orders.length; i++) {
          // Inside the bar's outline, and below the target line.
          final bar = _barRect(chart, i, orders[i]);
          final inside = Rect.fromLTRB(
            bar.left + 4,
            math.max(bar.top + 4, chart.center.dy + 4),
            bar.right - 4,
            bar.bottom - 4,
          );
          final counts = shot.count(inside);
          final all = counts.values.reduce((a, b) => a + b);
          final showsPage = (counts[page] ?? 0) / all;
          if (orders[i] < target) {
            expect(showsPage, inInclusiveRange(0.2, 0.8), reason: 'Q${i + 1}');
          } else {
            expect(counts, hasLength(1), reason: 'Q${i + 1} is one colour');
            expect(showsPage, 0);
          }
          final colour = _drawnColour(shot, inside, page);
          expect(_ratio(colour, page), greaterThanOrEqualTo(3));
        }
        // The target line, over the page left of the first bar.
        final line = shot.at(Offset(chart.left + 2, chart.center.dy));
        expect(_ratio(line, page), greaterThanOrEqualTo(3));
      });

      testWidgets('good-data-points: the button draws a 2 pixel outline, 3:1 '
          'or more on the page, only while it has focus '
          '(${brightness.name})', (tester) async {
        final handle = tester.ensureSemantics();
        const id = 'c27-good-data-points-switch';
        final before = await _openForPixels(
          tester,
          'good-data-points',
          brightness,
        );
        final page = _pageColour[brightness]!;
        final button = tester.getRect(
          find.descendant(of: byId(id), matching: find.byType(Material)),
        );
        // Down from the middle of the button's top edge, and up from the
        // middle of its bottom edge.
        List<int> edges(_Shot shot, double inside) => [
          shot.at(button.topCenter + Offset(0, inside)),
          shot.at(button.bottomCenter - Offset(0, inside)),
        ];
        for (final inside in [0.5, 1.5, 2.5]) {
          expect(edges(before, inside), [page, page]);
        }
        await tabTo(tester, id);
        await tester.pumpAndSettle();
        final after = await _shoot(tester);
        final outline = edges(after, 0.5);
        expect(outline.toSet(), hasLength(1));
        expect(edges(after, 1.5), outline);
        expect(_ratio(outline.first, page), greaterThanOrEqualTo(3));
        expect(edges(after, 2.5), everyElement(isNot(outline.first)));
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        handle.dispose();
      });

      // The two line charts side by side: the same colours, under 3:1 apart
      // (3:1 or more in lightness would count as a second cue: Understanding
      // 1.4.1), each 3:1 or more on the page; and only the good one's lines
      // differ in shape, in the chart and in the key.
      for (final (slug, shapes) in [
        ('good-series-shapes', true),
        ('bad-colour-only', false),
      ]) {
        testWidgets(
          '$slug: the two lines are ${shapes ? 'told apart by '
                    'shape as well as colour' : 'drawn alike but for a red and '
                    'a green under 3:1 apart'} (${brightness.name})',
          (tester) async {
            final shot = await _openForPixels(tester, slug, brightness);
            final page = _pageColour[brightness]!;
            final chart = tester.getRect(_lines);
            List<Offset> along(int year) => [
              for (var i = 0; i < quarters.length; i++)
                _marker(chart, i, ordersIn[year]![i]),
            ];
            final now = along(2025), then = along(2024);
            final red = shot.at(now.first), green = shot.at(then.first);
            for (final p in now) {
              expect(shot.at(p), red);
              expect(_isSquare(shot, p), isFalse, reason: 'round, at $p');
            }
            for (final p in then) {
              expect(shot.at(p), green);
              expect(_isSquare(shot, p), shapes, reason: 'at $p');
            }
            // The numbers the spec gives (section 7).
            expect(
              [
                for (final r in [
                  _ratio(red, page),
                  _ratio(green, page),
                  _ratio(red, green),
                ])
                  r.toStringAsFixed(2),
              ],
              brightness == Brightness.light
                  ? ['6.22', '4.88', '1.27']
                  : ['7.77', '9.47', '1.22'],
            );
            expect(_ratio(red, page), greaterThanOrEqualTo(3));
            expect(_ratio(green, page), greaterThanOrEqualTo(3));
            expect(_ratio(red, green), lessThan(3));
            // The first piece of each line, which the other line crosses at
            // one place at most: solid for this year; for last year dashed
            // where there are shapes.
            expect(_drawnShare(shot, now[0], now[1], red), greaterThan(0.85));
            expect(
              _drawnShare(shot, then[0], then[1], green),
              shapes ? inInclusiveRange(0.3, 0.8) : greaterThan(0.85),
            );
            // The two marks before the rows of numbers, last year's first,
            // and the two in the key, this year's first: each pair the same
            // shape only in the bad one.
            final marks = _keyMarks(tester);
            for (final pair in [
              marks.sublist(0, 2).reversed.toList(),
              marks.sublist(2),
            ]) {
              final [year, last] = [for (final m in pair) _mask(shot, m, page)];
              expect(year.where((d) => d), isNotEmpty);
              var differs = 0;
              for (var i = 0; i < year.length; i++) {
                if (year[i] != last[i]) differs++;
              }
              expect(differs, shapes ? greaterThan(100) : 0);
              expect(shot.at(pair[0].center), red);
              expect(shot.at(pair[1].center), green);
            }
          },
        );
      }
    }
  });

  // Every example, good and bad: at 200% text on a 320 by 640 screen no
  // layout overflows, and no text in the example is cut short.
  for (final example in c27Charts.examples) {
    testWidgets('${example.slug}: at 200% text on a phone nothing overflows '
        'and no text is cut short', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, example.slug, textScale: 2);
      expect(tester.takeException(), isNull);
      final widget = example.builder(
        tester.element(find.byType(ExampleScreen)),
      );
      final paragraphs = tester.renderObjectList<RenderParagraph>(
        find.descendant(
          of: find.byType(widget.runtimeType),
          matching: find.byType(RichText),
        ),
      );
      expect(paragraphs, isNotEmpty);
      for (final p in paragraphs) {
        final text = p.text.toPlainText();
        expect(p.didExceedMaxLines, isFalse, reason: '"$text" hit its limit');
        final painter = TextPainter(
          text: p.text,
          textDirection: p.textDirection,
          textScaler: p.textScaler,
          textAlign: p.textAlign,
        )..layout(maxWidth: p.size.width);
        expect(
          p.size.height,
          greaterThanOrEqualTo(painter.height - 0.5),
          reason: '"$text" is cut short in its box',
        );
        expect(
          p.localToGlobal(Offset(p.size.width, 0)).dx,
          lessThanOrEqualTo(320.5),
          reason: '"$text" runs past the screen',
        );
        painter.dispose();
      }
    });
  }

  group('bad examples have their defect', () {
    testWidgets('bad-nothing-exposed: the chart is drawn as the good one is, '
        'and no node says a quarter\'s number of orders', (tester) async {
      final handle = tester.ensureSemantics();
      final shot = await _openForPixels(
        tester,
        'bad-nothing-exposed',
        Brightness.light,
      );
      expect(_said(tester), [
        'Orders in 2025',
        'Q4 had the most orders.',
        _legend,
      ]);
      final drawn = shot.pixels(tester.getRect(_bars));
      await tester.pumpWidget(const SizedBox());
      final good = await _openForPixels(
        tester,
        'good-data-points',
        Brightness.light,
      );
      expect(good.pixels(tester.getRect(_bars)), drawn);
      handle.dispose();
    });

    testWidgets('bad-bare-values: four numbers in order, none with its '
        'quarter', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-bare-values');
      expect(_said(tester), [
        'Orders in 2025',
        'Q4 had the most orders.',
        '20 orders, below target',
        '35 orders, below target',
        '50 orders',
        '80 orders',
        _legend,
      ]);
      handle.dispose();
    });

    testWidgets('bad-colour-only: the points are as good-series-shapes has '
        'them: only what is seen is wrong', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-colour-only');
      expect(_said(tester), [
        'Orders, this year and last year',
        ..._linePoints,
        'This year',
        'Last year',
      ]);
      handle.dispose();
    });

    testWidgets('bad-colour-in-alternative: the words say red bars are below '
        'the target, and no point says it is', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-colour-in-alternative');
      expect(_said(tester), [
        'Orders in 2025',
        'Q4 had the most orders.',
        'Q1, 20 orders',
        'Q2, 35 orders',
        'Q3, 50 orders',
        'Q4, 80 orders',
        _legendWithoutNumber,
      ]);
      // With the target's number a listener could work out which are below.
      expect(
        _seen(tester, find.byType(OrdersCard)),
        everyElement(isNot(contains('$target'))),
      );
      handle.dispose();
    });

    testWidgets('bad-stale-points: after the button the title and the bars '
        'are 2024\'s, drawn as the good chart draws them, and the points '
        'are still 2025\'s', (tester) async {
      final handle = tester.ensureSemantics();
      final before = await _openForPixels(
        tester,
        'bad-stale-points',
        Brightness.light,
      );
      expect(_said(tester), [
        'Orders in 2025',
        'Q4 had the most orders.',
        ..._points2025,
        _legend,
        'Show the other year | button | tap',
      ]);
      final chart = tester.getRect(_bars);
      await tester.tap(byId('c27-bad-stale-points-switch'));
      await tester.pumpAndSettle();
      expect(_said(tester), [
        'Orders in 2024',
        'Q3 had the most orders.',
        ..._points2025,
        _legend,
        'Show the other year | button | tap',
      ]);
      final after = await _shoot(tester);
      final drawn = after.pixels(chart);
      _expectBars(tester, before, 2025);
      _expectBars(tester, after, 2024);
      // Positive control: the good chart, after the same press, draws the
      // same bars, and its points are 2024's.
      await tester.pumpWidget(const SizedBox());
      await _openForPixels(tester, 'good-data-points', Brightness.light);
      await tester.tap(byId('c27-good-data-points-switch'));
      await tester.pumpAndSettle();
      expect((await _shoot(tester)).pixels(tester.getRect(_bars)), drawn);
      expect(_said(tester).sublist(2, 6), _points2024);
      handle.dispose();
    });
  });

  // The framework on its own, written to fail if a Flutter upgrade changes
  // it (docs/flutter-limitations.md).
  group('the SDK alone', () {
    const rising = [20, 35, 50, 80], changed = [60, 25, 45, 30];
    const risingPoints = 'Q1 20, Q2 35, Q3 50, Q4 80';
    const changedPoints = 'Q1 60, Q2 25, Q3 45, Q4 30';

    // FL-871, and when it does not show.
    for (final (name, own, sibling, follows) in [
      ('nothing else changing', false, false, false),
      ('a text beside it changing', false, true, true),
      ('a text beside it changing, in a node of its own', true, true, false),
    ]) {
      testWidgets('a repaint: listenable with $name '
          '${follows ? 'brings' : 'does not bring'} the points up to date '
          '(FL-871)', (tester) async {
        final handle = tester.ensureSemantics();
        final data = ValueNotifier(rising);
        final chart = CustomPaint(
          size: const Size(280, 100),
          painter: _SdkPainter(() => data.value, repaint: data),
        );
        await _pumpSdk(
          tester,
          Column(
            children: [
              if (sibling)
                ValueListenableBuilder(
                  valueListenable: data,
                  builder: (_, v, _) => Text('Total ${v.length + v.first}'),
                ),
              own ? Semantics(container: true, child: chart) : chart,
            ],
          ),
        );
        expect(_sdkPoints(tester), risingPoints);
        final painted = tester.renderObject(find.byWidget(chart));
        data.value = changed;
        expect(painted.debugNeedsPaint, isTrue, reason: 'it is redrawn');
        await tester.pumpAndSettle();
        expect(_sdkPoints(tester), follows ? changedPoints : risingPoints);
        // The workaround: a new painter.
        await _pumpSdk(
          tester,
          CustomPaint(
            size: const Size(280, 100),
            painter: _SdkPainter(() => changed),
          ),
        );
        expect(_sdkPoints(tester), changedPoints);
        data.dispose();
        handle.dispose();
      });
    }

    testWidgets('a painted node drops attributedLabel, attributedValue, '
        'attributedHint and customSemanticsActions, which Semantics keeps '
        '(FL-872)', (tester) async {
      final handle = tester.ensureSemantics();
      final properties = SemanticsProperties(
        identifier: 'point',
        attributedLabel: AttributedString('Q1'),
        attributedValue: AttributedString('20 orders'),
        attributedHint: AttributedString('A hint'),
        customSemanticsActions: {
          const CustomSemanticsAction(label: 'Details'): () {},
        },
        textDirection: TextDirection.ltr,
      );
      await _pumpSdk(
        tester,
        CustomPaint(size: const Size(100, 100), painter: _OnePoint(properties)),
      );
      final painted = dataById('point');
      expect(painted.label, isEmpty);
      expect(painted.value, isEmpty);
      expect(painted.hint, isEmpty);
      expect(painted.customSemanticsActionIds ?? const [], isEmpty);
      await _pumpSdk(
        tester,
        Semantics.fromProperties(
          properties: properties,
          child: const SizedBox(width: 100, height: 100),
        ),
      );
      final widget = dataById('point');
      expect(widget.label, 'Q1');
      expect(widget.value, '20 orders');
      expect(widget.hint, 'A hint');
      expect(widget.customSemanticsActionIds, hasLength(1));
      handle.dispose();
    });

    testWidgets('points only as big as their marks are read by height: a '
        'rising line from Q4 to Q1, a falling one from Q1 to Q4; a sortKey '
        'on each, or full-height points, keeps the order', (tester) async {
      final handle = tester.ensureSemantics();
      Future<String> read(
        List<int> data, {
        required bool markers,
        bool sorted = false,
      }) async {
        await _pumpSdk(
          tester,
          CustomPaint(
            size: const Size(280, 100),
            painter: _SdkPainter(() => data, markers: markers, sorted: sorted),
          ),
        );
        return _sdkPoints(tester);
      }

      final falling = rising.reversed.toList();
      expect(await read(rising, markers: true), 'Q4 80, Q3 50, Q2 35, Q1 20');
      expect(await read(falling, markers: true), 'Q1 80, Q2 50, Q3 35, Q4 20');
      expect(await read(rising, markers: true, sorted: true), risingPoints);
      expect(await read(rising, markers: false), risingPoints);
      handle.dispose();
    });

    testWidgets('in a right-to-left locale a chart drawn left to right is '
        'read from Q4 to Q1, unless each point has a sortKey', (tester) async {
      final handle = tester.ensureSemantics();
      for (final (sorted, order) in [
        (false, 'Q4 80, Q3 50, Q2 35, Q1 20'),
        (true, risingPoints),
      ]) {
        await _pumpSdk(
          tester,
          CustomPaint(
            size: const Size(280, 100),
            painter: _SdkPainter(() => rising, sorted: sorted),
          ),
          locale: const Locale('ar'),
        );
        await tester.pumpAndSettle();
        expect(_sdkPoints(tester), order);
      }
      handle.dispose();
    });
  });
}

class _OnePoint extends CustomPainter {
  const _OnePoint(this.properties);

  final SemanticsProperties properties;

  @override
  void paint(Canvas canvas, Size size) {}

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        CustomPainterSemantics(
          rect: Offset.zero & size,
          properties: properties,
        ),
      ];

  @override
  bool shouldRepaint(_OnePoint old) => true;
}

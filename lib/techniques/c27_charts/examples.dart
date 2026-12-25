import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import '../../catalog/test_id.dart';

// Flutter has no chart widget (docs/flutter-limitations.md, FL-870), so each
// chart here is drawn with `CustomPaint`. A drawing gives assistive
// technology nothing; the good examples give it one node per data point
// through `CustomPainter.semanticsBuilder`, used as its documentation says.
// The points are text: they have no role, state, focus, key, or action.
// There is no Material or Cupertino variant: `CustomPaint` is the same in
// both.

// #region shared
/// The quarters every chart shows, left to right.
const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];

/// Orders in each quarter, by year. The figures are made up.
const ordersIn = {
  2025: [20, 35, 50, 80],
  2024: [45, 15, 60, 30],
};

/// The number of orders a quarter should reach.
const target = 40;

/// What a bar shows, in words: "20 orders, below target". The words say
/// what the red hatching means, not that a bar is red.
String wordsFor(int orders) =>
    '$orders orders${orders < target ? ', below target' : ''}';

/// The tallest value a chart shows.
const mostOrders = 80;

/// The part of a chart of [size] that belongs to quarter [i]: a quarter of
/// its width, and its full height. As the rectangle of a point's node, it
/// makes the points one row, which is read from left to right. Rectangles
/// only as big as the marks are read by height first: a rising line would
/// be read from Q4 to Q1.
Rect quarterSlot(int i, Size size) {
  final width = size.width / quarters.length;
  return Rect.fromLTWH(i * width, 0, width, size.height);
}

/// Four bars and a dashed line at the target. A bar under the target is
/// hatched as well as red, so that no one has to tell the colours apart.
/// The drawing alone: it has no `semanticsBuilder`.
class OrderBars extends CustomPainter {
  OrderBars({required this.orders, required this.colors, super.repaint});

  final List<int> orders;
  final ColorScheme colors;

  @override
  void paint(Canvas canvas, Size size) => paintBars(canvas, size, orders);

  void paintBars(Canvas canvas, Size size, List<int> orders) {
    for (var i = 0; i < orders.length; i++) {
      final slot = quarterSlot(i, size);
      final height = size.height * orders[i] / mostOrders;
      final bar = Rect.fromLTRB(
        slot.left + 8,
        size.height - height,
        slot.right - 8,
        size.height,
      );
      if (orders[i] >= target) {
        canvas.drawRect(bar, Paint()..color = colors.primary);
        continue;
      }
      final line = Paint()
        ..color = colors.error
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3;
      canvas.save();
      canvas.clipRect(bar);
      for (var x = bar.left - bar.height; x < bar.right; x += 10) {
        canvas.drawLine(
          Offset(x, bar.bottom),
          Offset(x + bar.height, bar.top),
          line,
        );
      }
      canvas.restore();
      canvas.drawRect(bar.deflate(1.5), line);
    }
    // The target line, on a band of the page's colour, so that it is as
    // clear over a bar as it is beside one.
    final y = size.height * (1 - target / mostOrders);
    canvas.drawRect(
      Rect.fromLTWH(0, y - 3, size.width, 6),
      Paint()..color = colors.surface,
    );
    drawDashes(
      canvas,
      Offset(0, y),
      Offset(size.width, y),
      Paint()
        ..color = colors.onSurface
        ..strokeWidth = 2,
    );
  }

  @override
  bool shouldRepaint(OrderBars old) =>
      !listEquals(old.orders, orders) || old.colors != colors;
}

/// A dashed line from [a] to [b].
void drawDashes(Canvas canvas, Offset a, Offset b, Paint paint) {
  final length = (b - a).distance;
  final step = (b - a) / length;
  for (var at = 0.0; at < length; at += 10) {
    canvas.drawLine(
      a + step * at,
      a + step * (at + 6).clamp(0, length).toDouble(),
      paint,
    );
  }
}

/// What the marks of a bar chart mean, with the target's number, which the
/// drawing shows only as the height of a line.
const legendWithTarget =
    'The dashed line is the target, $target orders. Red, hatched bars are '
    'below it.';

/// The texts round a bar chart: its title, a sentence that says its point,
/// each bar's number and quarter, what the marks mean ([legend]), and, with
/// [onSwitch], a button that shows the other year. The numbers and the
/// quarters are `Text`, so that anyone can read them and they follow the
/// user's text size. They are kept from assistive technology, because in
/// the good chart the points say them.
class OrdersCard extends StatelessWidget {
  const OrdersCard({
    super.key,
    required this.slug,
    required this.year,
    required this.chart,
    this.legend = legendWithTarget,
    this.onSwitch,
  });

  final String slug;
  final int year;
  final Widget chart;
  final String legend;
  final VoidCallback? onSwitch;

  @override
  Widget build(BuildContext context) {
    final orders = ordersIn[year]!;
    final best =
        quarters[orders.indexOf(orders.reduce((a, b) => a > b ? a : b))];
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 480),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Semantics(
            identifier: 'c27-$slug-title',
            child: Text(
              'Orders in $year',
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          Text('$best had the most orders.'),
          QuarterTexts([for (final o in orders) '$o']),
          SizedBox(height: 120, width: double.infinity, child: chart),
          const QuarterTexts(quarters),
          Semantics(identifier: 'c27-$slug-legend', child: Text(legend)),
          if (onSwitch != null)
            TestId(
              'c27-$slug-switch',
              child: TextButton(
                style: focusRing(Theme.of(context).colorScheme),
                onPressed: onSwitch,
                child: const Text('Show the other year'),
              ),
            ),
        ],
      ),
    );
  }
}

/// The year a chart shows after [year].
int otherYear(int year) => year == 2025 ? 2024 : 2025;

/// One text over or under each quarter of a chart, for the eye only.
class QuarterTexts extends StatelessWidget {
  const QuarterTexts(this.texts, {super.key});

  final List<String> texts;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: Row(
        children: [
          for (final text in texts)
            Expanded(child: Text(text, textAlign: TextAlign.center)),
        ],
      ),
    );
  }
}

/// A 2 pixel outline in the page's text colour while a `TextButton` has
/// keyboard focus, through the button's own `style`, as in S10: Material's
/// own focus tint on a `TextButton` is under 3:1 against the page
/// (docs/flutter-limitations.md, FL-430).
ButtonStyle focusRing(ColorScheme colors) => ButtonStyle(
  side: WidgetStateProperty.resolveWith(
    (states) => states.contains(WidgetState.focused)
        ? BorderSide(color: colors.onSurface, width: 2)
        : null,
  ),
);

/// The lines' colours: red and green, each 3:1 or more against the page,
/// and less than 3:1 from each other, so that they are no second cue.
({Color thisYear, Color lastYear}) lineColors(Brightness brightness) =>
    brightness == Brightness.light
    ? (thisYear: const Color(0xFFB3261E), lastYear: const Color(0xFF2E7D32))
    : (thisYear: const Color(0xFFF28B82), lastYear: const Color(0xFF81C995));

/// Draws one series through [points]. With [shapes], this year's line is
/// solid with round markers and last year's is dashed with square ones;
/// without, both are solid with round markers.
void drawSeries(
  Canvas canvas,
  List<Offset> points, {
  required Color color,
  required bool isLastYear,
  required bool shapes,
}) {
  final other = isLastYear && shapes;
  final line = Paint()
    ..color = color
    ..strokeWidth = 3;
  for (var i = 1; i < points.length; i++) {
    if (other) {
      drawDashes(canvas, points[i - 1], points[i], line);
    } else {
      canvas.drawLine(points[i - 1], points[i], line);
    }
  }
  for (final point in points) {
    if (other) {
      canvas.drawRect(
        Rect.fromCenter(center: point, width: 12, height: 12),
        line,
      );
    } else {
      canvas.drawCircle(point, 6, line);
    }
  }
}

/// This year's and last year's orders as two lines. One node per quarter
/// says both values, each with its series' name: the nodes of one painter
/// are a flat list (docs/flutter-limitations.md, FL-873).
class OrderLines extends CustomPainter {
  const OrderLines({
    required this.slug,
    required this.brightness,
    required this.shapes,
  });

  final String slug;
  final Brightness brightness;
  final bool shapes;

  @override
  void paint(Canvas canvas, Size size) {
    final colors = lineColors(brightness);
    List<Offset> along(List<int> orders) => [
      for (var i = 0; i < orders.length; i++)
        Offset(
          quarterSlot(i, size).center.dx,
          8 + (size.height - 16) * (1 - orders[i] / mostOrders),
        ),
    ];
    drawSeries(
      canvas,
      along(ordersIn[2024]!),
      color: colors.lastYear,
      isLastYear: true,
      shapes: shapes,
    );
    drawSeries(
      canvas,
      along(ordersIn[2025]!),
      color: colors.thisYear,
      isLastYear: false,
      shapes: shapes,
    );
  }

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (var i = 0; i < quarters.length; i++)
          CustomPainterSemantics(
            key: ValueKey(quarters[i]),
            rect: quarterSlot(i, size),
            properties: SemanticsProperties(
              identifier: 'c27-$slug-point-${quarters[i]}',
              label:
                  '${quarters[i]}, this year ${ordersIn[2025]![i]}, '
                  'last year ${ordersIn[2024]![i]} orders',
              textDirection: TextDirection.ltr,
            ),
          ),
      ];

  @override
  bool shouldRepaint(OrderLines old) =>
      old.slug != slug || old.brightness != brightness || old.shapes != shapes;
}

/// The mark that stands for a series in the key: a piece of its line with
/// one marker.
class _KeyMark extends CustomPainter {
  const _KeyMark({
    required this.color,
    required this.isLastYear,
    required this.shapes,
  });

  final Color color;
  final bool isLastYear;
  final bool shapes;

  @override
  void paint(Canvas canvas, Size size) {
    final y = size.height / 2;
    drawSeries(
      canvas,
      [Offset(6, y), Offset(size.width / 2, y), Offset(size.width - 6, y)],
      color: color,
      isLastYear: isLastYear,
      shapes: shapes,
    );
  }

  @override
  bool shouldRepaint(_KeyMark old) =>
      old.color != color ||
      old.isLastYear != isLastYear ||
      old.shapes != shapes;
}

/// The line chart with its title, its scale, its quarters, each line's
/// numbers, and its key. A row of numbers begins with its line's mark and
/// has no name: `bad-colour-only` uses this card too, and a name there
/// would tell the two lines apart without colour. So would the rows' order
/// if it were the key's, so last year's row is first and last year's name
/// is last. As in [OrdersCard], the numbers are for the eye, and the points
/// say them to assistive technology.
class LinesCard extends StatelessWidget {
  const LinesCard({super.key, required this.slug, required this.shapes});

  final String slug;
  final bool shapes;

  @override
  Widget build(BuildContext context) {
    final brightness = Theme.of(context).brightness;
    final colors = lineColors(brightness);
    Widget mark({required bool isLastYear}) => CustomPaint(
      size: const Size(48, 16),
      painter: _KeyMark(
        color: isLastYear ? colors.lastYear : colors.thisYear,
        isLastYear: isLastYear,
        shapes: shapes,
      ),
    );
    Widget key(String name, {required bool isLastYear}) => Row(
      mainAxisSize: MainAxisSize.min,
      spacing: 12,
      children: [
        mark(isLastYear: isLastYear),
        Flexible(child: Text(name)),
      ],
    );
    // What stands left of the chart, and what stands in or under it.
    Widget row(Widget? left, Widget right) => Row(
      children: [
        SizedBox(
          width: 56,
          child: Align(alignment: Alignment.centerLeft, child: left),
        ),
        Expanded(child: right),
      ],
    );
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 480),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Semantics(
            identifier: 'c27-$slug-title',
            child: Text(
              'Orders, this year and last year',
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          row(
            // The scale, for the eye only: the points say the numbers.
            const ExcludeSemantics(
              child: SizedBox(
                height: 160,
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [Text('$mostOrders'), Text('0')],
                ),
              ),
            ),
            SizedBox(
              height: 160,
              width: double.infinity,
              child: CustomPaint(
                painter: OrderLines(
                  slug: slug,
                  brightness: brightness,
                  shapes: shapes,
                ),
              ),
            ),
          ),
          row(null, const QuarterTexts(quarters)),
          for (final year in [2024, 2025])
            row(
              mark(isLastYear: year == 2024),
              QuarterTexts([for (final o in ordersIn[year]!) '$o']),
            ),
          key('This year', isLastYear: false),
          Semantics(
            identifier: 'c27-$slug-legend',
            child: key('Last year', isLastYear: true),
          ),
        ],
      ),
    );
  }
}
// #endregion

// #region good-data-points
/// Each bar is one node, from `semanticsBuilder`. Its label says its
/// quarter, its number, and whether it is below the target. The number is in
/// the label and not a `value`, because TalkBack says a value before the
/// label: "20 orders, below target", then "Q1"
/// (docs/flutter-limitations.md, FL-039). The button gives the chart a new
/// painter with the other year's numbers, and the points follow, because
/// `shouldRepaint` compares the numbers (`shouldRebuildSemantics` asks it by
/// default).
class GoodDataPoints extends StatefulWidget {
  const GoodDataPoints({super.key});

  @override
  State<GoodDataPoints> createState() => _GoodDataPointsState();
}

class _GoodDataPointsState extends State<GoodDataPoints> {
  var _year = 2025;

  @override
  Widget build(BuildContext context) {
    return OrdersCard(
      slug: 'good-data-points',
      year: _year,
      chart: CustomPaint(
        painter: _BarsWithPoints(
          orders: ordersIn[_year]!,
          colors: Theme.of(context).colorScheme,
        ),
      ),
      onSwitch: () => setState(() => _year = otherYear(_year)),
    );
  }
}

class _BarsWithPoints extends OrderBars {
  _BarsWithPoints({required super.orders, required super.colors});

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (var i = 0; i < orders.length; i++)
          CustomPainterSemantics(
            key: ValueKey(quarters[i]),
            rect: quarterSlot(i, size),
            properties: SemanticsProperties(
              identifier: 'c27-good-data-points-point-${quarters[i]}',
              label: '${quarters[i]}, ${wordsFor(orders[i])}',
              textDirection: TextDirection.ltr,
            ),
          ),
      ];
}
// #endregion

// #region good-series-shapes
/// Two lines that differ by more than colour: this year's is solid with
/// round markers, last year's dashed with square ones, and the key shows
/// each. Under the chart each line's numbers are text, for people who do
/// not use a screen reader. Each quarter is one node that names both
/// series.
class GoodSeriesShapes extends StatelessWidget {
  const GoodSeriesShapes({super.key});

  @override
  Widget build(BuildContext context) {
    return const LinesCard(slug: 'good-series-shapes', shapes: true);
  }
}
// #endregion

// #region bad-nothing-exposed
class BadNothingExposed extends StatelessWidget {
  const BadNothingExposed({super.key});

  @override
  Widget build(BuildContext context) {
    return OrdersCard(
      slug: 'bad-nothing-exposed',
      year: 2025,
      // Defect: the painter has no `semanticsBuilder`, so the chart is not
      // in the semantics tree, and no quarter's number of orders is read.
      // `OrdersCard` hides the numbers and quarters it shows round the
      // chart from assistive technology, as in the good chart. Without
      // points that is a part of the same defect: if those texts were read,
      // they would be the chart's text alternative.
      chart: CustomPaint(
        painter: OrderBars(
          orders: ordersIn[2025]!,
          colors: Theme.of(context).colorScheme,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-bare-values
class BadBareValues extends StatelessWidget {
  const BadBareValues({super.key});

  @override
  Widget build(BuildContext context) {
    return OrdersCard(
      slug: 'bad-bare-values',
      year: 2025,
      chart: CustomPaint(
        painter: _BarsWithBareValues(
          orders: ordersIn[2025]!,
          colors: Theme.of(context).colorScheme,
        ),
      ),
    );
  }
}

class _BarsWithBareValues extends OrderBars {
  _BarsWithBareValues({required super.orders, required super.colors});

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (var i = 0; i < orders.length; i++)
          CustomPainterSemantics(
            key: ValueKey(quarters[i]),
            rect: quarterSlot(i, size),
            // Defect: each point says its number and not its quarter.
            properties: SemanticsProperties(
              identifier: 'c27-bad-bare-values-point-${quarters[i]}',
              label: wordsFor(orders[i]),
              textDirection: TextDirection.ltr,
            ),
          ),
      ];
}
// #endregion

// #region bad-colour-only
class BadColourOnly extends StatelessWidget {
  const BadColourOnly({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: both lines are solid with round markers, in the chart and in
    // the key, so only red and green tell this year from last year.
    return const LinesCard(slug: 'bad-colour-only', shapes: false);
  }
}
// #endregion

// #region bad-colour-in-alternative
class BadColourInAlternative extends StatelessWidget {
  const BadColourInAlternative({super.key});

  @override
  Widget build(BuildContext context) {
    return OrdersCard(
      slug: 'bad-colour-in-alternative',
      year: 2025,
      // Without the target's number, which the other bar charts give: from
      // "40 orders" and the points a listener could work out which bars are
      // below the target.
      legend: 'The dashed line is the target. Red, hatched bars are below it.',
      chart: CustomPaint(
        painter: _BarsWithoutStatus(
          orders: ordersIn[2025]!,
          colors: Theme.of(context).colorScheme,
        ),
      ),
    );
  }
}

class _BarsWithoutStatus extends OrderBars {
  _BarsWithoutStatus({required super.orders, required super.colors});

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (var i = 0; i < orders.length; i++)
          CustomPainterSemantics(
            key: ValueKey(quarters[i]),
            rect: quarterSlot(i, size),
            properties: SemanticsProperties(
              identifier: 'c27-bad-colour-in-alternative-point-${quarters[i]}',
              // Defect: the text under the chart says that red, hatched
              // bars are below the target, and no point says that it is
              // one. `good-data-points` has the same words under it, and
              // its points say "below target".
              label: '${quarters[i]}, ${orders[i]} orders',
              textDirection: TextDirection.ltr,
            ),
          ),
      ];
}
// #endregion

// #region bad-stale-points
class BadStalePoints extends StatefulWidget {
  const BadStalePoints({super.key});

  @override
  State<BadStalePoints> createState() => _BadStalePointsState();
}

class _BadStalePointsState extends State<BadStalePoints> {
  final _year = ValueNotifier(2025);
  _RepaintedBars? _painter;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _painter = _RepaintedBars(
      year: _year,
      colors: Theme.of(context).colorScheme,
    );
  }

  @override
  void dispose() {
    _year.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: _year,
      builder: (context, year, _) => OrdersCard(
        slug: 'bad-stale-points',
        year: year,
        // A node of its own round the chart. Without one, a text beside the
        // chart that is laid out again in the same frame happens to bring
        // the points up to date (docs/flutter-limitations.md, FL-871).
        chart: Semantics(
          container: true,
          child: CustomPaint(painter: _painter),
        ),
        onSwitch: () => _year.value = otherYear(year),
      ),
    );
  }
}

class _RepaintedBars extends OrderBars {
  // Defect: the one painter is kept, and `repaint:` draws it again when the
  // year changes. That redraws the bars and does not ask for the points
  // again, so the other year's numbers are still read.
  _RepaintedBars({required this.year, required super.colors})
    : super(orders: const [], repaint: year);

  final ValueNotifier<int> year;

  @override
  void paint(Canvas canvas, Size size) =>
      paintBars(canvas, size, ordersIn[year.value]!);

  @override
  SemanticsBuilderCallback get semanticsBuilder => (size) {
    final orders = ordersIn[year.value]!;
    return [
      for (var i = 0; i < orders.length; i++)
        CustomPainterSemantics(
          key: ValueKey(quarters[i]),
          rect: quarterSlot(i, size),
          properties: SemanticsProperties(
            identifier: 'c27-bad-stale-points-point-${quarters[i]}',
            label: '${quarters[i]}, ${wordsFor(orders[i])}',
            textDirection: TextDirection.ltr,
          ),
        ),
    ];
  };
}
// #endregion

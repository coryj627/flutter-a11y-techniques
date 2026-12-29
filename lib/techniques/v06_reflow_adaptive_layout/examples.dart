import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Content reflows to the width it is given: at 320 logical pixels, the
// width of WCAG 1.4.10, nothing is cut off and nothing but a data table
// scrolls sideways. Each good example lays out through a framework widget
// that takes the width it is given (`Wrap`, `Expanded`, a `DataTable` in a
// sideways scroll view of its own, `LayoutBuilder`), and a paragraph has no
// fixed height, so the text spacing a user sets (WCAG 1.4.12; on the web
// the engine reads it from the page and `Text` applies it) makes it taller
// and loses nothing. The table that scrolls has buttons that move it, so a
// keyboard reaches all of it (WCAG 2.1.1). Each bad example fixes one size
// the content does not fit: a row that scrolls sideways, a width, a rail
// that is always wide, a height. What each platform laid out and drew at a
// narrow width, and with text spacing, was measured
// (docs/specs/V06-reflow-adaptive-layout.md).

// #region shared
/// The tags of `good-wrap` and `bad-scroll-row`.
const tags = ['Vegan', 'No nuts', 'Organic', 'Low salt', 'Low fat'];

/// The tags, each a line of text in an outlined box, with its test
/// identifier. Not Material's `Chip`: on the web a `Chip` is a checkbox,
/// "not checked", even with no action (docs/flutter-limitations.md,
/// FL-561), and these tags are only text.
List<Widget> tagLabels(String slug) => [
  for (var i = 0; i < tags.length; i++)
    TestId('v06-$slug-tag-${i + 1}', child: TagLabel(tags[i])),
];

/// A tag: its text in an outlined box, in the theme's colours.
class TagLabel extends StatelessWidget {
  const TagLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border.all(color: scheme.outline),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        child: Text(text),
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

/// The line of `good-expanded` and `bad-fixed-width`.
const shippingLine = 'Your order ships on Monday and arrives in three days.';

/// The pages of the navigation examples, in the order of their
/// destinations.
const pages = [
  (
    'Home',
    Icons.home_outlined,
    'Home: your recent orders and the items you saved.',
  ),
  ('Search', Icons.search, 'Search: find a product by its name or number.'),
  (
    'Profile',
    Icons.person_outline,
    'Profile: your address and your payment details.',
  ),
];

/// The paragraph of `good-text-spacing` and `bad-fixed-height`.
const deliveryParagraph =
    'Delivery is free on orders over 20 pounds. Orders placed by noon ship '
    'today.';
// #endregion

// #region good-wrap
/// Five tags in a `Wrap`: where a row has no room for the next tag, it
/// starts a new row, so every tag stays on the screen at any width.
class GoodWrap extends StatelessWidget {
  const GoodWrap({super.key});

  @override
  Widget build(BuildContext context) {
    return Wrap(spacing: 8, runSpacing: 8, children: tagLabels('good-wrap'));
  }
}
// #endregion

// #region good-expanded
/// An icon and a line of text in a `Row`, the text in `Expanded`: the text
/// gets the width the icon leaves and wraps onto as many lines as it needs.
class GoodExpanded extends StatelessWidget {
  const GoodExpanded({super.key});

  @override
  Widget build(BuildContext context) {
    return const Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.local_shipping_outlined),
        SizedBox(width: 12),
        Expanded(
          child: TestId('v06-good-expanded-line', child: Text(shippingLine)),
        ),
      ],
    );
  }
}
// #endregion

// #region good-scrolling-table
/// A `DataTable` in a `SingleChildScrollView` that scrolls sideways: a
/// table needs its rows and columns side by side to be understood, which
/// WCAG 1.4.10 excepts, so the table alone scrolls sideways where it is
/// wider than the screen, and the page around it reflows.
///
/// No Flutter scroll view takes keyboard focus, and nothing in this table
/// does, so where it does not fit two buttons under it move it, for people
/// who use a keyboard (WCAG 2.1.1). Where it fits there are none.
class GoodScrollingTable extends StatefulWidget {
  const GoodScrollingTable({super.key});

  @override
  State<GoodScrollingTable> createState() => _GoodScrollingTableState();
}

class _GoodScrollingTableState extends State<GoodScrollingTable> {
  static const _slug = 'good-scrolling-table';
  static const _headers = ['Item', 'Qty', 'Price', 'Total'];
  static const _rows = [
    ['Apples', '3', '0.50', '1.50'],
    ['Pears', '2', '0.75', '1.50'],
  ];

  final _scroll = ScrollController();

  /// Whether the table is wider than its scroll view, by the view's own
  /// metrics.
  bool _tooWide = false;

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  bool _metricsChanged(ScrollMetricsNotification notification) {
    final tooWide = notification.metrics.maxScrollExtent > 0;
    if (tooWide != _tooWide) setState(() => _tooWide = tooWide);
    return false;
  }

  /// Moves the view towards the left (-1) or the right (1) by four fifths
  /// of what is visible, and no further than the table's end. It jumps, so
  /// there is no motion to reduce.
  void _move(int direction) {
    final position = _scroll.position;
    // In right-to-left text the view starts at the table's right end.
    final sign = axisDirectionIsReversed(position.axisDirection) ? -1 : 1;
    final to =
        position.pixels + direction * sign * 0.8 * position.viewportDimension;
    _scroll.jumpTo(
      to.clamp(position.minScrollExtent, position.maxScrollExtent),
    );
  }

  /// Enabled at the table's ends too, where it does nothing: a button that
  /// is disabled while it has keyboard focus loses it to another control
  /// (docs/flutter-limitations.md, FL-633).
  Widget _button(String id, String label, int direction) => TestId(
    'v06-$_slug-$id',
    child: TextButton(
      style: focusRing(Theme.of(context).colorScheme),
      onPressed: () => _move(direction),
      child: Text(label),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        NotificationListener<ScrollMetricsNotification>(
          onNotification: _metricsChanged,
          child: SingleChildScrollView(
            controller: _scroll,
            scrollDirection: Axis.horizontal,
            child: DataTable(
              columns: [
                for (var c = 0; c < _headers.length; c++)
                  DataColumn(
                    numeric: c > 0,
                    label: TestId(
                      'v06-$_slug-h${c + 1}',
                      child: Text(_headers[c]),
                    ),
                  ),
              ],
              rows: [
                for (var r = 0; r < _rows.length; r++)
                  DataRow(
                    cells: [
                      for (var c = 0; c < _headers.length; c++)
                        DataCell(
                          TestId(
                            'v06-$_slug-r${r + 1}c${c + 1}',
                            child: Text(_rows[r][c]),
                          ),
                        ),
                    ],
                  ),
              ],
            ),
          ),
        ),
        if (_tooWide)
          Wrap(
            spacing: 8,
            children: [
              _button('scroll-left', 'Scroll left', -1),
              _button('scroll-right', 'Scroll right', 1),
            ],
          ),
      ],
    );
  }
}
// #endregion

// #region good-navigation-by-width
/// A `LayoutBuilder` chooses the navigation by the width it is given: a
/// `NavigationBar` under the page below 600 logical pixels, the compact
/// width of Material's window size classes, and a `NavigationRail` beside
/// it from 600. The destinations and the page are the same in both.
class GoodNavigationByWidth extends StatefulWidget {
  const GoodNavigationByWidth({super.key});

  @override
  State<GoodNavigationByWidth> createState() => _GoodNavigationByWidthState();
}

class _GoodNavigationByWidthState extends State<GoodNavigationByWidth> {
  int _selected = 0;

  void _select(int index) => setState(() => _selected = index);

  @override
  Widget build(BuildContext context) {
    final page = TestId(
      'v06-good-navigation-by-width-page',
      child: Text(pages[_selected].$3),
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth < 600) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              page,
              const SizedBox(height: 8),
              NavigationBar(
                selectedIndex: _selected,
                onDestinationSelected: _select,
                destinations: [
                  for (final (label, icon, _) in pages)
                    NavigationDestination(icon: Icon(icon), label: label),
                ],
              ),
            ],
          );
        }
        return SizedBox(
          height: 240,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NavigationRail(
                selectedIndex: _selected,
                onDestinationSelected: _select,
                labelType: NavigationRailLabelType.all,
                destinations: [
                  for (final (label, icon, _) in pages)
                    NavigationRailDestination(
                      icon: Icon(icon),
                      label: Text(label),
                    ),
                ],
              ),
              const SizedBox(width: 12),
              Expanded(child: page),
            ],
          ),
        );
      },
    );
  }
}
// #endregion

// #region good-text-spacing
/// A paragraph with no fixed height: the text spacing a user sets makes its
/// lines taller and longer, and the paragraph grows to hold them.
class GoodTextSpacing extends StatelessWidget {
  const GoodTextSpacing({super.key});

  @override
  Widget build(BuildContext context) {
    return const TestId(
      'v06-good-text-spacing-paragraph',
      child: Text(deliveryParagraph),
    );
  }
}
// #endregion

// #region bad-scroll-row
/// `good-wrap`'s tags in a `Row` inside a `SingleChildScrollView` that
/// scrolls sideways: at a narrow width the tags past the edge are reached
/// only by scrolling sideways, inside a page that scrolls down.
class BadScrollRow extends StatelessWidget {
  const BadScrollRow({super.key});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(spacing: 8, children: tagLabels('bad-scroll-row')),
    );
  }
}
// #endregion

// #region bad-fixed-width
/// `good-expanded`'s line in a `SizedBox` 400 logical pixels wide: on a
/// screen narrower than that the line runs past the edge and is cut off.
class BadFixedWidth extends StatelessWidget {
  const BadFixedWidth({super.key});

  @override
  Widget build(BuildContext context) {
    return const Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(Icons.local_shipping_outlined),
        SizedBox(width: 12),
        SizedBox(
          width: 400,
          child: TestId('v06-bad-fixed-width-line', child: Text(shippingLine)),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-extended-rail
/// `good-navigation-by-width`'s rail, extended at every width: an extended
/// `NavigationRail` is 256 logical pixels wide, so on a narrow screen the
/// page beside it is squeezed into a strip and its lines are cut off.
class BadExtendedRail extends StatefulWidget {
  const BadExtendedRail({super.key});

  @override
  State<BadExtendedRail> createState() => _BadExtendedRailState();
}

class _BadExtendedRailState extends State<BadExtendedRail> {
  int _selected = 0;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 240,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          NavigationRail(
            selectedIndex: _selected,
            onDestinationSelected: (i) => setState(() => _selected = i),
            extended: true,
            destinations: [
              for (final (label, icon, _) in pages)
                NavigationRailDestination(icon: Icon(icon), label: Text(label)),
            ],
          ),
          const SizedBox(width: 12),
          Expanded(
            child: TestId(
              'v06-bad-extended-rail-page',
              child: Text(pages[_selected].$3),
            ),
          ),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-fixed-height
/// `good-text-spacing`'s paragraph in a `SizedBox` with room for its two
/// lines of body text as they are drawn with no text spacing: with the
/// user's spacing the lines are taller and there are more of them, and
/// those that do not fit are cut off.
class BadFixedHeight extends StatelessWidget {
  const BadFixedHeight({super.key});

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      height: fixedParagraphHeight,
      child: TestId(
        'v06-bad-fixed-height-paragraph',
        child: Text(deliveryParagraph),
      ),
    );
  }
}

/// Two lines of the body text style (14 logical pixels at a line height of
/// 1.43, 20.02 each), and less than a pixel more.
const double fixedParagraphHeight = 41;
// #endregion

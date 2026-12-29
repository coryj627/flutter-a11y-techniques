import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v06_reflow_adaptive_layout/examples.dart';
import 'package:flutter_a11y_techniques/techniques/v06_reflow_adaptive_layout/v06_reflow_adaptive_layout.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V06 Reflow and adaptive layout
/// (docs/specs/V06-reflow-adaptive-layout.md, section 6).
///
/// Every state a test claims is set and then witnessed by something other
/// than what is measured: a width by the screen's `MediaQuery` size and the
/// example's own constraints; the text spacing by the style each paragraph
/// is laid out with (the overrides on it, and not on it without them); a
/// destination by its selected flag. Each test sets its own size and puts
/// the view back (`tester.view.reset`).
///
/// The reflow measure (`_measure`) reads the render tree under the example:
/// - overflows: the layout errors the framework reported while the example
///   was laid out (a `RenderFlex` that overflowed);
/// - sideways: every scrollable under the example whose axis is horizontal
///   and that has room to scroll (a maximum scroll extent over 0);
/// - past the edge: every paragraph whose right edge is past the screen's
///   and that is not inside a sideways scrollable;
/// - cut: every paragraph whose box is shorter than its laid-out lines, or
///   that hit its line limit.
/// Icons are paragraphs too (a glyph of the icon font) and are measured the
/// same way.
const _good = [
  'good-wrap',
  'good-expanded',
  'good-scrolling-table',
  'good-navigation-by-width',
  'good-text-spacing',
];
const _bad = [
  'bad-scroll-row',
  'bad-fixed-width',
  'bad-extended-rail',
  'bad-fixed-height',
];

const _narrow = Size(320, 640);
const _wide = Size(1280, 800);

/// WCAG 1.4.12's spacing as the web engine gives it to the app for a page
/// whose root font is 16 pixels (measured, section 7): line height 1.5,
/// letter spacing 0.12 em = 1.92, word spacing 0.16 em = 2.56, and
/// paragraph spacing 2 em = 32.
MediaQueryData _spacing(WidgetTester tester, double? paragraph) =>
    MediaQueryData.fromView(
      tester.view,
      platformData: MediaQueryData(
        platformBrightness: tester.platformDispatcher.platformBrightness,
        textScaler: TextScaler.linear(
          tester.platformDispatcher.textScaleFactor,
        ),
        lineHeightScaleFactorOverride: 1.5,
        letterSpacingOverride: 1.92,
        wordSpacingOverride: 2.56,
        paragraphSpacingOverride: paragraph,
      ),
    );

/// Opens [slug] in the real app on a screen of [size] logical pixels (a
/// device pixel ratio of 1), with WCAG 1.4.12's spacing when [spacing], at
/// [textScale] and [brightness]. Returns the layout errors reported while
/// it opened. The size is witnessed: the screen's `MediaQuery` size.
Future<List<String>> _open(
  WidgetTester tester,
  String slug, {
  Size size = _narrow,
  bool spacing = false,
  double? paragraphSpacing = 32,
  double textScale = 1,
  Brightness brightness = Brightness.light,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  tester.platformDispatcher.platformBrightnessTestValue = brightness;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  final app = A11yTechniquesApp(
    registry: TechniqueRegistry([v06ReflowAdaptiveLayout]),
    platform: AppPlatform.android,
    initialRoute: '/t/V06/$slug',
  );
  // WidgetsApp builds its MediaQuery from the view, taking the text
  // spacing overrides from a MediaQuery above it (MediaQueryData.fromView's
  // platformData), as the engine's own values would be.
  await tester.pumpWidget(
    spacing
        ? MediaQuery(data: _spacing(tester, paragraphSpacing), child: app)
        : app,
  );
  await tester.pumpAndSettle();
  final errors = <String>[];
  for (
    Object? e = tester.takeException();
    e != null;
    e = tester.takeException()
  ) {
    errors.add(e.toString().split('\n').first);
  }
  expect(_screenIs(tester, size), isTrue, reason: 'the screen is $size');
  final mq = MediaQuery.of(tester.element(find.byType(ExampleScreen)));
  expect(
    [
      mq.lineHeightScaleFactorOverride,
      mq.letterSpacingOverride,
      mq.wordSpacingOverride,
    ],
    spacing ? [1.5, 1.92, 2.56] : [null, null, null],
    reason: 'the text spacing overrides reach the screen',
  );
  return errors;
}

/// The width witness: the example screen's `MediaQuery` size is exactly
/// [size].
bool _screenIs(WidgetTester tester, Size size) =>
    MediaQuery.sizeOf(tester.element(find.byType(ExampleScreen))) == size;

/// The width good-navigation-by-width's `LayoutBuilder` is given: what it
/// chooses the bar or the rail by.
double _navigationWidth(WidgetTester tester) => tester
    .renderObject<RenderBox>(
      find
          .descendant(
            of: find.byType(GoodNavigationByWidth),
            matching: find.byType(LayoutBuilder),
          )
          .first,
    )
    .constraints
    .maxWidth;

/// The example's own widget.
Finder _example(WidgetTester tester, String slug) {
  final e = v06ReflowAdaptiveLayout.example(slug)!;
  final widget = e.builder(tester.element(find.byType(ExampleScreen)));
  return find.byType(widget.runtimeType);
}

class _Reflow {
  _Reflow(
    this.overflows,
    this.sideways,
    this.pastEdge,
    this.cut,
    this.paragraphs,
  );

  final List<String> overflows;

  /// Each sideways scrollable with room to scroll: its maximum extent.
  final List<double> sideways;
  final List<String> pastEdge;
  final List<String> cut;
  final List<RenderParagraph> paragraphs;

  bool get clean =>
      overflows.isEmpty && sideways.isEmpty && pastEdge.isEmpty && cut.isEmpty;

  @override
  String toString() =>
      'overflows $overflows, sideways $sideways, past the edge $pastEdge, cut $cut';
}

String _textOf(RenderParagraph p) => p.text.toPlainText();

bool _isCut(RenderParagraph p) {
  if (p.didExceedMaxLines) return true;
  final painter = TextPainter(
    text: p.text,
    textDirection: p.textDirection,
    textScaler: p.textScaler,
    textAlign: p.textAlign,
  )..layout(maxWidth: p.size.width);
  final cut = p.size.height + 0.5 < painter.height;
  painter.dispose();
  return cut;
}

/// The reflow measure (see the top of the file) for [slug], with the
/// layout [errors] [_open] returned.
_Reflow _measure(WidgetTester tester, String slug, List<String> errors) {
  final example = _example(tester, slug);
  final screenWidth = MediaQuery.sizeOf(tester.element(example)).width;
  final sideways = <double>[];
  final sidewaysBoxes = <RenderObject>[];
  for (final state in tester.stateList<ScrollableState>(
    find.descendant(of: example, matching: find.byType(Scrollable)),
  )) {
    if (state.position.axis != Axis.horizontal) continue;
    sidewaysBoxes.add(state.context.findRenderObject()!);
    if (state.position.maxScrollExtent > 0) {
      sideways.add(state.position.maxScrollExtent);
    }
  }
  bool insideSideways(RenderObject o) {
    for (RenderObject? p = o.parent; p != null; p = p.parent) {
      if (sidewaysBoxes.contains(p)) return true;
    }
    return false;
  }

  final paragraphs = tester
      .renderObjectList<RenderParagraph>(
        find.descendant(of: example, matching: find.byType(RichText)),
      )
      .toList();
  final past = <String>[];
  final cut = <String>[];
  for (final p in paragraphs) {
    final right = p.localToGlobal(Offset(p.size.width, 0)).dx;
    if (right > screenWidth + 0.5 && !insideSideways(p)) past.add(_textOf(p));
    if (_isCut(p)) cut.add(_textOf(p));
  }
  return _Reflow(errors, sideways, past, cut, paragraphs);
}

RenderParagraph _paragraph(WidgetTester tester, String id) =>
    tester.renderObject<RenderParagraph>(
      find.descendant(of: byId(id), matching: find.byType(RichText)),
    );

/// The style the first span of [p] is laid out with.
TextStyle _style(RenderParagraph p) {
  TextStyle? style = p.text.style;
  final span = p.text;
  if (span is TextSpan) {
    span.visitChildren((child) {
      if (child.style != null) style = child.style;
      return true;
    });
  }
  return style!;
}

/// The labels of the named nodes after the "Example" heading, in traversal
/// order, each with its identifier where it has one.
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

List<String> _tags(String slug) => [
  for (var i = 0; i < tags.length; i++) 'v06-$slug-tag-${i + 1} "${tags[i]}"',
];

List<String> _table() {
  const headers = ['Item', 'Qty', 'Price', 'Total'];
  const rows = [
    ['Apples', '3', '0.50', '1.50'],
    ['Pears', '2', '0.75', '1.50'],
  ];
  return [
    for (var c = 0; c < 4; c++)
      'v06-good-scrolling-table-h${c + 1} "${headers[c]}"',
    for (var r = 0; r < 2; r++)
      for (var c = 0; c < 4; c++)
        'v06-good-scrolling-table-r${r + 1}c${c + 1} "${rows[r][c]}"',
  ];
}

/// The buttons under the table where it does not fit.
const _scrollButtons = [
  '$_scrollLeft "Scroll left"',
  '$_scrollRight "Scroll right"',
];
const _scrollLeft = 'v06-good-scrolling-table-scroll-left';
const _scrollRight = 'v06-good-scrolling-table-scroll-right';

/// The position of the one sideways scroll view of [slug].
ScrollPosition _sideways(WidgetTester tester, String slug) => tester
    .stateList<ScrollableState>(
      find.descendant(
        of: _example(tester, slug),
        matching: find.byType(Scrollable),
      ),
    )
    .map((s) => s.position)
    .singleWhere((p) => p.axis == Axis.horizontal);

/// The part of what [p] scrolls that is in view now, from and to.
(double, double) _view(ScrollPosition p) =>
    (p.pixels, p.pixels + p.viewportDimension);

/// The parts of 0 to [width] that none of [views] shows. Empty when every
/// pixel was in view in one of them.
List<(double, double)> _unseen(List<(double, double)> views, double width) {
  final sorted = [...views]..sort((a, b) => a.$1.compareTo(b.$1));
  final gaps = <(double, double)>[];
  var seen = 0.0;
  for (final (from, to) in sorted) {
    if (from > seen + 0.01) gaps.add((seen, from));
    if (to > seen) seen = to;
  }
  if (seen < width - 0.01) gaps.add((seen, width));
  return gaps;
}

bool _focused(String id) =>
    dataById(id).flagsCollection.isFocused == Tristate.isTrue;

/// The destinations as the bar and the rail name them: the label and its
/// place, the same in both.
List<String> _destinations() => [
  for (var i = 0; i < pages.length; i++) '"${pages[i].$1}\nTab ${i + 1} of 3"',
];

/// What each example exposes after its "Example" heading at 320 by 640.
final _expectedNodes = <String, List<String>>{
  'good-wrap': _tags('good-wrap'),
  'bad-scroll-row': _tags('bad-scroll-row'),
  'good-expanded': ['v06-good-expanded-line "$shippingLine"'],
  'bad-fixed-width': ['v06-bad-fixed-width-line "$shippingLine"'],
  'good-scrolling-table': [..._table(), ..._scrollButtons],
  'good-navigation-by-width': [
    'v06-good-navigation-by-width-page "${pages[0].$3}"',
    ..._destinations(),
  ],
  'bad-extended-rail': [
    ..._destinations(),
    'v06-bad-extended-rail-page "${pages[0].$3}"',
  ],
  'good-text-spacing': ['v06-good-text-spacing-paragraph "$deliveryParagraph"'],
  'bad-fixed-height': ['v06-bad-fixed-height-paragraph "$deliveryParagraph"'],
};

/// The distinct tops of the tags of [slug]: one per row they are laid out in.
Set<double> _tagRows(WidgetTester tester, String slug) => {
  for (var i = 0; i < tags.length; i++)
    tester.getTopLeft(byId('v06-$slug-tag-${i + 1}')).dy,
};

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v06ReflowAdaptiveLayout.examples.map((e) => e.slug), [
      ..._good,
      ..._bad,
    ]);
    expect(_good, [
      for (final e in v06ReflowAdaptiveLayout.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      v06ReflowAdaptiveLayout.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
    expect(v06ReflowAdaptiveLayout.wcag.map((c) => c.number), [
      '1.4.10',
      '1.4.12',
      '2.1.1',
    ]);
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          expect(
            Theme.of(tester.element(_example(tester, slug))).brightness,
            brightness,
          );
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      // At 200% text on a phone: nothing overflows, nothing is cut, and
      // nothing runs past the screen but inside a sideways scroll view of
      // its own (the table, which 1.4.10 excepts).
      testWidgets(
        '$slug: at 200% text on a phone nothing overflows and no text is cut short',
        (tester) async {
          final errors = await _open(tester, slug, textScale: 2);
          expect(
            MediaQuery.textScalerOf(tester.element(_example(tester, slug)))
                .scale(14),
            28,
          );
          final m = _measure(tester, slug, errors);
          expect(m.overflows, isEmpty, reason: '$m');
          expect(m.pastEdge, isEmpty, reason: '$m');
          expect(m.cut, isEmpty, reason: '$m');
          if (slug != 'good-scrolling-table') {
            expect(m.sideways, isEmpty, reason: '$m');
          }
        },
      );
    }
  });

  group('what each example exposes', () {
    for (final slug in [..._good, ..._bad]) {
      testWidgets('$slug: its nodes after the Example heading, in order', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(_nodes(tester), _expectedNodes[slug]);
        handle.dispose();
      });
    }

    testWidgets(
      'good-scrolling-table is a table: a table, its rows, headers and cells',
      (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, 'good-scrolling-table');
        final roles = semanticsNodes(tester).map((n) => n.role).toList();
        expect(roles.where((r) => r == SemanticsRole.table), hasLength(1));
        expect(roles.where((r) => r == SemanticsRole.row), hasLength(3));
        expect(
          roles.where((r) => r == SemanticsRole.columnHeader),
          hasLength(4),
        );
        expect(roles.where((r) => r == SemanticsRole.cell), hasLength(8));
        handle.dispose();
      },
    );

    // FL-563: a NavigationRail's destinations have a tap and no button
    // flag; a NavigationBar's have both. The bar is the control. The same
    // example at 1280 shows a rail, so the gap is the rail's, not the
    // example's.
    for (final (slug, size, bar) in [
      ('good-navigation-by-width', _narrow, true),
      ('good-navigation-by-width', _wide, false),
      ('bad-extended-rail', _narrow, false),
    ]) {
      testWidgets(
        '$slug at ${size.width.round()} by ${size.height.round()}: its destinations have a tap, '
        '${bar ? 'and are buttons (the bar)' : 'and are no buttons (the rail, FL-563)'}',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, size: size);
          final nodes = semanticsNodes(tester);
          for (var i = 0; i < pages.length; i++) {
            final name = '${pages[i].$1}\nTab ${i + 1} of 3';
            final found = nodes.where((n) => n.label == name).toList();
            expect(found, hasLength(1), reason: name);
            final data = found.single;
            expect(data.hasAction(SemanticsAction.tap), isTrue, reason: name);
            expect(data.flagsCollection.isButton, bar, reason: name);
          }
          handle.dispose();
        },
      );
    }
  });

  // The witnesses can fail. The width witness refuses the neighbouring
  // width (375, the narrowest iPhone, and 321); the navigation's choice,
  // by the width its LayoutBuilder is given (the screen less the page's
  // padding of 16 a side), changes exactly at 600: 599 a bar, 600 a rail.
  group('the witnesses\' controls', () {
    testWidgets('the width witness refuses 375 and 321 where 320 is claimed', (
      tester,
    ) async {
      await _open(tester, 'good-wrap', size: const Size(375, 640));
      expect(_screenIs(tester, const Size(375, 640)), isTrue);
      expect(_screenIs(tester, _narrow), isFalse);
      await _open(tester, 'good-wrap', size: const Size(321, 640));
      expect(_screenIs(tester, _narrow), isFalse);
      await _open(tester, 'good-wrap');
      expect(_screenIs(tester, _narrow), isTrue);
    });

    for (final (screen, given, bar) in [
      (631.0, 599.0, true),
      (632.0, 600.0, false),
    ]) {
      testWidgets(
        'good-navigation-by-width given $given: ${bar ? 'a bar' : 'a rail'}',
        (tester) async {
          await _open(
            tester,
            'good-navigation-by-width',
            size: Size(screen, 800),
          );
          expect(_navigationWidth(tester), given, reason: 'the witness');
          expect(
            find.byType(NavigationBar),
            bar ? findsOneWidget : findsNothing,
          );
          expect(
            find.byType(NavigationRail),
            bar ? findsNothing : findsOneWidget,
          );
        },
      );
    }
  });

  group('1.4.10 at 320 by 640, with 1280 by 800 as the control', () {
    testWidgets(
      'good-wrap: every tag on the screen, in more rows when narrow than wide',
      (tester) async {
        var m = _measure(tester, 'good-wrap', await _open(tester, 'good-wrap'));
        expect(m.clean, isTrue, reason: '$m');
        final narrowRows = _tagRows(tester, 'good-wrap').length;
        expect(narrowRows, greaterThan(1));
        m = _measure(
          tester,
          'good-wrap',
          await _open(tester, 'good-wrap', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
        // The test font draws each letter as a square, wider than the
        // platforms' fonts, so the wide screen may still need two rows.
        expect(_tagRows(tester, 'good-wrap').length, lessThan(narrowRows));
      },
    );

    testWidgets(
      'bad-scroll-row: the tags scroll sideways when narrow; not when wide',
      (tester) async {
        var m = _measure(
          tester,
          'bad-scroll-row',
          await _open(tester, 'bad-scroll-row'),
        );
        expect(m.sideways, hasLength(1), reason: '$m');
        expect(m.overflows, isEmpty, reason: '$m');
        expect(
          m.pastEdge,
          isEmpty,
          reason: 'past the edge only inside its scroll view: $m',
        );
        expect(m.cut, isEmpty, reason: '$m');
        expect(_tagRows(tester, 'bad-scroll-row'), hasLength(1));
        // The last tag is past the screen's edge until the row is scrolled.
        final last = byId('v06-bad-scroll-row-tag-5');
        expect(tester.getTopRight(last).dx, greaterThan(320));
        final row = tester.state<ScrollableState>(
          find.descendant(
            of: find.byType(BadScrollRow),
            matching: find.byType(Scrollable),
          ),
        );
        await tester.drag(
          find.byType(TagLabel).first,
          Offset(-(row.position.maxScrollExtent + 100), 0),
        );
        await tester.pumpAndSettle();
        expect(tester.getTopRight(last).dx, lessThanOrEqualTo(320));
        // And the page scrolls down: two directions.
        final page = tester.state<ScrollableState>(
          find
              .ancestor(
                of: find.byType(BadScrollRow),
                matching: find.byType(Scrollable),
              )
              .first,
        );
        expect(page.position.axis, Axis.vertical);
        m = _measure(
          tester,
          'bad-scroll-row',
          await _open(tester, 'bad-scroll-row', size: _wide),
        );
        expect(m.clean, isTrue, reason: 'wide, nothing to scroll: $m');
      },
    );

    testWidgets(
      'good-expanded: the line wraps on the screen; one line when wide',
      (tester) async {
        var m = _measure(
          tester,
          'good-expanded',
          await _open(tester, 'good-expanded'),
        );
        expect(m.clean, isTrue, reason: '$m');
        expect(
          _paragraph(tester, 'v06-good-expanded-line')
              .getBoxesForSelection(
                TextSelection(baseOffset: 0, extentOffset: shippingLine.length),
              )
              .map((b) => b.top)
              .toSet()
              .length,
          greaterThan(1),
        );
        m = _measure(
          tester,
          'good-expanded',
          await _open(tester, 'good-expanded', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
      },
    );

    testWidgets(
      'bad-fixed-width: the line overflows past the edge when narrow; not when wide',
      (tester) async {
        var m = _measure(
          tester,
          'bad-fixed-width',
          await _open(tester, 'bad-fixed-width'),
        );
        expect(m.overflows, [
          contains('A RenderFlex overflowed'),
        ], reason: '$m');
        expect(m.pastEdge, [shippingLine], reason: '$m');
        expect(m.sideways, isEmpty, reason: '$m');
        expect(_paragraph(tester, 'v06-bad-fixed-width-line').size.width, 400);
        m = _measure(
          tester,
          'bad-fixed-width',
          await _open(tester, 'bad-fixed-width', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
      },
    );

    testWidgets(
      'good-scrolling-table: only the table scrolls sideways, and only when narrow',
      (tester) async {
        var m = _measure(
          tester,
          'good-scrolling-table',
          await _open(tester, 'good-scrolling-table'),
        );
        expect(m.sideways, hasLength(1), reason: '$m');
        expect(m.overflows, isEmpty, reason: '$m');
        expect(m.pastEdge, isEmpty, reason: '$m');
        expect(m.cut, isEmpty, reason: '$m');
        final scroller = tester.widget<SingleChildScrollView>(
          find
              .ancestor(
                of: find.byType(DataTable),
                matching: find.byType(SingleChildScrollView),
              )
              .first,
        );
        expect(
          scroller.scrollDirection,
          Axis.horizontal,
          reason: 'the table\'s own scroll view',
        );
        m = _measure(
          tester,
          'good-scrolling-table',
          await _open(tester, 'good-scrolling-table', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
      },
    );

    testWidgets(
      'good-navigation-by-width: a bar when narrow, a rail when wide, nothing cut',
      (tester) async {
        var m = _measure(
          tester,
          'good-navigation-by-width',
          await _open(tester, 'good-navigation-by-width'),
        );
        expect(m.clean, isTrue, reason: '$m');
        expect(find.byType(NavigationBar), findsOneWidget);
        expect(find.byType(NavigationRail), findsNothing);
        m = _measure(
          tester,
          'good-navigation-by-width',
          await _open(tester, 'good-navigation-by-width', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
        expect(find.byType(NavigationRail), findsOneWidget);
        expect(find.byType(NavigationBar), findsNothing);
      },
    );

    for (final size in [_narrow, _wide]) {
      testWidgets(
        'good-navigation-by-width at $size: each destination selects its page, by tap and '
        'by keyboard',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, 'good-navigation-by-width', size: size);
          final page = byId('v06-good-navigation-by-width-page');
          String shown() => tester
              .widget<Text>(
                find.descendant(of: page, matching: find.byType(Text)),
              )
              .data!;
          bool selected(String label) =>
              tester
                  .getSemantics(find.text(label))
                  .getSemanticsData()
                  .flagsCollection
                  .isSelected ==
              Tristate.isTrue;
          expect(shown(), pages[0].$3);
          expect(selected('Home'), isTrue);
          await tester.tap(find.text('Search'));
          await tester.pumpAndSettle();
          expect(shown(), pages[1].$3);
          expect(selected('Search'), isTrue);
          expect(selected('Home'), isFalse);
          // Keyboard: Tab to Profile, Enter selects it.
          var reached = false;
          for (var i = 0; i < 10 && !reached; i++) {
            await tester.sendKeyEvent(LogicalKeyboardKey.tab);
            await tester.pump();
            reached =
                tester
                    .getSemantics(find.text('Profile'))
                    .getSemanticsData()
                    .flagsCollection
                    .isFocused ==
                Tristate.isTrue;
          }
          expect(reached, isTrue, reason: 'Tab reaches Profile');
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
          await tester.pumpAndSettle();
          expect(shown(), pages[2].$3);
          expect(selected('Profile'), isTrue);
          handle.dispose();
        },
      );
    }

    testWidgets(
      'bad-extended-rail: the page is cut when narrow; not when wide',
      (tester) async {
        var m = _measure(
          tester,
          'bad-extended-rail',
          await _open(tester, 'bad-extended-rail'),
        );
        expect(m.cut, [pages[0].$3], reason: '$m');
        expect(m.overflows, isEmpty, reason: '$m');
        expect(m.pastEdge, isEmpty, reason: '$m');
        expect(m.sideways, isEmpty, reason: '$m');
        expect(
          tester.getSize(find.byType(NavigationRail)).width,
          256,
          reason: 'extended',
        );
        expect(
          _paragraph(tester, 'v06-bad-extended-rail-page').size.width,
          lessThan(48),
        );
        m = _measure(
          tester,
          'bad-extended-rail',
          await _open(tester, 'bad-extended-rail', size: _wide),
        );
        expect(m.clean, isTrue, reason: '$m');
      },
    );

    // The text spacing examples are not about width: at 320 by 640 their
    // reflow is clean but for bad-fixed-height, whose two lines in the
    // platforms' fonts are five in the test font (a square per letter), so
    // its box is too small there even without spacing (section 6).
    testWidgets('good-text-spacing: clean at 320 and wide', (tester) async {
      var m = _measure(
        tester,
        'good-text-spacing',
        await _open(tester, 'good-text-spacing'),
      );
      expect(m.clean, isTrue, reason: '$m');
      m = _measure(
        tester,
        'good-text-spacing',
        await _open(tester, 'good-text-spacing', size: _wide),
      );
      expect(m.clean, isTrue, reason: '$m');
    });
  });

  // 2.1.1. Nothing in the table takes focus and no scroll view does, so
  // without the buttons no key brought the last columns into view.
  group('good-scrolling-table: the keyboard alone', () {
    const slug = 'good-scrolling-table';

    test('the measure of what was in view finds a gap', () {
      expect(_unseen([(0, 288), (200, 488)], 488), isEmpty);
      expect(_unseen([(200, 488), (0, 288)], 488), isEmpty);
      expect(_unseen([(0, 288)], 346), [(288, 346)]);
      expect(_unseen([(58, 346)], 346), [(0, 58)]);
      expect(_unseen([(0, 100), (120, 346)], 346), [(100, 120)]);
      expect(_unseen([], 346), [(0, 346)]);
    });

    for (final (name, key) in [
      ('Enter', LogicalKeyboardKey.enter),
      ('Space', LogicalKeyboardKey.space),
    ]) {
      for (final scale in [1.0, 2.0]) {
        testWidgets(
          'Tab and $name bring every pixel of the table into view and back, '
          'at a text scale of $scale',
          (tester) async {
            final handle = tester.ensureSemantics();
            expect(await _open(tester, slug, textScale: scale), isEmpty);
            final p = _sideways(tester, slug);
            final width = tester.getSize(find.byType(DataTable)).width;
            expect(p.viewportDimension, 288);
            expect(p.maxScrollExtent, closeTo(width - 288, 0.01));
            expect(
              _unseen([_view(p)], width),
              hasLength(1),
              reason: 'the control: at first some of it is out of view',
            );
            for (final (id, end) in [
              (_scrollRight, p.maxScrollExtent),
              (_scrollLeft, 0.0),
            ]) {
              await tabTo(tester, id);
              final views = [_view(p)];
              for (var i = 0; i < 10 && p.pixels != end; i++) {
                final before = p.pixels;
                await tester.sendKeyEvent(key);
                // One frame: the move is a jump, not an animation.
                await tester.pump();
                expect(p.pixels, isNot(before), reason: 'press ${i + 1}');
                expect(p.isScrollingNotifier.value, isFalse);
                views.add(_view(p));
                expect(_focused(id), isTrue, reason: 'focus stays on $id');
              }
              expect(p.pixels, end, reason: '$id goes to the end');
              expect(_unseen(views, width), isEmpty, reason: '$id: $views');
              // At the end the button does nothing, keeps focus, and is
              // not disabled.
              await tester.sendKeyEvent(key);
              await tester.pumpAndSettle();
              expect(p.pixels, end);
              expect(_focused(id), isTrue, reason: 'focus stays at the end');
              for (final button in [_scrollLeft, _scrollRight]) {
                final data = dataById(button);
                expect(data.flagsCollection.isButton, isTrue);
                expect(data.flagsCollection.isEnabled, Tristate.isTrue);
                expect(data.hasAction(SemanticsAction.tap), isTrue);
              }
            }
            handle.dispose();
          },
        );
      }
    }

    // What a screen reader does on a button: the tap action of its semantics
    // node, performed as the engine performs it, with no touch on the
    // screen. A button that only answers a touch or a key fails here.
    for (final scale in [1.0, 2.0]) {
      testWidgets(
        "the buttons' own tap action brings every pixel of the table into "
        'view and back, at a text scale of $scale',
        (tester) async {
          final handle = tester.ensureSemantics();
          expect(await _open(tester, slug, textScale: scale), isEmpty);
          final p = _sideways(tester, slug);
          final width = tester.getSize(find.byType(DataTable)).width;
          double header() => tester.getTopLeft(byId('v06-$slug-h2')).dx;
          Future<void> act(String id) async {
            tester.semantics.tap(nodeById(id));
            await tester.pump();
          }

          final start = header();
          expect(p.pixels, 0, reason: 'it starts at its left end');
          expect(_unseen([_view(p)], width), hasLength(1));
          for (final (id, end) in [
            (_scrollRight, p.maxScrollExtent),
            (_scrollLeft, 0.0),
          ]) {
            final views = [_view(p)];
            for (var i = 0; i < 10 && p.pixels != end; i++) {
              final before = header();
              await act(id);
              expect(
                header(),
                id == _scrollRight ? lessThan(before) : greaterThan(before),
                reason: 'action ${i + 1} on $id',
              );
              views.add(_view(p));
            }
            expect(p.pixels, end, reason: '$id goes to the end');
            expect(header(), closeTo(start - end, 0.01));
            expect(_unseen(views, width), isEmpty, reason: '$id: $views');
            // One more at the end moves nothing.
            await act(id);
            await tester.pumpAndSettle();
            expect(header(), closeTo(start - end, 0.01));
          }
          handle.dispose();
        },
        variant: const TargetPlatformVariant({
          TargetPlatform.android,
          TargetPlatform.iOS,
        }),
      );
    }

    testWidgets('one press moves by four fifths of what is visible', (
      tester,
    ) async {
      // A window so narrow that the first press does not reach the end.
      await _open(tester, slug, size: const Size(200, 640));
      final p = _sideways(tester, slug);
      expect(p.viewportDimension, 168);
      expect(p.maxScrollExtent, greaterThan(2 * 0.8 * 168));
      await tester.tap(byId(_scrollRight));
      await tester.pump();
      expect(p.pixels, closeTo(0.8 * 168, 0.01));
      await tester.tap(byId(_scrollRight));
      await tester.pump();
      expect(p.pixels, closeTo(2 * 0.8 * 168, 0.01));
      await tester.tap(byId(_scrollLeft));
      await tester.pump();
      expect(p.pixels, closeTo(0.8 * 168, 0.01));
    });

    testWidgets('right is right where the text runs from right to left', (
      tester,
    ) async {
      tester.view.physicalSize = _narrow;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        const MaterialApp(
          home: Directionality(
            textDirection: TextDirection.rtl,
            child: Scaffold(body: GoodScrollingTable()),
          ),
        ),
      );
      await tester.pumpAndSettle();
      // The table starts at its right end: its left edge is out of view.
      double left() => tester.getTopLeft(find.byType(DataTable)).dx;
      final start = left();
      expect(start, lessThan(0));
      await tester.tap(byId(_scrollRight));
      await tester.pump();
      expect(left(), start, reason: 'nothing further right');
      await tester.tap(byId(_scrollLeft));
      await tester.pump();
      expect(left(), 0, reason: 'the left edge in view');
      await tester.tap(byId(_scrollRight));
      await tester.pump();
      expect(left(), start);
    });

    testWidgets(
      'the buttons are there exactly while the table does not fit, by its '
      'own width',
      (tester) async {
        await _open(tester, slug);
        final table = tester.getSize(find.byType(DataTable)).width;
        // The screen less the page's padding of 16 a side.
        for (final (screen, shown) in [
          (table + 32, false),
          (table + 31, true),
          (table + 33, false),
        ]) {
          await _open(tester, slug, size: Size(screen, 640));
          expect(
            _sideways(tester, slug).maxScrollExtent,
            closeTo(shown ? 1 : 0, 0.01),
            reason: 'the witness, at $screen',
          );
          for (final id in [_scrollLeft, _scrollRight]) {
            expect(byId(id), shown ? findsOneWidget : findsNothing);
          }
        }
      },
    );

    for (final id in [_scrollLeft, _scrollRight]) {
      testWidgets(
        'the window made wide while $id has focus: focus goes to Back; '
        'narrow again, Tab reaches the buttons and they work',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await tabTo(tester, _scrollRight);
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
          await tester.pump();
          expect(_sideways(tester, slug).pixels, greaterThan(0));
          await tabTo(tester, id);

          tester.view.physicalSize = _wide;
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          expect(byId(_scrollLeft), findsNothing);
          expect(byId(_scrollRight), findsNothing);
          expect(_sideways(tester, slug).pixels, 0, reason: 'all in view');
          expect(
            tester
                .getSemantics(find.byType(BackButton))
                .getSemanticsData()
                .flagsCollection
                .isFocused,
            Tristate.isTrue,
            reason: 'focus goes to Back, the one control left',
          );

          tester.view.physicalSize = _narrow;
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
          await tabTo(tester, _scrollRight);
          await tester.sendKeyEvent(LogicalKeyboardKey.enter);
          await tester.pump();
          final p = _sideways(tester, slug);
          expect(p.pixels, p.maxScrollExtent);
          handle.dispose();
        },
      );
    }

    testWidgets('text made larger while the example is open brings the '
        'buttons', (tester) async {
      await _open(tester, slug, size: const Size(560, 640));
      expect(_sideways(tester, slug).maxScrollExtent, 0);
      expect(byId(_scrollRight), findsNothing);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      await tester.pumpAndSettle();
      expect(_sideways(tester, slug).maxScrollExtent, greaterThan(0));
      expect(byId(_scrollRight), findsOneWidget);
    });

    for (final brightness in Brightness.values) {
      testWidgets(
        'a button with keyboard focus has a ring of the text colour, the '
        'other none (${brightness.name})',
        (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          BorderSide side(String id) {
            final shape = tester
                .widget<Material>(
                  find.descendant(
                    of: byId(id),
                    matching: find.byType(Material),
                  ),
                )
                .shape;
            return (shape! as OutlinedBorder).side;
          }

          final ring = BorderSide(
            color: Theme.of(tester.element(byId(_scrollLeft)))
                .colorScheme
                .onSurface,
            width: 2,
          );
          expect(side(_scrollLeft), BorderSide.none);
          expect(side(_scrollRight), BorderSide.none);
          for (final (on, off) in [
            (_scrollLeft, _scrollRight),
            (_scrollRight, _scrollLeft),
          ]) {
            await tabTo(tester, on);
            await tester.pumpAndSettle();
            expect(side(on), ring);
            expect(side(off), BorderSide.none);
          }
          handle.dispose();
        },
      );
    }

    /// Control and Arrow Right: the one key of the framework's that scrolls
    /// a sideways view on Android, whose shortcuts these tests run with.
    Future<void> controlRight(WidgetTester tester) async {
      await tester.sendKeyDownEvent(LogicalKeyboardKey.controlLeft);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.sendKeyUpEvent(LogicalKeyboardKey.controlLeft);
      await tester.pumpAndSettle();
    }

    testWidgets(
      'the control for the next test: Control and Arrow Right scroll a '
      'sideways view that has the focused button in it',
      (tester) async {
        final scroll = ScrollController();
        addTearDown(scroll.dispose);
        await tester.pumpWidget(
          MaterialApp(
            home: SingleChildScrollView(
              controller: scroll,
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  TextButton(
                    autofocus: true,
                    onPressed: () {},
                    child: const Text('In the view'),
                  ),
                  const SizedBox(width: 2000),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(scroll.offset, 0);
        await controlRight(tester);
        expect(scroll.offset, greaterThan(0));
      },
    );

    // What good-scrolling-table was before it had the buttons, and what
    // bad-scroll-row still is: Tab passes the row by, and no key moves it.
    // Enter and Space are not pressed: focus is on Back, which they press.
    testWidgets('bad-scroll-row: no key moves its row', (tester) async {
      await _open(tester, 'bad-scroll-row');
      final p = _sideways(tester, 'bad-scroll-row');
      expect(p.maxScrollExtent, greaterThan(0));
      for (var tabs = 0; tabs < 4; tabs++) {
        for (final key in [
          LogicalKeyboardKey.arrowRight,
          LogicalKeyboardKey.pageDown,
          LogicalKeyboardKey.end,
        ]) {
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(p.pixels, 0, reason: '${key.keyLabel} after $tabs Tabs');
        }
        await controlRight(tester);
        expect(p.pixels, 0, reason: 'Control and Arrow Right, $tabs Tabs');
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
      }
    });
  });

  group('1.4.12, the spacing as the web gives it', () {
    for (final size in [_narrow, _wide]) {
      testWidgets(
        'good-text-spacing at $size: laid out with the spacing, taller, nothing cut',
        (tester) async {
          await _open(tester, 'good-text-spacing', size: size);
          var p = _paragraph(tester, 'v06-good-text-spacing-paragraph');
          final plain = p.size.height;
          final s0 = _style(p);
          expect(
            [s0.letterSpacing, s0.wordSpacing],
            isNot([1.92, 2.56]),
            reason: 'the control',
          );
          final m = _measure(
            tester,
            'good-text-spacing',
            await _open(tester, 'good-text-spacing', size: size, spacing: true),
          );
          p = _paragraph(tester, 'v06-good-text-spacing-paragraph');
          final s = _style(p);
          expect(
            [s.height, s.letterSpacing, s.wordSpacing],
            [1.5, 1.92, 2.56],
            reason: 'the witness',
          );
          expect(p.size.height, greaterThan(plain), reason: 'it grew');
          expect(m.clean, isTrue, reason: '$m');
        },
      );
    }

    testWidgets(
      'bad-fixed-height: whole without the spacing, cut with it (wide: the test font)',
      (tester) async {
        var m = _measure(
          tester,
          'bad-fixed-height',
          await _open(tester, 'bad-fixed-height', size: _wide),
        );
        expect(m.clean, isTrue, reason: 'the control: no spacing: $m');
        var p = _paragraph(tester, 'v06-bad-fixed-height-paragraph');
        expect(p.size.height, lessThanOrEqualTo(fixedParagraphHeight));
        m = _measure(
          tester,
          'bad-fixed-height',
          await _open(tester, 'bad-fixed-height', size: _wide, spacing: true),
        );
        p = _paragraph(tester, 'v06-bad-fixed-height-paragraph');
        final s = _style(p);
        expect(
          [s.height, s.letterSpacing, s.wordSpacing],
          [1.5, 1.92, 2.56],
          reason: 'the witness',
        );
        expect(m.cut, [deliveryParagraph], reason: '$m');
        expect(p.size.height, fixedParagraphHeight);
      },
    );

    testWidgets(
      'paragraph spacing reaches MediaQuery and no Text applies it (FL-560)',
      (tester) async {
        // With the paragraph spacing at 32 and with none, the rest of the
        // spacing the same: MediaQuery has the value (the witness), and the
        // paragraph is laid out the same height, with nothing after it.
        final heights = <double>[];
        for (final paragraph in [null, 32.0]) {
          await _open(
            tester,
            'good-text-spacing',
            spacing: true,
            paragraphSpacing: paragraph,
          );
          final context = tester.element(_example(tester, 'good-text-spacing'));
          expect(
            MediaQuery.maybeParagraphSpacingOverrideOf(context),
            paragraph,
          );
          heights.add(
            tester.getSize(_example(tester, 'good-text-spacing')).height,
          );
          expect(
            tester.getSize(byId('v06-good-text-spacing-paragraph')).height,
            heights.last,
          );
        }
        expect(heights[1], heights[0], reason: 'no space after the paragraph');
      },
    );
  });
}

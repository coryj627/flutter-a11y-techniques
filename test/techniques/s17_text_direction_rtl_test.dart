import 'dart:math' as math;
import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/s17_text_direction_rtl/examples.dart';
import 'package:flutter_a11y_techniques/techniques/s17_text_direction_rtl/s17_text_direction_rtl.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for S17 Text direction and RTL layout
/// (docs/specs/S17-text-direction-rtl.md, section 6). These tests run as
/// Android, with the test font, whose letters are wider than a real font's,
/// so a row wraps sooner here than on a device; the orders that rest on the
/// parts' positions are asserted at each size measured.
final _open = exampleOpener(s17TextDirectionRtl);

const _good = ['good-locale', 'good-number'];
const _bad = [
  'bad-directionality-only',
  'bad-fixed-direction',
  'bad-number-mixed',
];
const _pagers = [
  'good-locale',
  'bad-directionality-only',
  'bad-fixed-direction',
];

const _previous = '$previousLabel | button';
const _next = '$nextLabel | button';
const _counts = ['Previous: 0', 'Next: 0'];

/// The order meant: the steps 1, 2, 3, "Previous", "Next", then the counts.
const _meant = [...steps, _previous, _next, ..._counts];

String _id(String slug, String name) => 's17-$slug-$name';

/// A phone held upright, CI's emulator (320 by 640), and the test window's
/// default (800 by 600).
const _sizes = [Size(412, 915), Size(320, 640), Size(800, 600)];

Future<void> _openAt(
  WidgetTester tester,
  String slug,
  Size size, {
  double textScale = 1,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await _open(tester, slug, textScale: textScale);
}

String _describe(SemanticsData n) =>
    [n.label, if (n.flagsCollection.isButton) 'button'].join(' | ');

/// Every node in traversal order, the order the framework gives the
/// platforms, a node merged into its parent left out.
List<SemanticsNode> _traversal(WidgetTester tester) {
  final all = <SemanticsNode>[];
  void visit(SemanticsNode node) {
    if (!node.isMergedIntoParent) all.add(node);
    for (final child in node.debugListChildrenInOrder(
      DebugSemanticsDumpOrder.traversalOrder,
    )) {
      visit(child);
    }
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return all;
}

/// The example's nodes with a label, in traversal order, from the first
/// node after the "Example" heading to the end of the screen: what a screen
/// reader moves through. Nodes with no label (containers) are left out.
List<String> _reading(WidgetTester tester) {
  final all = _traversal(tester);
  final start = all.indexWhere((n) => n.label == 'Example');
  expect(start, isNonNegative, reason: 'the Example heading');
  return [
    for (final n in all.sublist(start + 1).map((n) => n.getSemanticsData()))
      if (n.label.isNotEmpty) _describe(n),
  ];
}

/// The text direction a node's children are sorted in: its own, or that of
/// the nearest node above it that has one (read in the framework's source,
/// `SemanticsNode._childrenInTraversalOrder`).
TextDirection? _sortDirection(SemanticsNode node) {
  for (SemanticsNode? n = node; n != null; n = n.parent) {
    if (n.textDirection != null) return n.textDirection;
  }
  return null;
}

bool _focused(String id) =>
    dataById(id).flagsCollection.isFocused == Tristate.isTrue;

/// The name of the one node with keyboard focus.
String _stop(WidgetTester tester) {
  final focused = semanticsNodes(tester)
      .where((n) => n.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused, hasLength(1), reason: 'one node has keyboard focus');
  final n = focused.single;
  return n.tooltip.isNotEmpty ? n.tooltip : n.label;
}

Future<List<String>> _keyStops(
  WidgetTester tester,
  int count, {
  bool shift = false,
}) async {
  final stops = <String>[];
  for (var i = 0; i < count; i++) {
    if (shift) await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    if (shift) await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pump();
    stops.add(_stop(tester));
  }
  return stops;
}

int _count(WidgetTester tester, String slug, String name) {
  final text = tester.widget<Text>(
    find.descendant(
      of: find.byKey(ValueKey<String>(_id(slug, name))),
      matching: find.byType(Text),
    ),
  );
  return int.parse(text.data!.split(': ').last);
}

Map<String, int> _presses(WidgetTester tester, String slug) => {
  'previous': _count(tester, slug, 'previous-count'),
  'next': _count(tester, slug, 'next-count'),
};

double _contrast(Color a, Color b) {
  final la = a.computeLuminance(), lb = b.computeLuminance();
  return (math.max(la, lb) + 0.05) / (math.min(la, lb) + 0.05);
}

/// Every paragraph of text that the example's own widget draws.
List<RenderParagraph> _exampleParagraphs(
  WidgetTester tester,
  TechniqueExample example,
) {
  final widget = example.builder(tester.element(find.byType(ExampleScreen)));
  expect(find.byType(widget.runtimeType), findsOneWidget);
  return tester
      .renderObjectList<RenderParagraph>(
        find.descendant(
          of: find.byType(widget.runtimeType),
          matching: find.byType(RichText),
        ),
      )
      .toList();
}

/// Where each of [parts] of the paragraph whose text is [text] is drawn:
/// the left edge of the first box of each part, from the text layout
/// (`getBoxesForSelection`). A part is found by its first place in the text.
Map<String, double> _drawnAt(
  WidgetTester tester,
  String text,
  List<String> parts,
) {
  final p = tester
      .renderObjectList<RenderParagraph>(find.byType(RichText))
      .singleWhere((p) => p.text.toPlainText() == text);
  return {
    for (final part in parts)
      part: () {
        final start = text.indexOf(part);
        expect(start, isNonNegative, reason: '"$part" in "$text"');
        final boxes = p.getBoxesForSelection(
          TextSelection(baseOffset: start, extentOffset: start + part.length),
        );
        expect(boxes, hasLength(1), reason: '"$part" is drawn in one run');
        return boxes.single.left;
      }(),
  };
}

/// The left edge of the text [text] on the screen.
double _left(WidgetTester tester, String text) =>
    tester.getRect(find.text(text)).left;

void main() {
  test('the technique has the examples named in the spec', () {
    expect(s17TextDirectionRtl.examples.map((e) => e.slug), [
      ..._good,
      ..._bad,
    ]);
    expect(_good, [
      for (final e in s17TextDirectionRtl.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      s17TextDirectionRtl.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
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
    }

    for (final brightness in Brightness.values) {
      for (final button in ['previous', 'next']) {
        testWidgets('good-locale: with keyboard focus on $button the text '
            'still meets the contrast guideline (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, 'good-locale', brightness: brightness);
          await tabTo(tester, _id('good-locale', button));
          await tester.pumpAndSettle();
          expect(_focused(_id('good-locale', button)), isTrue);
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('good-locale: each button draws a 2 pixel outline in the '
          'text colour, 3:1 or more on the page, only while it has focus '
          '(${brightness.name})', (tester) async {
        await _open(tester, 'good-locale', brightness: brightness);
        final colors = Theme.of(
          tester.element(byId(_id('good-locale', 'previous'))),
        ).colorScheme;
        for (final button in ['previous', 'next']) {
          final style = tester
              .widget<TextButton>(
                find.descendant(
                  of: byId(_id('good-locale', button)),
                  matching: find.byType(TextButton),
                ),
              )
              .style!;
          final side = style.side!.resolve({WidgetState.focused})!;
          expect(side.color, colors.onSurface, reason: button);
          expect(side.width, 2, reason: button);
          expect(
            _contrast(side.color, colors.surface),
            greaterThanOrEqualTo(3),
            reason: '$button against the page',
          );
          expect(style.side!.resolve({}), isNull, reason: '$button unfocused');
          expect(
            style.side!.resolve({WidgetState.hovered}),
            isNull,
            reason: '$button hovered',
          );
        }
      });
    }

    for (final size in _sizes) {
      for (final scale in [1.0, 2.0]) {
        testWidgets('good-locale: mirrored, and read in the order meant, '
            'right to left, at ${size.width.toInt()} by '
            '${size.height.toInt()} and ${(scale * 100).toInt()}% text', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _openAt(tester, 'good-locale', size, textScale: scale);
          expect(_reading(tester), [arabicNote, ..._meant]);
          // Mirrored: step 1 on the right, then 2, then 3; "Previous" on the
          // right of "Next".
          expect(_left(tester, steps[0]), greaterThan(_left(tester, steps[1])));
          expect(_left(tester, steps[1]), greaterThan(_left(tester, steps[2])));
          expect(
            _left(tester, previousLabel),
            greaterThan(_left(tester, nextLabel)),
          );
          handle.dispose();
        });
      }
    }

    testWidgets('good-locale: the steps are sorted right to left, in the '
        'locale\'s direction, and every step is text in that direction', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-locale');
      for (final step in steps) {
        final node = tester.getSemantics(find.text(step));
        expect(node.textDirection, TextDirection.rtl, reason: step);
        expect(_sortDirection(node.parent!), TextDirection.rtl, reason: step);
      }
      handle.dispose();
    });

    testWidgets('good-locale: Tab reaches "Previous", then "Next", the '
        'reading order, then goes round to Back; Shift+Tab goes back the '
        'same way', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-locale');
      expect(await _keyStops(tester, 4), [
        'Back',
        previousLabel,
        nextLabel,
        'Back',
      ]);
      expect(await _keyStops(tester, 3, shift: true), [
        nextLabel,
        previousLabel,
        'Back',
      ]);
      handle.dispose();
    });

    testWidgets('good-number: the sentence and the number are two nodes, '
        'the number\'s text left to right, and it is drawn "+1 555 0100", '
        'left of the sentence', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-number');
      expect(_reading(tester), [arabicNote, helpText, phoneNumber]);
      final number = tester.getSemantics(find.text(phoneNumber));
      expect(number.textDirection, TextDirection.ltr);
      expect(
        tester.getSemantics(find.text(helpText)).textDirection,
        TextDirection.rtl,
      );
      final at = _drawnAt(tester, phoneNumber, ['+1', '555', '0100']);
      expect(at['+1'], lessThan(at['555']!));
      expect(at['555'], lessThan(at['0100']!));
      expect(
        tester.getRect(find.text(phoneNumber)).right,
        lessThanOrEqualTo(tester.getRect(find.text(helpText)).left),
        reason: 'the number comes after the sentence, read right to left',
      );
      handle.dispose();
    });
  });

  // The buttons of the three pager examples work the same way: the defects
  // are in the order, not in the buttons.
  for (final slug in _pagers) {
    for (final (button, other) in [
      ('previous', 'next'),
      ('next', 'previous'),
    ]) {
      testWidgets('$slug: a tap and the tap action on $button each add one '
          'to its own count, and to no other', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(_presses(tester, slug), {'previous': 0, 'next': 0});
        await tester.tap(byId(_id(slug, button)));
        await tester.pumpAndSettle();
        expect(_presses(tester, slug), {button: 1, other: 0}, reason: 'tap');
        tester.semantics.tap(nodeById(_id(slug, button)));
        await tester.pumpAndSettle();
        expect(_presses(tester, slug), {
          button: 2,
          other: 0,
        }, reason: 'tap action');
        handle.dispose();
      });

      for (final (key, name) in [
        (LogicalKeyboardKey.enter, 'Enter'),
        (LogicalKeyboardKey.space, 'Space'),
      ]) {
        testWidgets('$slug: Tab reaches $button and $name adds one to its '
            'own count, and to no other', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          await tabTo(tester, _id(slug, button));
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(_presses(tester, slug), {button: 1, other: 0});
          handle.dispose();
        });
      }
    }
  }

  // Every example, good and bad: at 200% text on a 320 by 640 screen no
  // layout overflows, and no text in the example is cut short, by a line
  // limit or by a box too small for its lines.
  for (final example in s17TextDirectionRtl.examples) {
    final slug = example.slug;
    testWidgets('$slug: at 200% text on a phone nothing overflows and no '
        'text is cut short', (tester) async {
      await _openAt(tester, slug, const Size(320, 640), textScale: 2);
      expect(tester.takeException(), isNull);
      final paragraphs = _exampleParagraphs(tester, example);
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
        final box = p.localToGlobal(Offset.zero) & p.size;
        expect(box.right, lessThanOrEqualTo(320.5), reason: '"$text" right');
        expect(box.left, greaterThanOrEqualTo(-0.5), reason: '"$text" left');
        painter.dispose();
      }
    });
  }

  group('bad examples have their defect', () {
    for (final size in _sizes) {
      for (final scale in [1.0, 2.0]) {
        final at =
            '${size.width.toInt()} by ${size.height.toInt()} and '
            '${(scale * 100).toInt()}% text';
        testWidgets('bad-directionality-only: mirrored, but read from the '
            'left: the steps 3, 2, 1, and "Next" before "Previous", at $at', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _openAt(
            tester,
            'bad-directionality-only',
            size,
            textScale: scale,
          );
          expect(
            _left(tester, previousLabel),
            greaterThan(_left(tester, nextLabel)),
            reason: 'mirrored: "Previous" on the right',
          );
          final read = _reading(tester);
          expect(read, [...steps.reversed, _next, _previous, ..._counts]);
          expect(read, isNot(_meant));
          expect(read.toSet(), _meant.toSet(), reason: 'every part is read');
          expect(
            read.indexOf(_next),
            lessThan(read.indexOf(_previous)),
            reason: '"Next" is read before "Previous"',
          );
          expect(
            read.indexOf(steps[2]),
            lessThan(read.indexOf(steps[0])),
            reason: 'step 3 is read before step 1',
          );
          handle.dispose();
        });

        testWidgets('bad-fixed-direction: step 1 drawn on the left and read '
            'last, after 3 and 2; the buttons still right to left, at $at', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _openAt(tester, 'bad-fixed-direction', size, textScale: scale);
          expect(_left(tester, steps[0]), lessThan(_left(tester, steps[1])));
          expect(_left(tester, steps[1]), lessThan(_left(tester, steps[2])));
          expect(
            _left(tester, previousLabel),
            greaterThan(_left(tester, nextLabel)),
          );
          final all = _reading(tester);
          expect(all.first, arabicNote);
          final read = all.sublist(1);
          expect(read, [...steps.reversed, _previous, _next, ..._counts]);
          expect(read, isNot(_meant));
          expect(read.toSet(), _meant.toSet(), reason: 'every part is read');
          expect(
            read.indexOf(steps[0]),
            greaterThan(read.indexOf(steps[1])),
            reason: 'step 1 is read after step 2',
          );
          expect(read.sublist(3), [_previous, _next, ..._counts]);
          handle.dispose();
        });
      }
    }

    testWidgets('bad-directionality-only: the steps are text right to left, '
        'but sorted left to right: the nearest direction above them is the '
        'app locale\'s (FL-370)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-directionality-only');
      for (final step in steps) {
        final node = tester.getSemantics(find.text(step));
        expect(node.textDirection, TextDirection.rtl, reason: step);
        expect(_sortDirection(node.parent!), TextDirection.ltr, reason: step);
      }
      handle.dispose();
    });

    testWidgets('bad-directionality-only: Tab goes right to left, "Previous" '
        'then "Next", the other way round from the reading order (FL-370)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-directionality-only');
      final read = [
        for (final part in _reading(tester))
          if (part.endsWith(' | button')) part.split(' | ').first,
      ];
      expect(read, [nextLabel, previousLabel]);
      expect(await _keyStops(tester, 4), [
        'Back',
        previousLabel,
        nextLabel,
        'Back',
      ]);
      handle.dispose();
    });

    testWidgets('bad-number-mixed: one node with the text in its logical '
        'order, and the number drawn with its groups right to left, '
        '"0100 555 1+"', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-number-mixed');
      const text = '$helpText $phoneNumber';
      expect(_reading(tester), [arabicNote, text]);
      final at = _drawnAt(tester, text, ['555', '0100']);
      expect(
        at['0100'],
        lessThan(at['555']!),
        reason: 'the last group is drawn first, on the left',
      );
      handle.dispose();
    });
  });

  // The framework alone, outside the app's screens: what each way of setting
  // the direction does to the order the framework gives the platforms and to
  // Tab (the probe, docs/evidence/probes/s17/README.md).
  group('the SDK alone', () {
    Future<List<String>> order(
      WidgetTester tester,
      Widget child, {
      Locale? appLocale,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          locale: appLocale,
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          supportedLocales: const [Locale('en'), Locale('ar')],
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(16),
              child: Builder(builder: (context) => child),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      return [
        for (final n in _traversal(tester))
          if (steps.contains(n.label)) n.label,
      ];
    }

    Widget row({TextDirection? fixed}) => Row(
      textDirection: fixed,
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [for (final s in steps) Text(s)],
    );

    Widget stacked(Widget Function(double x, Widget child) place) => SizedBox(
      height: 40,
      child: Stack(
        children: [
          for (var i = 0; i < 3; i++) place(i * 200.0, Text(steps[i])),
        ],
      ),
    );

    testWidgets('an app whose own locale is Arabic reads a row right to left', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      expect(await order(tester, row(), appLocale: const Locale('ar')), steps);
      handle.dispose();
    });

    testWidgets('Localizations.override to Arabic reads a row right to left', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      expect(
        await order(
          tester,
          Builder(
            builder: (context) => Localizations.override(
              context: context,
              locale: const Locale('ar'),
              delegates: GlobalMaterialLocalizations.delegates,
              child: row(),
            ),
          ),
        ),
        steps,
      );
      handle.dispose();
    });

    testWidgets('Directionality(rtl) alone mirrors a row but reads it left to '
        'right (FL-370)', (tester) async {
      final handle = tester.ensureSemantics();
      expect(
        await order(
          tester,
          Directionality(textDirection: TextDirection.rtl, child: row()),
        ),
        steps.reversed.toList(),
      );
      handle.dispose();
    });

    testWidgets('Directionality(rtl) with Semantics(textDirection: rtl) round '
        'it reads right to left: the direction the order is sorted in is a '
        'node\'s own or its nearest ancestor\'s (FL-370)', (tester) async {
      final handle = tester.ensureSemantics();
      expect(
        await order(
          tester,
          Directionality(
            textDirection: TextDirection.rtl,
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              textDirection: TextDirection.rtl,
              child: row(),
            ),
          ),
        ),
        steps,
      );
      handle.dispose();
    });

    testWidgets('in an Arabic app, Positioned(left:) puts step 1 on the left '
        'and it is read last; PositionedDirectional(start:) on the right, '
        'read first', (tester) async {
      final handle = tester.ensureSemantics();
      tester.view.physicalSize = const Size(800, 600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      expect(
        await order(
          tester,
          stacked((x, c) => Positioned(left: x, top: 0, child: c)),
          appLocale: const Locale('ar'),
        ),
        steps.reversed.toList(),
      );
      expect(
        await order(
          tester,
          stacked((x, c) => PositionedDirectional(start: x, top: 0, child: c)),
          appLocale: const Locale('ar'),
        ),
        steps,
      );
      handle.dispose();
    });

    testWidgets('a row fixed left to right in an Arabic app is read right to '
        'left, 3, 2, 1', (tester) async {
      final handle = tester.ensureSemantics();
      expect(
        await order(
          tester,
          row(fixed: TextDirection.ltr),
          appLocale: const Locale('ar'),
        ),
        steps.reversed.toList(),
      );
      handle.dispose();
    });

    testWidgets('two Texts merged into one node join their labels with '
        'Unicode embedding marks where their directions differ', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          supportedLocales: const [Locale('en'), Locale('ar')],
          home: const Scaffold(
            body: MergeSemantics(
              child: Wrap(
                children: [
                  Text(helpText),
                  Text(phoneNumber, textDirection: TextDirection.ltr),
                ],
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        tester.getSemantics(find.byType(MergeSemantics)).label,
        '$helpText\n\u202A$phoneNumber\u202C',
      );
      handle.dispose();
    });
  });
}

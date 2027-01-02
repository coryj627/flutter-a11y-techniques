import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/s19_inline_text_semantics/s19_inline_text_semantics.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for S19 Inline text semantics
/// (docs/specs/S19-inline-text-semantics.md, section 6): what each example
/// shows, and the one string its text is in the semantics tree.
final _open = exampleOpener(s19InlineTextSemantics);

/// Each Flutter example: what the screen shows, a line for each `Text`, and
/// what the semantics tree has.
const _examples = {
  'good-words': (shown: [r'Was $20, now $15'], read: [r'Was $20, now $15']),
  'good-label': (shown: [r'$20 $15'], read: [r'Was $20, now $15']),
  'good-span-label': (
    shown: ['The sample held 10\u2076 cells.'],
    read: ['The sample held 10 to the power of 6 cells.'],
  ),
  'good-allergens': (
    shown: [
      'Ingredients: wheat flour, sugar, milk, salt.',
      'Allergens: wheat and milk.',
    ],
    read: [
      'Ingredients: wheat flour, sugar, milk, salt.',
      'Allergens: wheat and milk.',
    ],
  ),
  'bad-line-through': (shown: [r'$20 $15'], read: [r'$20 $15']),
  'bad-bold': (
    shown: [
      'Ingredients: wheat flour, sugar, milk, salt.',
      'Allergens are in bold.',
    ],
    read: [
      'Ingredients: wheat flour, sugar, milk, salt.',
      'Allergens are in bold.',
    ],
  ),
  'bad-raised': (
    shown: ['The sample held 10\uFFFC cells.', '6'],
    read: ['The sample held 10\n6\n cells.'],
  ),
};

/// Every node with a name below the "Example" heading, in traversal order:
/// its label, and after it anything more that the node says of its text.
List<String> _tree(WidgetTester tester) {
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
      if (n.label.isNotEmpty && n.label != 'Back')
        [
          n.label,
          for (final text in [n.value, n.hint, n.tooltip])
            if (text.isNotEmpty) text,
          if (n.role != SemanticsRole.none) '${n.role}',
          ...n.attributedLabel.attributes,
        ].join(' | '),
  ];
}

/// The paragraphs that the example's own widget draws.
List<RenderParagraph> _paragraphs(WidgetTester tester, String slug) {
  final widget = s19InlineTextSemantics
      .example(slug)!
      .builder(tester.element(find.byType(ExampleScreen)));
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

/// The parts of [paragraphs] that a style sets apart: the text of each span
/// with a line through it, and of each in bold.
({List<String> struck, List<String> strong}) _styled(
  List<RenderParagraph> paragraphs,
) {
  final struck = <String>[], strong = <String>[];
  for (final p in paragraphs) {
    p.text.visitChildren((span) {
      if (span is TextSpan && span.text != null) {
        if (span.style?.decoration == TextDecoration.lineThrough) {
          struck.add(span.text!);
        }
        if (span.style?.fontWeight == FontWeight.bold) strong.add(span.text!);
      }
      return true;
    });
  }
  return (struck: struck, strong: strong);
}

void main() {
  test('the technique has the examples named in the spec, and is a '
      'limitation on every platform', () {
    expect(s19InlineTextSemantics.examples.map((e) => e.slug), [
      ..._examples.keys,
    ]);
    expect(
      s19InlineTextSemantics.examples.where((e) => e.isCustomSolution),
      isEmpty,
    );
    for (final p in AppPlatform.values) {
      expect(
        s19InlineTextSemantics.statusFor(p).applicability,
        Applicability.limitation,
      );
    }
  });

  for (final MapEntry(key: slug, value: (:shown, :read)) in _examples.entries) {
    testWidgets('$slug: what is shown, and what is read', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect([
        for (final p in _paragraphs(tester, slug))
          p.text.toPlainText(includeSemanticsLabels: false),
      ], shown);
      // Equal and not "contains": nothing else, a style's meaning included,
      // is on a node of a bad example. It is written to fail if Flutter adds
      // it.
      expect(_tree(tester), read);
      handle.dispose();
    });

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

    testWidgets('$slug: at 200% text on a phone nothing overflows and no '
        'text is cut short', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug, textScale: 2);
      expect(tester.takeException(), isNull);
      for (final p in _paragraphs(tester, slug)) {
        expect(p.didExceedMaxLines, isFalse);
        expect(p.textScaler.scale(10), 20);
        expect(
          p.size.height,
          greaterThanOrEqualTo(p.getMaxIntrinsicHeight(p.size.width) - 0.5),
          reason: '"${p.text.toPlainText()}" is cut short in its box',
        );
        expect(
          p.localToGlobal(Offset(p.size.width, 0)).dx,
          lessThanOrEqualTo(320.5),
        );
      }
    });
  }

  // The good and the bad example of a pair have the same styles, so that
  // the words are all that differs.
  for (final (slugs, struck, strong) in [
    (['good-words', 'good-label', 'bad-line-through'], [r'$20'], [r'$15']),
    (['good-allergens', 'bad-bold'], <String>[], ['wheat', 'milk']),
  ]) {
    for (final slug in slugs) {
      testWidgets('$slug: struck through $struck, bold $strong', (
        tester,
      ) async {
        await _open(tester, slug);
        final styled = _styled(_paragraphs(tester, slug));
        expect(styled.struck, struck);
        expect(styled.strong, strong);
      });
    }
  }

  testWidgets('bad-raised: the 6 is smaller than the text round it, and '
      'higher', (tester) async {
    await _open(tester, 'bad-raised');
    final [line, six] = _paragraphs(tester, 'bad-raised');
    // The "1" of the 10, which has the line's own size and baseline.
    final one = line
        .getBoxesForSelection(
          TextSelection(
            baseOffset: 'The sample held '.length,
            extentOffset: 'The sample held 1'.length,
          ),
        )
        .single
        .toRect()
        .shift(line.localToGlobal(Offset.zero));
    final raised = six.localToGlobal(Offset.zero) & six.size;
    expect(raised.height, lessThan(one.height));
    expect(raised.bottom, lessThan(one.bottom - 3));
  });
}

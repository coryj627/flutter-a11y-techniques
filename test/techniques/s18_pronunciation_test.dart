import 'dart:io';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/s18_pronunciation/s18_pronunciation.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for S18 Pronunciation (docs/specs/S18-pronunciation.md, section 6).
/// What is read is the mark on a node's label, a `SpellOutStringAttribute`
/// with its range, and the words. How anything sounds is not seen here: the
/// spec's section 7 says what was measured of it.
final _open = exampleOpener(s18Pronunciation);

const _good = ['good-spelled-code', 'good-card-tile', 'good-pronunciation'];
const _bad = ['bad-unmarked', 'bad-respelled', 'bad-ambiguous'];

/// An attribute as "spell-out[13-17]" or "fr[0-3]".
String _mark(StringAttribute a) {
  final range = '[${a.range.start}-${a.range.end}]';
  return switch (a) {
    SpellOutStringAttribute() => 'spell-out$range',
    LocaleStringAttribute() => '${a.locale.toLanguageTag()}$range',
    _ => '$a',
  };
}

/// A text with its marks: `"Your code is 2525." spell-out[13-17]`.
String _line(AttributedString s) =>
    ['"${s.string}"', ...s.attributes.map(_mark)].join(' ');

/// Every node with words, in traversal order, that is not merged into its
/// parent.
List<SemanticsData> _nodes(WidgetTester tester) {
  final out = <SemanticsData>[];
  void visit(SemanticsNode node) {
    if (node.isMergedIntoParent) return;
    final d = node.getSemanticsData();
    if ('${d.label}${d.value}${d.hint}${d.tooltip}'.isNotEmpty) out.add(d);
    for (final child in node.debugListChildrenInOrder(
      DebugSemanticsDumpOrder.traversalOrder,
    )) {
      visit(child);
    }
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return out;
}

/// The example's nodes, those after the "Example" heading, a line each.
List<String> _tree(WidgetTester tester) {
  final nodes = _nodes(tester);
  final start = nodes.indexWhere((n) => n.label == 'Example');
  expect(start, isNonNegative, reason: 'the Example heading');
  return [
    for (final n in nodes.skip(start + 1).takeWhile((n) => n.label != 'Back'))
      [
        _line(n.attributedLabel),
        if (n.flagsCollection.isButton) 'button',
        if (n.hasAction(SemanticsAction.tap)) 'tap',
      ].join(' '),
  ];
}

/// The words the example [slug] draws.
List<String> _drawn(WidgetTester tester, String slug) {
  final example = s18Pronunciation.examples.firstWhere((e) => e.slug == slug);
  final widget = example.builder(tester.element(find.byType(ExampleScreen)));
  return [
    for (final p in tester.renderObjectList<RenderParagraph>(
      find.descendant(
        of: find.byType(widget.runtimeType),
        matching: find.byType(RichText),
      ),
    ))
      p.text.toPlainText(includeSemanticsLabels: false),
  ];
}

/// Pumps [child] alone in a Material app.
Future<void> _pump(WidgetTester tester, Widget child, {bool m3 = true}) =>
    tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: m3),
        home: Scaffold(body: Center(child: child)),
      ),
    );

const _code = TextSpan(
  text: 'Your code is ',
  children: [
    TextSpan(text: '2525', spellOut: true),
    TextSpan(text: '.'),
  ],
);

void main() {
  test('the technique has the examples named in the spec', () {
    expect(s18Pronunciation.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in s18Pronunciation.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      s18Pronunciation.examples.where((e) => e.isCustomSolution),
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

    testWidgets('good-spelled-code: the code is marked, and the sentence is '
        'as it is drawn', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-spelled-code');
      expect(_tree(tester), ['"Your code is 2525." spell-out[13-17]']);
      expect(_drawn(tester, 'good-spelled-code'), ['Your code is 2525.']);
      handle.dispose();
    });

    testWidgets('good-card-tile: one text, no button, the digits marked at '
        'their place in the merged label', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-card-tile');
      expect(_tree(tester), [
        '"Payment card\nEnding in 2525" spell-out[23-27]',
      ]);
      handle.dispose();
    });

    testWidgets('good-pronunciation: the pronunciation is in the words drawn '
        'and in the words read', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-pronunciation');
      const text = 'Bass (pronounced “base”) workshop';
      expect(_tree(tester), ['"$text"']);
      expect(_drawn(tester, 'good-pronunciation'), [text]);
      handle.dispose();
    });
  });

  group('bad examples have their defect', () {
    testWidgets('bad-unmarked: the good example\'s words, and no mark', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-unmarked');
      expect(_tree(tester), ['"Your code is 2525."']);
      handle.dispose();
    });

    testWidgets('bad-respelled: the label is not the words drawn', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-respelled');
      expect(_tree(tester), ['"The file is in Jason format."']);
      expect(_drawn(tester, 'bad-respelled'), ['The file is in JSON format.']);
      handle.dispose();
    });

    testWidgets('bad-ambiguous: the word, and no pronunciation', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-ambiguous');
      expect(_tree(tester), ['"Bass workshop"']);
      expect(_drawn(tester, 'bad-ambiguous'), ['Bass workshop']);
      handle.dispose();
    });
  });

  // Every example: at 200% text on a 320 by 640 screen nothing overflows,
  // and no text is cut short or runs past the screen.
  for (final example in s18Pronunciation.examples) {
    testWidgets('${example.slug}: whole at 200% text on a phone', (
      tester,
    ) async {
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
        expect(p.didExceedMaxLines, isFalse, reason: text);
        final whole = TextPainter(
          text: p.text,
          textDirection: p.textDirection,
          textScaler: p.textScaler,
        )..layout(maxWidth: p.size.width);
        expect(
          p.size.height,
          greaterThanOrEqualTo(whole.height - 0.5),
          reason: text,
        );
        whole.dispose();
        final left = p.localToGlobal(Offset.zero).dx;
        expect(left, greaterThanOrEqualTo(0), reason: text);
        expect(left + p.size.width, lessThanOrEqualTo(320.5), reason: text);
      }
    });
  }

  // The Flutter SDK alone: what the limitation entries and the doc say of
  // where the mark is kept.
  group('where the mark is kept', () {
    for (final m3 in [true, false]) {
      testWidgets('a ListTile with onTap, a FilledButton and MergeSemantics '
          'keep it (useMaterial3: $m3)', (tester) async {
        final handle = tester.ensureSemantics();
        await _pump(
          tester,
          Column(
            children: [
              ListTile(
                title: const Text('Code'),
                subtitle: const Text.rich(_code),
                onTap: () {},
              ),
              FilledButton(onPressed: () {}, child: const Text.rich(_code)),
              const MergeSemantics(
                child: Row(children: [Text('Code'), Text.rich(_code)]),
              ),
            ],
          ),
          m3: m3,
        );
        expect(_nodes(tester).map((n) => _line(n.attributedLabel)), [
          '"Code\nYour code is 2525." spell-out[18-22]',
          '"Your code is 2525." spell-out[13-17]',
          '"Code\nYour code is 2525." spell-out[18-22]',
        ]);
        handle.dispose();
      });
    }

    testWidgets('an attributed label, value and hint keep it', (tester) async {
      final handle = tester.ensureSemantics();
      AttributedString marked(String s) => AttributedString(
        s,
        attributes: [
          SpellOutStringAttribute(range: TextRange(start: 0, end: s.length)),
        ],
      );
      await _pump(
        tester,
        Semantics(
          container: true,
          attributedLabel: marked('AB'),
          attributedValue: marked('123'),
          attributedHint: marked('WXYZ'),
          child: const SizedBox(width: 50, height: 50),
        ),
      );
      final n = _nodes(tester).single;
      expect(_line(n.attributedLabel), '"AB" spell-out[0-2]');
      expect(_line(n.attributedValue), '"123" spell-out[0-3]');
      expect(_line(n.attributedHint), '"WXYZ" spell-out[0-4]');
      handle.dispose();
    });

    testWidgets('two parts side by side, an accented letter, an emoji, '
        'Hebrew and an empty part', (tester) async {
      final handle = tester.ensureSemantics();
      Widget text(String before, List<String> parts) => Text.rich(
        TextSpan(
          text: before,
          children: [for (final p in parts) TextSpan(text: p, spellOut: true)],
        ),
      );
      await _pump(
        tester,
        Column(
          children: [
            text('', ['AB', 'CD']),
            text('', ['É😀ß']),
            text('הקוד הוא ', ['2525']),
            text('None: ', ['']),
          ],
        ),
      );
      expect(_nodes(tester).map((n) => _line(n.attributedLabel)), [
        '"ABCD" spell-out[0-2] spell-out[2-4]',
        '"É😀ß" spell-out[0-4]',
        '"הקוד הוא 2525" spell-out[9-13]',
        '"None: "',
      ]);
      handle.dispose();
    });
  });

  group('limitations, written to fail when Flutter changes', () {
    test('FL-970: dart:ui has two string attributes, spell-out and locale', () {
      // Read in the SDK's own source: the engines know these and no others.
      final ui = Directory(
        '${Platform.environment['FLUTTER_ROOT']}/bin/cache/pkg/sky_engine/lib/ui',
      );
      final found = {
        for (final f in ui.listSync(recursive: true).whereType<File>())
          for (final m in RegExp(
            r'class (\w+)\s+(?:extends|implements)\s+StringAttribute\b',
          ).allMatches(f.readAsStringSync()))
            m[1],
      };
      expect(found, {'SpellOutStringAttribute', 'LocaleStringAttribute'});
    });

    testWidgets('FL-971: a part that is spelled out and in a language has '
        'both marks over one range, the language last', (tester) async {
      // The iOS engine puts each in turn on the range with a call that
      // replaces the one before (source read); this is what it is given.
      final handle = tester.ensureSemantics();
      await _pump(
        tester,
        const Text.rich(
          TextSpan(text: 'TGV', spellOut: true, locale: Locale('fr')),
        ),
      );
      expect(
        _line(_nodes(tester).single.attributedLabel),
        ('"TGV" spell-out[0-3] fr[0-3]'),
      );
      handle.dispose();
    });

    testWidgets('FL-972: Text.rich(semanticsLabel:) loses the mark, and '
        'TextSpan(semanticsLabel:) keeps it', (tester) async {
      final handle = tester.ensureSemantics();
      await _pump(
        tester,
        const Column(
          children: [
            Text.rich(_code, semanticsLabel: 'Your code is 2525.'),
            Text.rich(
              TextSpan(
                text: 'Seat ',
                children: [
                  TextSpan(
                    text: '12C',
                    semanticsLabel: 'row 12C',
                    spellOut: true,
                  ),
                ],
              ),
            ),
          ],
        ),
      );
      expect(_nodes(tester).map((n) => _line(n.attributedLabel)), [
        '"Your code is 2525."',
        '"Seat row 12C" spell-out[5-12]',
      ]);
      handle.dispose();
    });

    testWidgets('FL-972: a Tooltip\'s richMessage is plain words on its child '
        'and in the event of its opening, and marked in the opened tooltip', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      final sent = <Object?>[];
      tester.binding.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(
            SystemChannels.accessibility,
            (message) async => sent.add(message),
          );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger
            .setMockDecodedMessageHandler<Object?>(
              SystemChannels.accessibility,
              null,
            ),
      );
      await _pump(
        tester,
        const Tooltip(richMessage: _code, child: Text('Ticket')),
      );
      final n = _nodes(tester).single;
      expect(n.label, 'Ticket');
      expect(n.attributedLabel.attributes, isEmpty);
      // SemanticsData.tooltip is a String: there is no attributed tooltip.
      expect(n.tooltip, 'Your code is 2525.');

      final press = await tester.startGesture(
        tester.getCenter(find.text('Ticket')),
      );
      await tester.pump(kLongPressTimeout);
      await tester.pumpAndSettle();
      expect(
        [for (final n in _nodes(tester)) _line(n.attributedLabel)],
        unorderedEquals(['"Ticket"', '"Your code is 2525." spell-out[13-17]']),
      );
      final opened = sent
          .cast<Map<Object?, Object?>>()
          .where((m) => m['type'] == 'tooltip')
          .single;
      expect(opened['data'], {'message': 'Your code is 2525.'});

      await press.up();
      await tester.pump(const Duration(milliseconds: 1500));
      await tester.pumpAndSettle();
      expect(_nodes(tester).map((n) => n.label), ['Ticket']);
      handle.dispose();
    });

    testWidgets('FL-972: an announcement is plain words, and a live region '
        'keeps the mark', (tester) async {
      final handle = tester.ensureSemantics();
      final sent = <Object?>[];
      tester.binding.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(
            SystemChannels.accessibility,
            (message) async => sent.add(message),
          );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger
            .setMockDecodedMessageHandler<Object?>(
              SystemChannels.accessibility,
              null,
            ),
      );
      await _pump(
        tester,
        Semantics(liveRegion: true, child: const Text.rich(_code)),
      );
      final live = _nodes(tester).single;
      expect(live.flagsCollection.isLiveRegion, isTrue);
      expect(
        _line(live.attributedLabel),
        '"Your code is 2525." spell-out[13-17]',
      );
      sent.clear();
      await SemanticsService.sendAnnouncement(
        tester.view,
        _code.toPlainText(),
        TextDirection.ltr,
      );
      final data = ((sent.single! as Map)['data'] as Map)
          .cast<String, Object?>();
      expect(data['message'], 'Your code is 2525.');
      expect(
        data.keys.toSet().difference({
          'viewId',
          'message',
          'textDirection',
          'assertiveness',
        }),
        isEmpty,
        reason: 'nothing else is sent, so no mark',
      );
      handle.dispose();
    });
  });
}

import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/techniques/v05_text_scaling/v05_text_scaling.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V05 Text scaling (docs/specs/V05-text-scaling.md, section 6).
///
/// The text scale is the platform's, as the engine reports it
/// (`textScaleFactorTestValue`, a linear scale here), which every `Text`
/// reads through `MediaQuery.textScalerOf`. What each text is drawn at is
/// read from the render tree (each `RenderParagraph`'s own text scaler,
/// its line limit, the height its text needs at its width, and any scaling
/// transform above it) and from the pixels (the app's layer tree captured
/// at a device pixel ratio of 1). The widget tests' font draws each letter
/// as a filled square of the font's size, side by side, so a word's ink is
/// as wide as its letters times the font's size (`_Ink`).
///
/// The witness that a scale reached the screen is the screen's own
/// description line, "Good example for Text scaling. Material.", outside
/// the example: its first word's ink is measured at 100% and at the scale,
/// and must be the scale's multiple (`_witness`). Its negative control: the
/// same check fails for a scale that was not set ("the witness fails for a
/// scale that was not set").
final _open = exampleOpener(v05TextScaling);

const _good = ['good-material', 'good-cupertino', 'good-rich'];

/// The screen of the defect and pixel tests. The widget tests' font draws
/// each letter as a square, about twice as wide as a real font's: the
/// detail line, one line at 100% on a phone, wraps at 100% at 320 wide. At
/// 800 wide it is one line at 100% and two at 200%, as on the devices
/// (section 7 of the spec); 1600 high keeps every example on the screen.
const _wide = Size(800, 1600);

/// Opens [slug] afresh on a screen of [size] logical pixels at a device
/// pixel ratio of 1, at [scale]. The app before it is taken down first: a
/// new initial route alone does not change the screen of an app already
/// built.
Future<void> _openOn(
  WidgetTester tester,
  String slug, {
  double scale = 1,
  Size size = const Size(320, 640),
}) async {
  await tester.pumpWidget(const SizedBox());
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await _open(tester, slug, textScale: scale);
  // The witness of the screen's size: the size the app's own layout is
  // given, read from the screen.
  expect(
    MediaQuery.sizeOf(tester.element(find.byType(ExampleScreen))),
    size,
    reason: 'the screen the example is laid out on',
  );
}

/// Changes the text scale while the example is open, as the engine does.
Future<void> _change(WidgetTester tester, double scale) async {
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  await tester.pumpAndSettle();
}

// --- The render tree -------------------------------------------------------

/// The paragraphs of the example now on the screen, in paint order.
List<RenderParagraph> _paragraphs(WidgetTester tester, String slug) {
  final example = v05TextScaling.example(slug)!;
  final widget = example.builder(tester.element(find.byType(ExampleScreen)));
  return tester
      .renderObjectList<RenderParagraph>(
        find.descendant(
          of: find.byType(widget.runtimeType),
          matching: find.byType(RichText),
        ),
      )
      .toList();
}

/// The paragraph under the element with the test identifier [id]; with
/// [which], the one whose text starts with it.
RenderParagraph _paragraph(WidgetTester tester, String id, [String? which]) {
  final all = tester
      .renderObjectList<RenderParagraph>(
        find.descendant(of: byId(id), matching: find.byType(RichText)),
      )
      .where((p) => which == null || p.text.toPlainText().startsWith(which))
      .toList();
  expect(all, hasLength(1), reason: '$id ${which ?? ''}');
  return all.single;
}

/// The screen's description line, outside the example.
RenderParagraph _description(WidgetTester tester) => tester
    .renderObjectList<RenderParagraph>(find.byType(RichText))
    .singleWhere(
      (p) =>
          RegExp(r'^(Good|Bad) example for Text scaling\.')
              .hasMatch(p.text.toPlainText()),
    );

/// [p]'s rectangle on the screen.
Rect _rectOf(RenderParagraph p) =>
    MatrixUtils.transformRect(p.getTransformTo(null), Offset.zero & p.size);

/// The size [p]'s root style is drawn at on the screen, as a multiple of
/// its own font size: its text scaler's scale of that size, times any
/// scaling transform above it.
double _seenScale(RenderParagraph p) {
  final font = p.text.style?.fontSize ?? 14;
  return p.textScaler.scale(font) / font * (_rectOf(p).height / p.size.height);
}

/// Each span of [p] with text, and the size it is drawn at as a multiple
/// of its own font size (its own, or the one it inherits): [p]'s text
/// scaler's scale of that size, times any scaling transform above it.
List<(String, double)> _spanScales(RenderParagraph p) {
  final transform = _rectOf(p).height / p.size.height;
  final out = <(String, double)>[];
  void visit(InlineSpan span, double size) {
    if (span is! TextSpan) return;
    final own = span.style?.fontSize ?? size;
    final text = span.text ?? '';
    if (text.isNotEmpty) {
      out.add((text, p.textScaler.scale(own) / own * transform));
    }
    for (final child in span.children ?? const <InlineSpan>[]) {
      visit(child, own);
    }
  }

  visit(p.text, 14);
  return out;
}

/// The height [p]'s text needs at its own width, with no line limit.
double _needs(RenderParagraph p) {
  final painter = TextPainter(
    text: p.text,
    textDirection: p.textDirection,
    textScaler: p.textScaler,
    textAlign: p.textAlign,
  )..layout(maxWidth: p.size.width);
  final h = painter.height;
  painter.dispose();
  return h;
}

/// The number of lines [p]'s text is laid out in at its own width, with
/// its own line limit.
int _lines(RenderParagraph p) {
  final painter = TextPainter(
    text: p.text,
    textDirection: p.textDirection,
    textScaler: p.textScaler,
    textAlign: p.textAlign,
    maxLines: p.maxLines,
  )..layout(maxWidth: p.size.width);
  final n = painter.computeLineMetrics().length;
  painter.dispose();
  return n;
}

/// [p]'s text and what [_cut] reads of it, for a failure's message.
String _state(RenderParagraph p) =>
    '"${p.text.toPlainText()}": ${p.size.height.toStringAsFixed(1)} high, '
    'needs ${_needs(p).toStringAsFixed(1)}, ${_lines(p)} lines of '
    '${p.maxLines ?? 'no limit'}, exceeded ${p.didExceedMaxLines}, drawn at '
    '${_seenScale(p).toStringAsFixed(3)}';

/// Whether [p] shows less than its whole text: it hit its line limit, or
/// it is shorter than its text needs (clipped by its box).
bool _cut(RenderParagraph p) =>
    p.didExceedMaxLines || p.size.height < _needs(p) - 0.5;

// --- Pixels -----------------------------------------------------------------

/// A capture of the screen, as 0xRRGGBB per pixel. [at] refuses a
/// coordinate outside the capture: flat indexing would wrap a column past
/// the right edge into the next row.
class _Shot {
  _Shot(this.width, this.height, this.pixels);

  final int width;
  final int height;
  final List<int> pixels;

  int at(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw RangeError('pixel ($x, $y) is outside the $width by $height shot');
    }
    return pixels[y * width + x];
  }

  /// [r] in whole pixels; throws unless it lies wholly inside the shot
  /// and holds at least one pixel: an empty box, a box clipped by any edge,
  /// and a box with a coordinate that is not a finite number are refused.
  Rect inside(Rect r) {
    final whole = Rect.fromLTRB(
      r.left.floorToDouble(),
      r.top.floorToDouble(),
      r.right.ceilToDouble(),
      r.bottom.ceilToDouble(),
    );
    if (!whole.isFinite ||
        whole.isEmpty ||
        whole.left < 0 ||
        whole.top < 0 ||
        whole.right > width ||
        whole.bottom > height) {
      throw RangeError('$r is not inside the $width by $height shot');
    }
    return whole;
  }
}

Future<_Shot> _shot(WidgetTester tester) async {
  final view = tester.binding.renderViews.first;
  final layer = view.debugLayer! as OffsetLayer;
  final ui.Image image = await layer.toImage(
    Offset.zero & tester.view.physicalSize,
  );
  final bytes = await tester.runAsync(
    () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
  );
  final pixels = List<int>.generate(image.width * image.height, (i) {
    final o = i * 4;
    return bytes!.getUint8(o) << 16 |
        bytes.getUint8(o + 1) << 8 |
        bytes.getUint8(o + 2);
  });
  final shot = _Shot(image.width, image.height, pixels);
  image.dispose();
  return shot;
}

int _channelDiff(int a, int b) => [16, 8, 0]
    .map((s) => (((a >> s) & 255) - ((b >> s) & 255)).abs())
    .reduce((x, y) => x > y ? x : y);

/// What a box shows of a text in the widget tests' font, from its pixels.
class _Ink {
  _Ink(this.word, this.letter, this.height);

  /// The width of the first run of ink along the first line, in pixels,
  /// across gaps of less than a quarter of a letter: the first word, or
  /// its first letters (some of the font's letters are not squares).
  final int word;

  /// The size the paragraph's font is laid out at, in pixels, from the
  /// render tree: the ruler [lettersHigh] counts lines with.
  final double letter;

  /// From the first row of ink to the last, in pixels.
  final int height;

  /// How many letters high the ink is: about 1 for one line, more for two
  /// or more (a line's letters, and any gap to the next line).
  double get lettersHigh => height / letter;

  @override
  String toString() =>
      'first word $word wide, ink $height high, '
      '${lettersHigh.toStringAsFixed(2)} letters high';
}

/// The ink in [box]: every pixel more than 40 in some channel from the
/// page, the commonest colour of the box's top row (a line's leading,
/// above its letters; a box full of the test font's squares can hold more
/// ink than page). [letter] is the font's laid-out size in pixels: the
/// first line's run of ink is read half a letter below the first row of
/// ink.
_Ink _ink(_Shot s, Rect box, double letter) {
  final r = s.inside(box);
  final counts = <int, int>{};
  final top = r.top.toInt();
  for (var x = r.left.toInt(); x < r.right; x++) {
    counts.update(s.at(x, top), (n) => n + 1, ifAbsent: () => 1);
  }
  final page = counts.entries.reduce((a, b) => a.value >= b.value ? a : b).key;
  bool ink(int x, int y) => _channelDiff(s.at(x, y), page) > 40;
  int? first, last;
  for (var y = r.top.toInt(); y < r.bottom; y++) {
    for (var x = r.left.toInt(); x < r.right; x++) {
      if (ink(x, y)) {
        first ??= y;
        last = y;
        break;
      }
    }
  }
  if (first == null) return _Ink(0, letter, 0);
  final y = (first + letter / 2).floor().clamp(first, last!);
  var x = r.left.toInt();
  while (x < r.right && !ink(x, y)) {
    x++;
  }
  final from = x;
  // The word's letters touch, but where a letter's edge falls inside a
  // pixel the rasteriser may leave that column paler than the threshold
  // (CI's Linux runner did, at 120%: "Bad" read as one letter, 19 pixels).
  // A gap of less than a quarter of a letter is inside the word; the
  // space between words is a whole letter wide in this font.
  final seam = (letter / 4).floor().clamp(1, 1 << 20);
  var end = x;
  while (x < r.right) {
    if (ink(x, y)) {
      x++;
      end = x;
    } else if (x - end + 1 < seam) {
      x++;
    } else {
      break;
    }
  }
  return _Ink(end - from, letter, last - first + 1);
}

/// The ink of [p]'s text now, read with [p]'s root font at its scale as
/// the letter size.
Future<_Ink> _inkOf(WidgetTester tester, RenderParagraph p) async {
  final font = p.text.style?.fontSize ?? 14;
  final rect = _rectOf(p);
  final letter = p.textScaler.scale(font) * rect.height / p.size.height;
  return _ink(await _shot(tester), rect, letter);
}

/// The width of the description line's first word now, in pixels.
Future<int> _descriptionWord(WidgetTester tester) async {
  final ink = await _inkOf(tester, _description(tester));
  expect(ink.word, greaterThan(0), reason: 'the description line has no ink');
  return ink.word;
}

/// Whether [now], the width of the description's first word, is [scale]
/// times [base], its width at 100%, within 3% and a pixel: the word's ink
/// has an anti-aliased pixel at each end, which does not scale (66 pixels
/// at 100%, 130 at 200% and 202 at 312% for "Good").
bool _isScaled(int now, int base, double scale) =>
    (now - base * scale).abs() <= 1 + 0.03 * base * scale;

/// The witness that [scale] reached the screen: the description line,
/// outside the example, is drawn at [scale] times its size at 100%.
Future<void> _witness(WidgetTester tester, int base, double scale) async {
  final now = await _descriptionWord(tester);
  expect(
    _isScaled(now, base, scale),
    isTrue,
    reason:
        'the description\'s first word is $now pixels wide, $base at '
        '100%: not $scale',
  );
}

/// The description's first word's width at 100%, from [slug] opened afresh
/// at 1 on a screen of [size].
Future<int> _base(
  WidgetTester tester,
  String slug, {
  Size size = const Size(320, 640),
}) async {
  await _openOn(tester, slug, size: size);
  return _descriptionWord(tester);
}

const _detail = 'Left with the neighbour at number 12.';
const _note = {
  'title': 'Parcel delivered',
  'detail': _detail,
  'button': 'Track parcel',
  'count': 'Tracked: 0',
};

void main() {
  group('the witness and the pixel measure', () {
    testWidgets('the witness fails for a scale that was not set', (
      tester,
    ) async {
      final base = await _base(tester, 'good-material');
      // At 100% the description is not drawn at 200%: the check can fail.
      final at100 = await _descriptionWord(tester);
      expect(
        _isScaled(at100, base, 2),
        isFalse,
        reason: 'at 100%: $at100 pixels, $base at 100%',
      );
      await _change(tester, 2);
      final at200 = await _descriptionWord(tester);
      expect(
        _isScaled(at200, base, 2),
        isTrue,
        reason: 'at 200%: $at200 pixels, $base at 100%',
      );
      expect(
        _isScaled(at200, base, 1.3),
        isFalse,
        reason: 'at 200%: $at200 pixels, $base at 100%',
      );
      // The neighbouring scales of those claimed, captured: 120% is not
      // 130%, and 130% is neither 120% nor the clamp's neighbour 140%.
      await _change(tester, 1.2);
      final at120 = await _descriptionWord(tester);
      expect(_isScaled(at120, base, 1.2), isTrue, reason: '$at120, $base');
      expect(_isScaled(at120, base, 1.3), isFalse, reason: '$at120, $base');
      await _change(tester, 1.3);
      final at130 = await _descriptionWord(tester);
      expect(_isScaled(at130, base, 1.3), isTrue, reason: '$at130, $base');
      expect(_isScaled(at130, base, 1.2), isFalse, reason: '$at130, $base');
      expect(_isScaled(at130, base, 1.4), isFalse, reason: '$at130, $base');
      // The screen size's witness (_openOn) reads 320 by 640 here, not the
      // other sizes the tests use: it can fail.
      final screen = MediaQuery.sizeOf(
        tester.element(find.byType(ExampleScreen)),
      );
      expect(screen, const Size(320, 640));
      expect(screen, isNot(_wide));
      expect(screen, isNot(const Size(402, 874)));
    });

    test('the sampler refuses a pixel or a box outside the shot', () {
      final s = _Shot(4, 3, List<int>.filled(12, 0xFFFFFF));
      expect(s.at(3, 2), 0xFFFFFF);
      for (final (x, y) in [(4, 0), (-1, 0), (0, 3), (0, -1), (4, 2)]) {
        expect(() => s.at(x, y), throwsRangeError, reason: '($x, $y)');
      }
      // Positive controls: the whole shot, a box inside it, one pixel.
      expect(s.inside(const Rect.fromLTRB(0, 0, 4, 3)), isNotNull);
      expect(s.inside(const Rect.fromLTRB(1, 1, 3, 2)), isNotNull);
      expect(s.inside(const Rect.fromLTRB(3, 2, 4, 3)), isNotNull);
      expect(_ink(s, const Rect.fromLTRB(1, 1, 3, 2), 1).word, 0);
      for (final r in [
        // Clipped by each edge: right, left, bottom, top.
        const Rect.fromLTRB(0, 0, 5, 3),
        const Rect.fromLTRB(-1, 0, 2, 2),
        const Rect.fromLTRB(0, 0, 4, 3.5),
        const Rect.fromLTRB(0, -0.5, 2, 2),
        // Wholly beyond each edge.
        const Rect.fromLTRB(5, 0, 7, 2),
        const Rect.fromLTRB(-3, 0, -1, 2),
        const Rect.fromLTRB(0, 4, 2, 6),
        const Rect.fromLTRB(0, -3, 2, -1),
        // Empty: no width, no height, inverted.
        const Rect.fromLTRB(1, 1, 1, 2),
        const Rect.fromLTRB(1, 1, 2, 1),
        const Rect.fromLTRB(2, 2, 1, 1),
        // Not finite.
        const Rect.fromLTRB(double.nan, 0, 2, 2),
        const Rect.fromLTRB(0, 0, double.infinity, 2),
      ]) {
        expect(() => s.inside(r), throwsRangeError, reason: '$r');
        expect(() => _ink(s, r, 2), throwsRangeError, reason: '$r');
      }
    });

    test('the ink measure reads a word and the ink\'s height', () {
      // A white 12 by 12 box; a black two-letter word of 2 by 2 squares at
      // rows 2 and 3, and one letter at rows 6 and 7.
      final px = List<int>.filled(144, 0xFFFFFF);
      for (final (x, y) in [
        (1, 2), (2, 2), (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (4, 3), //
        (1, 6), (2, 6), (1, 7), (2, 7),
      ]) {
        px[y * 12 + x] = 0;
      }
      final ink = _ink(_Shot(12, 12, px), const Rect.fromLTWH(0, 0, 12, 12), 2);
      expect(ink.word, 4);
      expect(ink.height, 6);
      expect(ink.lettersHigh, 3);
      final none = _ink(
        _Shot(12, 12, List<int>.filled(144, 0xFFFFFF)),
        const Rect.fromLTWH(0, 0, 12, 12),
        2,
      );
      expect(none.word, 0);
    });

    test('a word reads whole across a pale seam between its letters, and '
        'ends at a space', () {
      // Letters 8 pixels square on a white 40 by 12 box, row 4 the line
      // read: "AB" with a pale (unread) column between them at x 9, then a
      // space of a whole letter, then "C".
      List<int> line(Set<int> columns) {
        final px = List<int>.filled(40 * 12, 0xFFFFFF);
        for (var y = 1; y < 9; y++) {
          for (final x in columns) {
            px[y * 40 + x] = 0;
          }
        }
        return px;
      }

      final ab = {
        for (var x = 1; x < 9; x++) x,
        for (var x = 10; x < 18; x++) x,
      };
      final c = {for (var x = 26; x < 34; x++) x};
      const box = Rect.fromLTWH(0, 0, 40, 12);
      // Across the seam: both letters, 17 pixels, and not on across the
      // space to "C".
      expect(_ink(_Shot(40, 12, line({...ab, ...c})), box, 8).word, 17);
      // A gap of a quarter letter or more ends the word too: "A", 8 wide.
      final apart = {
        for (var x = 1; x < 9; x++) x,
        for (var x = 11; x < 19; x++) x,
      };
      expect(_ink(_Shot(40, 12, line(apart)), box, 8).word, 8);
    });
  });

  group('guidelines', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines in ${brightness.name} mode', (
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
  });

  // At 200%: what each example's texts are drawn at, and whether any is
  // cut, from the render tree; the description line is the witness that
  // 200% reached the screen.
  group('at 200%', () {
    for (final slug in _good) {
      testWidgets('$slug on a 320 by 640 screen: every text drawn at 200%, '
          'none cut, nothing overflows', (tester) async {
        final base = await _base(tester, slug);
        await _change(tester, 2);
        expect(tester.takeException(), isNull);
        await _witness(tester, base, 2);
        final paragraphs = _paragraphs(tester, slug);
        expect(paragraphs, isNotEmpty);
        for (final p in paragraphs) {
          final text = p.text.toPlainText();
          expect(_seenScale(p), closeTo(2, 0.01), reason: '"$text"');
          expect(_cut(p), isFalse, reason: _state(p));
          expect(
            _rectOf(p).right,
            lessThanOrEqualTo(320.5),
            reason: '"$text" runs past the screen',
          );
        }
      });
    }

    // The per-text check above (each paragraph's scale within 0.01 of 2),
    // made per span here, and its negative controls: each good example
    // drawn at 180% and at 225%, the sizes next to 200% (witnessed), fails
    // it for every text and every span; at 200% each passes.
    testWidgets('each good example\'s every text and span: at 200% drawn at '
        '2, and at 180% and 225% not', (tester) async {
      for (final slug in _good) {
        final base = await _base(tester, slug);
        for (final (scale, passes) in [
          (1.8, false),
          (2.25, false),
          (2.0, true),
        ]) {
          await _change(tester, scale);
          await _witness(tester, base, scale);
          final spans = [
            for (final p in _paragraphs(tester, slug))
              for (final (text, seen) in _spanScales(p)) (text, seen),
          ];
          expect(spans.length, greaterThanOrEqualTo(1), reason: slug);
          for (final (text, seen) in spans) {
            // A scale that is NaN, infinite or 0 or less is a measure that
            // failed: "not 2" on it would pass the control.
            expect(
              seen.isFinite && seen > 0,
              isTrue,
              reason: '$slug at $scale: "$text" not measured ($seen)',
            );
            expect(
              (seen - 2).abs() <= 0.01,
              passes,
              reason: '$slug at $scale: "$text" drawn at $seen',
            );
          }
        }
      }
    });

    testWidgets('bad-clamped: every text drawn at 130%, none cut; below the '
        'clamp it follows', (tester) async {
      final base = await _base(tester, 'bad-clamped');
      await _change(tester, 2);
      await _witness(tester, base, 2);
      for (final p in _paragraphs(tester, 'bad-clamped')) {
        expect(_seenScale(p), closeTo(1.3, 0.01), reason: '${p.text}');
        expect(_cut(p), isFalse, reason: _state(p));
      }
      // Its positive control: below the clamp it follows, at 120%.
      await _change(tester, 1.2);
      await _witness(tester, base, 1.2);
      for (final p in _paragraphs(tester, 'bad-clamped')) {
        expect(_seenScale(p), closeTo(1.2, 0.01), reason: '${p.text}');
      }
    });

    testWidgets('bad-fitted: the arrival line is drawn at its 100% size', (
      tester,
    ) async {
      final base = await _base(tester, 'bad-fitted', size: _wide);
      final at100 = _seenScale(_paragraph(tester, 'v05-bad-fitted-arrival'));
      expect(at100, closeTo(1, 0.01), reason: 'it fits its box at 100%');
      await _change(tester, 2);
      await _witness(tester, base, 2);
      final p = _paragraph(tester, 'v05-bad-fitted-arrival');
      // Its own scaler is the screen's: the FittedBox shrinks it back.
      expect(p.textScaler.scale(14), 28);
      expect(_seenScale(p), lessThan(1.1));
      expect(_cut(p), isFalse, reason: _state(p));
    });

    for (final (slug, id, which) in [
      ('bad-one-line', 'v05-bad-one-line-detail', null),
      ('bad-fixed-height', 'v05-bad-fixed-height-detail', null),
      ('bad-tile', 'v05-bad-tile-tile', 'Left with'),
    ]) {
      testWidgets('$slug: the second line is whole at 100% and cut at 200%', (
        tester,
      ) async {
        final base = await _base(tester, slug, size: _wide);
        expect(
          _cut(_paragraph(tester, id, which)),
          isFalse,
          reason: _state(_paragraph(tester, id, which)),
        );
        await _change(tester, 2);
        await _witness(tester, base, 2);
        final p = _paragraph(tester, id, which);
        expect(_seenScale(p), closeTo(2, 0.01), reason: 'it does grow');
        expect(_cut(p), isTrue, reason: _state(p));
        if (slug == 'bad-fixed-height') {
          expect(p.didExceedMaxLines, isFalse, reason: _state(p));
          expect(p.size.height, 20, reason: 'its box is 20 high');
        } else {
          expect(p.didExceedMaxLines, isTrue, reason: _state(p));
        }
        // Every other text of the example is whole.
        for (final other in _paragraphs(tester, slug)) {
          if (identical(other, p)) continue;
          expect(_cut(other), isFalse, reason: _state(other));
        }
      });
    }
  });

  // The pixels at 100% and 200%, on the 800 by 1600 screen.
  group('pixels', () {
    for (final (slug, id, which, grows) in [
      ('good-material', 'v05-good-material-detail', null, 2.0),
      ('good-cupertino', 'v05-good-cupertino-tile', 'Left with', 2.0),
      ('good-rich', 'v05-good-rich-arrival', null, 2.0),
      ('bad-clamped', 'v05-bad-clamped-detail', null, 1.3),
      ('bad-fitted', 'v05-bad-fitted-arrival', null, 1.0),
    ]) {
      testWidgets('$slug: its first word is drawn ${grows}x as wide at 200%', (
        tester,
      ) async {
        final base = await _base(tester, slug, size: _wide);
        final at100 = await _inkOf(tester, _paragraph(tester, id, which));
        await _change(tester, 2);
        await _witness(tester, base, 2);
        final at200 = await _inkOf(tester, _paragraph(tester, id, which));
        expect(at100.word, greaterThan(0));
        // Within 3% and a pixel: the run has an anti-aliased pixel at
        // each end, which does not scale.
        expect(
          (at200.word - grows * at100.word).abs(),
          lessThanOrEqualTo(1 + 0.03 * grows * at100.word),
          reason: '$at100 at 100%, $at200 at 200%',
        );
      });
    }

    for (final (slug, id, which) in [
      ('bad-one-line', 'v05-bad-one-line-detail', null),
      ('bad-fixed-height', 'v05-bad-fixed-height-detail', null),
      ('bad-tile', 'v05-bad-tile-tile', 'Left with'),
    ]) {
      testWidgets('$slug: at 200% its line is one line of ink or less, where '
          'its good counterpart draws two or more', (tester) async {
        final good = slug == 'bad-tile'
            ? ('good-cupertino', 'v05-good-cupertino-tile', 'Left with')
            : ('good-material', 'v05-good-material-detail', null);
        // The positive control, through the same measure: the good
        // counterpart's line wraps at 200%.
        await _openOn(tester, good.$1, scale: 2, size: _wide);
        final whole = await _inkOf(
          tester,
          _paragraph(tester, good.$2, good.$3),
        );
        expect(whole.lettersHigh, greaterThan(1.9), reason: '$whole');
        final base = await _base(tester, slug, size: _wide);
        await _change(tester, 2);
        await _witness(tester, base, 2);
        final seen = await _inkOf(tester, _paragraph(tester, id, which));
        expect(seen.word, closeTo(whole.word, 1), reason: 'drawn at 200%');
        expect(seen.lettersHigh, lessThanOrEqualTo(1.05), reason: '$seen');
        if (slug == 'bad-fixed-height') {
          // Clipped at the box: less than a whole letter high.
          expect(seen.lettersHigh, lessThan(0.95), reason: '$seen');
        }
      });
    }
  });

  group('a change while the example is open', () {
    for (final slug in [..._good, 'bad-clamped']) {
      testWidgets('$slug: 100% to 200% and back', (tester) async {
        final base = await _base(tester, slug);
        final want = slug == 'bad-clamped' ? 1.3 : 2.0;
        await _change(tester, 2);
        await _witness(tester, base, 2);
        for (final p in _paragraphs(tester, slug)) {
          expect(_seenScale(p), closeTo(want, 0.01), reason: '${p.text}');
          expect(_cut(p), isFalse, reason: _state(p));
        }
        await _change(tester, 1);
        await _witness(tester, base, 1);
        for (final p in _paragraphs(tester, slug)) {
          expect(_seenScale(p), closeTo(1, 0.01), reason: '${p.text}');
        }
      });
    }
  });

  group('the largest sizes', () {
    // iOS's largest accessibility size, a linear 3.12 (V12's probe, and
    // V05's), on the iPhone 17's 402 by 874 screen.
    for (final slug in _good) {
      testWidgets('$slug: at 312% nothing is cut', (tester) async {
        final base = await _base(tester, slug, size: const Size(402, 874));
        await _change(tester, 3.12);
        expect(tester.takeException(), isNull);
        await _witness(tester, base, 3.12);
        for (final p in _paragraphs(tester, slug)) {
          expect(_cut(p), isFalse, reason: _state(p));
          expect(_seenScale(p), closeTo(3.12, 0.01));
        }
      });
    }

    // good-cupertino's title and subtitle have finite line limits, 10 and
    // 20 (FL-551; 6 and 10 until this test found the title at 5 of 6 at
    // 312% on 320 wide). At the largest sizes measured, on the narrowest screen
    // and on the iPhone's, each must use at most half its limit, so a
    // limit is not near being reached. The widget tests' font is about
    // twice as wide as a real one: these are more lines than the devices
    // draw (the spec, section 5, Decisions).
    for (final (scale, size) in [
      (2.0, const Size(320, 640)),
      (3.12, const Size(402, 874)),
      // 320 wide, and tall enough for the description, the witness, to
      // stay on the screen at 312%.
      (3.12, const Size(320, 1600)),
    ]) {
      testWidgets('good-cupertino at ${scale}x on ${size.width.toInt()} by '
          '${size.height.toInt()}: its title and subtitle use at most half '
          'their line limits', (tester) async {
        final base = await _base(tester, 'good-cupertino', size: size);
        await _change(tester, scale);
        await _witness(tester, base, scale);
        for (final (which, limit) in [('Parcel', 10), ('Left with', 20)]) {
          final p = _paragraph(tester, 'v05-good-cupertino-tile', which);
          final lines = _lines(p);
          // ignore: avoid_print
          print(
            'V05 lines good-cupertino $which at $scale on $size: '
            '$lines of ${p.maxLines}',
          );
          expect(p.maxLines, limit);
          expect(_cut(p), isFalse, reason: _state(p));
          expect(lines, greaterThanOrEqualTo(2), reason: '$which wraps');
          expect(lines, lessThanOrEqualTo(limit ~/ 2), reason: which);
        }
      });
    }
  });

  group('semantics', () {
    // Each text keeps its whole words in the tree at every scale: a cut on
    // the screen is not heard.
    const nodes = {
      'good-material': _note,
      'bad-clamped': _note,
      'bad-one-line': _note,
      'bad-fixed-height': _note,
      'good-cupertino': {'tile': 'Parcel delivered\n$_detail'},
      'bad-tile': {'tile': 'Parcel delivered\n$_detail'},
      'good-rich': {'arrival': 'Arrives Tuesday'},
      'bad-fitted': {'arrival': 'Arrives Tuesday'},
    };
    for (final MapEntry(key: slug, value: parts) in nodes.entries) {
      for (final scale in [1.0, 2.0]) {
        testWidgets('$slug at ${scale}x: each part one node with its whole '
            'text', (tester) async {
          final handle = tester.ensureSemantics();
          final base = await _base(tester, slug, size: _wide);
          await _change(tester, scale);
          await _witness(tester, base, scale);
          for (final MapEntry(key: part, value: label) in parts.entries) {
            final data = dataById('v05-$slug-$part');
            expect(data.label, label, reason: part);
          }
          handle.dispose();
        });
      }
    }
  });

  // The framework's own caps and one-line defaults, on the SDK alone, each
  // written to fail when the framework changes it.
  group('FL-550 and FL-551', () {
    Future<double> scaleOf(WidgetTester tester, Widget bar, String text) async {
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: Column(children: [bar])),
        ),
      );
      await tester.pumpAndSettle();
      final p = tester.renderObject<RenderParagraph>(
        find
            .descendant(of: find.text(text), matching: find.byType(RichText))
            .first,
      );
      return _seenScale(p);
    }

    testWidgets('FL-550: at 200% the example screen\'s own app bar title is '
        'drawn at 134%', (tester) async {
      await _openOn(tester, 'good-material', scale: 2, size: _wide);
      final title = tester
          .renderObjectList<RenderParagraph>(
            find.descendant(
              of: find.byType(AppBar),
              matching: find.byType(RichText),
            ),
          )
          .singleWhere(
            (p) => p.text.toPlainText() == 'Text that follows the text size',
          );
      expect(_seenScale(title), closeTo(1.34, 0.005));
      // The description below it, at 200%: the scale reached the screen.
      expect(_seenScale(_description(tester)), closeTo(2, 0.005));
    });

    testWidgets('FL-550: the bars cap their labels at 200%', (tester) async {
      expect(
        await scaleOf(tester, AppBar(title: const Text('Parcels')), 'Parcels'),
        closeTo(1.34, 0.005),
      );
      expect(
        await scaleOf(
          tester,
          NavigationBar(
            destinations: const [
              NavigationDestination(icon: Icon(Icons.inbox), label: 'Parcels'),
              NavigationDestination(icon: Icon(Icons.person), label: 'Account'),
            ],
          ),
          'Parcels',
        ),
        closeTo(1.3, 0.005),
      );
      expect(
        await scaleOf(
          tester,
          BottomNavigationBar(
            items: const [
              BottomNavigationBarItem(
                icon: Icon(Icons.inbox),
                label: 'Parcels',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.person),
                label: 'Account',
              ),
            ],
          ),
          'Parcels',
        ),
        closeTo(1, 0.005),
      );
      expect(
        await scaleOf(
          tester,
          MaterialBanner(
            content: const Text('Delivered'),
            actions: [TextButton(onPressed: () {}, child: const Text('OK'))],
          ),
          'Delivered',
        ),
        closeTo(1.5, 0.005),
      );
      expect(
        await scaleOf(
          tester,
          const CupertinoNavigationBar(
            middle: Text('Parcels'),
            automaticallyImplyLeading: false,
          ),
          'Parcels',
        ),
        closeTo(21 / 17, 0.005),
      );
    });

    // What was tried to lift the caps, at 200% on the iPhone's 402 by 874
    // (FL-550 lists each with what it measured; the probe's
    // fl550_widget_log.txt has 312% too). A title, middle or content that
    // is a Text given the page's own scaler, read outside the bar, is drawn
    // at 200%, whole and inside the bar; the bars' own parameters change
    // nothing at a size that does not follow the text size. The navigation
    // bars' labels are Strings, but their font size is a parameter: one
    // computed from the page's own scaler lifts them too, measured last, in
    // Roboto. Their long-press tooltips are drawn at 200% by themselves.
    testWidgets('FL-550: what lifts a bar\'s cap at 200%, and what does not', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(402, 874);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      Future<(double, bool, bool)> attempt(
        Type bar,
        Widget Function(BuildContext page) build,
      ) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Builder(
              builder: (page) =>
                  Scaffold(body: Column(children: [build(page)])),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        final p = tester.renderObject<RenderParagraph>(
          find
              .descendant(
                of: find.text('Parcels'),
                matching: find.byType(RichText),
              )
              .first,
        );
        final box = tester.renderObject<RenderBox>(find.byType(bar).first);
        final b = MatrixUtils.transformRect(
          box.getTransformTo(null),
          Offset.zero & box.size,
        ).inflate(0.5);
        final r = _rectOf(p);
        final inside = b.contains(r.topLeft) && b.contains(r.bottomRight);
        return (_seenScale(p), _cut(p), inside);
      }

      Text page(BuildContext c) =>
          Text('Parcels', textScaler: MediaQuery.textScalerOf(c));
      Widget pageData(BuildContext c) =>
          MediaQuery(data: MediaQuery.of(c), child: const Text('Parcels'));
      final lifted = <String, (Type, Widget Function(BuildContext))>{
        'AppBar title, Text(textScaler: the page\'s)': (
          AppBar,
          (c) => AppBar(title: page(c)),
        ),
        'AppBar title, MediaQuery(the page\'s data)': (
          AppBar,
          (c) => AppBar(title: pageData(c)),
        ),
        'CupertinoNavigationBar middle, Text(textScaler: the page\'s)': (
          CupertinoNavigationBar,
          (c) => CupertinoNavigationBar(
            automaticallyImplyLeading: false,
            middle: page(c),
          ),
        ),
        'MaterialBanner content, Text(textScaler: the page\'s)': (
          MaterialBanner,
          (c) => MaterialBanner(
            content: page(c),
            actions: [TextButton(onPressed: () {}, child: const Text('OK'))],
          ),
        ),
      };
      for (final MapEntry(key: how, value: (bar, build)) in lifted.entries) {
        final (drawn, cut, inside) = await attempt(bar, build);
        expect(drawn, closeTo(2, 0.005), reason: how);
        final seen = '$how: drawn at $drawn, cut $cut, inside $inside';
        expect(cut, isFalse, reason: seen);
        expect(inside, isTrue, reason: seen);
      }
      // The negative controls, through the same measures: the plain title
      // at 134%; and at 312% the lifted title, cut and past its bar (the
      // workaround's own limit, FL-550).
      expect(
        (await attempt(AppBar, (_) => AppBar(title: const Text('Parcels')))).$1,
        closeTo(1.34, 0.005),
      );
      tester.platformDispatcher.textScaleFactorTestValue = 3.12;
      final (drawn, cut, inside) = await attempt(
        AppBar,
        (c) => AppBar(title: page(c)),
      );
      expect(drawn, closeTo(3.12, 0.005));
      final seen = 'at 312%: drawn at $drawn, cut $cut, inside $inside';
      expect(cut, isTrue, reason: seen);
      expect(inside, isFalse, reason: seen);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      // The bars' own parameters do not lift the cap.
      final kept = <String, (Type, Widget Function(BuildContext), double)>{
        'AppBar toolbarHeight: 112': (
          AppBar,
          (_) => AppBar(toolbarHeight: 112, title: const Text('Parcels')),
          1.34,
        ),
        'AppBar titleTextStyle: 22': (
          AppBar,
          (_) => AppBar(
            titleTextStyle: const TextStyle(fontSize: 22, color: Colors.black),
            title: const Text('Parcels'),
          ),
          1.34,
        ),
        'NavigationBar labelTextStyle': (
          NavigationBar,
          (_) => NavigationBar(
            labelTextStyle: const WidgetStatePropertyAll(
              TextStyle(fontSize: 12),
            ),
            destinations: const [
              NavigationDestination(icon: Icon(Icons.inbox), label: 'Parcels'),
              NavigationDestination(icon: Icon(Icons.person), label: 'Account'),
            ],
          ),
          1.3,
        ),
        'BottomNavigationBar selectedLabelStyle': (
          BottomNavigationBar,
          (_) => BottomNavigationBar(
            selectedLabelStyle: const TextStyle(fontSize: 14),
            items: const [
              BottomNavigationBarItem(
                icon: Icon(Icons.inbox),
                label: 'Parcels',
              ),
              BottomNavigationBarItem(
                icon: Icon(Icons.person),
                label: 'Account',
              ),
            ],
          ),
          1.0,
        ),
      };
      for (final MapEntry(key: how, value: (bar, build, cap)) in kept.entries) {
        expect(
          (await attempt(bar, build)).$1,
          closeTo(cap, 0.005),
          reason: how,
        );
      }
      // The navigation bars' long-press tooltips: NavigationBar's is its
      // label by default, BottomNavigationBar's only when given.
      for (final bar in <Widget>[
        NavigationBar(
          destinations: const [
            NavigationDestination(icon: Icon(Icons.inbox), label: 'Parcels'),
            NavigationDestination(icon: Icon(Icons.person), label: 'Account'),
          ],
        ),
        BottomNavigationBar(
          items: const [
            BottomNavigationBarItem(
              icon: Icon(Icons.inbox),
              label: 'Parcels',
              tooltip: 'Parcels',
            ),
            BottomNavigationBarItem(
              icon: Icon(Icons.person),
              label: 'Account',
              tooltip: 'Account',
            ),
          ],
        ),
      ]) {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(body: const SizedBox(), bottomNavigationBar: bar),
          ),
        );
        await tester.pumpAndSettle();
        List<RenderParagraph> parcels() => tester
            .renderObjectList<RenderParagraph>(find.byType(RichText))
            .where((p) => p.text.toPlainText() == 'Parcels')
            .toList();
        expect(parcels(), hasLength(1), reason: 'no tooltip before the press');
        final label = parcels().single;
        await tester.longPress(find.byIcon(Icons.inbox));
        await tester.pump(const Duration(milliseconds: 500));
        final tip = parcels().singleWhere((p) => !identical(p, label));
        expect(_seenScale(label), lessThan(1.31), reason: '${bar.runtimeType}');
        expect(
          _seenScale(tip),
          closeTo(2, 0.005),
          reason: '${bar.runtimeType}',
        );
        expect(_cut(tip), isFalse, reason: _state(tip));
        await tester.pumpAndSettle(const Duration(seconds: 3));
      }

      // The navigation bars' labels at font sizes computed from the page's
      // scaler. In Roboto, since the widget tests' font is about twice as
      // wide; under a name of its own, so that no other test draws it.
      await tester.runAsync(() async {
        final file = File(
          '${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/'
          'material_fonts/Roboto-Regular.ttf',
        );
        final bytes = ByteData.sublistView(file.readAsBytesSync());
        await (FontLoader('V05Roboto')..addFont(Future.value(bytes))).load();
      });
      const names = ['Home', 'Orders', 'Account'];
      BottomNavigationBar bottom(
        int current, {
        double selected = 14,
        double unselected = 12,
        TextStyle? style,
      }) => BottomNavigationBar(
        currentIndex: current,
        selectedFontSize: selected,
        unselectedFontSize: unselected,
        selectedLabelStyle: style,
        unselectedLabelStyle: style,
        items: [
          for (final name in names)
            BottomNavigationBarItem(icon: const Icon(Icons.inbox), label: name),
        ],
      );
      NavigationBar bar(int current, {double? height, double? size}) =>
          NavigationBar(
            selectedIndex: current,
            height: height,
            labelTextStyle: size == null
                ? null
                : WidgetStatePropertyAll(TextStyle(fontSize: size)),
            destinations: [
              for (final name in names)
                NavigationDestination(
                  icon: const Icon(Icons.inbox),
                  label: name,
                ),
            ],
          );
      // The font size that the bar's clamp, which still scales it by up to
      // 1.3, draws at the page's 12.
      double past(TextScaler s) =>
          12 * s.scale(12) / s.clamp(maxScaleFactor: 1.3).scale(12);
      const visible = TextStyle(overflow: TextOverflow.visible);
      final ways = <String, Widget Function(TextScaler, int)>{
        'bottom, default': (s, i) => bottom(i),
        'bottom, scaled': (s, i) =>
            bottom(i, selected: s.scale(14), unselected: s.scale(12)),
        'bottom, scaled and visible': (s, i) => bottom(
          i,
          selected: s.scale(14),
          unselected: s.scale(12),
          style: visible,
        ),
        'bar, default': (s, i) => bar(i),
        'bar, scaled': (s, i) => bar(i, size: past(s)),
        'bar, scaled and higher': (s, i) =>
            bar(i, size: past(s), height: 80 + 3 * (s.scale(12) - 12)),
      };
      // What is seen of each: the sizes its labels are drawn at, the
      // selected one's first; the bar's height; the labels that are cut;
      // those on two lines; those not inside the bar.
      Future<String> labels(String way, double width, double scale) async {
        tester.view.physicalSize = Size(width, 914);
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        final sizes = <String>{};
        final heights = <String>{};
        final cut = <String>{};
        final broken = <String>{};
        final outside = <String>{};
        for (var current = 0; current < names.length; current++) {
          await tester.pumpWidget(const SizedBox());
          await tester.pumpWidget(
            MaterialApp(
              theme: ThemeData(fontFamily: 'V05Roboto'),
              home: Builder(
                builder: (page) => Scaffold(
                  bottomNavigationBar: ways[way]!(
                    MediaQuery.textScalerOf(page),
                    current,
                  ),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull, reason: way);
          final box = tester.renderObject<RenderBox>(
            find.byWidgetPredicate(
              (w) => w is BottomNavigationBar || w is NavigationBar,
            ),
          );
          final edge = (box.localToGlobal(Offset.zero) & box.size).inflate(0.5);
          heights.add(box.size.height.toStringAsFixed(0));
          for (final name in [
            names[current],
            ...names.where((n) => n != names[current]),
          ]) {
            final p = tester.renderObject<RenderParagraph>(
              find
                  .descendant(
                    of: find.text(name),
                    matching: find.byType(RichText),
                  )
                  .first,
            );
            expect(p.text.style!.fontFamily, 'V05Roboto', reason: way);
            final size = p.text.style!.fontSize! * _seenScale(p);
            sizes.add(size.toStringAsFixed(1));
            if (_cut(p)) cut.add(name);
            final letters = TextSelection(
              baseOffset: 0,
              extentOffset: name.length,
            );
            final lines = p.getBoxesForSelection(letters).map((b) => b.top);
            if (lines.toSet().length > 1) broken.add(name);
            final r = _rectOf(p);
            if (!edge.contains(r.topLeft) || !edge.contains(r.bottomRight)) {
              outside.add(name);
            }
          }
        }
        String of(Set<String> some) =>
            some.isEmpty ? 'none' : names.where(some.contains).join(' ');
        return '${sizes.join(' and ')}, bar ${heights.join(' and ')}, '
            'cut ${of(cut)}, broken ${of(broken)}, outside ${of(outside)}';
      }

      const whole = 'cut none, broken none, outside none';
      const both = [320.0, 411.0];
      for (final (way, scale, widths, expected) in [
        // The controls: at the default sizes nothing grows past the cap.
        ('bottom, default', 1.0, both, '14.0 and 12.0, bar 58, $whole'),
        ('bottom, default', 2.0, both, '14.0 and 12.0, bar 58, $whole'),
        ('bottom, default', 3.12, both, '14.0 and 12.0, bar 58, $whole'),
        ('bar, default', 1.0, both, '12.0, bar 80, $whole'),
        ('bar, default', 2.0, both, '15.6, bar 80, $whole'),
        ('bar, default', 3.12, both, '15.6, bar 80, $whole'),
        // At 200%: whole, in both bars, at both widths.
        ('bottom, scaled', 1.0, both, '14.0 and 12.0, bar 58, $whole'),
        ('bottom, scaled', 2.0, both, '28.0 and 24.0, bar 92, $whole'),
        ('bar, scaled', 1.0, both, '12.0, bar 80, $whole'),
        ('bar, scaled', 2.0, both, '24.0, bar 80, $whole'),
        ('bar, scaled and higher', 2.0, both, '24.0, bar 116, $whole'),
        // At 312% each needs one more parameter, and long words break.
        (
          'bottom, scaled',
          3.12,
          [320.0],
          '43.7 and 37.4, bar 130, cut Home Orders Account, broken none, '
              'outside none',
        ),
        (
          'bottom, scaled',
          3.12,
          [411.0],
          '43.7 and 37.4, bar 130, cut Account, broken none, outside none',
        ),
        (
          'bottom, scaled and visible',
          3.12,
          [320.0],
          '43.7 and 37.4, bar 192, cut none, broken Home Orders Account, '
              'outside none',
        ),
        (
          'bottom, scaled and visible',
          3.12,
          [411.0],
          '43.7 and 37.4, bar 192, cut none, broken Account, outside none',
        ),
        (
          'bar, scaled',
          3.12,
          [320.0],
          '37.4, bar 80, cut Orders Account, broken Orders Account, '
              'outside Home Orders Account',
        ),
        (
          'bar, scaled',
          3.12,
          [411.0],
          '37.4, bar 80, cut Account, broken Account, '
              'outside Home Orders Account',
        ),
        (
          'bar, scaled and higher',
          3.12,
          [320.0],
          '37.4, bar 156, cut none, broken Orders Account, outside none',
        ),
        (
          'bar, scaled and higher',
          3.12,
          [411.0],
          '37.4, bar 156, cut none, broken Account, outside none',
        ),
      ]) {
        for (final width in widths) {
          expect(
            await labels(way, width, scale),
            expected,
            reason: '$way, $width wide at $scale',
          );
        }
      }
    });

    testWidgets('FL-551: a CupertinoListTile\'s subtitle is one line at its '
        'default and with Text(maxLines: null); Text(maxLines: 10) wraps', (
      tester,
    ) async {
      tester.view.physicalSize = _wide;
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      Future<RenderParagraph> subtitle(Text text) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: CupertinoListTile(
                title: const Text('Parcel delivered'),
                subtitle: text,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        return tester.renderObject<RenderParagraph>(
          find.descendant(
            of: find.text(_detail),
            matching: find.byType(RichText),
          ),
        );
      }

      final plain = await subtitle(const Text(_detail));
      expect(plain.didExceedMaxLines, isTrue, reason: _state(plain));
      final nullLimit = await subtitle(const Text(_detail, maxLines: null));
      expect(
        nullLimit.didExceedMaxLines,
        isTrue,
        reason: 'null is the tile\'s 1: ${_state(nullLimit)}',
      );
      final ten = await subtitle(const Text(_detail, maxLines: 10));
      expect(_cut(ten), isFalse, reason: _state(ten));
    });
  });

  group('the button at 200%', () {
    for (final slug in ['good-material', 'bad-clamped']) {
      testWidgets('$slug: a tap on Track parcel counts', (tester) async {
        final base = await _base(tester, slug);
        await _change(tester, 2);
        await _witness(tester, base, 2);
        expect(find.text('Tracked: 0'), findsOneWidget);
        await tester.ensureVisible(find.text('Track parcel'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Track parcel'));
        await tester.pumpAndSettle();
        expect(find.text('Tracked: 1'), findsOneWidget);
      });
    }
  });
}

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v03_dark_light_themes/examples.dart';
import 'package:flutter_a11y_techniques/techniques/v03_dark_light_themes/v03_dark_light_themes.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V03 Dark and light themes (docs/specs/V03-dark-light-themes.md,
/// section 6). Every contrast here is read from the pixels Flutter draws,
/// never from the theme: the app's layer tree is captured at a device pixel
/// ratio of 3 and each text or picture is measured where it is drawn, with
/// V01's text measure ([_textContrast], copied from
/// test/techniques/v01_colour_contrast_test.dart on the V01 branch) and a
/// picture measure of the same kind ([_picture]). Light and dark are the
/// platform's brightness as the engine reports it
/// (`platformBrightnessTestValue`), which the app's `MaterialApp` follows
/// with `themeMode` at its default; a change while the example is open is
/// the same value changed while it runs, as the engine does. The font of
/// the widget tests draws every letter as a solid box, so a text's colour
/// is its boxes' colour.
final _open = exampleOpener(v03DarkLightThemes, decodeImages: true);

const _good = [
  'good-material',
  'good-cupertino',
  'good-tinted-image',
  'good-section-theme',
];
const _bad = [
  'bad-hard-coded',
  'bad-unresolved',
  'bad-image',
  'bad-forced-light',
  'bad-half-theme',
];

/// The device pixel ratio of the pixel tests.
const _dpr = 3.0;

/// The app's page colour, `surface`, in each mode (the V01 and V03 probes).
const _page = {Brightness.light: 0xFBF8FF, Brightness.dark: 0x121318};

/// Opens [slug] on a screen of 400 by 800 logical pixels at [_dpr].
Future<void> _openForPixels(
  WidgetTester tester,
  String slug,
  Brightness brightness,
) async {
  tester.view.physicalSize = const Size(400 * _dpr, 800 * _dpr);
  tester.view.devicePixelRatio = _dpr;
  addTearDown(tester.view.reset);
  await _open(tester, slug, brightness: brightness);
}

/// Changes the platform's brightness while the example is open, as the
/// engine does when the system's appearance changes, and lets the app's
/// theme animation run to its end.
Future<void> _change(WidgetTester tester, Brightness brightness) async {
  tester.platformDispatcher.platformBrightnessTestValue = brightness;
  await tester.pumpAndSettle();
}

// --- Pixels (V01's) -------------------------------------------------------

/// A capture of the screen, as 0xRRGGBB per pixel, row by row.
class _Shot {
  _Shot(this.width, this.height, this.pixels);

  final int width;
  final int height;
  final List<int> pixels;

  /// The pixel at ([x], [y]); throws for one outside the capture: the
  /// pixels are one flat list, so an x past the right edge would otherwise
  /// read the next row's pixel.
  int at(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw RangeError(
        'the pixel ($x, $y) is outside the $width by $height capture',
      );
    }
    return pixels[y * width + x];
  }

  /// Throws unless the rectangle from ([l], [t]) to ([r], [b]), both
  /// corners included, is not empty and wholly inside the capture: checked
  /// before a measure reads any of it.
  void requireInside(int l, int t, int r, int b, String what) {
    if (l > r || t > b || l < 0 || t < 0 || r >= width || b >= height) {
      throw RangeError(
        '$what, ($l, $t) to ($r, $b), is not inside the $width by $height '
        'capture',
      );
    }
  }
}

Future<_Shot> _shot(WidgetTester tester) async {
  final view = tester.binding.renderViews.first;
  final layer = view.debugLayer! as OffsetLayer;
  // The root layer already scales by the device pixel ratio.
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

double _luminance(int c) {
  double lin(int v) {
    final s = v / 255;
    return s <= 0.04045 ? s / 12.92 : math.pow((s + 0.055) / 1.055, 2.4) * 1.0;
  }

  return 0.2126 * lin((c >> 16) & 255) +
      0.7152 * lin((c >> 8) & 255) +
      0.0722 * lin(c & 255);
}

/// WCAG's contrast ratio between two colours.
double _ratio(int a, int b) {
  final la = _luminance(a), lb = _luminance(b);
  final hi = math.max(la, lb), lo = math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/// The largest difference between two colours in any channel.
int _diff(int a, int b) {
  var most = 0;
  for (final s in [16, 8, 0]) {
    most = math.max(most, (((a >> s) & 255) - ((b >> s) & 255)).abs());
  }
  return most;
}

String _hex(int c) => '#${c.toRadixString(16).padLeft(6, '0').toUpperCase()}';

/// The physical rectangle of [finder]'s render box.
Rect _rect(WidgetTester tester, Finder finder) {
  final r = tester.getRect(finder);
  return Rect.fromLTRB(
    r.left * _dpr,
    r.top * _dpr,
    r.right * _dpr,
    r.bottom * _dpr,
  );
}

/// What the text measure found.
class _Text {
  _Text(this.colour, this.lowest, this.under, this.textPixels, this.core);

  /// The text's colour: the commonest colour of its pixels.
  final int colour;

  /// The lowest contrast of [colour] against what is above or below the
  /// text in any column the text is in, and that colour.
  final double lowest;
  final int under;

  /// Pixels that differ from what is round the text, and how many of them
  /// are exactly [colour].
  final int textPixels;
  final int core;

  @override
  String toString() =>
      'text ${_hex(colour)}, lowest ${lowest.toStringAsFixed(2)}:1 over '
      '${_hex(under)} ($core of $textPixels pixels the text colour)';
}

/// V01's text measure. [box] is the text's paragraph in physical pixels.
/// For each column the colours round the text are the pixels 6 above the
/// box and 6 below it; a pixel of the box that differs from both by more
/// than [over] (12) in some channel is a text pixel; the text's colour is the
/// commonest text pixel; and the contrast is the lowest, over every column
/// with a pixel of that colour, of the text's colour against either colour
/// round it there. A text within 12 of its background is not seen at 12:
/// `bad-half-theme`'s white title on its light section, 11 apart in a
/// channel, is measured with [over] at 2 (the spec, section 6).
_Text _textContrast(_Shot s, Rect box, {int over = 12}) {
  final l = box.left.floor(), r = box.right.ceil() - 1;
  final t = box.top.floor(), b = box.bottom.ceil() - 1;
  final above = t - 6, below = b + 6;
  // The whole box and the rows round it, every column, before any read.
  s.requireInside(
    l,
    above,
    r,
    below,
    'the text box $box with the rows 6 above and below it',
  );
  final counts = <int, int>{};
  var textPixels = 0;
  for (var x = l; x <= r; x++) {
    final up = s.at(x, above), down = s.at(x, below);
    for (var y = t; y <= b; y++) {
      final c = s.at(x, y);
      if (_diff(c, up) > over && _diff(c, down) > over) {
        textPixels++;
        counts[c] = (counts[c] ?? 0) + 1;
      }
    }
  }
  expect(textPixels, greaterThan(20), reason: 'no text found in $box');
  final colour = counts.entries
      .reduce((a, b) => a.value >= b.value ? a : b)
      .key;
  var lowest = double.infinity;
  var under = 0;
  for (var x = l; x <= r; x++) {
    var has = false;
    for (var y = t; y <= b && !has; y++) {
      has = s.at(x, y) == colour;
    }
    if (!has) continue;
    for (final c in [s.at(x, above), s.at(x, below)]) {
      final q = _ratio(colour, c);
      if (q < lowest) {
        lowest = q;
        under = c;
      }
    }
  }
  return _Text(colour, lowest, under, textPixels, counts[colour]!);
}

/// The picture measure: the picture's colour is the commonest colour in its
/// rectangle [box] that differs by more than 12 in some channel from the
/// colour round it, the pixel 6 to its left at its vertical middle; its
/// contrast is against that colour. More than 20 such pixels are required.
_Text _picture(_Shot s, Rect box) {
  final l = box.left.floor(), t = box.top.floor();
  final r = box.right.ceil() - 1, b = box.bottom.ceil() - 1;
  final rx = l - 6, ry = box.center.dy.round();
  // The pixel round the picture and the whole box, before any read.
  s.requireInside(rx, ry, rx, ry, 'the pixel round the picture');
  s.requireInside(l, t, r, b, 'the picture box $box');
  final round = s.at(rx, ry);
  final counts = <int, int>{};
  var n = 0;
  for (var y = t; y <= b; y++) {
    for (var x = l; x <= r; x++) {
      final c = s.at(x, y);
      if (_diff(c, round) > 12) {
        n++;
        counts[c] = (counts[c] ?? 0) + 1;
      }
    }
  }
  expect(n, greaterThan(20), reason: 'no picture found in $box');
  final colour = counts.entries
      .reduce((a, b) => a.value >= b.value ? a : b)
      .key;
  return _Text(colour, _ratio(colour, round), round, n, counts[colour]!);
}

/// The page's colour: 2 logical pixels from the screen's left edge, level
/// with the "Example" heading, where nothing is drawn.
int _pageColour(WidgetTester tester, _Shot s) {
  final heading = _rect(tester, find.text('Example'));
  return s.at((2 * _dpr).round(), heading.center.dy.round());
}

/// A section's own colour: 2 logical pixels inside its top left corner.
int _sectionColour(WidgetTester tester, _Shot s) {
  final r = _rect(tester, find.byType(Section));
  return s.at((r.left + 2 * _dpr).round(), (r.top + 2 * _dpr).round());
}

Finder _text(String text) => find.text(text).last;

/// The picture of [slug]'s file line.
Finder _image(String slug) => find.descendant(
  of: byId('v03-$slug-picture'),
  matching: find.byType(Image),
);

/// Checks the page shows [brightness]: the witness that the mode took, other
/// than anything measured.
void _expectPage(WidgetTester tester, _Shot s, Brightness brightness) {
  final page = _pageColour(tester, s);
  expect(
    _diff(page, _page[brightness]!),
    lessThanOrEqualTo(2),
    reason: 'the page is ${_hex(page)}, not ${brightness.name}',
  );
}

void _log(String line) {
  // ignore: avoid_print
  print('V03 $line');
}

/// The states every pixel test runs in: opened light, opened dark, and
/// opened light then turned dark while it runs, and back to light.
enum _When { light, dark, toDark, backToLight }

extension on _When {
  Brightness get brightness => switch (this) {
    _When.light || _When.backToLight => Brightness.light,
    _When.dark || _When.toDark => Brightness.dark,
  };
}

/// Opens [slug] and puts it in [when], checks the page shows it, and
/// returns a capture.
Future<_Shot> _openIn(WidgetTester tester, String slug, _When when) async {
  await _openForPixels(
    tester,
    slug,
    when == _When.dark ? Brightness.dark : Brightness.light,
  );
  if (when == _When.toDark || when == _When.backToLight) {
    // The example first shown light, as opened.
    _expectPage(tester, await _shot(tester), Brightness.light);
    await _change(tester, Brightness.dark);
  }
  if (when == _When.backToLight) {
    _expectPage(tester, await _shot(tester), Brightness.dark);
    await _change(tester, Brightness.light);
  }
  final s = await _shot(tester);
  _expectPage(tester, s, when.brightness);
  expect(
    Theme.of(tester.element(find.text('Example'))).brightness,
    when.brightness,
  );
  return s;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v03DarkLightThemes.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in v03DarkLightThemes.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      v03DarkLightThemes.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is a custom solution',
    );
  });

  test('the measure gives WCAG\'s ratios for known pairs', () {
    expect(_ratio(0x000000, 0xFFFFFF), closeTo(21, 0.01));
    expect(_ratio(0x767676, 0xFFFFFF), closeTo(4.54, 0.01));
    expect(_ratio(0x949494, 0xFFFFFF), closeTo(3.03, 0.01));
    expect(_ratio(0xFFFFFF, 0xFFFFFF), 1);
  });

  // The first Codex review of pull request 225 (on the web's measures; the
  // same shape here): the pixels are one flat list, so a box past the right
  // edge would read the next row's pixels. Every read and every box is
  // checked.
  test('no measure reads outside the capture: every edge, and a box that '
      'would wrap into the next row', () {
    // 60 by 40: white, black at the start of every row (what a wrapped read
    // would find), and a black bar inside (x 20 to 39, y 15 to 24).
    const w = 60, h = 40;
    final pixels = List<int>.filled(w * h, 0xFFFFFF);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < 12; x++) {
        pixels[y * w + x] = 0x000000;
      }
    }
    for (var y = 15; y < 25; y++) {
      for (var x = 20; x < 40; x++) {
        pixels[y * w + x] = 0x000000;
      }
    }
    final s = _Shot(w, h, pixels);
    for (final (x, y) in [(-1, 0), (0, -1), (w, 0), (0, h), (60, 12)]) {
      expect(() => s.at(x, y), throwsRangeError, reason: 'at($x, $y)');
    }
    expect(s.at(0, 0), 0x000000);
    expect(s.at(w - 1, h - 1), 0xFFFFFF);
    const inside = Rect.fromLTRB(18, 13, 42, 27);
    final cases = <String, Object Function()>{
      'a picture box wrapping past the right edge': () =>
          _picture(s, const Rect.fromLTRB(55, 12, 70, 18)),
      'a text box wholly past the right edge': () =>
          _textContrast(s, const Rect.fromLTRB(65, 15, 80, 25)),
      'a text box one past the right edge': () =>
          _textContrast(s, Rect.fromLTRB(18, 13, w + 1, 27)),
      'a text box one past the left edge': () =>
          _textContrast(s, const Rect.fromLTRB(-1, 13, 42, 27)),
      'a text box whose row above is above the top': () =>
          _textContrast(s, const Rect.fromLTRB(18, 5, 42, 27)),
      'a text box whose row below is below the bottom': () =>
          _textContrast(s, const Rect.fromLTRB(18, 13, 42, 35)),
      'a picture box one past the right edge': () =>
          _picture(s, Rect.fromLTRB(18, 13, w + 1, 27)),
      'a picture box one past the bottom': () =>
          _picture(s, Rect.fromLTRB(18, 13, 42, h + 1)),
      'a picture box above the top': () =>
          _picture(s, const Rect.fromLTRB(18, -1, 42, 27)),
      'a picture whose pixel round it is left of the capture': () =>
          _picture(s, const Rect.fromLTRB(5, 13, 42, 27)),
      'an empty box': () =>
          _textContrast(s, const Rect.fromLTRB(30, 15, 20, 25)),
    };
    for (final MapEntry(key: what, value: measure) in cases.entries) {
      expect(measure, throwsRangeError, reason: what);
    }
    expect(_textContrast(s, inside).lowest, closeTo(21, 0.01));
    expect(_picture(s, inside).lowest, closeTo(21, 0.01));
  });

  // The negative control of the page witness (_expectPage) every pixel test
  // relies on: on a page drawn light it fails for dark, and the other way
  // round; and a change of the platform's brightness turns it.
  testWidgets('the page witness fails for the mode the page is not drawn in', (
    tester,
  ) async {
    await _openForPixels(tester, 'good-material', Brightness.light);
    var s = await _shot(tester);
    _expectPage(tester, s, Brightness.light);
    expect(
      () => _expectPage(tester, s, Brightness.dark),
      throwsA(isA<TestFailure>()),
    );
    await _change(tester, Brightness.dark);
    s = await _shot(tester);
    _expectPage(tester, s, Brightness.dark);
    expect(
      () => _expectPage(tester, s, Brightness.light),
      throwsA(isA<TestFailure>()),
    );
  });

  group('good examples meet the guidelines', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          // The witness that the mode took: the app's theme has it.
          expect(
            Theme.of(tester.element(find.text('Example'))).brightness,
            brightness,
          );
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }
    }
  });

  // Every example, good and bad: at 200% text on a 320 by 640 screen no
  // layout overflows, and no text in the example is cut short.
  for (final example in v03DarkLightThemes.examples) {
    final slug = example.slug;
    testWidgets('$slug: at 200% text on a phone nothing overflows and no '
        'text is cut short', (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug, textScale: 2);
      expect(tester.takeException(), isNull);
      final widget = example.builder(
        tester.element(find.byType(ExampleScreen)),
      );
      final paragraphs = tester
          .renderObjectList<RenderParagraph>(
            find.descendant(
              of: find.byType(widget.runtimeType),
              matching: find.byType(RichText),
            ),
          )
          .toList();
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

  group('semantics', () {
    // What each example gives assistive technology, in order after the
    // "Example" heading: the same in light and in dark mode, for the good
    // and the bad alike (a colour is not in the tree).
    const nodes = {
      'good-material': ['Your files are backed up.', 'Last backup: today'],
      'bad-hard-coded': ['Your files are backed up.', 'Last backup: today'],
      'good-cupertino': ['Wi-Fi', 'Connected to Home.'],
      'bad-unresolved': ['Wi-Fi', 'Connected to Home.'],
      'good-tinted-image': ['Uploaded', 'report.pdf'],
      'bad-image': ['Uploaded', 'report.pdf'],
      'good-section-theme': ['Teal section', 'Wi-Fi'],
      'bad-forced-light': ['Teal section'],
      'bad-half-theme': ['Teal section', 'Wi-Fi'],
    };
    const ids = {
      'good-material': ['status', 'time'],
      'bad-hard-coded': ['status', 'time'],
      'good-cupertino': ['tile', 'line'],
      'bad-unresolved': ['tile', 'line'],
      'good-tinted-image': ['picture', 'file'],
      'bad-image': ['picture', 'file'],
      'good-section-theme': ['text', 'tile'],
      'bad-forced-light': ['text'],
      'bad-half-theme': ['text', 'tile'],
    };
    for (final slug in nodes.keys) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug: its nodes after the heading, in order, each one '
            'node with its identifier (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          // The witness that the mode took: the app's theme has it.
          expect(
            Theme.of(tester.element(find.text('Example'))).brightness,
            brightness,
          );
          final all = semanticsNodes(tester);
          final heading = all.indexWhere((d) => d.label == 'Example');
          expect(heading, isNot(-1));
          // The page's content ends where the app bar's nodes begin, which
          // the tree puts after it: Back, then the screen's title.
          final back = all.indexWhere((d) => d.label == 'Back');
          expect(back, greaterThan(heading));
          final after = [
            for (final d in all.sublist(heading + 1, back))
              if (d.label.isNotEmpty) d,
          ];
          expect(after.map((d) => d.label), nodes[slug]);
          for (final (i, name) in ids[slug]!.indexed) {
            expect(after[i].identifier, 'v03-$slug-$name');
            final isPicture = name == 'picture';
            expect(
              after[i].flagsCollection.isImage,
              isPicture,
              reason: '$slug $name is an image only if it is the picture',
            );
            expect(after[i].flagsCollection.isButton, isFalse);
            expect(after[i].hasAction(ui.SemanticsAction.tap), isFalse);
          }
          handle.dispose();
        });
      }
    }
  });

  group('pixels', () {
    for (final when in _When.values) {
      final mode = when.name;
      final dark = when.brightness == Brightness.dark;

      testWidgets('good-material: both lines 4.5:1 or more ($mode)', (
        tester,
      ) async {
        final s = await _openIn(tester, 'good-material', when);
        for (final t in ['Your files are backed up.', 'Last backup: today']) {
          final m = _textContrast(s, _rect(tester, _text(t)));
          _log('good-material $mode "$t": $m');
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
        }
      });

      testWidgets('bad-hard-coded: the first line under 4.5:1 in dark mode '
          'and 4.5:1 or more in light; the second 4.5:1 or more in both '
          '($mode)', (tester) async {
        final s = await _openIn(tester, 'bad-hard-coded', when);
        final status = _textContrast(
          s,
          _rect(tester, _text('Your files are backed up.')),
        );
        _log('bad-hard-coded $mode status: $status');
        if (dark) {
          expect(status.lowest, lessThan(4.5), reason: '$status');
          expect(status.lowest, greaterThan(1), reason: 'the line is drawn');
        } else {
          expect(status.lowest, greaterThanOrEqualTo(4.5), reason: '$status');
        }
        // The colour is the same Colors.black87 in both modes, laid over
        // the mode's page (it is 87% opaque).
        final blended =
            Color.alphaBlend(
              Colors.black87,
              Color(0xFF000000 | _page[when.brightness]!),
            ).toARGB32() &
            0xFFFFFF;
        expect(
          _diff(status.colour, blended),
          lessThanOrEqualTo(1),
          reason: 'Colors.black87 on the page, ${_hex(blended)}',
        );
        final time = _textContrast(
          s,
          _rect(tester, _text('Last backup: today')),
        );
        expect(time.lowest, greaterThanOrEqualTo(4.5), reason: 'time: $time');
      });

      testWidgets('good-cupertino: the tile\'s title and the line 4.5:1 or '
          'more ($mode)', (tester) async {
        final s = await _openIn(tester, 'good-cupertino', when);
        for (final t in ['Wi-Fi', 'Connected to Home.']) {
          final m = _textContrast(s, _rect(tester, _text(t)));
          _log('good-cupertino $mode "$t": $m');
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
        }
      });

      testWidgets('bad-unresolved: the line under 4.5:1 in dark mode and '
          '4.5:1 or more in light; the tile\'s title 4.5:1 or more in both '
          '($mode)', (tester) async {
        final s = await _openIn(tester, 'bad-unresolved', when);
        final line = _textContrast(
          s,
          _rect(tester, _text('Connected to Home.')),
        );
        _log('bad-unresolved $mode line: $line');
        expect(line.colour, 0x000000, reason: 'label\'s light colour');
        if (dark) {
          expect(line.lowest, lessThan(4.5), reason: '$line');
          expect(line.lowest, greaterThan(1), reason: 'the line is drawn');
        } else {
          expect(line.lowest, greaterThanOrEqualTo(4.5), reason: '$line');
        }
        final tile = _textContrast(s, _rect(tester, _text('Wi-Fi')));
        expect(tile.lowest, greaterThanOrEqualTo(4.5), reason: 'tile: $tile');
      });

      testWidgets('good-tinted-image: the picture 3:1 or more against the '
          'page, the file name 4.5:1 or more ($mode)', (tester) async {
        final s = await _openIn(tester, 'good-tinted-image', when);
        final p = _picture(s, _rect(tester, _image('good-tinted-image')));
        _log('good-tinted-image $mode picture: $p');
        expect(p.lowest, greaterThanOrEqualTo(3), reason: 'picture: $p');
        final f = _textContrast(s, _rect(tester, _text('report.pdf')));
        expect(f.lowest, greaterThanOrEqualTo(4.5), reason: 'file: $f');
      });

      testWidgets('bad-image: the picture under 3:1 against the page in dark '
          'mode and 3:1 or more in light; the file name 4.5:1 or more in '
          'both ($mode)', (tester) async {
        final s = await _openIn(tester, 'bad-image', when);
        final p = _picture(s, _rect(tester, _image('bad-image')));
        _log('bad-image $mode picture: $p');
        expect(p.colour, 0x000000, reason: 'the picture\'s own black');
        if (dark) {
          expect(p.lowest, lessThan(3), reason: '$p');
        } else {
          expect(p.lowest, greaterThanOrEqualTo(3), reason: '$p');
        }
        final f = _textContrast(s, _rect(tester, _text('report.pdf')));
        expect(f.lowest, greaterThanOrEqualTo(4.5), reason: 'file: $f');
      });

      testWidgets('good-section-theme: the section in the mode\'s brightness, '
          'its text and its tile\'s title 4.5:1 or more on it ($mode)', (
        tester,
      ) async {
        final s = await _openIn(tester, 'good-section-theme', when);
        final section = _sectionColour(tester, s);
        _log('good-section-theme $mode section ${_hex(section)}');
        expect(
          _luminance(section) < 0.05,
          dark,
          reason: 'the section is ${_hex(section)}',
        );
        for (final t in ['Teal section', 'Wi-Fi']) {
          final m = _textContrast(s, _rect(tester, _text(t)));
          _log('good-section-theme $mode "$t": $m');
          expect(m.under, section, reason: '"$t" measured on the section');
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
        }
      });

      testWidgets('bad-forced-light: the section light in both modes, while '
          'the page follows the mode; its text 4.5:1 or more on it ($mode)', (
        tester,
      ) async {
        final s = await _openIn(tester, 'bad-forced-light', when);
        final section = _sectionColour(tester, s);
        _log('bad-forced-light $mode section ${_hex(section)}');
        expect(
          _luminance(section),
          greaterThan(0.8),
          reason: 'the section is ${_hex(section)}',
        );
        final m = _textContrast(s, _rect(tester, _text('Teal section')));
        expect(m.under, section);
        expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
      });

      testWidgets('bad-half-theme: in dark mode the tile\'s title under 4.5:1 '
          'on the light section and the section\'s text 4.5:1 or more; in '
          'light both 4.5:1 or more ($mode)', (tester) async {
        final s = await _openIn(tester, 'bad-half-theme', when);
        final section = _sectionColour(tester, s);
        expect(_luminance(section), greaterThan(0.8));
        final tile = _textContrast(s, _rect(tester, _text('Wi-Fi')), over: 2);
        _log('bad-half-theme $mode section ${_hex(section)} tile: $tile');
        expect(tile.under, section);
        if (dark) {
          expect(tile.colour, 0xFFFFFF, reason: 'label\'s dark colour');
          expect(tile.lowest, lessThan(4.5), reason: '$tile');
        } else {
          expect(tile.lowest, greaterThanOrEqualTo(4.5), reason: '$tile');
        }
        final text = _textContrast(s, _rect(tester, _text('Teal section')));
        expect(text.lowest, greaterThanOrEqualTo(4.5), reason: 'text: $text');
      });
    }
  });

  // FL-530, each case on its own in the app's themes: written to fail when
  // a nested Theme gives its Cupertino widgets its own brightness.
  group('limitations', () {
    Future<void> pumpAlone(
      WidgetTester tester,
      Brightness brightness,
      Widget Function(BuildContext context) child,
    ) async {
      tester.view.physicalSize = const Size(400 * _dpr, 400 * _dpr);
      tester.view.devicePixelRatio = _dpr;
      addTearDown(tester.view.reset);
      tester.platformDispatcher.platformBrightnessTestValue = brightness;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      // The catalog app's themes, as lib/app/app.dart gives them.
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(colorSchemeSeed: Colors.indigo),
          darkTheme: ThemeData(
            colorSchemeSeed: Colors.indigo,
            brightness: Brightness.dark,
          ),
          home: Scaffold(
            body: Padding(
              padding: const EdgeInsets.all(40),
              child: Builder(builder: child),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    Widget section(ThemeData data, {bool cupertinoTheme = false}) {
      const tile = CupertinoListTile(title: Text('Wi-Fi'));
      return Theme(
        data: data,
        child: Material(
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: cupertinoTheme
                ? CupertinoTheme(
                    data: MaterialBasedCupertinoThemeData(materialTheme: data),
                    child: tile,
                  )
                : tile,
          ),
        ),
      );
    }

    final dark = ThemeData(
      colorSchemeSeed: Colors.indigo,
      brightness: Brightness.dark,
    );
    final light = ThemeData(colorSchemeSeed: Colors.teal);

    for (final (name, outer, data, cupertinoTheme, fails) in [
      ('a dark Theme in light mode', Brightness.light, dark, false, true),
      (
        'a dark Theme with cupertinoOverrideTheme in light mode',
        Brightness.light,
        dark.copyWith(
          cupertinoOverrideTheme: const CupertinoThemeData(
            brightness: Brightness.dark,
          ),
        ),
        false,
        true,
      ),
      ('a light Theme in dark mode', Brightness.dark, light, false, true),
      (
        'a dark Theme in light mode, the tile under a CupertinoTheme from it '
            '(the workaround)',
        Brightness.light,
        dark,
        true,
        false,
      ),
      (
        'a light Theme in dark mode, the tile under a CupertinoTheme from it '
            '(the workaround)',
        Brightness.dark,
        light,
        true,
        false,
      ),
    ]) {
      testWidgets('FL-530: $name: the tile is drawn for the '
          '${fails ? 'outer' : 'section\'s'} brightness', (tester) async {
        await pumpAlone(
          tester,
          outer,
          (_) => section(data, cupertinoTheme: cupertinoTheme),
        );
        final tileContext = tester.element(find.text('Wi-Fi'));
        expect(Theme.of(tileContext).brightness, data.brightness);
        expect(
          CupertinoTheme.brightnessOf(tileContext),
          fails ? outer : data.brightness,
        );
        final s = await _shot(tester);
        final m = _textContrast(
          s,
          _rect(tester, find.text('Wi-Fi')),
          over: fails ? 2 : 12,
        );
        _log('FL-530 $name: $m');
        if (fails) {
          expect(m.lowest, lessThan(4.5), reason: '$m');
        } else {
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
        }
      });
    }
  });
}

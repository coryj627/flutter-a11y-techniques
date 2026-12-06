import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v02_high_contrast/examples.dart';
import 'package:flutter_a11y_techniques/techniques/v02_high_contrast/v02_high_contrast.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V02 High contrast preference (docs/specs/V02-high-contrast.md,
/// section 6). The platform's request for more contrast is a test value of
/// the test's platform dispatcher (`FakeAccessibilityFeatures(highContrast:
/// true)`), whose setter tells the framework as the engine does; which
/// system setting sets it is not seen here (the engine is not run). Every
/// contrast is read from the pixels Flutter draws, with V01's measures,
/// copied: the app's layer tree is captured at a device pixel ratio of 3,
/// and each text or edge is measured where it is drawn ([_textContrast],
/// [_edge]). The font of the widget tests draws every letter as a solid
/// box, so a text's colour is its boxes' colour.

const _good = ['good-material', 'good-cupertino'];
const _bad = [
  'bad-ignores-preference',
  'bad-hovered-error',
  'bad-no-contrast-variant',
];
const _material = [
  'good-material',
  'bad-ignores-preference',
  'bad-hovered-error',
];
const _cupertino = ['good-cupertino', 'bad-no-contrast-variant'];

/// The texts of the Material form, and of the Cupertino field.
const _formTexts = ['We reply within two days.', 'Email', 'Required', 'Send'];

/// `bad-hovered-error`'s error.
const _error = 'Not valid';

/// The texts of [slug]'s example.
List<String> _textsOf(String slug) => _material.contains(slug)
    ? [..._formTexts, if (slug == 'bad-hovered-error') _error]
    : _fieldTexts;
const _fieldTexts = ['Email', 'Required'];

/// The device pixel ratio of the pixel tests.
const _dpr = 3.0;

/// The four presentations: light and dark, each without and with the
/// request for more contrast.
const _modes = [
  (Brightness.light, false),
  (Brightness.light, true),
  (Brightness.dark, false),
  (Brightness.dark, true),
];

String _name(Brightness b, bool hc) =>
    '${b.name}${hc ? ', more contrast' : ''}';

/// Opens [slug] with [brightness], [hc] as the platform's request for more
/// contrast, and [textScale].
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  bool hc = false,
  double textScale = 1,
}) async {
  // A second example in the same test needs an app of its own: the app's
  // Navigator keeps its first route otherwise.
  await tester.pumpWidget(const SizedBox.shrink());
  await openExample(
    tester,
    v02HighContrast,
    slug,
    brightness: brightness,
    textScale: textScale,
    accessibilityFeatures: FakeAccessibilityFeatures(highContrast: hc),
  );
}

/// Opens [slug] on a screen of 400 by 800 logical pixels at [_dpr].
Future<void> _openForPixels(
  WidgetTester tester,
  String slug,
  Brightness brightness,
  bool hc,
) async {
  tester.view.physicalSize = const Size(400 * _dpr, 800 * _dpr);
  tester.view.devicePixelRatio = _dpr;
  addTearDown(tester.view.reset);
  await _open(tester, slug, brightness: brightness, hc: hc);
}

/// Sets the platform's request for more contrast while the example is open.
Future<void> _setHighContrast(WidgetTester tester, bool hc) async {
  tester.platformDispatcher.accessibilityFeaturesTestValue =
      FakeAccessibilityFeatures(highContrast: hc);
  await tester.pumpAndSettle();
}

/// What the example's own context is told: the witness that the request
/// reached it, other than the pixels.
bool _told(WidgetTester tester, String slug) {
  final type = _material.contains(slug) ? ContactForm : CupertinoEmailField;
  return MediaQuery.highContrastOf(tester.element(find.byType(type)));
}

// --- Pixels: V01's measures, copied (V01's spec, section 6) ---------------

/// A capture of the screen, as 0xRRGGBB per pixel.
class _Shot {
  _Shot(this.width, this.height, this.pixels);

  final int width;
  final int height;
  final List<int> pixels;

  /// The pixel at ([x], [y]); throws for one outside the capture, which
  /// flat indexing would otherwise read from another row.
  int at(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw RangeError(
        'pixel ($x, $y) is outside the $width by $height capture',
      );
    }
    return pixels[y * width + x];
  }

  /// Throws unless [r] (in pixels) lies wholly inside the capture.
  void contains(Rect r, String what) {
    if (r.left < 0 || r.top < 0 || r.right > width || r.bottom > height) {
      throw RangeError(
        '$what, $r, is not inside the $width by $height capture',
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

  final int colour;
  final double lowest;
  final int under;
  final int textPixels;
  final int core;

  @override
  String toString() =>
      'text ${_hex(colour)}, lowest ${lowest.toStringAsFixed(2)}:1 over '
      '${_hex(under)} ($core of $textPixels pixels the text colour)';
}

/// The text measure: [box] is the text's paragraph in physical pixels. For
/// each column the colours round the text are the pixels 6 above the box
/// and 6 below it; a pixel of the box that differs from both by more than
/// 12 in some channel is a text pixel; the text's colour is the commonest
/// text pixel; and the contrast is the lowest, over every column with a
/// pixel of that colour, of the text's colour against either colour round
/// it there.
_Text _textContrast(_Shot s, Rect box) {
  final l = box.left.floor(), r = box.right.ceil() - 1;
  final t = box.top.floor(), b = box.bottom.ceil() - 1;
  final above = t - 6, below = b + 6;
  s.contains(
    Rect.fromLTRB(l.toDouble(), above.toDouble(), r + 1.0, below + 1.0),
    'the text box with the rows 6 above and below it',
  );
  final counts = <int, int>{};
  var textPixels = 0;
  for (var x = l; x <= r; x++) {
    final up = s.at(x, above), down = s.at(x, below);
    for (var y = t; y <= b; y++) {
      final c = s.at(x, y);
      if (_diff(c, up) > 12 && _diff(c, down) > 12) {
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

/// What the edge measure found.
class _Edge {
  _Edge(this.start, this.edge, this.end);

  final int start, edge, end;

  double get outside => _ratio(edge, start);
  double get inside => _ratio(edge, end);

  @override
  String toString() =>
      'edge ${_hex(edge)}: ${outside.toStringAsFixed(2)}:1 against '
      '${_hex(start)}, ${inside.toStringAsFixed(2)}:1 against ${_hex(end)}';
}

/// The edge measure: from [from], a physical pixel outside the control,
/// [steps] physical pixels in the direction ([dx], [dy]); the edge is the
/// pixel on the way that contrasts most with the first, and it is taken
/// against the first and against the last.
_Edge _edge(_Shot s, Offset from, int dx, int dy, int steps) {
  final x0 = from.dx.round(), y0 = from.dy.round();
  s.at(x0 + dx * steps, y0 + dy * steps); // the walk's far end, inside
  final start = s.at(x0, y0);
  var edge = start;
  for (var i = 1; i <= steps; i++) {
    final c = s.at(x0 + dx * i, y0 + dy * i);
    if (_ratio(c, start) > _ratio(edge, start)) edge = c;
  }
  return _Edge(start, edge, s.at(x0 + dx * steps, y0 + dy * steps));
}

Finder _text(String text) => find.text(text).last;

/// Every text and edge of [slug]'s example measured on the screen now.
class _Measures {
  _Measures(this.texts, this.edges);

  final Map<String, _Text> texts;
  final Map<String, _Edge> edges;

  /// The measured colours, in a fixed order: what must not change.
  List<int> get colours => [
    for (final t in texts.values) t.colour,
    for (final e in edges.values) e.edge,
  ];

  @override
  String toString() => [
    for (final e in texts.entries) '"${e.key}" ${e.value}',
    for (final e in edges.entries) '${e.key} ${e.value}',
  ].join('; ');
}

Future<_Measures> _measure(WidgetTester tester, String slug) async {
  final s = await _shot(tester);
  if (_material.contains(slug)) {
    final field = _rect(tester, byId('v02-$slug-email'));
    final send = _rect(tester, byId('v02-$slug-send'));
    // The field's edge: in from 12 physical pixels left of the field, along
    // the line half way down its box above the error (the label sits 12
    // logical pixels inside the edge, beyond the walk's 30 pixels).
    final outline = tester.getRect(find.byType(InputDecorator).last);
    final mid = (outline.top + 28) * _dpr;
    return _Measures(
      {
        for (final t in _textsOf(slug))
          t: _textContrast(s, _rect(tester, _text(t))),
      },
      {
        'field edge': _edge(s, Offset(field.left - 12, mid), 1, 0, 30),
        'button outline': _edge(
          s,
          Offset(send.left - 6, send.center.dy),
          1,
          0,
          30,
        ),
      },
    );
  }
  final field = _rect(tester, byId('v02-$slug-email'));
  return _Measures(
    {for (final t in _fieldTexts) t: _textContrast(s, _rect(tester, _text(t)))},
    {
      // From the page into the field, left of the placeholder.
      'field edge': _edge(
        s,
        Offset(field.left - 12, field.center.dy),
        1,
        0,
        30,
      ),
    },
  );
}

/// The page's colour in each brightness: the app's scheme's surface, which
/// the request for more contrast does not change.
const _pageColours = {Brightness.light: 0xFBF8FF, Brightness.dark: 0x121318};

/// The witness that what was asked for is what was drawn, before anything
/// is measured: the example's own context is told [b] and [hc], and the
/// screen's page, a corner where nothing else is drawn, is [b]'s page
/// colour. Fails otherwise (the reviews of V01 and V03, 2026-12-03: a test
/// that asks for a brightness must show it was drawn).
Future<void> _expectRendered(
  WidgetTester tester,
  String slug,
  Brightness b,
  bool hc,
) async {
  final type = _material.contains(slug) ? ContactForm : CupertinoEmailField;
  final context = tester.element(find.byType(type));
  expect(MediaQuery.platformBrightnessOf(context), b, reason: 'told $b');
  expect(_told(tester, slug), hc, reason: 'the example is told $hc');
  await _expectPage(tester, b);
}

/// The page drawn is [b]'s page colour, read from the screen.
Future<void> _expectPage(WidgetTester tester, Brightness b) async {
  final s = await _shot(tester);
  final page = s.at(2, s.height - 4);
  expect(
    _hex(page),
    _hex(_pageColours[b]!),
    reason: 'the page drawn in ${b.name}',
  );
}

Future<_Measures> _measured(
  WidgetTester tester,
  String slug,
  Brightness b,
  bool hc,
) async {
  await _openForPixels(tester, slug, b, hc);
  await _expectRendered(tester, slug, b, hc);
  final m = await _measure(tester, slug);
  // ignore: avoid_print
  print('V02 $slug ${_name(b, hc)}: $m');
  return m;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v02HighContrast.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in v02HighContrast.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      v02HighContrast.examples.where((e) => e.isCustomSolution),
      isEmpty,
      reason: 'no good example is flagged a custom solution',
    );
  });

  test('the measure gives WCAG\'s ratios for known pairs', () {
    expect(_ratio(0x000000, 0xFFFFFF), closeTo(21, 0.01));
    expect(_ratio(0x767676, 0xFFFFFF), closeTo(4.54, 0.01));
    expect(_ratio(0x949494, 0xFFFFFF), closeTo(3.03, 0.01));
    expect(_ratio(0xFFFFFF, 0xFFFFFF), 1);
  });

  group('good examples meet the guidelines', () {
    for (final slug in _good) {
      for (final (b, hc) in _modes) {
        testWidgets('$slug (${_name(b, hc)})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: b, hc: hc);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }
    }
  });

  // Every example, with and without the request: at 200% text on a 320 by
  // 640 screen no layout overflows, and no text in the example is cut short.
  for (final example in v02HighContrast.examples) {
    for (final hc in [false, true]) {
      final slug = example.slug;
      testWidgets('$slug${hc ? ' (more contrast)' : ''}: at 200% text on a '
          'phone nothing overflows and no text is cut short', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, hc: hc, textScale: 2);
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
  }

  group('semantics', () {
    for (final slug in _material) {
      for (final hc in [false, true]) {
        testWidgets('$slug${hc ? ' (more contrast)' : ''}: a text field named '
            '"Email", and a button "Send"', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, hc: hc);
          final email = dataById('v02-$slug-email');
          expect(email.flagsCollection.isTextField, isTrue);
          // The error joins the field's node (TestId's MergeSemantics,
          // FL-183); the hint does not, at rest.
          expect(
            email.label,
            slug == 'bad-hovered-error' ? 'Email\n$_error' : 'Email',
          );
          final send = dataById('v02-$slug-send');
          expect(send.flagsCollection.isButton, isTrue);
          expect(send.label, 'Send');
          handle.dispose();
        });
      }
    }

    for (final slug in _cupertino) {
      for (final hc in [false, true]) {
        testWidgets('$slug${hc ? ' (more contrast)' : ''}: the field is named '
            '"Email", and the label above it is not a node of its own', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, hc: hc);
          final email = dataById('v02-$slug-email');
          expect(email.flagsCollection.isTextField, isTrue);
          expect(email.label, 'Email\nRequired');
          expect(
            semanticsNodes(tester).where((d) => d.label.startsWith('Email')),
            hasLength(1),
          );
          handle.dispose();
        });
      }
    }
  });

  group('the witnesses themselves', () {
    // Forced wrong: the rendered-page witness must fail when the page drawn
    // is not the one claimed, and the pixel accessor must refuse a pixel
    // outside the capture (flat indexing would read another row).
    testWidgets('the rendered-page witness fails for a brightness or a '
        'request that was not drawn', (tester) async {
      await _openForPixels(tester, 'good-material', Brightness.light, false);
      await _expectRendered(tester, 'good-material', Brightness.light, false);
      for (final (b, hc) in [
        (Brightness.dark, false),
        (Brightness.light, true),
      ]) {
        var failed = false;
        try {
          await _expectRendered(tester, 'good-material', b, hc);
        } on TestFailure {
          failed = true;
        }
        expect(failed, isTrue, reason: 'claimed ${_name(b, hc)}');
      }
      // The drawn page alone: a light page is not dark's.
      var pageFailed = false;
      try {
        await _expectPage(tester, Brightness.dark);
      } on TestFailure {
        pageFailed = true;
      }
      expect(pageFailed, isTrue, reason: 'a light page read as dark');
    });

    test('the pixel accessor refuses a pixel or a rectangle outside the '
        'capture', () {
      final s = _Shot(3, 2, List<int>.generate(6, (i) => i));
      expect(s.at(2, 1), 5);
      for (final (x, y) in [(-1, 0), (3, 0), (0, 2), (0, -1)]) {
        expect(() => s.at(x, y), throwsRangeError, reason: '($x, $y)');
      }
      s.contains(const Rect.fromLTRB(0, 0, 3, 2), 'the whole capture');
      expect(
        () => s.contains(const Rect.fromLTRB(1, 0, 4, 2), 'one column out'),
        throwsRangeError,
      );
    });

    testWidgets('a hover on the button is not the field hovered, a hover '
        'on the field leaves the button as at rest, and no press leaves '
        'it as hovered', (tester) async {
      await _openForPixels(tester, 'good-material', Brightness.light, false);
      final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
      await mouse.addPointer(location: Offset.zero);
      addTearDown(mouse.removePointer);
      // The button's fill: a point inside its outline, left of its text.
      int fill(_Shot s) {
        final r = _rect(tester, byId('v02-good-material-send'));
        return s.at((r.left + 6 * _dpr).round(), r.center.dy.round());
      }

      final rest = fill(await _shot(tester));
      // The mouse on the field: the button's fill is as at rest.
      await mouse.moveTo(tester.getCenter(byId('v02-good-material-email')));
      await tester.pumpAndSettle();
      expect(fill(await _shot(tester)), rest, reason: 'the field hovered');
      // The mouse on the button: the field is not hovered.
      await mouse.moveTo(tester.getCenter(byId('v02-good-material-send')));
      await tester.pumpAndSettle();
      expect(
        tester
            .widget<InputDecorator>(find.byType(InputDecorator).last)
            .isHovering,
        isFalse,
      );
      final hovered = fill(await _shot(tester));
      expect(hovered, isNot(rest), reason: 'the button hovered');
      // No press: a pause with the mouse still on the button leaves the
      // fill as hovered, so the press witness needs the press.
      await tester.pump(const Duration(milliseconds: 300));
      expect(fill(await _shot(tester)), hovered, reason: 'no press');
      // A focus with no hover changes the fill as well, so the hover
      // witness needs "not focused" too: the mouse off, Tab to the button.
      await mouse.moveTo(Offset.zero);
      await tester.pumpAndSettle();
      await tabTo(tester, 'v02-good-material-send');
      await tester.pumpAndSettle();
      expect(fill(await _shot(tester)), isNot(rest), reason: 'focused');
      expect(_focusedIn(tester, 'v02-good-material-send'), isTrue);
    });

    // The held gate's negative controls (the fourth review of pull request
    // 226): from the baseline of the button focused by Tab and hovered,
    // the same 2.1 s with no press, and a press let go at once, leave the
    // fill as the baseline, so the gate (the fill changed from it) fails
    // for both; a press held changes it, and letting go brings it back.
    // And a finger's tap let go at once leaves the button as at rest.
    for (final b in Brightness.values) {
      for (final hc in [false, true]) {
        testWidgets('the held gate refuses focus and hover alone, and a '
            'press let go early (${_name(b, hc)})', (tester) async {
          await _openForPixels(tester, 'good-material', b, hc);
          const id = 'v02-good-material-send';
          final mouse = await tester.createGesture(
            kind: PointerDeviceKind.mouse,
          );
          await mouse.addPointer(location: Offset.zero);
          addTearDown(mouse.removePointer);
          int fill(_Shot s) {
            final r = _rect(tester, byId(id));
            return s.at((r.left + 6 * _dpr).round(), r.center.dy.round());
          }

          Future<void> wait() async {
            for (var i = 0; i < 14; i++) {
              await tester.pump(const Duration(milliseconds: 150));
            }
          }

          final base = await _heldBaseline(tester, mouse, id, fill);
          await wait();
          expect(fill(await _shot(tester)), base, reason: 'no press');
          final early = await tester.startGesture(
            tester.getCenter(byId(id)),
            kind: PointerDeviceKind.mouse,
          );
          await early.up();
          await wait();
          expect(fill(await _shot(tester)), base, reason: 'let go early');
          final held = await tester.startGesture(
            tester.getCenter(byId(id)),
            kind: PointerDeviceKind.mouse,
          );
          await wait();
          expect(fill(await _shot(tester)), isNot(base), reason: 'held');
          await held.up();
          await tester.pumpAndSettle();
          expect(fill(await _shot(tester)), base, reason: 'let go');
          // A finger's press, whose baseline is the button at rest: let go
          // at once and shot after the same 300 ms as a press, the fill is
          // as at rest, so the finger's gate fails for it too.
          await mouse.moveTo(Offset.zero);
          await tester.pumpAndSettle();
          FocusManager.instance.primaryFocus?.unfocus();
          await tester.pumpAndSettle();
          final rest = fill(await _shot(tester));
          final tap = await tester.startGesture(
            tester.getCenter(byId(id)),
            kind: PointerDeviceKind.touch,
          );
          await tap.up();
          for (var i = 0; i < 2; i++) {
            await tester.pump(const Duration(milliseconds: 150));
          }
          expect(
            fill(await _shot(tester)),
            rest,
            reason: 'a finger let go early',
          );
        });
      }
    }
  });

  group('pixels', () {
    for (final b in Brightness.values) {
      final mode = b.name;

      for (final slug in _good) {
        testWidgets('$slug: without the request every text 4.5:1 or more and '
            'every edge 3:1 or more; with it every text 7:1 or more, each '
            'text and edge at least as strong as without, and the field\'s '
            'colours changed ($mode)', (tester) async {
          final off = await _measured(tester, slug, b, false);
          final on = await _measured(tester, slug, b, true);
          for (final e in off.texts.entries) {
            expect(e.value.lowest, greaterThanOrEqualTo(4.5), reason: e.key);
          }
          for (final e in off.edges.entries) {
            expect(e.value.outside, greaterThanOrEqualTo(3), reason: e.key);
          }
          for (final e in on.texts.entries) {
            expect(e.value.lowest, greaterThanOrEqualTo(7), reason: e.key);
            expect(
              e.value.lowest,
              greaterThanOrEqualTo(off.texts[e.key]!.lowest - 0.01),
              reason: '"${e.key}" weaker with the request',
            );
          }
          for (final e in on.edges.entries) {
            expect(e.value.outside, greaterThanOrEqualTo(3), reason: e.key);
            expect(
              e.value.outside,
              greaterThanOrEqualTo(off.edges[e.key]!.outside - 0.01),
              reason: '${e.key} weaker with the request',
            );
            expect(e.value.edge, isNot(off.edges[e.key]!.edge), reason: e.key);
          }
          // The colours the request is for: the field's own.
          final changed = slug == 'good-material'
              ? ['Email', 'Required', 'Send']
              : ['Required'];
          for (final t in changed) {
            expect(
              on.texts[t]!.colour,
              isNot(off.texts[t]!.colour),
              reason: '"$t" did not change',
            );
          }
        });

        if (slug == 'good-cupertino') {
          testWidgets('good-cupertino: the placeholder 4.5:1 or more on the '
              'field without the request and 7:1 or more with it, and the '
              'edge 3:1 against the field ($mode)', (tester) async {
            for (final hc in [false, true]) {
              final m = await _measured(tester, slug, b, hc);
              final field = _rect(tester, byId('v02-$slug-email'));
              final s = await _shot(tester);
              final inside = s.at(
                (field.left + 3 * _dpr).round(),
                (field.top + 3 * _dpr).round(),
              );
              expect(
                _ratio(m.texts['Required']!.colour, inside),
                greaterThanOrEqualTo(hc ? 7 : 4.5),
              );
              expect(
                _ratio(m.edges['field edge']!.edge, inside),
                greaterThanOrEqualTo(3),
              );
            }
          });
        }
      }

      for (final (bad, good) in [
        ('bad-ignores-preference', 'good-material'),
        ('bad-no-contrast-variant', 'good-cupertino'),
      ]) {
        testWidgets('$bad: with the request every colour is as without it, '
            'though the example is told; $good, with the same request, '
            'changes ($mode)', (tester) async {
          final off = await _measured(tester, bad, b, false);
          final on = await _measured(tester, bad, b, true);
          // Defect: nothing drawn answers the request.
          expect(on.colours, off.colours, reason: '$on');
          for (final e in on.texts.entries) {
            expect(e.value.lowest, greaterThanOrEqualTo(4.5), reason: e.key);
          }
          final goodOff = await _measured(tester, good, b, false);
          final goodOn = await _measured(tester, good, b, true);
          expect(goodOn.colours, isNot(goodOff.colours));
        });
      }
    }

    // bad-hovered-error's defect, which needs a pointer: hovered, with the
    // request, the field's label and its edge are drawn in
    // onErrorContainer, about 1:1 against the page (FL-522). Without the
    // request, the same hover is the positive control: the label stays
    // 4.5:1 or more. At rest, with the request, the label, the error, and
    // the edge are 7:1 or more. The hover is witnessed by the field's own
    // InputDecorator, told isHovering, other than by the pixels.
    for (final b in Brightness.values) {
      testWidgets('bad-hovered-error: at rest with the request the label, '
          'the error and the edge 7:1 or more; hovered, about 1:1, and '
          'without the request, hovered, 4.5:1 or more (${b.name})', (
        tester,
      ) async {
        for (final hc in [true, false]) {
          final rest = await _measured(tester, 'bad-hovered-error', b, hc);
          if (hc) {
            for (final t in ['Email', _error]) {
              expect(rest.texts[t]!.lowest, greaterThanOrEqualTo(7), reason: t);
            }
            expect(rest.edges['field edge']!.outside, greaterThanOrEqualTo(7));
          }
          final mouse = await tester.createGesture(
            kind: PointerDeviceKind.mouse,
          );
          await mouse.addPointer(location: Offset.zero);
          await mouse.moveTo(
            tester.getCenter(byId('v02-bad-hovered-error-email')),
          );
          await tester.pumpAndSettle();
          expect(
            tester
                .widget<InputDecorator>(find.byType(InputDecorator).last)
                .isHovering,
            isTrue,
            reason: 'the field is hovered',
          );
          final s = await _shot(tester);
          final page = s.at(2, (tester.view.physicalSize.height - 4).round());
          final label = _rect(tester, _text('Email'));
          var strongest = 1.0;
          for (var y = label.top.floor(); y < label.bottom.ceil(); y++) {
            for (var x = label.left.floor(); x < label.right.ceil(); x++) {
              strongest = math.max(strongest, _ratio(s.at(x, y), page));
            }
          }
          final outline = tester.getRect(find.byType(InputDecorator).last);
          final field = _rect(tester, byId('v02-bad-hovered-error-email'));
          final edge = _edge(
            s,
            Offset(field.left - 12, (outline.top + 28) * _dpr),
            1,
            0,
            30,
          );
          // ignore: avoid_print
          print(
            'V02 bad-hovered-error hovered ${_name(b, hc)}: label strongest '
            'pixel ${strongest.toStringAsFixed(2)}:1 against ${_hex(page)}; $edge',
          );
          if (hc) {
            // Defect: written to fail when the hovered label or edge
            // reaches 1.5:1.
            expect(strongest, lessThan(1.5), reason: 'label');
            expect(edge.outside, lessThan(1.5), reason: '$edge');
          } else {
            final m = _textContrast(s, label);
            expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
            expect(edge.outside, greaterThanOrEqualTo(3), reason: '$edge');
          }
          await mouse.removePointer();
          await tester.pumpAndSettle();
        }
      });
    }

    for (final (slug, follows) in [
      ('good-material', true),
      ('good-cupertino', true),
      ('bad-ignores-preference', false),
      ('bad-no-contrast-variant', false),
    ]) {
      testWidgets('$slug: the request turned on and off while it is open '
          '${follows ? 'is followed' : 'changes nothing drawn, though the '
                    'example is told'}', (tester) async {
        await _openForPixels(tester, slug, Brightness.light, false);
        await _expectRendered(tester, slug, Brightness.light, false);
        final before = await _measure(tester, slug);
        await _setHighContrast(tester, true);
        expect(_told(tester, slug), isTrue);
        final on = await _measure(tester, slug);
        if (follows) {
          expect(on.colours, isNot(before.colours));
        } else {
          expect(on.colours, before.colours);
        }
        await _setHighContrast(tester, false);
        expect(_told(tester, slug), isFalse);
        final off = await _measure(tester, slug);
        expect(off.colours, before.colours);
      });
    }

    // States, with and without the request: each control's text 4.5:1 or
    // more focused, hovered, pressed by a finger, and held by a mouse, and
    // with the request 7:1 or more; the focused field's edge 3:1 or more.
    // Each state has its own witness, never the measured text: focus, the
    // primary focus inside the control; the field hovered, its
    // InputDecorator's isHovering; the button hovered, its fill (a point
    // inside its outline, clear of the text) changed from rest; pressed by
    // a finger, the fill changed from rest (a finger cannot hover); held by
    // a mouse, the fill changed from the same button only hovered. A press
    // is measured on the button only: the field has no pressed state.
    for (final (b, hc) in _modes) {
      for (final state in [
        'focused',
        'hovered',
        'pressed',
        'held 2 s by a mouse',
      ]) {
        testWidgets('good-material: each control\'s text when $state '
            '(${_name(b, hc)})', (tester) async {
          await _openForPixels(tester, 'good-material', b, hc);
          await _expectRendered(tester, 'good-material', b, hc);
          final mouse = await tester.createGesture(
            kind: PointerDeviceKind.mouse,
          );
          await mouse.addPointer(location: Offset.zero);
          addTearDown(mouse.removePointer);
          for (final (id, label) in [
            ('v02-good-material-email', 'Email'),
            ('v02-good-material-send', 'Send'),
          ]) {
            final isButton = id.endsWith('send');
            if (!isButton && (state == 'pressed' || state.startsWith('held'))) {
              continue;
            }
            // The button's fill: a point inside its outline, left of the
            // text, in the middle of its height.
            int fill(_Shot s) {
              final r = _rect(tester, byId(id));
              return s.at((r.left + 6 * _dpr).round(), r.center.dy.round());
            }

            final rest = fill(await _shot(tester));
            if (state == 'focused') {
              await tabTo(tester, id);
              await tester.pumpAndSettle();
              final focused = FocusManager.instance.primaryFocus?.context;
              expect(
                focused != null &&
                    find
                        .descendant(
                          of: byId(id),
                          matching: find.byWidget(focused.widget),
                        )
                        .evaluate()
                        .isNotEmpty,
                isTrue,
                reason: '$id has the primary focus',
              );
            }
            if (state == 'hovered') {
              await mouse.moveTo(tester.getCenter(byId(id)));
              await tester.pumpAndSettle();
              if (isButton) {
                expect(
                  fill(await _shot(tester)),
                  isNot(rest),
                  reason: 'the hovered button\'s fill changed from rest',
                );
                // A focus changes the fill too (the fourth review of pull
                // request 226), so the button must not have it.
                expect(
                  _focusedIn(tester, id),
                  isFalse,
                  reason: 'hovered, not focused',
                );
              } else {
                expect(
                  tester
                      .widget<InputDecorator>(find.byType(InputDecorator).last)
                      .isHovering,
                  isTrue,
                  reason: 'the field is hovered',
                );
              }
            }
            if (state == 'pressed' || state.startsWith('held')) {
              final kind = state == 'pressed'
                  ? PointerDeviceKind.touch
                  : PointerDeviceKind.mouse;
              // The baseline (the fourth review of pull request 226):
              // for a finger, the button at rest; for a mouse, the button
              // focused by Tab and then hovered, so that the press must
              // add its own change to focus and hover (_heldBaseline).
              final before = kind == PointerDeviceKind.mouse
                  ? await _heldBaseline(tester, mouse, id, fill)
                  : rest;
              if (kind == PointerDeviceKind.mouse) {
                final m = _textContrast(
                  await _shot(tester),
                  _rect(tester, _text(label)),
                );
                // ignore: avoid_print
                print(
                  'V02 good-material $id focused and hovered ${_name(b, hc)}: $m',
                );
                expect(
                  m.lowest,
                  greaterThanOrEqualTo(hc ? 7 : 4.5),
                  reason: '$id focused and hovered: $m',
                );
              }
              final held = await tester.startGesture(
                tester.getCenter(byId(id)),
                kind: kind,
              );
              for (var i = 0; i < (state == 'pressed' ? 2 : 14); i++) {
                await tester.pump(const Duration(milliseconds: 150));
              }
              final from = kind == PointerDeviceKind.mouse
                  ? 'focused and hovered'
                  : 'rest';
              if (kind == PointerDeviceKind.touch) {
                expect(
                  _focusedIn(tester, id),
                  isFalse,
                  reason: 'a finger\'s press, not a focus',
                );
              }
              expect(
                fill(await _shot(tester)),
                isNot(before),
                reason: 'the press: the button\'s fill changed from $from',
              );
              // Measured below while held; let go after, and the fill must
              // come back to the baseline.
              final s = await _shot(tester);
              final m = _textContrast(s, _rect(tester, _text(label)));
              // ignore: avoid_print
              print('V02 good-material $id $state ${_name(b, hc)}: $m');
              _expectHeldText(m, b, hc, state, id);
              await held.up();
              await tester.pumpAndSettle();
              expect(
                fill(await _shot(tester)),
                before,
                reason: 'let go: the fill back to $from',
              );
              await mouse.moveTo(Offset.zero);
              await tester.pumpAndSettle();
              continue;
            }
            final s = await _shot(tester);
            final m = _textContrast(s, _rect(tester, _text(label)));
            // ignore: avoid_print
            print('V02 good-material $id $state ${_name(b, hc)}: $m');
            expect(
              m.lowest,
              greaterThanOrEqualTo(hc ? 7 : 4.5),
              reason: '$id: $m',
            );
            if (id.endsWith('email') && state == 'focused') {
              final field = _rect(tester, byId(id));
              final outline = tester.getRect(find.byType(InputDecorator).last);
              final edge = _edge(
                s,
                Offset(field.left - 12, (outline.top + 28) * _dpr),
                1,
                0,
                30,
              );
              expect(edge.outside, greaterThanOrEqualTo(3), reason: '$edge');
            }
            await mouse.moveTo(Offset.zero);
            await tester.pumpAndSettle();
          }
        });
      }

      testWidgets('good-cupertino: the placeholder ${hc ? '7' : '4.5'}:1 or '
          'more with the field focused (${_name(b, hc)})', (tester) async {
        await _openForPixels(tester, 'good-cupertino', b, hc);
        await _expectRendered(tester, 'good-cupertino', b, hc);
        await tabTo(tester, 'v02-good-cupertino-email');
        await tester.pumpAndSettle();
        final s = await _shot(tester);
        final m = _textContrast(s, _rect(tester, _text('Required')));
        // ignore: avoid_print
        print('V02 good-cupertino focused ${_name(b, hc)}: $m');
        expect(m.lowest, greaterThanOrEqualTo(hc ? 7 : 4.5), reason: '$m');
      });
    }
  });
}

/// The held gate's baseline (the fourth review of pull request 226): the
/// button `id` focused by Tab and then hovered by `mouse`, settled; checks
/// both and returns the fill there. A press measured against it must add
/// its own change to focus and hover.
Future<int> _heldBaseline(
  WidgetTester tester,
  TestGesture mouse,
  String id,
  int Function(_Shot) fill,
) async {
  await tabTo(tester, id);
  await tester.pumpAndSettle();
  await mouse.moveTo(tester.getCenter(byId(id)));
  await tester.pumpAndSettle();
  final focused = FocusManager.instance.primaryFocus?.context;
  expect(
    focused != null &&
        find
            .descendant(of: byId(id), matching: find.byWidget(focused.widget))
            .evaluate()
            .isNotEmpty,
    isTrue,
    reason: '$id focused for the held baseline',
  );
  return fill(await _shot(tester));
}

/// The button's text while pressed or held: 4.5:1 or more, and 7:1 or
/// more with the request, except FL-524's state, held by a mouse after
/// Tab focus, light, without the request, where Material's stacked
/// overlays leave it under 4.5:1; written to fail when that changes, so
/// that the entry is updated.
void _expectHeldText(_Text m, Brightness b, bool hc, String state, String id) {
  if (state.startsWith('held') && b == Brightness.light && !hc) {
    expect(m.lowest, lessThan(4.5), reason: 'FL-524, $id: $m');
    expect(m.lowest, greaterThan(4.0), reason: 'FL-524, $id: $m');
    return;
  }
  expect(m.lowest, greaterThanOrEqualTo(hc ? 7 : 4.5), reason: '$id: $m');
}

/// Whether the primary focus is inside the control identified `id`.
bool _focusedIn(WidgetTester tester, String id) {
  final focused = FocusManager.instance.primaryFocus?.context;
  return focused != null &&
      find
          .descendant(of: byId(id), matching: find.byWidget(focused.widget))
          .evaluate()
          .isNotEmpty;
}

import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_a11y_techniques/techniques/s02_informative_images/example_image.dart';
import 'package:flutter_a11y_techniques/techniques/v03_dark_light_themes/upload_glyph.dart';
import 'package:flutter_a11y_techniques/techniques/v04_inverted_colours/v04_inverted_colours.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V04 Inverted colours (docs/specs/V04-inverted-colours.md, section
/// 6): what each example, and each way Flutter has to draw a picture, draws
/// while the platform says that colours are inverted. No system inverts
/// anything here. What the display then shows is not in these tests; it was
/// measured on Android (docs/evidence/probes/v04/README.md).
const _photos = ['good-photo', 'good-background', 'bad-background'];
const _icons = ['good-one-colour', 'bad-one-colour'];
const _good = ['good-photo', 'good-background', 'good-one-colour'];

const _off = FakeAccessibilityFeatures();
const _on = FakeAccessibilityFeatures(invertColors: true);

/// The matrix that the API page of `ColorFilter.matrix` gives for inversion.
const _invert = ColorFilter.matrix(<double>[
  -1, 0, 0, 0, 255, //
  0, -1, 0, 0, 255, //
  0, 0, -1, 0, 255, //
  0, 0, 0, 1, 0, //
]);

/// Android's own inversion, AOSP's MATRIX_INVERT_COLOR (FL-962).
const _androidInvert = ColorFilter.matrix(<double>[
  0.402, -1.174, -0.228, 0, 255, //
  -0.598, -0.174, -0.228, 0, 255, //
  -0.599, -1.175, 0.772, 0, 255, //
  0, 0, 0, 1, 0, //
]);

Future<void> _open(
  WidgetTester tester,
  String slug, {
  FakeAccessibilityFeatures features = _off,
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  // Nothing of the last example is kept.
  await tester.pumpWidget(const SizedBox());
  await _decode(tester, MemoryImage(sunrisePng));
  await _decode(tester, MemoryImage(uploadPng));
  await openExample(
    tester,
    v04InvertedColours,
    slug,
    accessibilityFeatures: features,
    brightness: brightness,
    textScale: textScale,
  );
}

/// Waits until [image] is decoded and in the image cache: a picture that is
/// not there yet would be read as the page.
Future<void> _decode(WidgetTester tester, ImageProvider image) =>
    tester.runAsync(() {
      final done = Completer<void>();
      image
          .resolve(ImageConfiguration.empty)
          .addListener(
            ImageStreamListener((_, _) {
              if (!done.isCompleted) done.complete();
            }, onError: done.completeError),
          );
      return done.future;
    });

/// Changes the setting while the example is open, as the engine does.
Future<void> _set(
  WidgetTester tester,
  FakeAccessibilityFeatures features,
) async {
  tester.platformDispatcher.accessibilityFeaturesTestValue = features;
  await tester.pumpAndSettle();
}

/// The colours of the screen at [points], in logical pixels, as `0xRRGGBB`.
Future<List<int>> _colours(WidgetTester tester, List<Offset> points) async {
  final layer = tester.binding.renderViews.first.debugLayer! as OffsetLayer;
  final ratio = tester.view.devicePixelRatio;
  return (await tester.runAsync(() async {
    final image = await layer.toImage(Offset.zero & tester.view.physicalSize);
    final bytes = (await image.toByteData())!;
    final found = [
      for (final p in points)
        () {
          final x = (p.dx * ratio).floor(), y = (p.dy * ratio).floor();
          return bytes.getUint32((y * image.width + x) * 4) >> 8;
        }(),
    ];
    image.dispose();
    return found;
  }))!;
}

/// A grid of 16 by 16 points in [rect], and last one on the page beside it.
List<Offset> _points(WidgetTester tester, Rect rect) => [
  for (var j = 0; j < 16; j++)
    for (var i = 0; i < 16; i++)
      rect.topLeft +
          Offset(rect.width * (i + .5) / 16, rect.height * (j + .5) / 16),
  Offset(
    tester.view.physicalSize.width / tester.view.devicePixelRatio - 4,
    rect.center.dy,
  ),
];

typedef _Seen = ({List<int> picture, int page});

/// What is drawn of the example's picture, and of the page beside it.
Future<_Seen> _look(WidgetTester tester, String slug) async {
  final rect = tester.getRect(byId('v04-$slug-picture'));
  final found = await _colours(tester, _points(tester, rect));
  return (picture: found.sublist(0, 256), page: found.last);
}

List<int> _channels(int c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];

int _inverted(int c) => ~c & 0xffffff;

/// The largest difference in a channel between two lists of colours.
int _furthest(Iterable<int> a, Iterable<int> b) {
  final x = a.expand(_channels).toList(), y = b.expand(_channels).toList();
  return [for (var i = 0; i < x.length; i++) (x[i] - y[i]).abs()]
      .reduce(math.max);
}

double _luminance(int c) => Color(0xff000000 | c).computeLuminance();

double _contrast(int a, int b) {
  final x = _luminance(a) + 0.05, y = _luminance(b) + 0.05;
  return math.max(x, y) / math.min(x, y);
}

/// The contrasts with the page, in [seen], of the points where the icon is
/// solid in [off]: those with more than 13:1 there. Its soft edges are left
/// out: while it is inverted they are drawn wrong (FL-963).
List<double> _solid(_Seen off, _Seen seen) {
  final found = [
    for (var i = 0; i < off.picture.length; i++)
      if (_contrast(off.picture[i], off.page) > 13)
        _contrast(seen.picture[i], seen.page),
  ]..sort();
  expect(found.length, greaterThan(20), reason: 'an icon is there');
  return found;
}

/// The highest contrast with the page of any pixel of the example's picture.
Future<double> _highest(WidgetTester tester, String slug) async {
  final rect = tester.getRect(byId('v04-$slug-picture'));
  final step = 1 / tester.view.devicePixelRatio;
  final found = await _colours(tester, [
    _points(tester, rect).last,
    for (var y = rect.top + step / 2; y < rect.bottom; y += step)
      for (var x = rect.left + step / 2; x < rect.right; x += step)
        Offset(x, y),
  ]);
  return found.skip(1).map((c) => _contrast(c, found.first)).reduce(math.max);
}

/// That the picture has light and dark in it, so that a check on it can fail.
void _expectPhoto(_Seen seen) {
  final lights = seen.picture.map(_luminance);
  expect(lights.reduce(math.max) - lights.reduce(math.min), greaterThan(.4));
}

String _told(String slug) => dataById('v04-$slug-setting').label;

void main() {
  for (final brightness in Brightness.values) {
    group('${brightness.name}:', () {
      for (final slug in _good) {
        testWidgets('$slug meets the accessibility guidelines', (tester) async {
          final handle = tester.ensureSemantics();
          for (final features in [_off, _on]) {
            await _open(
              tester,
              slug,
              features: features,
              brightness: brightness,
            );
            await expectLater(tester, meetsGuideline(textContrastGuideline));
            await expectLater(
              tester,
              meetsGuideline(labeledTapTargetGuideline),
            );
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          }
          handle.dispose();
        });
      }

      for (final slug in ['good-photo', 'good-background']) {
        testWidgets('$slug is drawn inverted while the setting is on', (
          tester,
        ) async {
          await _open(tester, slug, brightness: brightness);
          final off = await _look(tester, slug);
          _expectPhoto(off);
          await _set(tester, _on);
          final on = await _look(tester, slug);
          expect(on.page, off.page);
          expect(
            _furthest(on.picture, off.picture.map(_inverted)),
            lessThanOrEqualTo(2),
          );
          await _set(tester, _off);
          expect((await _look(tester, slug)).picture, off.picture);
        });
      }

      testWidgets('bad-background is drawn the same while the setting is on', (
        tester,
      ) async {
        await _open(tester, 'bad-background', brightness: brightness);
        final off = await _look(tester, 'bad-background');
        _expectPhoto(off);
        await _set(tester, _on);
        expect(_told('bad-background'), 'Inverted colours: on');
        expect((await _look(tester, 'bad-background')).picture, off.picture);
      });

      testWidgets('good-one-colour is drawn the same while the setting is on', (
        tester,
      ) async {
        await _open(tester, 'good-one-colour', brightness: brightness);
        final off = await _look(tester, 'good-one-colour');
        expect(_solid(off, off), isNotEmpty);
        await _set(tester, _on);
        expect(_told('good-one-colour'), 'Inverted colours: on');
        expect((await _look(tester, 'good-one-colour')).picture, off.picture);
      });

      testWidgets('bad-one-colour is drawn in nearly the page\'s colour while '
          'the setting is on', (tester) async {
        await _open(tester, 'bad-one-colour', brightness: brightness);
        final off = await _look(tester, 'bad-one-colour');
        await _set(tester, _on);
        final on = await _look(tester, 'bad-one-colour');
        expect(_solid(off, on).last, lessThan(1.5));
        // 1.4.11: in the dark theme nothing of the icon has 3:1. In the light
        // one a thin dark edge is left (FL-963), which has.
        expect(
          await _highest(tester, 'bad-one-colour'),
          brightness == Brightness.dark ? lessThan(1.5) : greaterThan(3),
        );
        await _set(tester, _off);
        expect(
          _solid(off, await _look(tester, 'bad-one-colour')).first,
          greaterThan(13),
        );
      });
    });
  }

  for (final slug in _good) {
    testWidgets('$slug does not overflow at 200% text on 320 by 640', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, slug, textScale: 2);
      expect(tester.takeException(), isNull);
      expect(byId('v04-$slug-setting'), findsOneWidget);
    });
  }

  testWidgets('each example says the same with the setting on and off, but '
      'for the line about it', (tester) async {
    final handle = tester.ensureSemantics();
    for (final slug in [..._photos, ..._icons]) {
      for (final (features, word) in [(_off, 'off'), (_on, 'on')]) {
        await _open(tester, slug, features: features);
        final picture = dataById('v04-$slug-picture');
        final icon = _icons.contains(slug);
        expect(picture.label, icon ? 'Uploaded' : 'Sunrise over two hills');
        // ImageIcon gives the name and leaves out that it is an image.
        expect(picture.flagsCollection.isImage, !icon, reason: slug);
        expect(_told(slug), 'Inverted colours: $word');
        final said = semanticsNodes(tester)
            .map((n) => n.label)
            .where((l) => l.isNotEmpty)
            .toList();
        final start = said.indexOf('Example') + 1;
        expect(said.sublist(start, start + 3), [
          picture.label,
          icon ? 'holiday.zip' : 'The view from the hut at six.',
          'Inverted colours: $word',
        ], reason: slug);
      }
    }
    handle.dispose();
  });

  _otherWidgets();
}

// --- The other ways to draw a picture -----------------------------------------

/// Draws [child] in a box of 60 by 60 on a page of [page], with the setting
/// [on], and returns the colour at the box's middle.
Future<int> _drawn(
  WidgetTester tester,
  Widget child, {
  required bool on,
  Color page = const Color(0xffffffff),
  bool useMaterial3 = true,
}) async {
  // Taken down first, so that nothing of the last one is kept.
  await tester.pumpWidget(const SizedBox());
  tester.platformDispatcher.accessibilityFeaturesTestValue = on ? _on : _off;
  addTearDown(tester.platformDispatcher.clearAllTestValues);
  await tester.pumpWidget(
    MaterialApp(
      theme: ThemeData(useMaterial3: useMaterial3),
      home: ColoredBox(
        color: page,
        child: Center(
          child: SizedBox.square(
            dimension: 60,
            child: Material(type: MaterialType.transparency, child: child),
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return (await _colours(tester, [
    tester.getCenter(find.byType(MaterialApp)),
  ])).single;
}

/// A picture of one colour, as `dart:ui` and as an [ImageProvider].
Future<(ui.Image, ImageProvider)> _ofColour(
  WidgetTester tester,
  Color c,
) async {
  final made = (await tester.runAsync(() async {
    final recorder = ui.PictureRecorder();
    Canvas(recorder)
        .drawRect(const Rect.fromLTWH(0, 0, 10, 10), Paint()..color = c);
    final image = await recorder.endRecording().toImage(10, 10);
    final png = await image.toByteData(format: ui.ImageByteFormat.png);
    return (image, MemoryImage(Uint8List.sublistView(png!)) as ImageProvider);
  }))!;
  await _decode(tester, made.$2);
  return made;
}

class _Painted extends CustomPainter {
  const _Painted(this.image, {this.invertColors = false});
  final ui.Image image;
  final bool invertColors;

  @override
  void paint(Canvas canvas, Size size) => paintImage(
    canvas: canvas,
    rect: Offset.zero & size,
    image: image,
    fit: BoxFit.fill,
    invertColors: invertColors,
  );

  @override
  bool shouldRepaint(_Painted old) => old.invertColors != invertColors;
}

/// [child] as if the setting were off.
Widget _asIfOff(Widget child) => Builder(
  builder: (context) => MediaQuery(
    data: MediaQuery.of(context).copyWith(invertColors: false),
    child: child,
  ),
);

/// Built with whether the setting is on.
Widget _withSetting(Widget Function(bool on) build) =>
    Builder(builder: (context) => build(MediaQuery.invertColorsOf(context)));

void _otherWidgets() {
  const orange = 0xc87828;
  const blue = 0x3787d7; // orange turned round

  group('which widgets invert a picture by themselves:', () {
    final cases = <String, (Widget Function(ui.Image, ImageProvider), bool)>{
      'Image': ((_, p) => Image(image: p, fit: BoxFit.fill), true),
      'FadeInImage': (
        (_, p) => FadeInImage(placeholder: p, image: p, fit: BoxFit.fill),
        true,
      ),
      'ImageIcon with useOriginalColors': (
        (_, p) => ImageIcon(p, size: 60, useOriginalColors: true),
        true,
      ),
      'Image in a ColorFiltered': (
        (_, p) => ColorFiltered(
          colorFilter: const ColorFilter.mode(
            Color(0x00000000),
            BlendMode.srcOver,
          ),
          child: Image(image: p, fit: BoxFit.fill),
        ),
        true,
      ),
      'RawImage': ((i, _) => RawImage(image: i, fit: BoxFit.fill), false),
      'DecorationImage': (
        (_, p) => DecoratedBox(
          decoration: BoxDecoration(
            image: DecorationImage(image: p, fit: BoxFit.fill),
          ),
        ),
        false,
      ),
      'Ink.image': ((_, p) => Ink.image(image: p, fit: BoxFit.fill), false),
      'CircleAvatar.backgroundImage': (
        (_, p) => CircleAvatar(backgroundImage: p),
        false,
      ),
      'CircleAvatar.foregroundImage': (
        (_, p) => CircleAvatar(foregroundImage: p),
        false,
      ),
      'CustomPaint': ((i, _) => CustomPaint(painter: _Painted(i)), false),
      'ColoredBox': (
        (_, _) => const ColoredBox(color: Color(0xffc87828)),
        false,
      ),
    };
    for (final MapEntry(key: name, value: (build, follows)) in cases.entries) {
      testWidgets('$name ${follows ? 'does' : 'does not'}', (tester) async {
        final (image, provider) = await _ofColour(
          tester,
          const Color(0xffc87828),
        );
        for (final m3 in [true, false]) {
          final widget = build(image, provider);
          expect(
            await _drawn(tester, widget, on: false, useMaterial3: m3),
            orange,
          );
          expect(
            await _drawn(tester, widget, on: true, useMaterial3: m3),
            follows ? blue : orange,
          );
        }
      });
    }
  });

  /// The thumb of a switch with a picture on it, at the thumb's middle.
  group('a switch\'s thumb picture is not inverted:', () {
    for (final (name, build) in <(String, Widget Function(ImageProvider))>[
      (
        'Switch',
        (p) => Switch(value: false, onChanged: (_) {}, inactiveThumbImage: p),
      ),
      (
        'CupertinoSwitch',
        (p) => CupertinoSwitch(
          value: false,
          onChanged: (_) {},
          inactiveThumbImage: p,
        ),
      ),
    ]) {
      testWidgets(name, (tester) async {
        final (_, provider) = await _ofColour(tester, const Color(0xffc87828));
        for (final on in [false, true]) {
          // The thumb is left of the middle, where _drawn reads.
          final widget = Transform.translate(
            offset: const Offset(10, 0),
            child: build(provider),
          );
          expect(await _drawn(tester, widget, on: on), orange);
        }
      });
    }
  });

  group('what makes the others follow:', () {
    final cases = <String, Widget Function(ui.Image, ImageProvider)>{
      'RawImage.invertColors': (i, _) => _withSetting(
        (on) => RawImage(image: i, fit: BoxFit.fill, invertColors: on),
      ),
      'DecorationImage.invertColors': (_, p) => _withSetting(
        (on) => DecoratedBox(
          decoration: BoxDecoration(
            image: DecorationImage(
              image: p,
              fit: BoxFit.fill,
              invertColors: on,
            ),
          ),
        ),
      ),
      'Ink with a DecorationImage, for Ink.image': (_, p) => _withSetting(
        (on) => Ink(
          decoration: BoxDecoration(
            image: DecorationImage(
              image: p,
              fit: BoxFit.fill,
              invertColors: on,
            ),
          ),
        ),
      ),
      'an Image in a ClipOval, for CircleAvatar': (_, p) => CircleAvatar(
        child: ClipOval(child: Image(image: p, width: 60)),
      ),
      'paintImage\'s invertColors': (i, _) => _withSetting(
        (on) => CustomPaint(painter: _Painted(i, invertColors: on)),
      ),
      'a ColorFiltered with the documented matrix, for anything else': (_, _) =>
          _withSetting(
            (on) => ColorFiltered(
              colorFilter: on
                  ? _invert
                  : const ColorFilter.mode(
                      Color(0x00000000),
                      BlendMode.srcOver,
                    ),
              child: const ColoredBox(color: Color(0xffc87828)),
            ),
          ),
    };
    for (final MapEntry(key: name, value: build) in cases.entries) {
      testWidgets(name, (tester) async {
        final (image, provider) = await _ofColour(
          tester,
          const Color(0xffc87828),
        );
        final widget = build(image, provider);
        expect(await _drawn(tester, widget, on: false), orange);
        expect(await _drawn(tester, widget, on: true), blue);
      });
    }

    testWidgets('but an Image in such a ColorFiltered is turned round twice, '
        'unless it is told that the setting is off', (tester) async {
      final (_, p) = await _ofColour(tester, const Color(0xffc87828));
      final image = Image(image: p, fit: BoxFit.fill);
      expect(
        await _drawn(
          tester,
          ColorFiltered(colorFilter: _invert, child: image),
          on: true,
        ),
        orange,
      );
      expect(
        await _drawn(
          tester,
          ColorFiltered(colorFilter: _invert, child: _asIfOff(image)),
          on: true,
        ),
        blue,
      );
    });

    testWidgets('and invertColors: true by hand also inverts with the setting '
        'off', (tester) async {
      final (i, p) = await _ofColour(tester, const Color(0xffc87828));
      for (final widget in [
        RawImage(image: i, fit: BoxFit.fill, invertColors: true),
        DecoratedBox(
          decoration: BoxDecoration(
            image: DecorationImage(
              image: p,
              fit: BoxFit.fill,
              invertColors: true,
            ),
          ),
        ),
      ]) {
        expect(await _drawn(tester, widget, on: false), blue);
        expect(await _drawn(tester, widget, on: true), blue);
      }
    });
  });

  // FL-960.
  group('a picture drawn in one colour is inverted too:', () {
    final glyph = MemoryImage(uploadPng);
    const black = Color(0xff000000);
    for (final (name, widget) in <(String, Widget)>[
      ('ImageIcon', ImageIcon(glyph, size: 60, color: black)),
      ('Image.color', Image(image: glyph, width: 60, height: 60, color: black)),
      ('an Image of a black drawing', Image(image: glyph, width: 60)),
    ]) {
      testWidgets(name, (tester) async {
        await _decode(tester, glyph);
        // At the middle of the box the drawing is black.
        expect(await _drawn(tester, widget, on: false), 0x000000);
        expect(await _drawn(tester, widget, on: true), 0xffffff);
        expect(await _drawn(tester, _asIfOff(widget), on: true), 0x000000);
      });
    }

    testWidgets('an Icon from a font is not', (tester) async {
      // Of no family, so drawn in the test font: a filled square.
      const icon = Icon(IconData(0x58), size: 60, color: black);
      expect(await _drawn(tester, icon, on: false), 0x000000);
      expect(await _drawn(tester, icon, on: true), 0x000000);
    });
  });

  // FL-963. Half orange on white is e3bb93. Turned round before it is laid on
  // the page it should be 9bc3eb.
  group('a picture that is half transparent:', () {
    const half = Color(0x80c87828);
    Widget filtered(ImageProvider p) => _withSetting(
      (on) => DecoratedBox(
        decoration: BoxDecoration(
          image: DecorationImage(
            image: p,
            fit: BoxFit.fill,
            colorFilter: on ? _invert : null,
          ),
        ),
      ),
    );

    void near(int found, int want) =>
        expect(_furthest([found], [want]), lessThanOrEqualTo(2));

    testWidgets('invertColors draws it opaque and far too dark', (
      tester,
    ) async {
      final (i, p) = await _ofColour(tester, half);
      for (final widget in <Widget>[
        Image(image: p, fit: BoxFit.fill),
        _withSetting(
          (on) => RawImage(image: i, fit: BoxFit.fill, invertColors: on),
        ),
      ]) {
        near(await _drawn(tester, widget, on: false), 0xe3bb93);
        near(await _drawn(tester, widget, on: true), 0x000858);
        // The page does not show through it.
        near(await _drawn(tester, widget, on: true, page: _black), 0x000858);
      }
    });

    testWidgets('so does Image.opacity with an opaque picture, and an Opacity '
        'round its Image does not', (tester) async {
      final (_, p) = await _ofColour(tester, const Color(0xffc87828));
      final opacity = Image(
        image: p,
        fit: BoxFit.fill,
        opacity: const AlwaysStoppedAnimation(.5),
      );
      near(await _drawn(tester, opacity, on: false), 0xe3bb93);
      near(await _drawn(tester, opacity, on: true), 0x000758);
      final wrapped = Opacity(
        opacity: .5,
        child: Image(image: p, fit: BoxFit.fill),
      );
      near(await _drawn(tester, wrapped, on: false), 0xe3bb93);
      near(await _drawn(tester, wrapped, on: true), 0x9bc3eb);
    });

    testWidgets('the documented matrix draws it right', (tester) async {
      final (_, p) = await _ofColour(tester, half);
      for (final widget in <Widget>[
        filtered(p),
        _withSetting(
          (on) => on
              ? ColorFiltered(
                  colorFilter: _invert,
                  child: _asIfOff(Image(image: p, fit: BoxFit.fill)),
                )
              : Image(image: p, fit: BoxFit.fill),
        ),
      ]) {
        near(await _drawn(tester, widget, on: false), 0xe3bb93);
        near(await _drawn(tester, widget, on: true), 0x9bc3eb);
      }
    });
  });

  // FL-963. Half orange at half its opacity is f1ddc9 on white and 321e0a on
  // black; turned round before it is laid on the page, cde1f5 and 0e2236.
  group('a picture that is half transparent and fades:', () {
    Widget half(Widget child) => Opacity(opacity: .5, child: child);
    Widget turned(Widget child) =>
        ColorFiltered(colorFilter: _invert, child: _asIfOff(child));
    final cases =
        <String, (Widget Function(ImageProvider), int onWhite, int onBlack)>{
          'an Opacity round the Image is not enough': (
            (p) => half(Image(image: p, fit: BoxFit.fill)),
            0x7e82aa,
            0x00042c,
          ),
          'nor is Image.opacity': (
            (p) => Image(
              image: p,
              fit: BoxFit.fill,
              opacity: const AlwaysStoppedAnimation(.5),
            ),
            0x000018,
            0x000018,
          ),
          'an Opacity round the documented matrix round the Image told that the '
              'setting is off is right': (
            (p) => _withSetting((on) {
              final image = Image(image: p, fit: BoxFit.fill);
              return half(on ? turned(image) : image);
            }),
            0xcde1f5,
            0x0e2236,
          ),
          'and so is the matrix round Image.opacity told the same': (
            (p) => _withSetting((on) {
              final image = Image(
                image: p,
                fit: BoxFit.fill,
                opacity: const AlwaysStoppedAnimation(.5),
              );
              return on ? turned(image) : image;
            }),
            0xcde1f5,
            0x0e2236,
          ),
        };
    for (final MapEntry(key: name, value: (build, white, black))
        in cases.entries) {
      testWidgets(name, (tester) async {
        final (_, p) = await _ofColour(tester, const Color(0x80c87828));
        for (final (page, off, on) in [
          (const Color(0xffffffff), 0xf1ddc9, white),
          (_black, 0x321e0a, black),
        ]) {
          final widget = build(p);
          final plain = await _drawn(tester, widget, on: false, page: page);
          expect(_furthest([plain], [off]), lessThanOrEqualTo(2));
          final seen = await _drawn(tester, widget, on: true, page: page);
          expect(_furthest([seen], [on]), lessThanOrEqualTo(2));
        }
      });
    }
  });

  // FL-962: what an app would write to get a photo's hues back on Android.
  // With the setting on it draws what Android's own matrix makes of the
  // picture; that the display then shows its colours was measured in the probe.
  group('Android\'s own matrix round an Image:', () {
    Widget build(ImageProvider p, {required bool conditional}) =>
        // The setting is read outside the MediaQuery that says it is off.
        _withSetting((on) {
          final image = Image(image: p, fit: BoxFit.fill);
          return on || !conditional
              ? ColorFiltered(
                  colorFilter: _androidInvert,
                  child: _asIfOff(image),
                )
              : image;
        });

    testWidgets('only while the setting is on, it leaves the picture alone '
        'with the setting off', (tester) async {
      final (_, p) = await _ofColour(tester, const Color(0xffc87828));
      final widget = build(p, conditional: true);
      expect(await _drawn(tester, widget, on: false), orange);
      final on = await _drawn(tester, widget, on: true);
      expect(_furthest([on], [0xb96919]), lessThanOrEqualTo(1));
    });

    testWidgets('without that condition it changes the picture with the '
        'setting off', (tester) async {
      final (_, p) = await _ofColour(tester, const Color(0xffc87828));
      final off = await _drawn(tester, build(p, conditional: false), on: false);
      expect(_furthest([off], [0xb96919]), lessThanOrEqualTo(1));
    });
  });

  test('the photo is opaque, so FL-963 does not touch the examples', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    final codec = await ui.instantiateImageCodec(sunrisePng);
    final bytes = await (await codec.getNextFrame()).image.toByteData();
    for (var i = 3; i < bytes!.lengthInBytes; i += 4) {
      expect(bytes.getUint8(i), 255);
    }
  });
}

const _black = Color(0xff000000);

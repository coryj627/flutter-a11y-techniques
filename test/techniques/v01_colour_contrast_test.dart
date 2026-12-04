import 'dart:math' as math;
import 'dart:ui' as ui;
import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/v01_colour_contrast/v01_colour_contrast.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for V01 Colour contrast (docs/specs/V01-colour-contrast.md, section
/// 6). Every contrast here is read from the pixels Flutter draws, never
/// from the theme: the app's layer tree is captured at a device pixel ratio
/// of 3, and each text, edge, or mark is measured where it is drawn, with
/// the measures of section 6 ([_textContrast], [_edge], [_marks]). The
/// other layers measure the platforms' own screenshots the same way. The
/// font of the widget tests draws every letter as a solid box, so a text's
/// colour is its boxes' colour; on the devices it is the colour of the
/// letters' strokes.
final _open = exampleOpener(v01ColourContrast);

const _good = [
  'good-material',
  'good-cupertino',
  'good-caption',
  'good-selection',
];
const _bad = [
  'bad-cupertino-placeholder',
  'bad-caption',
  'bad-colour-only',
  'bad-faint-edge',
];

/// The device pixel ratio of the pixel tests.
const _dpr = 3.0;

/// Opens [slug] on a screen of 400 by 800 logical pixels at [_dpr], and
/// checks that it is drawn in [brightness] ([_drawnIn]) and at rest
/// ([_atRest]).
Future<void> _openForPixels(
  WidgetTester tester,
  String slug,
  Brightness brightness,
) async {
  tester.view.physicalSize = const Size(400 * _dpr, 800 * _dpr);
  tester.view.devicePixelRatio = _dpr;
  addTearDown(tester.view.reset);
  await _open(tester, slug, brightness: brightness);
  expect(await _drawnIn(tester, brightness), isNull);
  expect(_atRest(tester), isNull);
}

/// The page's colour in each mode: `surface` of the scheme from the app's
/// seed (the spec, section 7).
const _pageColour = {Brightness.light: 0xFBF8FF, Brightness.dark: 0x121318};

/// Whether the app is drawn in [brightness], the mode it was asked for:
/// null if the page, 2 logical pixels from the screen's left edge and half
/// way down, is [_pageColour] for [brightness]; otherwise the colour read.
/// The thresholds are the same in both modes, so an app drawn light when
/// asked for dark would repeat the light measurements and pass; this is
/// the dark state's witness.
Future<String?> _drawnIn(WidgetTester tester, Brightness brightness) async {
  final s = await _shot(tester);
  final c = s.at((2 * tester.view.devicePixelRatio).round(), s.height ~/ 2);
  final want = _pageColour[brightness]!;
  return c == want
      ? null
      : 'the page is ${_hex(c)}, not ${_hex(want)} (${brightness.name})';
}

// --- Pixels ---------------------------------------------------------------

/// A capture of the screen, as 0xRRGGBB per pixel.
class _Shot {
  _Shot(this.width, this.height, this.pixels);

  final int width;
  final int height;
  final List<int> pixels;

  /// The colour at ([x], [y]); a [RangeError] off the capture. A flat list
  /// read at a column past the right edge gives the next row's pixel, which
  /// would be measured as if it were the control's.
  int at(int x, int y) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw RangeError(
        'pixel ($x, $y) is not on the $width by $height capture',
      );
    }
    return pixels[y * width + x];
  }
}

/// The pixel bounds of [area] (left and top in, right and bottom out),
/// checked: an area that is empty or not wholly on [s] throws, never
/// clipped to what is on it (an area clipped to nothing would count nothing
/// changed, and one clipped in part would measure less than it names).
({int l, int t, int r, int b}) _onShot(_Shot s, Rect area, String what) {
  final l = area.left.floor(), t = area.top.floor();
  final r = area.right.ceil(), b = area.bottom.ceil();
  if (r <= l || b <= t) throw RangeError('$what $area: empty');
  if (l < 0 || t < 0 || r > s.width || b > s.height) {
    throw RangeError(
      '$what $area: not wholly on the ${s.width} by ${s.height} capture',
    );
  }
  return (l: l, t: t, r: r, b: b);
}

/// Two captures to compare pixel for pixel: the same size, or it throws.
void _sameSize(_Shot a, _Shot b) {
  if (a.width != b.width || a.height != b.height) {
    throw RangeError(
      'captures of different sizes: ${a.width} by ${a.height} and '
      '${b.width} by ${b.height}',
    );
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

/// The text measure (the spec, section 6, item 1). [box] is the text's
/// paragraph in physical pixels. For each column the colours round the
/// text are the pixels 6 above the box and 6 below it; a pixel of the box
/// that differs from both by more than 12 in some channel is a text pixel;
/// the text's colour is the commonest text pixel; and the contrast is the
/// lowest, over every column with a pixel of that colour, of the text's
/// colour against either colour round it there.
_Text _textContrast(_Shot s, Rect box) {
  final l = box.left.floor(), r = box.right.ceil() - 1;
  final t = box.top.floor(), b = box.bottom.ceil() - 1;
  final above = t - 6, below = b + 6;
  // The box and the rows 6 above and below it, all on the capture.
  _onShot(
    s,
    Rect.fromLTRB(l.toDouble(), above.toDouble(), r + 1.0, below + 1.0),
    'the text box $box with the rows round it',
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

  /// The edge against where the walk began (outside the control) and
  /// against where it ended (inside).
  double get outside => _ratio(edge, start);
  double get inside => _ratio(edge, end);

  @override
  String toString() =>
      'edge ${_hex(edge)}: ${outside.toStringAsFixed(2)}:1 against '
      '${_hex(start)}, ${inside.toStringAsFixed(2)}:1 against ${_hex(end)}';
}

/// The edge measure (section 6, item 2): from [from], a physical pixel
/// outside the control, [steps] physical pixels in the direction
/// ([dx], [dy]); the edge is the pixel on the way that contrasts most with
/// the first, and it is taken against the first and against the last.
_Edge _edge(_Shot s, Offset from, int dx, int dy, int steps) {
  final x0 = from.dx.round(), y0 = from.dy.round();
  if (steps < 1 || dx.abs() + dy.abs() != 1) {
    throw RangeError('an edge walk of $steps steps by ($dx, $dy)');
  }
  // A straight walk: its first and last pixels on the capture, every one
  // between is.
  final x1 = x0 + dx * steps, y1 = y0 + dy * steps;
  _onShot(
    s,
    Rect.fromLTRB(
      math.min(x0, x1).toDouble(),
      math.min(y0, y1).toDouble(),
      math.max(x0, x1) + 1.0,
      math.max(y0, y1) + 1.0,
    ),
    'the edge walk from ($x0, $y0)',
  );
  final start = s.at(x0, y0);
  var edge = start;
  for (var i = 1; i <= steps; i++) {
    final c = s.at(x0 + dx * i, y0 + dy * i);
    if (_ratio(c, start) > _ratio(edge, start)) edge = c;
  }
  return _Edge(start, edge, s.at(x0 + dx * steps, y0 + dy * steps));
}

/// The pixels of [area] that are 3:1 or more against [against]: the marks a
/// control draws there (section 6, item 3).
int _marks(_Shot s, Rect area, int against) {
  final o = _onShot(s, area, 'the area searched for marks');
  var n = 0;
  for (var y = o.t; y < o.b; y++) {
    for (var x = o.l; x < o.r; x++) {
      if (_ratio(s.at(x, y), against) >= 3) n++;
    }
  }
  return n;
}

// --- Input ----------------------------------------------------------------

/// Puts keyboard focus on [id] with Tab.
Future<void> _focus(WidgetTester tester, String id) async {
  await tabTo(tester, id);
  await tester.pumpAndSettle();
}

/// Where the app last received a mouse's event, as the pointer router
/// gave it: where the mouse is, as the app knows it, not where a test
/// meant to put it.
Offset? _mouseAt;

/// A mouse, at the screen's top left corner, over nothing. [_mouseAt]
/// follows it.
Future<TestGesture> _mouse(WidgetTester tester) async {
  _mouseAt = null;
  void follow(PointerEvent e) {
    if (e.kind == PointerDeviceKind.mouse) _mouseAt = e.position;
  }

  tester.binding.pointerRouter.addGlobalRoute(follow);
  addTearDown(() => tester.binding.pointerRouter.removeGlobalRoute(follow));
  final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
  await mouse.addPointer(location: Offset.zero);
  addTearDown(mouse.removePointer);
  return mouse;
}

/// Moves [mouse] to [at] and leaves it there.
Future<void> _hover(WidgetTester tester, TestGesture mouse, Offset at) async {
  await mouse.moveTo(at);
  await tester.pumpAndSettle();
}

/// Pumps frames 50 ms apart for [time].
Future<void> _pumpFor(WidgetTester tester, Duration time) async {
  const frame = Duration(milliseconds: 50);
  var left = time;
  while (left > Duration.zero) {
    final step = left < frame ? left : frame;
    await tester.pump(step);
    left -= step;
  }
}

/// A press being held, and the two captures taken while it was.
class _Held {
  _Held(this.pointer, this.first, this.second, this.downFirst, this.downSecond);

  final TestGesture pointer;
  final _Shot first, second;

  /// The pointers down at each capture ([_down]), each with what its down
  /// event was delivered to.
  final Map<int, Set<HitTestTarget>> downFirst, downSecond;
}

/// The pointers the app has received a down event for and no up or cancel
/// since, as the pointer router delivered them, each with the targets of a
/// hit test at its down position, taken as the event arrived: what the
/// binding sends that pointer's events to. Followed from [_followPresses].
final _down = <int, Set<HitTestTarget>>{};
bool _following = false;

/// Starts following presses for the rest of the test ([_down]).
void _followPresses(WidgetTester tester) {
  if (_following) return;
  _following = true;
  _down.clear();
  void follow(PointerEvent e) {
    if (e is PointerDownEvent) {
      _down[e.pointer] = tester
          .hitTestOnBinding(e.position)
          .path
          .map((p) => p.target)
          .toSet();
    } else if (e is PointerUpEvent || e is PointerCancelEvent) {
      _down.remove(e.pointer);
    }
  }

  tester.binding.pointerRouter.addGlobalRoute(follow);
  addTearDown(() {
    tester.binding.pointerRouter.removeGlobalRoute(follow);
    _following = false;
    _down.clear();
  });
}

/// Whether a pointer was held down on [control] at both of [held]'s
/// captures: null if, at each, a pointer the app had a down event for, and
/// no up or cancel since, had its down delivered to [control]'s render
/// object or one inside it; otherwise why not. The witness of a press on a
/// control that draws nothing for it (a focused text field).
String? _heldOn(WidgetTester tester, _Held held, Finder control) {
  final inside = {
    tester.renderObject(control),
    ...tester.renderObjectList(
      find.descendant(
        of: control,
        matching: find.byWidgetPredicate((_) => true),
      ),
    ),
  };
  for (final (moment, down) in [
    ('the first capture', held.downFirst),
    ('the second capture', held.downSecond),
  ]) {
    if (down.isEmpty) return 'no pointer down at $moment';
    if (!down.values.any((targets) => targets.any(inside.contains))) {
      return 'no pointer down on the control at $moment';
    }
  }
  return null;
}

/// A finger held for 300 ms, captured then and again 100 ms later, short
/// of the 500 ms of a long press. `good-material`'s tile and button show a
/// finger's press from 100 ms and fade their highlight in over 200 ms
/// (none at 100 ms, part at 200 ms, all at 300 ms in 100 ms frames); if
/// the first capture came before the end, the two would not agree.
const _fingerFirst = Duration(milliseconds: 300);
const _fingerGap = Duration(milliseconds: 100);

/// A mouse button held 2.1 s, captured then and again 150 ms later.
const _mouseFirst = Duration(milliseconds: 2100);

/// The state V02 found (its FL-524, pending merge): a control focused by
/// Tab, then hovered, then held by the mouse's button, all three at once.
/// Material draws the focus, hover, and pressed highlights together.
const _fhh = 'focused by Tab, hovered, and held 2 s by a mouse';

/// A finger held on a control focused by Tab: a touch switches the focus
/// highlight mode to touch, which hides the focus highlight, so the press
/// is drawn as a press alone.
const _touchAfterTab = 'focused by Tab, then pressed by a finger';

/// Whether good-material's Send keeps 4.5:1 in [_fhh] in [brightness].
/// Measured: 4.24:1 in light mode, 6.00:1 in dark (FL-518).
bool _fhhKeeps(Brightness brightness) => brightness == Brightness.dark;
const _mouseGap = Duration(milliseconds: 150);

/// Presses at [at] and holds: with [mouse]'s button if given, else with a
/// new finger. The screen is captured [first] after the press began and
/// again [gap] later, with the pointers then down ([_down]); the caller
/// lets go. [input], given only in the regressions, puts [mouse]'s button
/// down (or not) in place of a press.
Future<_Held> _hold(
  WidgetTester tester,
  Offset at, {
  TestGesture? mouse,
  Duration first = _fingerFirst,
  Duration gap = _fingerGap,
  Future<void> Function()? input,
}) async {
  _followPresses(tester);
  final TestGesture pointer;
  if (input != null) {
    await input();
    pointer = mouse!;
  } else if (mouse != null) {
    await mouse.down(at);
    pointer = mouse;
  } else {
    pointer = await tester.startGesture(at);
  }
  await _pumpFor(tester, first);
  final a = await _shot(tester);
  final downA = {..._down};
  await _pumpFor(tester, gap);
  final b = await _shot(tester);
  return _Held(pointer, a, b, downA, {..._down});
}

/// Lets go of a held press without a click, as the web layer does: the
/// pointer moves 160 logical pixels to the right, past a Material tap's
/// slop (18), which cancels it, and out of a CupertinoButton's bounds
/// grown by its slop (70), which lets go of it and stops the lift from
/// tapping it; and is then lifted. The screen is settled after.
Future<void> _letGo(WidgetTester tester, TestGesture pointer) async {
  await pointer.moveBy(const Offset(160, 0));
  await tester.pump();
  await pointer.up();
  await tester.pumpAndSettle();
}

// --- State witnesses --------------------------------------------------------
//
// A hover or a press is set by injected input, and input can miss. So each
// state is shown set by a witness other than the measured text (section 6):
// pixels of the control, outside the measured text, that differ from the
// capture taken just before the input; while a press is held, two captures
// that agree in every pixel of the control, so that it has stopped moving;
// and, once the input is undone, the control back as it was in every
// pixel. Where a control draws nothing for the state (a text field pressed,
// a focused field hovered, a Cupertino button hovered) the witness is named
// where it is used. The other states have witnesses of their own: the mode
// by the page's colour ([_drawnIn]), rest by no focus and no mouse
// ([_atRest]), focus, a box checked, and a choice moved by the tree's flags
// (each off before the input and on after it), a box checked also by its
// square filled ([_filled]), and a placeholder shown by its field empty and
// nothing hiding it ([_placeholderShown]). The group "state witnesses"
// below has the regressions in which each is absent.

/// How many pixels of [area] differ between [a] and [b], outside [except].
int _changed(_Shot a, _Shot b, Rect area, {Rect? except}) {
  _sameSize(a, b);
  final o = _onShot(a, area, 'the area compared');
  var n = 0;
  for (var y = o.t; y < o.b; y++) {
    for (var x = o.l; x < o.r; x++) {
      if (except != null &&
          except.contains(Offset(x.toDouble(), y.toDouble()))) {
        continue;
      }
      if (a.at(x, y) != b.at(x, y)) n++;
    }
  }
  return n;
}

/// At least this many pixels of a control outside its text change for a
/// state to count as drawn. The smallest change measured is a hovered
/// field's outline turning from `outline` to `onSurface`, 6,993 pixels at
/// a device pixel ratio of 3; a highlight over the tile or a button
/// changes 20,000 or more.
const _leastChanged = 200;

/// Whether the state is drawn in [shot]: null if pixels of [control]
/// outside the [text] box, grown by 3 pixels, differ from [before] in at
/// least [_leastChanged] places; otherwise why not.
String? _drawn(_Shot before, _Shot shot, Rect control, Rect text) {
  final n = _changed(before, shot, control, except: text.inflate(3));
  return n >= _leastChanged
      ? null
      : 'only $n pixels of the control outside its text differ from the '
            'capture before the input';
}

/// Whether two captures agree in every pixel of [area]: null if they do;
/// otherwise how many differ.
String? _steady(_Shot a, _Shot b, Rect area) {
  final n = _changed(a, b, area);
  return n == 0 ? null : '$n pixels changed between the two captures';
}

/// Whether [area] is back as it was in [before]: null if every pixel is;
/// otherwise how many are not.
String? _undone(_Shot before, _Shot shot, Rect area) {
  final n = _changed(before, shot, area);
  return n == 0 ? null : '$n pixels differ from the capture before the input';
}

/// Whether the mouse is over [control]'s hover region: a hit test where
/// the app last received the mouse ([_mouseAt]) reaches a [MouseRegion]
/// inside [control], which is what the mouse tracker sends its enter and
/// hover to.
bool _over(WidgetTester tester, Finder control) {
  final at = _mouseAt;
  expect(at, isNotNull, reason: 'no mouse event received');
  final regions = tester
      .renderObjectList<RenderMouseRegion>(
        find.descendant(of: control, matching: find.byType(MouseRegion)),
      )
      .toSet();
  return tester
      .hitTestOnBinding(at!)
      .path
      .any((e) => regions.contains(e.target));
}

/// The area a control's states are compared in: the control's rectangle,
/// and its [text]'s box with the rows 6 above and below it that the text
/// measure reads.
Rect _area(Rect control, Rect text) => control.expandToInclude(text.inflate(8));

bool _focused(String id) =>
    dataById(id).flagsCollection.isFocused == Tristate.isTrue;

/// Whether the screen is at rest: null if no semantics node has focus and
/// no mouse is connected (so nothing can be hovered); otherwise what is
/// not at rest. No pointer is down in a test at rest: none is made.
String? _atRest(WidgetTester tester) {
  final focused = [
    for (final d in semanticsNodes(tester))
      if (d.flagsCollection.isFocused == Tristate.isTrue)
        d.identifier.isEmpty ? d.label : d.identifier,
  ];
  if (focused.isNotEmpty) return 'focused: ${focused.join(', ')}';
  if (tester.binding.mouseTracker.mouseIsConnected) {
    return 'a mouse is connected';
  }
  return null;
}

/// Whether the field [id] shows its placeholder or hint [text]: null if
/// the field's text is empty, and between [text] and the field no
/// `Visibility` hides it and no opacity is under 1 (CupertinoTextField
/// hides its placeholder by a `Visibility`, InputDecorator its hint by an
/// `AnimatedOpacity`, once the field holds text); otherwise why not.
String? _placeholderShown(WidgetTester tester, String id, String text) {
  final editable = tester.widget<EditableText>(
    find.descendant(of: byId(id), matching: find.byType(EditableText)),
  );
  final value = editable.controller.text;
  if (value.isNotEmpty) return 'the field holds "$value"';
  final field = tester.element(byId(id));
  String? why;
  tester
      .element(find.descendant(of: byId(id), matching: find.text(text)))
      .visitAncestorElements((e) {
        if (e == field) return false;
        final w = e.widget;
        if (w is Visibility && !w.visible) why = '"$text" hidden';
        if (w is AnimatedOpacity && w.opacity < 1) {
          why = '"$text" at opacity ${w.opacity}';
        }
        if (w is Opacity && w.opacity < 1) {
          why = '"$text" at opacity ${w.opacity}';
        }
        return why == null;
      });
  return why;
}

/// The commonest colour of [area] in [s], and the share of [area]'s
/// pixels that are that colour.
(int, double) _commonest(_Shot s, Rect area) {
  final o = _onShot(
    s,
    Rect.fromLTRB(
      area.left.roundToDouble(),
      area.top.roundToDouble(),
      area.right.roundToDouble(),
      area.bottom.roundToDouble(),
    ),
    'the area whose commonest colour is taken',
  );
  final counts = <int, int>{};
  var all = 0;
  for (var y = o.t; y < o.b; y++) {
    for (var x = o.l; x < o.r; x++) {
      counts[s.at(x, y)] = (counts[s.at(x, y)] ?? 0) + 1;
      all++;
    }
  }
  final top = counts.entries.reduce((a, b) => a.value >= b.value ? a : b);
  return (top.key, top.value / all);
}

/// Whether a checkbox, its widget's physical rectangle [box], is drawn
/// filled in [s]: the square Flutter draws, 18 logical pixels wide at the
/// box's centre, three quarters or more one colour, and that colour not
/// the square's commonest in [before], the box unchecked. Returns the fill
/// and null, or the colour found and why it is not a fill. Unchecked, the
/// square is its outline and the page inside it, the page some three
/// fifths of it; checked, the fill is all of it but the check mark.
(int, String?) _filled(_Shot before, _Shot s, Rect box) {
  final square = Rect.fromCenter(
    center: box.center,
    width: 18 * _dpr,
    height: 18 * _dpr,
  );
  final (fill, share) = _commonest(s, square);
  final (unchecked, _) = _commonest(before, square);
  if (share < 0.75) {
    return (
      fill,
      'the square\'s commonest colour, ${_hex(fill)}, is only '
          '${(share * 100).round()}% of it',
    );
  }
  if (fill == unchecked) {
    return (fill, 'the square is ${_hex(fill)}, as it was unchecked');
  }
  return (fill, null);
}

/// A point on the page under the last of a list's tiles [lastId], 40
/// logical pixels down, where no control is: a tap there is a tap that
/// misses.
Offset _under(WidgetTester tester, String lastId) {
  final r = tester.getRect(byId(lastId));
  return Offset(r.center.dx, r.bottom + 40);
}

/// Which of good-selection's options are chosen, by the tree: each
/// option's checked flag.
Map<String, bool> _chosen(String slug) => {
  for (final v in ['day', 'week', 'month'])
    v: slug == 'good-selection'
        ? dataById('v01-$slug-$v').flagsCollection.isChecked ==
              CheckedState.isTrue
        : dataById('v01-$slug-$v').flagsCollection.isSelected ==
              Tristate.isTrue,
};

/// good-selection: checks each option's title 4.5:1 or more and its
/// radio button's ring 3:1 or more, and returns, for each, the pixels of
/// the middle of its ring 3:1 or more against the page: its dot.
Future<Map<String, int>> _dots(WidgetTester tester) async {
  final s = await _shot(tester);
  final page = s.at(
    2,
    (_rect(tester, byId('v01-good-selection-day')).top - 2).round(),
  );
  final out = <String, int>{};
  for (final v in ['day', 'week', 'month']) {
    final radio = _rect(
      tester,
      find.descendant(
        of: byId('v01-good-selection-$v'),
        matching: find.byWidgetPredicate((w) => w is Radio),
      ),
    );
    final ring = _edge(
      s,
      Offset(radio.left + 3, radio.center.dy),
      1,
      0,
      (radio.width / 2 - 3).round(),
    );
    expect(ring.outside, greaterThanOrEqualTo(3), reason: '$v ring $ring');
    final title = _textContrast(
      s,
      _rect(tester, _text(v[0].toUpperCase() + v.substring(1))),
    );
    expect(title.lowest, greaterThanOrEqualTo(4.5), reason: '$v: $title');
    // The dot: the middle of the ring, 4 logical pixels each way.
    out[v] = _marks(
      s,
      Rect.fromCenter(
        center: radio.center,
        width: 4 * _dpr * 2,
        height: 4 * _dpr * 2,
      ),
      page,
    );
  }
  return out;
}

/// bad-colour-only: checks each title 4.5:1 or more against the page and
/// nothing but the title drawn on its tile, and returns what the text
/// measure found for each.
Future<Map<String, _Text>> _titles(WidgetTester tester) async {
  final s = await _shot(tester);
  final out = <String, _Text>{};
  for (final v in ['Day', 'Week', 'Month']) {
    final m = _textContrast(s, _rect(tester, _text(v)));
    expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$v: $m');
    out[v] = m;
    // Nothing but the title is drawn on the tile: every pixel of the tile
    // outside the title's box is the page's colour.
    final tile = _rect(tester, byId('v01-bad-colour-only-${v.toLowerCase()}'));
    final title = _rect(tester, _text(v)).inflate(2);
    final page = s.at(tile.left.round() + 1, tile.top.round() + 1);
    final o = _onShot(
      s,
      Rect.fromLTRB(
        tile.left.ceilToDouble(),
        tile.top.ceilToDouble(),
        tile.right.floorToDouble(),
        tile.bottom.floorToDouble(),
      ),
      "$v's tile",
    );
    var other = 0;
    for (var y = o.t; y < o.b; y++) {
      for (var x = o.l; x < o.r; x++) {
        if (!title.contains(Offset(x.toDouble(), y.toDouble())) &&
            _diff(s.at(x, y), page) > 2) {
          other++;
        }
      }
    }
    expect(other, 0, reason: '$v: $other pixels besides the title');
  }
  return out;
}

Finder _text(String text) => find.text(text).last;

void main() {
  test('the technique has the examples named in the spec', () {
    expect(v01ColourContrast.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in v01ColourContrast.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      v01ColourContrast.examples.where((e) => e.isCustomSolution),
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

  group('good examples meet the guidelines', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          expect(await _drawnIn(tester, brightness), isNull);
          expect(_atRest(tester), isNull);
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
  for (final example in v01ColourContrast.examples) {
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
        // The witness of 200%: the paragraph draws its text twice as big.
        expect(p.textScaler.scale(10), 20, reason: '"$text" not at 200%');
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
    testWidgets('good-material: a text field, a checkbox, and a button, '
        'each named', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-material');
      final email = dataById('v01-good-material-email');
      expect(email.flagsCollection.isTextField, isTrue);
      expect(email.label, 'Email');
      final updates = dataById('v01-good-material-updates');
      expect(updates.label, 'Send me updates');
      expect(updates.flagsCollection.isChecked, CheckedState.isFalse);
      final send = dataById('v01-good-material-send');
      expect(send.flagsCollection.isButton, isTrue);
      expect(send.label, 'Send');
      handle.dispose();
    });

    for (final slug in ['good-cupertino', 'bad-cupertino-placeholder']) {
      testWidgets('$slug: the field is named "Email", and the label above '
          'it is not a node of its own', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final email = dataById('v01-$slug-email');
        expect(email.flagsCollection.isTextField, isTrue);
        // The placeholder joins the name, after a line break.
        expect(email.label, 'Email\nRequired');
        expect(
          semanticsNodes(tester).where((d) => d.label.startsWith('Email')),
          hasLength(1),
        );
        handle.dispose();
      });
    }

    for (final slug in ['good-caption', 'bad-caption']) {
      testWidgets('$slug: the caption is one text node', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          semanticsNodes(tester).where((d) => d.label == 'Harbour'),
          hasLength(1),
        );
        handle.dispose();
      });
    }

    testWidgets('good-selection: three radio buttons in a group, Week '
        'chosen; a tap on Day chooses Day', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'good-selection');
      for (final (name, on) in [
        ('Day', false),
        ('Week', true),
        ('Month', false),
      ]) {
        final d = dataById('v01-good-selection-${name.toLowerCase()}');
        expect(d.label, name);
        expect(d.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
        expect(
          d.flagsCollection.isChecked,
          on ? CheckedState.isTrue : CheckedState.isFalse,
        );
      }
      await tester.tap(byId('v01-good-selection-day'));
      await tester.pumpAndSettle();
      expect(
        dataById('v01-good-selection-day').flagsCollection.isChecked,
        CheckedState.isTrue,
      );
      handle.dispose();
    });

    testWidgets('bad-colour-only: three buttons, Week selected; a tap on Day '
        'selects Day (the state reaches the semantics tree; the defect is '
        'what is drawn)', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-colour-only');
      for (final (name, on) in [
        ('Day', false),
        ('Week', true),
        ('Month', false),
      ]) {
        final d = dataById('v01-bad-colour-only-${name.toLowerCase()}');
        expect(d.label, name);
        expect(d.flagsCollection.isButton, isTrue);
        expect(
          d.flagsCollection.isSelected,
          on ? Tristate.isTrue : Tristate.isFalse,
        );
      }
      await tester.tap(byId('v01-bad-colour-only-day'));
      await tester.pumpAndSettle();
      expect(
        dataById('v01-bad-colour-only-day').flagsCollection.isSelected,
        Tristate.isTrue,
      );
      handle.dispose();
    });

    testWidgets('bad-faint-edge: a text field named "Email"', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-faint-edge');
      final email = dataById('v01-bad-faint-edge-email');
      expect(email.flagsCollection.isTextField, isTrue);
      expect(email.label, 'Email');
      handle.dispose();
    });
  });

  group('pixels', () {
    for (final brightness in Brightness.values) {
      final mode = brightness.name;

      testWidgets('good-material: every text 4.5:1 or more, and the field\'s '
          'edge, the checkbox, and the button\'s outline 3:1 or more, at '
          'rest ($mode)', (tester) async {
        await _openForPixels(tester, 'good-material', brightness);
        expect(_atRest(tester), isNull);
        expect(
          dataById('v01-good-material-updates').flagsCollection.isChecked,
          CheckedState.isFalse,
        );
        expect(
          _placeholderShown(tester, 'v01-good-material-email', 'Required'),
          isNull,
        );
        final s = await _shot(tester);
        for (final t in [
          'We reply within two days.',
          'Email',
          'Required',
          'Send me updates',
          'Send',
        ]) {
          final m = _textContrast(s, _rect(tester, _text(t)));
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
        }
        final field = _rect(tester, byId('v01-good-material-email'));
        final edge = _edge(
          s,
          Offset(field.left - 12, field.center.dy),
          1,
          0,
          30,
        );
        expect(edge.outside, greaterThanOrEqualTo(3), reason: 'field $edge');
        final box = _rect(tester, find.byType(Checkbox));
        final boxEdge = _edge(
          s,
          Offset(box.right - 3, box.center.dy),
          -1,
          0,
          66,
        );
        expect(
          boxEdge.outside,
          greaterThanOrEqualTo(3),
          reason: 'box $boxEdge',
        );
        final send = _rect(tester, byId('v01-good-material-send'));
        final outline = _edge(
          s,
          Offset(send.left - 6, send.center.dy),
          1,
          0,
          30,
        );
        expect(
          outline.outside,
          greaterThanOrEqualTo(3),
          reason: 'outline $outline',
        );
      });

      testWidgets('good-material: the checkbox checked, its fill 3:1 against '
          'the page and its mark 3:1 against the fill; the tap witnessed '
          'checking it, and the square witnessed filled ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'good-material', brightness);
        const id = 'v01-good-material-updates';
        final unchecked = await _shot(tester);
        expect(dataById(id).flagsCollection.isChecked, CheckedState.isFalse);
        await tester.tap(byId(id));
        await tester.pumpAndSettle();
        expect(
          dataById(id).flagsCollection.isChecked,
          CheckedState.isTrue,
          reason: 'the tap did not check the box',
        );
        final s = await _shot(tester);
        final box = _rect(tester, find.byType(Checkbox));
        final (filled, why) = _filled(unchecked, s, box);
        final (_, share) = _commonest(
          s,
          Rect.fromCenter(
            center: box.center,
            width: 18 * _dpr,
            height: 18 * _dpr,
          ),
        );
        // ignore: avoid_print
        print(
          'V01 good-material checked $mode: square ${_hex(filled)}, '
          '${(share * 100).round()}% of it',
        );
        expect(why, isNull, reason: 'the box is not drawn filled');
        final fill = _edge(s, Offset(box.right - 3, box.center.dy), -1, 0, 66);
        expect(
          fill.edge,
          filled,
          reason:
              'the edge measure took ${_hex(fill.edge)} for the fill, '
              'not the square\'s ${_hex(filled)}',
        );
        expect(fill.outside, greaterThanOrEqualTo(3), reason: 'fill $fill');
        final inner = Rect.fromCenter(
          center: box.center,
          width: 30,
          height: 30,
        );
        expect(
          _marks(s, inner, fill.edge),
          greaterThan(30),
          reason: 'no mark 3:1 on the fill',
        );
        expect(
          _textContrast(s, _rect(tester, _text('Send me updates'))).lowest,
          greaterThanOrEqualTo(4.5),
        );
      });

      for (final state in [
        'focused',
        'hovered',
        'focused and hovered',
        'pressed',
        'held 2 s by a mouse',
        _fhh,
        _touchAfterTab,
      ]) {
        testWidgets('good-material: each control\'s text 4.5:1 or more when '
            '$state, the state witnessed and undone ($mode)', (tester) async {
          // A focused field's caret, drawn without blinking, so that two
          // captures of the field agree.
          EditableText.debugDeterministicCursor = true;
          addTearDown(() => EditableText.debugDeterministicCursor = false);
          await _openForPixels(tester, 'good-material', brightness);
          final mouse = await _mouse(tester);
          final focus = state.contains('focused');
          final byMouse = state.contains('held');
          final hover = state.contains('hovered') || byMouse;
          final press = state.contains('pressed') || byMouse;
          for (final (id, label) in [
            ('v01-good-material-email', 'Email'),
            ('v01-good-material-updates', 'Send me updates'),
            ('v01-good-material-send', 'Send'),
          ]) {
            final field = id.endsWith('email');
            // A finger on a field focused by Tab: the field draws nothing
            // for a press, and nothing would show the finger reached it.
            if (field && state == _touchAfterTab) continue;
            final at = tester.getCenter(byId(id));
            final control = _rect(tester, byId(id));
            var textBox = _rect(tester, _text(label));
            var before = await _shot(tester);
            final atRest = before;
            if (focus) {
              // The focus flag is the witness: off before the Tab, and on
              // after it (tabTo).
              expect(_focused(id), isFalse, reason: '$id before the Tab');
              await _focus(tester, id);
              before = await _shot(tester);
              // A focused field's label is laid out again; it is measured
              // where it is now, and its old and new boxes are both left
              // out of the witnesses.
              textBox = textBox.expandToInclude(_rect(tester, _text(label)));
            }
            final area = _area(control, textBox);
            var s = before;
            if (hover) {
              await _hover(tester, mouse, at);
              s = await _shot(tester);
              expect(_over(tester, byId(id)), isTrue, reason: id);
              // A focused field draws its hover as its focus: its outline
              // stays `primary`. The mouse over its hover region is the
              // witness there.
              if (!(field && focus)) {
                expect(
                  _drawn(before, s, control, textBox),
                  isNull,
                  reason: '$id hovered',
                );
              }
            }
            final beforePress = s;
            if (press) {
              final held = await _hold(
                tester,
                at,
                mouse: byMouse ? mouse : null,
                first: byMouse ? _mouseFirst : _fingerFirst,
                gap: byMouse ? _mouseGap : _fingerGap,
              );
              expect(
                _steady(held.first, held.second, area),
                isNull,
                reason: '$id held',
              );
              expect(
                _heldOn(tester, held, byId(id)),
                isNull,
                reason: '$id held',
              );
              s = held.second;
              if (focus) {
                // Focused by Tab before the press: focus is kept while the
                // press is held. With a mouse, the highlight mode stays
                // traditional, so the focus highlight is drawn under the
                // hover and the press; a finger switches it to touch
                // (FocusManager.handlePointerEvent), which hides it.
                expect(_focused(id), isTrue, reason: '$id lost focus');
                expect(
                  FocusManager.instance.highlightMode,
                  byMouse
                      ? FocusHighlightMode.traditional
                      : FocusHighlightMode.touch,
                  reason: '$id: the highlight mode while held',
                );
              }
              if (field && focus) {
                // A focused field draws nothing for a press. The witness
                // that the press is on it: the mouse's hit test reaches the
                // field's hover region (_over, above); for a finger, the
                // field is not measured in this state (below).
                expect(
                  _undone(beforePress, s, area),
                  isNull,
                  reason: '$id drew a press',
                );
                await _letGo(tester, held.pointer);
              } else if (field) {
                // A text field draws nothing while pressed. The witness is
                // that the press reached it: lifted, it has focus.
                expect(_focused(id), isFalse, reason: '$id before the lift');
                await held.pointer.up();
                await tester.pumpAndSettle();
                expect(_focused(id), isTrue, reason: 'the press missed $id');
                FocusManager.instance.primaryFocus!.unfocus();
                await tester.pumpAndSettle();
                expect(_focused(id), isFalse, reason: '$id kept its focus');
              } else {
                if (state == _touchAfterTab) {
                  // After a Tab, a finger's press is told from the control
                  // just after the lift, still focused, in touch mode: the
                  // touch hides the focus highlight and the pressed one is
                  // the same tint (primary at 0.1 on Send), so against the
                  // focused capture nothing changes; and against the
                  // capture before the Tab the focused outline alone
                  // (M3's OutlinedButton draws its side primary while
                  // focused) would pass. The press must be gone with the
                  // lift. Then the focus is taken off, for the undo.
                  await _letGo(tester, held.pointer);
                  final lifted = await _shot(tester);
                  expect(_focused(id), isTrue, reason: '$id after the lift');
                  expect(
                    _drawn(lifted, s, control, textBox),
                    isNull,
                    reason: '$id pressed, and gone with the lift',
                  );
                  FocusManager.instance.primaryFocus!.unfocus();
                  await tester.pumpAndSettle();
                } else {
                  expect(
                    _drawn(beforePress, s, control, textBox),
                    isNull,
                    reason: '$id pressed',
                  );
                  await _letGo(tester, held.pointer);
                }
              }
            }
            if (state == _fhh) {
              // The non-text parts in the same capture: the checkbox's
              // outline against the tile's highlights, and the button's
              // outline against the page.
              if (id.endsWith('updates') || id.endsWith('send')) {
                final box = _rect(tester, find.byType(Checkbox));
                final e = id.endsWith('updates')
                    ? _edge(s, Offset(box.right - 3, box.center.dy), -1, 0, 66)
                    : _edge(
                        s,
                        Offset(control.left - 6, control.center.dy),
                        1,
                        0,
                        30,
                      );
                // ignore: avoid_print
                print('V01 good-material $id $state $mode: edge $e');
                expect(e.outside, greaterThanOrEqualTo(3), reason: '$id $e');
              }
              // Let go (above, off the control: no click), the mouse back
              // on it: the control is drawn as focused and hovered before
              // the press, in every pixel, still focused.
              await mouse.moveTo(at);
              await tester.pumpAndSettle();
              expect(_over(tester, byId(id)), isTrue, reason: id);
              expect(_focused(id), isTrue, reason: '$id let go');
              expect(
                _undone(beforePress, await _shot(tester), area),
                isNull,
                reason: '$id let go: not as focused and hovered before',
              );
            }
            final m = _textContrast(s, _rect(tester, _text(label)));
            // ignore: avoid_print
            print('V01 good-material $id $state $mode: $m');
            if (state == _fhh &&
                id.endsWith('send') &&
                !_fhhKeeps(brightness)) {
              // FL-518: the OutlinedButton's focus, hover, and pressed
              // highlights drawn together; written to fail if it reaches
              // 4.5:1.
              expect(m.lowest, lessThan(4.5), reason: 'FL-518 $id: $m');
            } else {
              expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$id: $m');
            }
            if (field && focus) {
              expect(_placeholderShown(tester, id, 'Required'), isNull);
              final hint = _textContrast(s, _rect(tester, _text('Required')));
              expect(
                hint.lowest,
                greaterThanOrEqualTo(4.5),
                reason: 'hint: $hint',
              );
            }
            if (hover) {
              await mouse.moveTo(Offset.zero);
              await tester.pumpAndSettle();
              expect(_over(tester, byId(id)), isFalse);
            }
            // Undone: the control as it was before the hover or the press,
            // and, for the checkbox, not checked: no click.
            // After a finger, focus is taken off (above), so the control is
            // as it was before the Tab.
            expect(
              _undone(
                state == _touchAfterTab ? atRest : before,
                await _shot(tester),
                area,
              ),
              isNull,
              reason: '$id after $state',
            );
            if (id.endsWith('updates')) {
              expect(
                dataById(id).flagsCollection.isChecked,
                CheckedState.isFalse,
              );
            }
          }
        });
      }

      testWidgets('good-cupertino: the label, the placeholder, and the '
          'button\'s text 4.5:1 or more, the field\'s edge 3:1 or more '
          'against the page and the field ($mode)', (tester) async {
        await _openForPixels(tester, 'good-cupertino', brightness);
        expect(_atRest(tester), isNull);
        expect(
          _placeholderShown(tester, 'v01-good-cupertino-email', 'Required'),
          isNull,
        );
        final s = await _shot(tester);
        for (final t in ['Email', 'Required', 'Send']) {
          final m = _textContrast(s, _rect(tester, _text(t)));
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
        }
        final field = _rect(tester, byId('v01-good-cupertino-email'));
        final edge = _edge(
          s,
          Offset(field.left - 6, field.center.dy),
          1,
          0,
          18,
        );
        expect(edge.outside, greaterThanOrEqualTo(3), reason: '$edge');
        expect(edge.inside, greaterThanOrEqualTo(3), reason: '$edge');
      });

      for (final state in ['focused', 'hovered', 'pressed', _fhh]) {
        testWidgets('good-cupertino: the button\'s text when $state, the '
            'state witnessed and undone ($mode)', (tester) async {
          await _openForPixels(tester, 'good-cupertino', brightness);
          const id = 'v01-good-cupertino-send';
          final at = tester.getCenter(byId(id));
          final control = _rect(tester, byId(id));
          final textBox = _rect(tester, _text('Send'));
          final area = _area(control, textBox);
          final rest = await _shot(tester);
          var s = rest;
          if (state == 'focused') {
            expect(_focused(id), isFalse);
            await _focus(tester, id);
            s = await _shot(tester);
          }
          if (state == 'hovered') {
            final mouse = await _mouse(tester);
            await _hover(tester, mouse, at);
            s = await _shot(tester);
            // CupertinoButton has no hover state and draws none: the mouse
            // over its hover region is the witness, and the button is
            // drawn as at rest.
            expect(_over(tester, byId(id)), isTrue);
            expect(_undone(rest, s, area), isNull, reason: 'a hover drawn');
            await mouse.moveTo(Offset.zero);
            await tester.pumpAndSettle();
            expect(_over(tester, byId(id)), isFalse);
          }
          if (state == 'pressed') {
            final held = await _hold(tester, at);
            expect(_steady(held.first, held.second, area), isNull);
            expect(_heldOn(tester, held, byId(id)), isNull);
            s = held.second;
            expect(_drawn(rest, s, control, textBox), isNull);
            await _letGo(tester, held.pointer);
          }
          if (state == _fhh) {
            // Focused by Tab (the flag the witness), the mouse on it (no
            // hover drawn: the mouse over its hover region the witness),
            // then the mouse's button held: the press drawn against the
            // focused and hovered capture, focus kept, the highlight mode
            // traditional. Let go off it (no click), the mouse back on: as
            // focused and hovered before the press.
            final mouse = await _mouse(tester);
            expect(_focused(id), isFalse);
            await _focus(tester, id);
            final focused = await _shot(tester);
            await _hover(tester, mouse, at);
            final beforePress = await _shot(tester);
            expect(_over(tester, byId(id)), isTrue);
            expect(
              _undone(focused, beforePress, area),
              isNull,
              reason: 'a hover drawn',
            );
            final held = await _hold(
              tester,
              at,
              mouse: mouse,
              first: _mouseFirst,
              gap: _mouseGap,
            );
            expect(_steady(held.first, held.second, area), isNull);
            expect(_heldOn(tester, held, byId(id)), isNull);
            s = held.second;
            expect(_focused(id), isTrue, reason: 'focus lost');
            expect(
              FocusManager.instance.highlightMode,
              FocusHighlightMode.traditional,
            );
            expect(
              _drawn(beforePress, s, control, textBox),
              isNull,
              reason: 'pressed',
            );
            await _letGo(tester, held.pointer);
            await mouse.moveTo(at);
            await tester.pumpAndSettle();
            expect(_over(tester, byId(id)), isTrue);
            expect(
              _undone(beforePress, await _shot(tester), area),
              isNull,
              reason: 'let go: not as focused and hovered before',
            );
            await mouse.moveTo(Offset.zero);
            await tester.pumpAndSettle();
            FocusManager.instance.primaryFocus!.unfocus();
            await tester.pumpAndSettle();
          }
          final m = _textContrast(s, textBox);
          // ignore: avoid_print
          print('V01 good-cupertino $state $mode: $m');
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
          if (state != 'focused') {
            expect(_undone(rest, await _shot(tester), area), isNull);
          }
        });
      }

      testWidgets('good-selection: each option\'s title 4.5:1 or more and '
          'its ring 3:1 or more when focused by the keyboard, hovered, and '
          'held 2 s by a mouse, the state witnessed and undone ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'good-selection', brightness);
        final mouse = await _mouse(tester);
        for (final v in ['day', 'week', 'month']) {
          final id = 'v01-good-selection-$v';
          final title = v[0].toUpperCase() + v.substring(1);
          final at = tester.getCenter(byId(id));
          final control = _rect(tester, byId(id));
          final textBox = _rect(tester, _text(title));
          final area = _area(control, textBox);
          final atRest = await _shot(tester);
          // Focused by the keyboard: the flag the witness. With Week
          // chosen, Tab reaches only Week in the widget tests: Day is
          // reached by Tab to Week and then Up, Month by Down, each of
          // which chooses it too; the other arrow puts the choice back
          // below.
          final arrows = {
            'day': (LogicalKeyboardKey.arrowUp, LogicalKeyboardKey.arrowDown),
            'month': (LogicalKeyboardKey.arrowDown, LogicalKeyboardKey.arrowUp),
          }[v];
          expect(_focused(id), isFalse, reason: '$id before the Tab');
          if (arrows != null) {
            await _focus(tester, 'v01-good-selection-week');
            await tester.sendKeyEvent(arrows.$1);
            await tester.pumpAndSettle();
            expect(_focused(id), isTrue, reason: 'an arrow from Week: $id');
            expect(_chosen('good-selection')[v], isTrue);
          } else {
            await _focus(tester, id);
          }
          final focused = await _shot(tester);
          // Hovered: the mouse over its hover region, and the tile's hover
          // highlight drawn over the focus highlight.
          await _hover(tester, mouse, at);
          final beforePress = await _shot(tester);
          expect(_over(tester, byId(id)), isTrue, reason: id);
          expect(
            _drawn(focused, beforePress, control, textBox),
            isNull,
            reason: '$id hovered',
          );
          // Held by the mouse's button: the press drawn over both, steady,
          // focus kept, the highlight mode traditional.
          final held = await _hold(
            tester,
            at,
            mouse: mouse,
            first: _mouseFirst,
            gap: _mouseGap,
          );
          expect(_steady(held.first, held.second, area), isNull, reason: id);
          expect(_heldOn(tester, held, byId(id)), isNull, reason: id);
          final s = held.second;
          expect(_focused(id), isTrue, reason: '$id lost focus');
          expect(
            FocusManager.instance.highlightMode,
            FocusHighlightMode.traditional,
          );
          expect(
            _drawn(beforePress, s, control, textBox),
            isNull,
            reason: '$id pressed',
          );
          await _letGo(tester, held.pointer);
          final m = _textContrast(s, textBox);
          final radio = _rect(
            tester,
            find.descendant(
              of: byId(id),
              matching: find.byWidgetPredicate((w) => w is Radio),
            ),
          );
          final ring = _edge(
            s,
            Offset(radio.left + 3, radio.center.dy),
            1,
            0,
            (radio.width / 2 - 3).round(),
          );
          // ignore: avoid_print
          print(
            'V01 good-selection $id focused, hovered, held $mode: $m; ring $ring',
          );
          expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$id: $m');
          expect(ring.outside, greaterThanOrEqualTo(3), reason: '$id $ring');
          // Let go off it (no click), the mouse back on: as focused and
          // hovered before the press; then the mouse off and the focus
          // taken off: as at rest, Week still the one chosen.
          await mouse.moveTo(at);
          await tester.pumpAndSettle();
          expect(_over(tester, byId(id)), isTrue, reason: id);
          expect(
            _undone(beforePress, await _shot(tester), area),
            isNull,
            reason: '$id let go: not as focused and hovered before',
          );
          await mouse.moveTo(Offset.zero);
          await tester.pumpAndSettle();
          if (arrows != null) {
            await tester.sendKeyEvent(arrows.$2);
            await tester.pumpAndSettle();
            expect(_focused('v01-good-selection-week'), isTrue);
          }
          FocusManager.instance.primaryFocus!.unfocus();
          await tester.pumpAndSettle();
          expect(_undone(atRest, await _shot(tester), area), isNull);
          expect(_chosen('good-selection'), {
            'day': false,
            'week': true,
            'month': false,
          }, reason: 'the press chose $v');
        }
      });

      testWidgets('good-caption: the caption 4.5:1 or more over the whole '
          'picture ($mode)', (tester) async {
        await _openForPixels(tester, 'good-caption', brightness);
        final s = await _shot(tester);
        final m = _textContrast(s, _rect(tester, _text('Harbour')));
        // ignore: avoid_print
        print('V01 good-caption $mode: $m');
        expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
      });

      testWidgets('good-selection: each option 4.5:1 or more, each radio '
          'button\'s ring 3:1 or more, and only the chosen one has a dot; a '
          'tap on Day moves the dot ($mode)', (tester) async {
        await _openForPixels(tester, 'good-selection', brightness);
        expect(_chosen('good-selection'), {
          'day': false,
          'week': true,
          'month': false,
        });
        final before = await _dots(tester);
        expect(before['week'], greaterThan(100), reason: '$before');
        expect(before['day'], 0, reason: '$before');
        expect(before['month'], 0, reason: '$before');
        await tester.tap(byId('v01-good-selection-day'));
        await tester.pumpAndSettle();
        // The tree witnesses the tap: Day chosen, and Week no longer.
        expect(_chosen('good-selection'), {
          'day': true,
          'week': false,
          'month': false,
        }, reason: 'the tap did not choose Day');
        final after = await _dots(tester);
        expect(after['day'], greaterThan(100), reason: '$after');
        expect(after['week'], 0, reason: '$after');
      });

      // --- Bad examples: each defect, measured, written to fail if Flutter
      // draws it otherwise.

      testWidgets('bad-cupertino-placeholder: the placeholder under 4.5:1; '
          'the label and the field\'s edge as in good-cupertino ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'bad-cupertino-placeholder', brightness);
        expect(
          _placeholderShown(
            tester,
            'v01-bad-cupertino-placeholder-email',
            'Required',
          ),
          isNull,
        );
        final s = await _shot(tester);
        final placeholder = _textContrast(s, _rect(tester, _text('Required')));
        // ignore: avoid_print
        print('V01 bad-cupertino-placeholder $mode: $placeholder');
        expect(placeholder.lowest, lessThan(4.5), reason: '$placeholder');
        expect(
          placeholder.lowest,
          greaterThan(1.2),
          reason: 'the placeholder is drawn',
        );
        final label = _textContrast(s, _rect(tester, _text('Email')));
        expect(label.lowest, greaterThanOrEqualTo(4.5), reason: '$label');
        final field = _rect(
          tester,
          byId('v01-bad-cupertino-placeholder-email'),
        );
        final edge = _edge(
          s,
          Offset(field.left - 6, field.center.dy),
          1,
          0,
          18,
        );
        expect(edge.outside, greaterThanOrEqualTo(3), reason: '$edge');
      });

      testWidgets('bad-caption: the caption under 4.5:1 over the pale part '
          'of the picture, and 4.5:1 or more over the dark part ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'bad-caption', brightness);
        final s = await _shot(tester);
        final box = _rect(tester, _text('Harbour'));
        final whole = _textContrast(s, box);
        // ignore: avoid_print
        print('V01 bad-caption $mode: $whole');
        expect(whole.lowest, lessThan(4.5), reason: '$whole');
        expect(whole.lowest, greaterThan(1), reason: 'the caption is drawn');
        // The caption's colour is one that would be 4.5:1 or more over the
        // dark end of the picture, at the right of the same bar: what fails
        // is where it is drawn.
        final dark = s.at(
          _rect(tester, find.byType(GridTileBar)).right.round() - 4,
          box.center.dy.round(),
        );
        expect(_ratio(whole.colour, dark), greaterThanOrEqualTo(4.5));
      });

      testWidgets('bad-colour-only: the chosen title differs from the others '
          'by colour alone, under 3:1 against theirs; each 4.5:1 or more '
          'against the page; a tap on Day moves the colour ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'bad-colour-only', brightness);
        expect(_chosen('bad-colour-only'), {
          'day': false,
          'week': true,
          'month': false,
        });
        final before = await _titles(tester);
        final chosen = before['Week']!.colour;
        for (final v in ['Day', 'Month']) {
          final q = _ratio(chosen, before[v]!.colour);
          // ignore: avoid_print
          print(
            'V01 bad-colour-only $mode: Week ${_hex(chosen)} against $v '
            '${_hex(before[v]!.colour)} ${q.toStringAsFixed(2)}:1',
          );
          expect(before[v]!.colour, isNot(chosen));
          expect(q, lessThan(3), reason: 'Week against $v');
        }
        await tester.tap(byId('v01-bad-colour-only-day'));
        await tester.pumpAndSettle();
        // The tree witnesses the tap: Day selected, and Week no longer.
        expect(_chosen('bad-colour-only'), {
          'day': true,
          'week': false,
          'month': false,
        }, reason: 'the tap did not select Day');
        final after = await _titles(tester);
        expect(after['Day']!.colour, chosen, reason: 'the colour moved to Day');
        expect(after['Week']!.colour, before['Day']!.colour);
      });

      testWidgets('bad-faint-edge: the field\'s edge under 3:1 against the '
          'page at rest; with focus the same measure finds it 3:1 or more '
          '($mode)', (tester) async {
        await _openForPixels(tester, 'bad-faint-edge', brightness);
        expect(_atRest(tester), isNull);
        var s = await _shot(tester);
        final field = _rect(tester, byId('v01-bad-faint-edge-email'));
        final rest = _edge(
          s,
          Offset(field.left - 12, field.center.dy),
          1,
          0,
          30,
        );
        // ignore: avoid_print
        print('V01 bad-faint-edge $mode: $rest');
        expect(rest.outside, lessThan(3), reason: '$rest');
        expect(rest.outside, greaterThan(1.2), reason: 'the edge is drawn');
        final label = _textContrast(s, _rect(tester, _text('Email')));
        expect(label.lowest, greaterThanOrEqualTo(4.5), reason: '$label');
        expect(_focused('v01-bad-faint-edge-email'), isFalse);
        await _focus(tester, 'v01-bad-faint-edge-email');
        s = await _shot(tester);
        final focused = _edge(
          s,
          Offset(field.left - 12, field.center.dy),
          1,
          0,
          30,
        );
        expect(focused.outside, greaterThanOrEqualTo(3), reason: '$focused');
      });
    }
  });

  // A made-up capture, 180 by 120, white, with a block of #767676 (4.54:1)
  // at 60 to 120 across and 45 to 72 down. Moved past an edge, every pixel
  // read, text measure, edge walk, mark count, and comparison throws, where
  // a flat list read would have measured the next row; and no region is
  // clipped to what is on the capture.
  group('pixel reads off the capture', () {
    const w = 180, h = 120;
    _Shot picture({bool changed = false}) {
      final p = List<int>.filled(w * h, 0xFFFFFF);
      for (var y = 45; y < 72; y++) {
        for (var x = 60; x < 120; x++) {
          p[y * w + x] = 0x767676;
        }
      }
      if (changed) p[10 * w + 10] = 0;
      return _Shot(w, h, p);
    }

    // The checks' own errors only: a list read past its end throws an
    // IndexError, also a RangeError, which would pass a check that had been
    // lost; and a read past the right edge throws nothing at all.
    final off = throwsA(
      predicate(
        (e) =>
            e is RangeError &&
            e is! IndexError &&
            RegExp(
              r'is not on the|not wholly on the|: empty|of different sizes|'
              r'an edge walk of',
            ).hasMatch('${e.message}'),
        'a RangeError from the bounds checks',
      ),
    );
    const block = Rect.fromLTRB(60, 45, 120, 72);

    test('a pixel past each edge', () {
      final s = picture();
      expect(s.at(w - 1, h - 1), 0xFFFFFF);
      for (final (x, y) in [(-1, 10), (w, 10), (10, -1), (10, h), (w + 5, 0)]) {
        expect(() => s.at(x, y), off, reason: '($x, $y)');
      }
    });

    test('the text measure: a box past each edge, or whose rows round it '
        'are off, throws; the block itself measures 4.54:1', () {
      final s = picture();
      expect(_textContrast(s, block).lowest, closeTo(4.54, 0.01));
      for (final (name, box) in [
        ('wholly past the right edge', block.translate(w.toDouble(), 0)),
        ('across the right edge', Rect.fromLTRB(w - 20, 45, w + 20, 72)),
        ('past the left edge', const Rect.fromLTRB(-40, 45, -1, 72)),
        ('its row above off the top', const Rect.fromLTRB(60, 3, 120, 30)),
        ('its row below off the bottom', Rect.fromLTRB(60, 90, 120, h - 3)),
        ('wholly below', block.translate(0, h.toDouble())),
        ('empty', const Rect.fromLTRB(60, 45, 60, 72)),
      ]) {
        expect(() => _textContrast(s, box), off, reason: name);
      }
    });

    test('an edge walk starting or ending past each edge throws', () {
      final s = picture();
      expect(_edge(s, const Offset(30, 40), 0, 1, 10).edge, 0xFFFFFF);
      for (final (name, from, dx, dy) in [
        ('ends past the right', const Offset(w - 3, 50), 1, 0),
        ('starts past the right', const Offset(w + 2, 50), -1, 0),
        ('ends past the left', const Offset(3, 50), -1, 0),
        ('starts past the left', const Offset(-2, 50), 1, 0),
        ('ends past the top', const Offset(30, 3), 0, -1),
        ('starts past the top', const Offset(30, -2), 0, 1),
        ('ends past the bottom', const Offset(30, h - 3), 0, 1),
        ('starts past the bottom', const Offset(30, h + 2), 0, -1),
      ]) {
        expect(() => _edge(s, from, dx, dy, 6), off, reason: name);
      }
      expect(() => _edge(s, const Offset(30, 6), 0, 1, 0), off);
      expect(() => _edge(s, const Offset(30, 6), 1, 1, 6), off);
    });

    const across = [
      ('right', Rect.fromLTRB(170, 10, 181, 20)),
      ('left', Rect.fromLTRB(-1, 10, 5, 20)),
      ('top', Rect.fromLTRB(10, -1, 20, 5)),
      ('bottom', Rect.fromLTRB(10, 115, 20, 121)),
      ('wholly below', Rect.fromLTRB(10, 130, 20, 140)),
      ('empty', Rect.fromLTRB(10, 10, 20, 10)),
    ];

    test('marks: an area across each edge throws, though one below the '
        'capture would have read past its pixels', () {
      final s = picture();
      expect(_marks(s, block, 0xFFFFFF), 60 * 27);
      for (final (name, area) in across) {
        expect(() => _marks(s, area, 0xFFFFFF), off, reason: name);
        // The checkbox's fill witness reads the same way: a square off the
        // capture is a failure, not "unfilled".
        expect(() => _commonest(s, area), off, reason: name);
        expect(() => _filled(s, s, area), off, reason: name);
      }
    });

    test('state comparisons: an area across each edge throws, where one '
        'clipped to nothing would have witnessed "unchanged" or "undone"; '
        'captures of two sizes throw', () {
      final a = picture(), b = picture(changed: true);
      const whole = Rect.fromLTRB(0, 0, w + 0.0, h + 0.0);
      expect(_changed(a, b, whole), 1);
      expect(_steady(a, b, whole), isNotNull);
      for (final (name, area) in across) {
        expect(() => _changed(a, b, area), off, reason: name);
        expect(() => _steady(a, b, area), off, reason: name);
        expect(() => _undone(a, b, area), off, reason: name);
        expect(() => _drawn(a, b, area, block), off, reason: name);
      }
      final small = _Shot(w - 3, h, List<int>.filled((w - 3) * h, 0xFFFFFF));
      expect(() => _changed(a, small, const Rect.fromLTRB(0, 0, 5, 5)), off);
    });
  });

  // The state witnesses fail as they should: on the same controls, with the
  // same helpers, input that misses, a capture before the state has
  // stopped moving, and a click in place of a held press are each not taken
  // for the state.
  group('state witnesses', () {
    const buttons = [
      ('good-material', 'v01-good-material-send'),
      ('good-cupertino', 'v01-good-cupertino-send'),
    ];

    for (final brightness in Brightness.values) {
      final mode = brightness.name;

      for (final (slug, id, label) in [
        ('good-material', 'v01-good-material-email', 'Email'),
        ('good-material', 'v01-good-material-updates', 'Send me updates'),
        ('good-material', 'v01-good-material-send', 'Send'),
        ('good-cupertino', 'v01-good-cupertino-send', 'Send'),
      ]) {
        testWidgets('$slug: a hover, a finger\'s press, and a mouse button '
            'held, each beside $id, are not taken for its state ($mode)', (
          tester,
        ) async {
          await _openForPixels(tester, slug, brightness);
          final control = _rect(tester, byId(id));
          final textBox = _rect(tester, _text(label));
          final rest = await _shot(tester);
          // The page to the right of the example's button, which is at the
          // left; the field and the tile are above it.
          final send = byId('v01-$slug-send');
          final beside = Offset(
            tester.getRect(send).right + 40,
            tester.getCenter(send).dy,
          );
          final mouse = await _mouse(tester);
          await _hover(tester, mouse, beside);
          expect(_over(tester, byId(id)), isFalse);
          expect(
            _drawn(rest, await _shot(tester), control, textBox),
            isNotNull,
            reason: 'a missed hover taken for a hover',
          );
          for (final byMouse in [false, true]) {
            final held = await _hold(
              tester,
              beside,
              mouse: byMouse ? mouse : null,
              first: byMouse ? _mouseFirst : _fingerFirst,
              gap: byMouse ? _mouseGap : _fingerGap,
            );
            expect(_steady(held.first, held.second, control), isNull);
            expect(
              _heldOn(tester, held, byId(id)),
              isNotNull,
              reason: 'a press beside taken for a press on it',
            );
            expect(
              _drawn(rest, held.second, control, textBox),
              isNotNull,
              reason: 'a missed press taken for a press',
            );
            await _letGo(tester, held.pointer);
            if (id.endsWith('email')) {
              // The field's press witness: no focus after the lift.
              expect(_focused(id), isFalse);
            }
          }
        });
      }

      for (final (slug, id) in buttons) {
        testWidgets('$slug: a capture while the press is still fading in, '
            'and one while it is fading out, are not taken for steady or '
            'undone ($mode)', (tester) async {
          await _openForPixels(tester, slug, brightness);
          final control = _rect(tester, byId(id));
          final area = _area(control, _rect(tester, _text('Send')));
          final rest = await _shot(tester);
          final early = await _hold(
            tester,
            tester.getCenter(byId(id)),
            first: const Duration(milliseconds: 50),
            gap: const Duration(milliseconds: 50),
          );
          expect(
            _steady(early.first, early.second, area),
            isNotNull,
            reason: 'captures mid-animation taken for steady',
          );
          await early.pointer.moveBy(const Offset(160, 0));
          await tester.pump();
          await early.pointer.up();
          await tester.pump(const Duration(milliseconds: 16));
          expect(
            _undone(rest, await _shot(tester), area),
            isNotNull,
            reason: 'a release mid-animation taken for undone',
          );
          await tester.pumpAndSettle();
          expect(_undone(rest, await _shot(tester), area), isNull);
        });

        testWidgets('$slug: a completed click in place of the held press is '
            'not taken for one ($mode)', (tester) async {
          await _openForPixels(tester, slug, brightness);
          final control = _rect(tester, byId(id));
          final textBox = _rect(tester, _text('Send'));
          final rest = await _shot(tester);
          await tester.tap(byId(id));
          await tester.pumpAndSettle();
          expect(
            _drawn(rest, await _shot(tester), control, textBox),
            isNotNull,
            reason: 'a click taken for a press',
          );
        });
      }

      for (final (slug, id) in buttons) {
        testWidgets('$slug: focus and hover with no button held, and an early '
            'release, are not taken for $_fhh; nor is a return to focus '
            'alone taken for a return to focused and hovered ($mode)', (
          tester,
        ) async {
          await _openForPixels(tester, slug, brightness);
          final at = tester.getCenter(byId(id));
          final control = _rect(tester, byId(id));
          final textBox = _rect(tester, _text('Send'));
          final area = _area(control, textBox);
          final mouse = await _mouse(tester);
          await _focus(tester, id);
          final focused = await _shot(tester);
          await _hover(tester, mouse, at);
          final beforePress = await _shot(tester);
          expect(_over(tester, byId(id)), isTrue);
          // The positive control: the button held, drawn against the
          // capture before the press.
          final held = await _hold(
            tester,
            at,
            mouse: mouse,
            first: _mouseFirst,
            gap: _mouseGap,
          );
          expect(_drawn(beforePress, held.second, control, textBox), isNull);
          await _letGo(tester, held.pointer);
          await mouse.moveTo(at);
          await tester.pumpAndSettle();
          final back = await _shot(tester);
          expect(_undone(beforePress, back, area), isNull);
          // Focus and hover alone: the same wait, no button.
          await _pumpFor(tester, _mouseFirst);
          expect(
            _drawn(beforePress, await _shot(tester), control, textBox),
            isNotNull,
            reason: 'focus and hover taken for a held press',
          );
          // An early release: the button down and up at once, then the
          // same wait.
          await mouse.down(at);
          await tester.pump();
          await mouse.up();
          await _pumpFor(tester, _mouseFirst);
          expect(_focused(id), isTrue);
          expect(
            _drawn(beforePress, await _shot(tester), control, textBox),
            isNotNull,
            reason: 'an early release taken for a held press',
          );
          // The return: against the capture with focus alone, the control
          // focused and hovered after the release is not taken for it,
          // where the button draws its hover (good-material's does;
          // CupertinoButton draws none, so there the two are the same).
          final hoverDrawn = _undone(focused, beforePress, area) != null;
          expect(hoverDrawn, slug == 'good-material', reason: slug);
          if (hoverDrawn) {
            expect(
              _undone(focused, back, area),
              isNotNull,
              reason: 'a return to focus alone taken for the return',
            );
          }
        });
      }

      testWidgets('good-material: on the field focused by Tab and hovered, '
          'which draws nothing for a press, no button held and an early '
          'release pass every other witness and fail the pointer held on '
          'it ($mode)', (tester) async {
        EditableText.debugDeterministicCursor = true;
        addTearDown(() => EditableText.debugDeterministicCursor = false);
        await _openForPixels(tester, 'good-material', brightness);
        const id = 'v01-good-material-email';
        final at = tester.getCenter(byId(id));
        final control = _rect(tester, byId(id));
        final area = _area(
          control,
          _rect(tester, _text('Email')),
        ).expandToInclude(_rect(tester, _text('Required')));
        final mouse = await _mouse(tester);
        await _focus(tester, id);
        await _hover(tester, mouse, at);
        expect(_over(tester, byId(id)), isTrue);
        final beforePress = await _shot(tester);
        // The witnesses other than the pointer: what the field shows held.
        void othersPass(_Held held, String what) {
          expect(_steady(held.first, held.second, area), isNull, reason: what);
          expect(_undone(beforePress, held.second, area), isNull, reason: what);
          expect(_focused(id), isTrue, reason: what);
          expect(
            FocusManager.instance.highlightMode,
            FocusHighlightMode.traditional,
            reason: what,
          );
          expect(_over(tester, byId(id)), isTrue, reason: what);
        }

        Future<_Held> hold([Future<void> Function()? input]) => _hold(
          tester,
          at,
          mouse: mouse,
          first: _mouseFirst,
          gap: _mouseGap,
          input: input,
        );

        // The positive control: the button held on the field.
        final held = await hold();
        othersPass(held, 'held');
        expect(_heldOn(tester, held, byId(id)), isNull);
        await _letGo(tester, held.pointer);
        await mouse.moveTo(at);
        await tester.pumpAndSettle();
        expect(_undone(beforePress, await _shot(tester), area), isNull);

        // No button put down: focus and hover alone.
        final none = await hold(() async {});
        othersPass(none, 'no button');
        expect(
          _heldOn(tester, none, byId(id)),
          'no pointer down at the first capture',
        );

        // An early release: down and up at once, before the captures.
        final early = await hold(() async {
          await mouse.down(at);
          await tester.pump();
          await mouse.up();
        });
        othersPass(early, 'an early release');
        expect(
          _heldOn(tester, early, byId(id)),
          'no pointer down at the first capture',
        );
      });

      testWidgets('good-material: a press beside the field leaves it '
          'without focus, so the field\'s press witness fails ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'good-material', brightness);
        const field = 'v01-good-material-email';
        const send = 'v01-good-material-send';
        final beside = Offset(
          tester.getRect(byId(send)).right + 40,
          tester.getCenter(byId(send)).dy,
        );
        final held = await _hold(tester, beside);
        await held.pointer.up();
        await tester.pumpAndSettle();
        expect(_focused(field), isFalse);
        // The positive control: the same press on the field gives it focus.
        final onField = await _hold(tester, tester.getCenter(byId(field)));
        await onField.pointer.up();
        await tester.pumpAndSettle();
        expect(_focused(field), isTrue);
      });

      testWidgets('good-material: a completed tap on the field in place of '
          'the held press gives it focus before the lift the press test '
          'waits for, so the field\'s press witness fails ($mode)', (
        tester,
      ) async {
        await _openForPixels(tester, 'good-material', brightness);
        const field = 'v01-good-material-email';
        await tester.tap(byId(field));
        await tester.pumpAndSettle();
        // The press test requires the field without focus while held.
        expect(_focused(field), isTrue, reason: 'a click taken for a press');
      });

      testWidgets('good-material: a completed tap on the checkbox in place '
          'of the held press checks it, so its undone witness fails '
          '($mode)', (tester) async {
        await _openForPixels(tester, 'good-material', brightness);
        const id = 'v01-good-material-updates';
        await tester.tap(byId(id));
        await tester.pumpAndSettle();
        // The press test requires it unchecked once the press is undone.
        expect(
          dataById(id).flagsCollection.isChecked,
          CheckedState.isTrue,
          reason: 'a click taken for a press',
        );
      });

      testWidgets('good-material: a tap that misses the checkbox leaves it '
          'unchecked, and neither the tree nor the square takes it for '
          'checked, though the edge and marks measures alone would '
          '($mode)', (tester) async {
        await _openForPixels(tester, 'good-material', brightness);
        const id = 'v01-good-material-updates';
        final unchecked = await _shot(tester);
        await tester.tapAt(_under(tester, 'v01-good-material-send'));
        await tester.pumpAndSettle();
        expect(
          dataById(id).flagsCollection.isChecked,
          CheckedState.isFalse,
          reason: 'a missed tap taken for a check',
        );
        final s = await _shot(tester);
        final box = _rect(tester, find.byType(Checkbox));
        final (_, why) = _filled(unchecked, s, box);
        // ignore: avoid_print
        print('V01 good-material missed tap $mode: $why');
        expect(why, isNotNull, reason: 'an empty box taken for a filled one');
        // What the checked test measured before it had a witness: on the
        // unchecked box, the outline taken for the fill and the page in it
        // for a mark, both pass.
        final fill = _edge(s, Offset(box.right - 3, box.center.dy), -1, 0, 66);
        expect(fill.outside, greaterThanOrEqualTo(3), reason: '$fill');
        expect(
          _marks(
            s,
            Rect.fromCenter(center: box.center, width: 30, height: 30),
            fill.edge,
          ),
          greaterThan(30),
        );
      });

      for (final slug in ['good-selection', 'bad-colour-only']) {
        testWidgets('$slug: a tap that misses Day leaves Week chosen, by the '
            'tree and by the pixels ($mode)', (tester) async {
          await _openForPixels(tester, slug, brightness);
          final before = {'day': false, 'week': true, 'month': false};
          expect(_chosen(slug), before);
          await tester.tapAt(_under(tester, 'v01-$slug-month'));
          await tester.pumpAndSettle();
          expect(
            _chosen(slug),
            before,
            reason: 'a missed tap taken for a choice',
          );
          if (slug == 'good-selection') {
            final dots = await _dots(tester);
            expect(dots['day'], 0, reason: 'the dot moved: $dots');
            expect(dots['week'], greaterThan(100), reason: '$dots');
          } else {
            final titles = await _titles(tester);
            expect(
              titles['Day']!.colour,
              isNot(titles['Week']!.colour),
              reason: 'the colour moved',
            );
          }
        });
      }

      for (final (slug, field) in [
        ('good-material', 'v01-good-material-email'),
        ('good-cupertino', 'v01-good-cupertino-email'),
        ('bad-cupertino-placeholder', 'v01-bad-cupertino-placeholder-email'),
      ]) {
        testWidgets('$slug: with focus, or a mouse connected, the screen is '
            'not taken for at rest; with text in the field the placeholder '
            'is not taken for shown ($mode)', (tester) async {
          await _openForPixels(tester, slug, brightness);
          expect(_atRest(tester), isNull);
          expect(_placeholderShown(tester, field, 'Required'), isNull);
          await _focus(tester, field);
          expect(_atRest(tester), isNotNull, reason: 'focus taken for rest');
          await tester.enterText(
            find.descendant(
              of: byId(field),
              matching: find.byType(EditableText),
            ),
            'a',
          );
          await tester.pumpAndSettle();
          expect(
            _placeholderShown(tester, field, 'Required'),
            isNotNull,
            reason: 'a filled field taken for one showing its placeholder',
          );
          // Hidden, not removed: the text measure is what would fail.
          expect(find.text('Required'), findsOneWidget);
          FocusManager.instance.primaryFocus!.unfocus();
          await tester.pumpAndSettle();
          expect(_focused(field), isFalse);
          await tester.enterText(
            find.descendant(
              of: byId(field),
              matching: find.byType(EditableText),
            ),
            '',
          );
          FocusManager.instance.primaryFocus!.unfocus();
          await tester.pumpAndSettle();
          expect(_placeholderShown(tester, field, 'Required'), isNull);
          expect(_atRest(tester), isNull);
          await _mouse(tester);
          expect(
            _atRest(tester),
            isNotNull,
            reason: 'a mouse connected taken for rest',
          );
        });
      }
    }

    testWidgets('good-material: at 100% text the 200% witness fails', (
      tester,
    ) async {
      await _open(tester, 'good-material');
      final p = tester.renderObject<RenderParagraph>(
        find.descendant(of: _text('Send'), matching: find.byType(RichText)),
      );
      expect(p.textScaler.scale(10), isNot(20), reason: '100% taken for 200%');
    });

    // The mode's witness: the same example, the platform dark, in an app
    // forced to ThemeMode.light is not taken for dark, though every text
    // the dark test measures there passes; the same app following the
    // platform is.
    testWidgets('good-material: an app forced to light mode is not taken '
        'for dark; one following the platform is', (tester) async {
      tester.view.physicalSize = const Size(400 * _dpr, 800 * _dpr);
      tester.view.devicePixelRatio = _dpr;
      addTearDown(tester.view.reset);
      tester.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      final example = v01ColourContrast.examples.firstWhere(
        (e) => e.slug == 'good-material',
      );
      for (final themeMode in [ThemeMode.light, ThemeMode.system]) {
        await tester.pumpWidget(
          MaterialApp(
            key: ValueKey(themeMode),
            theme: ThemeData(colorSchemeSeed: Colors.indigo),
            darkTheme: ThemeData(
              colorSchemeSeed: Colors.indigo,
              brightness: Brightness.dark,
            ),
            themeMode: themeMode,
            home: Scaffold(
              body: Padding(
                padding: const EdgeInsets.all(16),
                child: Builder(builder: example.builder),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final why = await _drawnIn(tester, Brightness.dark);
        // ignore: avoid_print
        print(
          'V01 mode witness, ThemeMode.${themeMode.name}, asked dark: $why',
        );
        if (themeMode == ThemeMode.light) {
          expect(why, isNotNull, reason: 'a light app taken for dark');
          final s = await _shot(tester);
          for (final t in ['We reply within two days.', 'Email', 'Send']) {
            final m = _textContrast(s, _rect(tester, _text(t)));
            expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '"$t": $m');
          }
        } else {
          expect(why, isNull);
          // And the dark app asked for light is not taken for light.
          expect(await _drawnIn(tester, Brightness.light), isNotNull);
        }
      }
    });
  });

  // The defaults good-cupertino changes, each on its own in the app's
  // theme, light and dark: written to fail when Flutter changes them.
  group('limitations', () {
    Future<void> pumpAlone(
      WidgetTester tester,
      Brightness brightness,
      Widget child,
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
              child: Align(alignment: Alignment.topLeft, child: child),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(await _drawnIn(tester, brightness), isNull);
      expect(_atRest(tester), isNull);
    }

    for (final brightness in Brightness.values) {
      final mode = brightness.name;

      testWidgets('FL-511: a CupertinoTextField\'s default edge is under '
          '3:1 against the page and against the field ($mode)', (tester) async {
        await pumpAlone(
          tester,
          brightness,
          const SizedBox(width: 280, child: CupertinoTextField()),
        );
        final s = await _shot(tester);
        final field = _rect(tester, find.byType(CupertinoTextField));
        final edge = _edge(
          s,
          Offset(field.left - 6, field.center.dy),
          1,
          0,
          18,
        );
        // ignore: avoid_print
        print('V01 FL-511 $mode: $edge');
        expect(edge.outside, lessThan(3), reason: '$edge');
        expect(edge.inside, lessThan(3), reason: '$edge');
        expect(edge.outside, greaterThan(1), reason: 'the edge is drawn');
      });

      testWidgets('FL-514: a CupertinoButton.filled\'s text is under 4.5:1 '
          'on its fill while it is pressed, and 4.5:1 or more at rest '
          '($mode)', (tester) async {
        await pumpAlone(
          tester,
          brightness,
          CupertinoButton.filled(onPressed: () {}, child: const Text('Send')),
        );
        final button = find.byType(CupertinoButton);
        final control = _rect(tester, button);
        final textBox = _rect(tester, find.text('Send'));
        final atRest = await _shot(tester);
        final rest = _textContrast(atRest, textBox);
        expect(rest.lowest, greaterThanOrEqualTo(4.5), reason: '$rest');
        final held = await _hold(tester, tester.getCenter(button));
        expect(
          _steady(held.first, held.second, _area(control, textBox)),
          isNull,
        );
        expect(_heldOn(tester, held, button), isNull);
        expect(_drawn(atRest, held.second, control, textBox), isNull);
        final pressed = _textContrast(held.second, textBox);
        // ignore: avoid_print
        print('V01 FL-514 $mode: at rest $rest; pressed $pressed');
        expect(pressed.lowest, lessThan(4.5), reason: '$pressed');
        await _letGo(tester, held.pointer);
      });

      // FL-518: an OutlinedButton as good-material's Send is (the app's
      // theme with no splash, FL-515), focused by Tab, hovered, and held by
      // a mouse: the focus, hover, and pressed highlights drawn together.
      // With the defaults (primary at 0.1, 0.08, and 0.1), and with
      // `ButtonStyle.overlayColor` at half of each (0.05, 0.04, and 0.05),
      // each highlight still drawn.
      for (final halved in [false, true]) {
        final name = halved ? 'overlayColor at half' : 'the defaults';
        testWidgets('FL-518: an OutlinedButton focused by Tab, hovered, and '
            'held 2 s by a mouse, with $name ($mode)', (tester) async {
          final node = FocusNode();
          addTearDown(node.dispose);
          await pumpAlone(
            tester,
            brightness,
            Theme(
              data: ThemeData(
                colorSchemeSeed: Colors.indigo,
                brightness: brightness,
                splashFactory: NoSplash.splashFactory,
              ),
              child: Builder(
                builder: (context) {
                  final primary = Theme.of(context).colorScheme.primary;
                  return OutlinedButton(
                    focusNode: node,
                    onPressed: () {},
                    style: halved
                        ? ButtonStyle(
                            overlayColor: WidgetStateProperty.resolveWith((
                              states,
                            ) {
                              if (states.contains(WidgetState.pressed)) {
                                return primary.withValues(alpha: 0.05);
                              }
                              if (states.contains(WidgetState.hovered)) {
                                return primary.withValues(alpha: 0.04);
                              }
                              if (states.contains(WidgetState.focused)) {
                                return primary.withValues(alpha: 0.05);
                              }
                              return null;
                            }),
                          )
                        : null,
                    child: const Text('Send'),
                  );
                },
              ),
            ),
          );
          final button = find.byType(OutlinedButton);
          final at = tester.getCenter(button);
          final control = _rect(tester, button);
          final textBox = _rect(tester, find.text('Send'));
          final area = _area(control, textBox);
          final mouse = await _mouse(tester);
          final atRest = await _shot(tester);
          expect(node.hasFocus, isFalse);
          await tester.sendKeyEvent(LogicalKeyboardKey.tab);
          await tester.pumpAndSettle();
          expect(node.hasFocus, isTrue, reason: 'Tab did not reach it');
          final focused = await _shot(tester);
          expect(_drawn(atRest, focused, control, textBox), isNull);
          await _hover(tester, mouse, at);
          final beforePress = await _shot(tester);
          expect(_over(tester, button), isTrue);
          expect(_drawn(focused, beforePress, control, textBox), isNull);
          final held = await _hold(
            tester,
            at,
            mouse: mouse,
            first: _mouseFirst,
            gap: _mouseGap,
          );
          expect(_steady(held.first, held.second, area), isNull);
          expect(_heldOn(tester, held, button), isNull);
          expect(node.hasFocus, isTrue);
          expect(
            _drawn(beforePress, held.second, control, textBox),
            isNull,
            reason: 'the press not drawn',
          );
          final m = _textContrast(held.second, textBox);
          // ignore: avoid_print
          print('V01 FL-518 $name $mode: $m');
          if (!halved && brightness == Brightness.light) {
            expect(m.lowest, lessThan(4.5), reason: '$m');
          } else {
            expect(m.lowest, greaterThanOrEqualTo(4.5), reason: '$m');
          }
          await _letGo(tester, held.pointer);
        });
      }
    }
  });
}

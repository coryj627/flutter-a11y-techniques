// What keyboard focus draws round a control, read from captures of the screen
// before focus and with it, and its contrast with what is next to it. V14's
// measure (docs/specs/V14-focus-indicators.md, section 6), whose cases are in
// test/techniques/v14_focus_indicators_test.dart. Used by V14 and C19.
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

/// A capture of the screen, or a picture made up for a test of the measure.
class Shot {
  Shot(this.width, this.height, this.at);

  /// A capture as RGBA bytes.
  factory Shot.rgba(ByteData bytes, int width, int height) =>
      Shot(width, height, (x, y) {
        final o = (y * width + x) * 4;
        return bytes.getUint8(o) << 16 |
            bytes.getUint8(o + 1) << 8 |
            bytes.getUint8(o + 2);
      });

  final int width;
  final int height;

  /// The colour at (x, y), as 0xRRGGBB.
  final int Function(int x, int y) at;
}

Future<Shot> takeShot(WidgetTester tester) async {
  final view = tester.binding.renderViews.first;
  final layer = view.debugLayer! as OffsetLayer;
  final ui.Image image = await layer.toImage(Offset.zero & view.size);
  final bytes = await tester.runAsync(
    () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
  );
  final shot = Shot.rgba(bytes!, image.width, image.height);
  image.dispose();
  return shot;
}

int channelDiff(int a, int b) {
  var most = 0;
  for (final shift in [16, 8, 0]) {
    final d = ((a >> shift) & 255) - ((b >> shift) & 255);
    if (d.abs() > most) most = d.abs();
  }
  return most;
}

double luminance(int c) {
  double lin(int v) {
    final s = v / 255;
    return s <= 0.04045 ? s / 12.92 : math.pow((s + 0.055) / 1.055, 2.4) * 1.0;
  }

  return 0.2126 * lin((c >> 16) & 255) +
      0.7152 * lin((c >> 8) & 255) +
      0.0722 * lin(c & 255);
}

/// WCAG's contrast ratio between two colours.
double contrastRatio(int a, int b) {
  final la = luminance(a), lb = luminance(b);
  final hi = la > lb ? la : lb, lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

String hexOf(int c) => '#${c.toRadixString(16).padLeft(6, '0').toUpperCase()}';

/// One band of what focus drew: a connected area of one flat colour (or of
/// shades each within [flatWithin] of the next), drawn mostly where the page was
/// before focus or mostly on the control.
class FocusBand {
  FocusBand(
    this.colour,
    this.onPage,
    this.pixels,
    this.contrast,
    this.lowest,
    this.next,
  );

  /// Its commonest colour.
  final int colour;
  final bool onPage;
  final int pixels;

  /// Its contrast: the lowest against any neighbour it must contrast with
  /// (see [compareShots]).
  final double contrast;

  /// The neighbour that gave [contrast].
  final int lowest;

  /// Its commonest neighbours, by how many of its edge's pixels touch
  /// them, with their counts.
  final List<(int, int)> next;

  @override
  String toString() {
    final total = next.fold(0, (s, n) => s + n.$2);
    return '$pixels px ${hexOf(colour)} '
        '${onPage ? 'on the page' : 'on the control'} '
        '${contrast.toStringAsFixed(2)} against ${hexOf(lowest)}; next to it '
        '${next.take(2).map((n) => '${hexOf(n.$1)} ${contrastRatio(colour, n.$1).toStringAsFixed(2)} ${100 * n.$2 ~/ math.max(total, 1)}%').join(', ')}';
  }
}

/// What focus drew in a region.
class FocusIndicator {
  FocusIndicator({
    required this.changed,
    required this.unstable,
    required this.swapped,
    required this.strong,
    required this.page,
    required this.bands,
  });

  /// Pixels that differ from before focus in both captures, and agree.
  final int changed;

  /// Pixels that differ in one capture only, or between the two.
  final int unstable;

  /// How many of the changed pixels' new colours are their old colours
  /// elsewhere: what moving the same drawing would give.
  final int swapped;

  /// Every changed pixel, whatever it replaced: what focus drew.
  int get indicator => changed;

  /// Indicator pixels in bands of 3:1 or more against every neighbour they
  /// must contrast with.
  final int strong;

  /// The page's colour: the commonest along the edge of the region, before
  /// focus.
  final int page;

  /// The bands of what was drawn, largest first.
  final List<FocusBand> bands;

  /// Indicator pixels in bands: all but anti-aliased edges.
  int get flat => bands.fold(0, (s, b) => s + b.pixels);

  /// Whether the drawing moved rather than focus adding to it: half or more
  /// of the colours the changed pixels took were there before, among the
  /// changed pixels, and went (a shifted label, icon, or edge).
  bool get moved => changed > 0 && swapped * 2 >= changed;

  /// The largest band's contrast, or 1 if nothing was drawn.
  double get ratio => bands.isEmpty ? 1 : bands.first.contrast;

  @override
  String toString() =>
      'changed $changed, unstable $unstable, swapped $swapped, '
      'indicator $changed, in bands $flat, 3:1 or more: $strong, '
      'page ${hexOf(page)}; ${bands.take(3).join('; ')}';
}

/// A change of a channel by this much or less is no change.
const changeThreshold = 12;

/// Two colours are one flat colour if no channel differs by more than this.
const flatWithin = 4;

/// An anti-aliased edge is read across at most this many pixels.
const blurWithin = 4;

/// How many strong pixels, at a device pixel ratio of 1, a good control's
/// indicator must have in these tests: about a line one pixel wide round a
/// 40 by 40 control. This is the tests' own threshold, kept apart from the
/// contrast measure: 1.4.11 sets no size (2.4.13, AAA, does).
const minimumIndicator = 150;

/// What focus drew in [region], given the capture before focus [u] and two
/// after it, [f1] and [f2]. The measure of the V14 spec, section 6, which
/// lists what it is known not to do.
///
/// A pixel has changed if it differs from [u] in both and [f1] and [f2]
/// agree. Every changed pixel is part of the indicator, whatever it
/// replaced: Understanding 1.4.11 does not compare the focused and
/// unfocused states. (What replaced what is used once, to tell a drawing
/// that moved from one that focus added to: see [FocusIndicator.moved].)
///
/// A pixel of [f1] is solid if it has a 4-neighbour of its colour (within
/// [flatWithin]) and is not anti-aliasing: a pixel whose colour lies between the
/// colours either side of it, across or down or on a diagonal, where those
/// two differ. A one pixel line is solid. Solid changed pixels are joined
/// into bands: 4-connected, each within [flatWithin] of the next. A band is on
/// the page if most of it was drawn where the page was before focus, and
/// on the control if not.
///
/// Each band is taken against its neighbours, spatially: from every pixel
/// on its edge, outward, across pixels of the edge pixel's own colour and
/// at most [blurWithin] pixels of an anti-aliased edge being crossed (each
/// between the pixels before and after it on the way), to the first solid
/// pixel (or the last of those [blurWithin], so that no neighbour is passed over
/// for being blurred, unless focus drew it). A walk that meets a blurred
/// pixel that is not between them, but is a blend some other way, is going
/// along an edge, not across it, and finds nothing; a blurred pixel that
/// is a blend no way is texture (a dither), and is the neighbour. A band on the control, inside it
/// or on its border, must contrast with every neighbour found, whatever it
/// is (Understanding: both adjacent colours). A band on the page, outside
/// the control, must contrast with the background: the walk goes on across
/// the rest of what focus drew, and a neighbour that was not the page
/// before focus (the control itself) is not one it must contrast with. A
/// band's
/// contrast is its lowest against any of them (with none, against the
/// page): the least contrasting part decides. Its pixels are strong if that
/// is 3:1 or more. The page's colour is the commonest along the region's
/// top and bottom edges in [u].
FocusIndicator compareShots(Shot u, Shot f1, Shot f2, Rect region) {
  final l = math.max(0, region.left.floor());
  final t = math.max(0, region.top.floor());
  final r = math.min(u.width, region.right.ceil());
  final b = math.min(u.height, region.bottom.ceil());
  final w = r - l, h = b - t;
  bool inside(int x, int y) => x >= l && x < r && y >= t && y < b;
  int at(int x, int y) => (y - t) * w + (x - l);
  final edge = <int, int>{};
  for (var x = l; x < r; x++) {
    for (final y in [t, t + 1, b - 2, b - 1]) {
      edge.update(u.at(x, y), (n) => n + 1, ifAbsent: () => 1);
    }
  }
  var page = 0, most = -1;
  for (final MapEntry(key: c, value: n) in edge.entries) {
    if (n > most || (n == most && c < page)) (page, most) = (c, n);
  }
  final isChanged = List<bool>.filled(w * h, false);
  var changed = 0, unstable = 0;
  final newColours = <int, int>{}, oldColours = <int, int>{};
  for (var y = t; y < b; y++) {
    for (var x = l; x < r; x++) {
      final a = u.at(x, y), p = f1.at(x, y), q = f2.at(x, y);
      final d1 = channelDiff(a, p) > changeThreshold;
      final d2 = channelDiff(a, q) > changeThreshold;
      if (d1 && d2 && channelDiff(p, q) <= changeThreshold) {
        changed++;
        isChanged[at(x, y)] = true;
        newColours.update(p, (n) => n + 1, ifAbsent: () => 1);
        oldColours.update(a, (n) => n + 1, ifAbsent: () => 1);
      } else if (d1 || d2) {
        unstable++;
      }
    }
  }
  bool same(int x, int y, int c) =>
      inside(x, y) && channelDiff(f1.at(x, y), c) <= flatWithin;
  bool between(int c, int a, int b) {
    for (final s in [16, 8, 0]) {
      final v = (c >> s) & 255, p = (a >> s) & 255, q = (b >> s) & 255;
      if (v < math.min(p, q) - flatWithin || v > math.max(p, q) + flatWithin) {
        return false;
      }
    }
    return true;
  }

  /// Whether (x, y) lies between the pixels either side of it along
  /// (dx, dy): a pixel of an anti-aliased edge crossed that way.
  bool blendAlong(int x, int y, int dx, int dy) {
    if (!inside(x - dx, y - dy) || !inside(x + dx, y + dy)) return false;
    final c = f1.at(x, y);
    final a = f1.at(x - dx, y - dy), z = f1.at(x + dx, y + dy);
    return channelDiff(a, z) > changeThreshold &&
        channelDiff(c, a) > flatWithin &&
        channelDiff(c, z) > flatWithin &&
        between(c, a, z);
  }

  bool blend(int x, int y) =>
      blendAlong(x, y, 1, 0) ||
      blendAlong(x, y, 0, 1) ||
      blendAlong(x, y, 1, 1) ||
      blendAlong(x, y, 1, -1);

  final solidAt = List<bool>.filled(w * h, false);
  for (var y = t; y < b; y++) {
    for (var x = l; x < r; x++) {
      final c = f1.at(x, y);
      solidAt[at(x, y)] =
          (same(x - 1, y, c) ||
              same(x + 1, y, c) ||
              same(x, y - 1, c) ||
              same(x, y + 1, c)) &&
          !blend(x, y);
    }
  }
  bool onPageAt(int x, int y) =>
      channelDiff(u.at(x, y), page) <= changeThreshold;

  const steps = [(1, 0), (-1, 0), (0, 1), (0, -1)];
  final bandOf = List<int>.filled(w * h, -1);

  /// The neighbour of the edge pixel (x, y) of band [id] in the direction
  /// (dx, dy), or null if the walk finds none it must contrast with.
  int? neighbour(int x, int y, int dx, int dy, bool onPage, int id) {
    final c0 = f1.at(x, y);
    // How thick the band is here, along the way.
    var thick = 0;
    for (
      var bx = x, by = y;
      inside(bx, by) && bandOf[at(bx, by)] == id;
      bx -= dx, by -= dy
    ) {
      thick++;
    }
    var same = 0, blurred = 0;
    while (true) {
      x += dx;
      y += dy;
      if (!inside(x, y)) return null;
      final i = at(x, y);
      final c = f1.at(x, y);
      // The band itself, or a pixel of its colour that focus also drew.
      if (bandOf[i] == id) continue;
      if (isChanged[i] && channelDiff(c, c0) <= flatWithin) continue;
      // On the page, the rest of what focus drew is crossed: the band is
      // taken against the background.
      if (onPage && isChanged[i]) continue;
      final ours = !(onPage && !onPageAt(x, y));
      if (!isChanged[i] && c == c0) {
        // A run of exactly the band's colour that was there before, no
        // wider than the band: the same shape made thicker. A wider one is
        // a neighbour, at 1:1.
        if (++same <= thick) continue;
        return ours ? c : null;
      }
      if (solidAt[i]) return ours ? c : null;
      if (!blendAlong(x, y, dx, dy)) {
        // A blend some other way is the side of an anti-aliased edge that
        // runs along the way, not one being crossed: the neighbour beyond
        // it is found by the walks that cross it.
        if (blend(x, y)) return null;
        // A blend no way is texture (a dither, a pattern), not
        // anti-aliasing: it is the neighbour.
        return ours ? c : null;
      }
      // Blurred all the way: what is there is the neighbour, unless focus
      // drew it (the indicator's own anti-aliased edge is not a neighbour
      // of it).
      if (++blurred == blurWithin) return ours && !isChanged[i] ? c : null;
    }
  }

  final bands = <(FocusBand, int)>[];
  var strong = 0;
  for (var y0 = t; y0 < b; y0++) {
    for (var x0 = l; x0 < r; x0++) {
      final i0 = at(x0, y0);
      if (!isChanged[i0] || !solidAt[i0] || bandOf[i0] >= 0) continue;
      final id = bands.length;
      final pixels = <(int, int)>[(x0, y0)];
      bandOf[i0] = id;
      for (var k = 0; k < pixels.length; k++) {
        final (x, y) = pixels[k];
        for (final (dx, dy) in steps) {
          final nx = x + dx, ny = y + dy;
          if (!inside(nx, ny)) continue;
          final j = at(nx, ny);
          if (!isChanged[j] || !solidAt[j] || bandOf[j] >= 0) continue;
          if (channelDiff(f1.at(nx, ny), f1.at(x, y)) > flatWithin) continue;
          bandOf[j] = id;
          pixels.add((nx, ny));
        }
      }
      final onPage =
          pixels.where((p) => onPageAt(p.$1, p.$2)).length * 2 > pixels.length;
      var contrast = double.infinity, lowest = page;
      final next = <int, int>{};
      for (final (x, y) in pixels) {
        for (final (dx, dy) in steps) {
          if (inside(x + dx, y + dy) && bandOf[at(x + dx, y + dy)] == id) {
            continue;
          }
          final n = neighbour(x, y, dx, dy, onPage, id);
          if (n == null) continue;
          next.update(n, (k) => k + 1, ifAbsent: () => 1);
          final c = contrastRatio(f1.at(x, y), n);
          if (c < contrast) (contrast, lowest) = (c, n);
        }
      }
      final counts = <int, int>{};
      for (final (x, y) in pixels) {
        counts.update(f1.at(x, y), (n) => n + 1, ifAbsent: () => 1);
      }
      var colour = 0, top = -1;
      for (final MapEntry(key: c, value: n) in counts.entries) {
        if (n > top || (n == top && c < colour)) (colour, top) = (c, n);
      }
      if (next.isEmpty) {
        // Nothing found to measure against: on the page, the page; on the
        // control, the measure is inconclusive and the band is not strong.
        (contrast, lowest) = onPage
            ? (contrastRatio(colour, page), page)
            : (1, colour);
      }
      if (contrast >= 3) strong += pixels.length;
      final sorted = next.entries.toList()
        ..sort(
          (p, q) => q.value != p.value ? q.value - p.value : p.key - q.key,
        );
      bands.add((
        FocusBand(colour, onPage, pixels.length, contrast, lowest, [
          for (final e in sorted.take(3)) (e.key, e.value),
        ]),
        id,
      ));
    }
  }
  bands.sort(
    (p, q) =>
        q.$1.pixels != p.$1.pixels ? q.$1.pixels - p.$1.pixels : p.$2 - q.$2,
  );
  var swapped = 0;
  for (final MapEntry(key: c, value: n) in newColours.entries) {
    swapped += math.min(n, oldColours[c] ?? 0);
  }
  return FocusIndicator(
    changed: changed,
    unstable: unstable,
    swapped: swapped,
    strong: strong,
    page: page,
    bands: [for (final (band, _) in bands) band],
  );
}

/// The area looked at round a control: its rectangle and 8 pixels more on
/// every side, which is where a ring drawn outside it lies.
Rect focusRegion(Rect control) => control.inflate(8);

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Text follows the user's text size through `MediaQuery.textScalerOf`,
// which every `Text` reads by default: the platform's text scaler, from the
// system's font size on Android, Larger Text on iOS, and the page's root
// font size on the web. A text grows when nothing between it and the screen
// stops it: no clamp on the scaler, no `TextScaler` of its own, no line
// limit, no box of a fixed height, no `FittedBox` that shrinks it back. The
// good examples are framework widgets at their defaults, or with their own
// documented parameters; each bad example stops one text one of those ways.
// What each platform drew, at its own largest sizes and on a change while
// the app ran, was measured from the render tree and from the screen's
// pixels (docs/specs/V05-text-scaling.md).

// #region shared
/// The delivery note of the Material examples: a title, a detail line, and
/// a button that counts its presses. [detail] wraps the detail line's
/// `Text`; null shows it as it is.
class DeliveryNote extends StatefulWidget {
  const DeliveryNote({super.key, required this.slug, this.detail});

  final String slug;
  final Widget Function(Widget text)? detail;

  @override
  State<DeliveryNote> createState() => _DeliveryNoteState();
}

class _DeliveryNoteState extends State<DeliveryNote> {
  int _tracked = 0;

  @override
  Widget build(BuildContext context) {
    final slug = widget.slug;
    const text = Text(detailText);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TestId(
          'v05-$slug-title',
          child: Text(
            'Parcel delivered',
            style: Theme.of(context).textTheme.titleMedium,
          ),
        ),
        const SizedBox(height: 4),
        TestId('v05-$slug-detail', child: widget.detail?.call(text) ?? text),
        const SizedBox(height: 12),
        TestId(
          'v05-$slug-button',
          child: FilledButton(
            onPressed: () => setState(() => _tracked++),
            child: const Text('Track parcel'),
          ),
        ),
        const SizedBox(height: 8),
        TestId('v05-$slug-count', child: Text('Tracked: $_tracked')),
      ],
    );
  }
}

/// The detail line of the delivery note and of the Cupertino tile.
const detailText = 'Left with the neighbour at number 12.';

/// The arrival line of the widgets-layer examples: two sizes in one
/// paragraph, the day in 22 bold.
const arrival = Text.rich(
  TextSpan(
    text: 'Arrives ',
    children: [
      TextSpan(
        text: 'Tuesday',
        style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
      ),
    ],
  ),
);
// #endregion

// #region good-material
/// The delivery note at the framework's defaults: each `Text` reads the
/// text scaler from `MediaQuery`, has no line limit and lies in a `Column`
/// that grows with it, and the `FilledButton` grows round its label.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return const DeliveryNote(slug: 'good-material');
  }
}
// #endregion

// #region good-cupertino
/// A `CupertinoListTile` with a title and a subtitle. The tile cuts each to
/// one line by default; a `Text`'s own `maxLines` raises that limit, to
/// more lines than either needs at the largest text sizes measured.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    return const TestId(
      'v05-good-cupertino-tile',
      child: CupertinoListTile(
        title: Text('Parcel delivered', maxLines: 10),
        subtitle: Text(detailText, maxLines: 20),
      ),
    );
  }
}
// #endregion

// #region good-rich
/// `Text.rich` with two sizes: the scaler scales each span's own size.
class GoodRich extends StatelessWidget {
  const GoodRich({super.key});

  @override
  Widget build(BuildContext context) {
    return const TestId('v05-good-rich-arrival', child: arrival);
  }
}
// #endregion

// #region bad-clamped
/// The delivery note under `MediaQuery.withClampedTextScaling` with a
/// largest scale of 1.3, as an app's builder may set to keep a layout
/// intact: no text in it grows past 130% of its size.
class BadClamped extends StatelessWidget {
  const BadClamped({super.key});

  @override
  Widget build(BuildContext context) {
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: const DeliveryNote(slug: 'bad-clamped'),
    );
  }
}
// #endregion

// #region bad-one-line
/// The delivery note with its detail line limited to one line, the rest
/// cut off with an ellipsis: at a large text size the end of the line is
/// lost.
class BadOneLine extends StatelessWidget {
  const BadOneLine({super.key});

  @override
  Widget build(BuildContext context) {
    return DeliveryNote(
      slug: 'bad-one-line',
      detail: (_) =>
          const Text(detailText, maxLines: 1, overflow: TextOverflow.ellipsis),
    );
  }
}
// #endregion

// #region bad-fixed-height
/// The delivery note with its detail line in a box 20 logical pixels high,
/// the height of one line at 100%: at a larger size the text is clipped to
/// the box.
class BadFixedHeight extends StatelessWidget {
  const BadFixedHeight({super.key});

  @override
  Widget build(BuildContext context) {
    return DeliveryNote(
      slug: 'bad-fixed-height',
      detail: (text) => SizedBox(height: 20, child: text),
    );
  }
}
// #endregion

// #region bad-fitted
/// The arrival line in a `FittedBox` that scales it down to a box 32
/// logical pixels high, the line's own height at 100%: as the text grows,
/// the box shrinks it back, so it is drawn at about its 100% size.
class BadFitted extends StatelessWidget {
  const BadFitted({super.key});

  @override
  Widget build(BuildContext context) {
    return const TestId(
      'v05-bad-fitted-arrival',
      child: SizedBox(
        height: 32,
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: Alignment.centerLeft,
          child: arrival,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-tile
/// The `CupertinoListTile` at its defaults: its title and subtitle are each
/// cut to one line with an ellipsis, so at a large text size the end of the
/// subtitle is lost.
class BadTile extends StatelessWidget {
  const BadTile({super.key});

  @override
  Widget build(BuildContext context) {
    return const TestId(
      'v05-bad-tile-tile',
      child: CupertinoListTile(
        title: Text('Parcel delivered'),
        subtitle: Text(detailText),
      ),
    );
  }
}
// #endregion

import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// Lays out one example and reports how many times its rating changed, so
/// people and tests can confirm that the control worked. The count is
/// plain text, not a live region, so that what a screen reader says when
/// the rating changes is the control's own speech.
class _Demo extends StatefulWidget {
  const _Demo({required this.slug, required this.builder});

  final String slug;
  final List<Widget> Function(BuildContext context, VoidCallback changed)
  builder;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  int _count = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        ...widget.builder(context, () => setState(() => _count++)),
        Semantics(
          key: ValueKey<String>('f18-${widget.slug}-count'),
          identifier: 'f18-${widget.slug}-count',
          child: Text('Changes: $_count'),
        ),
      ],
    );
  }
}

/// The most stars a rating can have, as `android:numStars` on a RatingBar.
const _stars = 5;

/// Every example starts at three stars.
const _start = 3;

/// A rating in words, as the screen shows it: "3 of 5 stars".
String _ofStars(int rating) => '$rating of $_stars stars';

/// One radio button's text: "1 star", "2 stars".
String _starText(int rating) => rating == 1 ? '1 star' : '$rating stars';

/// Holds a rating from 0 to [_stars] and counts each change.
mixin _Rating<T extends StatefulWidget> on State<T> {
  int rating = _start;

  /// Sets the rating and calls [changed] if it moved.
  void rate(int value, VoidCallback changed) {
    if (value == rating) return;
    setState(() => rating = value);
    changed();
  }
}
// #endregion

// #region good-slider
/// A star rating from 0 to 5 on a Material `Slider`, the framework's
/// adjustable control (Android's `RatingBar` is a seek bar too). Flutter
/// has no rating widget (docs/flutter-limitations.md, FL-690).
///
/// `divisions` makes each step one star. `Slider` reports its value as a
/// percentage of its range unless told otherwise; `semanticFormatterCallback`
/// makes it the words on the screen, "3 of 5 stars". The text "Rating" and
/// the slider are one node through `TestId`, so the text is its name, and
/// the visible value is left out of the semantics so that the name stays
/// "Rating" as the value changes. On the web the name does not reach the
/// slider element (FL-028).
class GoodSlider extends StatefulWidget {
  const GoodSlider({super.key});

  @override
  State<GoodSlider> createState() => _GoodSliderState();
}

class _GoodSliderState extends State<GoodSlider> with _Rating {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-slider',
      builder: (context, changed) => [
        TestId(
          'f18-good-slider-rating',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Rating'),
              Slider(
                value: rating.toDouble(),
                max: _stars.toDouble(),
                divisions: _stars,
                semanticFormatterCallback: (value) => _ofStars(value.round()),
                onChanged: (value) => rate(value.round(), changed),
              ),
              ExcludeSemantics(child: Text(_ofStars(rating))),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-radio
/// The same rating as five radio buttons, one per number of stars, as the
/// rating radio group of the ARIA Authoring Practices. `RadioGroup` holds
/// the rating and gives the group its role and its arrow keys;
/// `RadioListTile` makes each button and its text, "3 stars", one control
/// that says whether it is the one chosen.
///
/// The text "Rating" is inside the `RadioGroup`: text in the group that
/// belongs to no radio button becomes the group's name, since `RadioGroup`
/// has no label parameter (FL-046).
class GoodRadio extends StatefulWidget {
  const GoodRadio({super.key});

  @override
  State<GoodRadio> createState() => _GoodRadioState();
}

class _GoodRadioState extends State<GoodRadio> with _Rating {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-radio',
      builder: (context, changed) => [
        RadioGroup<int>(
          groupValue: rating,
          onChanged: (value) => rate(value ?? rating, changed),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Rating'),
              for (var stars = 1; stars <= _stars; stars++)
                TestId(
                  'f18-good-radio-$stars',
                  child: RadioListTile<int>(
                    contentPadding: EdgeInsets.zero,
                    value: stars,
                    title: Text(_starText(stars)),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-percent
/// The slider of `good-slider` with no `semanticFormatterCallback`. The
/// screen says "3 of 5 stars", and a screen reader hears the slider's
/// default, a percentage of its range: "60%".
class BadPercent extends StatefulWidget {
  const BadPercent({super.key});

  @override
  State<BadPercent> createState() => _BadPercentState();
}

class _BadPercentState extends State<BadPercent> with _Rating {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-percent',
      builder: (context, changed) => [
        TestId(
          'f18-bad-percent-rating',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Rating'),
              Slider(
                value: rating.toDouble(),
                max: _stars.toDouble(),
                divisions: _stars,
                onChanged: (value) => rate(value.round(), changed),
              ),
              ExcludeSemantics(child: Text(_ofStars(rating))),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-unlabelled
/// The slider of `good-slider`, its value in stars, with the text "Rating"
/// above it and nothing joining them. The slider has no name: a screen
/// reader says "3 of 5 stars" and "slider", and nothing says what is rated.
class BadUnlabelled extends StatefulWidget {
  const BadUnlabelled({super.key});

  @override
  State<BadUnlabelled> createState() => _BadUnlabelledState();
}

class _BadUnlabelledState extends State<BadUnlabelled> with _Rating {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-unlabelled',
      builder: (context, changed) => [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Rating'),
            TestId(
              'f18-bad-unlabelled-rating',
              child: Slider(
                value: rating.toDouble(),
                max: _stars.toDouble(),
                divisions: _stars,
                semanticFormatterCallback: (value) => _ofStars(value.round()),
                onChanged: (value) => rate(value.round(), changed),
              ),
            ),
            ExcludeSemantics(child: Text(_ofStars(rating))),
          ],
        ),
      ],
    );
  }
}
// #endregion

// #region bad-no-value
/// The slider of `good-slider`, joined to its text, with the rating drawn
/// as a row of stars and `semanticFormatterCallback` giving every value
/// the empty string, as a developer might to stop the percentage being
/// read. The slider keeps its name, its role and its keys; the stars are
/// the only sign of the rating, and a screen reader is given no value.
class BadNoValue extends StatefulWidget {
  const BadNoValue({super.key});

  @override
  State<BadNoValue> createState() => _BadNoValueState();
}

class _BadNoValueState extends State<BadNoValue> with _Rating {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-no-value',
      builder: (context, changed) => [
        TestId(
          'f18-bad-no-value-rating',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Rating'),
              Slider(
                value: rating.toDouble(),
                max: _stars.toDouble(),
                divisions: _stars,
                semanticFormatterCallback: (_) => '',
                onChanged: (value) => rate(value.round(), changed),
              ),
              ExcludeSemantics(
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    for (var star = 1; star <= _stars; star++)
                      Icon(
                        key: ValueKey<String>('f18-bad-no-value-star-$star'),
                        star <= rating ? Icons.star : Icons.star_border,
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

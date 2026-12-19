import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// A price from $0 to $1,000 in steps of $50, and the range every example
/// starts at: $200 to $600.
const _max = 1000.0;
const _steps = 20;
const _start = RangeValues(200, 600);

/// A price as the screen shows it: 200 is "$200".
String _dollars(double price) => '\$${price.round()}';

/// Lays out one example: the visible label "Price" with the chosen range
/// beside it, the range slider [slider] builds, and a count of the changes,
/// so that people and tests can confirm that the control worked. The range
/// beside the label is shown, not read: a screen reader reads the values on
/// the thumbs.
class _PriceRange extends StatefulWidget {
  const _PriceRange({required this.slug, required this.slider});

  final String slug;
  final Widget Function(RangeValues values, ValueChanged<RangeValues> set)
  slider;

  @override
  State<_PriceRange> createState() => _PriceRangeState();
}

class _PriceRangeState extends State<_PriceRange> {
  RangeValues _values = _start;
  int _count = 0;

  void _set(RangeValues values) {
    if (values == _values) return;
    setState(() {
      _values = values;
      _count++;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        widget.slider(_values, _set),
        Semantics(
          key: ValueKey<String>('f11-${widget.slug}-count'),
          identifier: 'f11-${widget.slug}-count',
          liveRegion: true,
          child: Text('Changes: $_count'),
        ),
      ],
    );
  }
}

/// The label, "Price", and after it the chosen range, left out of the
/// semantics. A `Wrap`, so that at a large text size the range goes under
/// the label.
class _Label extends StatelessWidget {
  const _Label(this.values);

  final RangeValues values;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 16,
      children: [
        const Text('Price'),
        ExcludeSemantics(
          child: Text('${_dollars(values.start)} to ${_dollars(values.end)}'),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// A Material `RangeSlider` under its label, "Price". Each thumb is a
/// slider of its own, with its value in dollars from
/// `semanticFormatterCallback`, and the increase and decrease actions; a
/// tap on the track moves the nearer thumb there. `RangeLabels` shows each
/// thumb's price above it while it moves; they are not put in the
/// semantics. `Semantics(identifier:, container:)` gives the tests the
/// label and the slider as one node, with the thumbs inside it.
///
/// What Flutter cannot give it: a name for each thumb (FL-620), and keys
/// that move a thumb (FL-621). On the web a thumb's limits are stand-ins
/// (FL-125).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return _PriceRange(
      slug: 'good-material',
      slider: (values, set) => Semantics(
        identifier: 'f11-good-material-range',
        container: true,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _Label(values),
            RangeSlider(
              values: values,
              max: _max,
              divisions: _steps,
              labels: RangeLabels(_dollars(values.start), _dollars(values.end)),
              semanticFormatterCallback: _dollars,
              onChanged: set,
            ),
          ],
        ),
      ),
    );
  }
}
// #endregion

// #region bad-merged
/// The same range slider joined to its label with `MergeSemantics`, as a
/// one-thumb slider is joined to its text (F10). Merging folds both thumbs
/// into one node, which keeps only the first thumb's value and actions:
/// a screen reader reads and moves the minimum, and cannot reach the
/// maximum at all (FL-126).
class BadMerged extends StatelessWidget {
  const BadMerged({super.key});

  @override
  Widget build(BuildContext context) {
    return _PriceRange(
      slug: 'bad-merged',
      slider: (values, set) => TestId(
        'f11-bad-merged-range',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _Label(values),
            RangeSlider(
              values: values,
              max: _max,
              divisions: _steps,
              labels: RangeLabels(_dollars(values.start), _dollars(values.end)),
              semanticFormatterCallback: _dollars,
              onChanged: set,
            ),
          ],
        ),
      ),
    );
  }
}
// #endregion

// #region bad-percent-value
/// `good-material` without `semanticFormatterCallback`. The screen says
/// "$200 to $600"; a screen reader says "20%" and "60%", a share of the
/// track and not a price.
class BadPercentValue extends StatelessWidget {
  const BadPercentValue({super.key});

  @override
  Widget build(BuildContext context) {
    return _PriceRange(
      slug: 'bad-percent-value',
      slider: (values, set) => Semantics(
        identifier: 'f11-bad-percent-value-range',
        container: true,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _Label(values),
            RangeSlider(
              values: values,
              max: _max,
              divisions: _steps,
              labels: RangeLabels(_dollars(values.start), _dollars(values.end)),
              onChanged: set,
            ),
          ],
        ),
      ),
    );
  }
}
// #endregion

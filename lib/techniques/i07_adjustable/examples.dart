import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// Lays out one example and reports how many times its text size changed,
/// so people and tests can confirm that the control worked. The count is
/// plain text, not a live region, so that what a screen reader says when
/// the size changes is the control's own speech.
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
          key: ValueKey<String>('i07-${widget.slug}-count'),
          identifier: 'i07-${widget.slug}-count',
          child: Text('Changes: $_count'),
        ),
      ],
    );
  }
}

/// The text sizes, smallest first. A slider's value is an index into them.
const _sizes = ['Small', 'Medium', 'Large', 'Extra large'];

/// The last index of [_sizes], and the number of steps between them.
const _last = 3;

/// The size at [index] in words, as the screen shows it. Past either end it
/// is the size at that end, which is where a step past the end stays.
String _word(int index) => _sizes[index.clamp(0, _last)];

/// Holds a text size, Medium to start with, and counts each change.
mixin _TextSize<T extends StatefulWidget> on State<T> {
  int size = 1;

  /// Sets the size and calls [changed] if it moved.
  void choose(int value, VoidCallback changed) {
    if (value == size) return;
    setState(() => size = value);
    changed();
  }
}

/// Two buttons that move the size a step, each disabled where there is no
/// step left. A `CupertinoSlider` takes no keyboard focus (FL-120) and moves
/// only when its thumb is dragged (FL-121); these are its keyboard and its
/// single tap.
class _StepButtons extends StatelessWidget {
  const _StepButtons({
    required this.slug,
    required this.size,
    required this.onChanged,
  });

  final String slug;
  final int size;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        TestId(
          'i07-$slug-smaller',
          child: CupertinoButton.tinted(
            onPressed: size > 0 ? () => onChanged(size - 1) : null,
            child: const Text('Smaller'),
          ),
        ),
        TestId(
          'i07-$slug-larger',
          child: CupertinoButton.tinted(
            onPressed: size < _last ? () => onChanged(size + 1) : null,
            child: const Text('Larger'),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// A text size on a Material `Slider`, which sends the increase and decrease
/// actions itself. `divisions` sets the size of a step: with three, one
/// swipe up or down with a screen reader, or one arrow key, is one text
/// size. Without it a step is 5% of the range, 10% on iOS and macOS.
///
/// `semanticFormatterCallback` words the value, and the values a step up
/// and a step down would give, which TalkBack speaks as the step is made. The
/// text "Text size" and the slider are one node through `TestId`, so the
/// text is its name, and the visible value is left out of the semantics so
/// that the name does not change with it. On the web the name does not
/// reach the slider element (FL-028).
class GoodMaterial extends StatefulWidget {
  const GoodMaterial({super.key});

  @override
  State<GoodMaterial> createState() => _GoodMaterialState();
}

class _GoodMaterialState extends State<GoodMaterial> with _TextSize {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-material',
      builder: (context, changed) => [
        TestId(
          'i07-good-material-size',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Text size'),
              Slider(
                value: size.toDouble(),
                max: _last.toDouble(),
                divisions: _last,
                semanticFormatterCallback: (value) => _word(value.round()),
                onChanged: (value) => choose(value.round(), changed),
              ),
              ExcludeSemantics(child: Text(_word(size))),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-cupertino
/// The same setting on a `CupertinoSlider`, whose `divisions` sets the step
/// in the same way. It has no parameter for the words of its value and says
/// a percentage (FL-691). `Semantics` round it gives the words; merged with
/// the slider by `TestId`, they are read in place of the percentages, and
/// the slider keeps its own role and its own increase and decrease actions.
///
/// All three values are given: the value now, and the values a step up and
/// a step down would give, which TalkBack speaks as the step is made.
/// The keyboard cannot reach the slider (FL-120): the two buttons are its
/// keyboard, and its single tap (FL-121).
class GoodCupertino extends StatefulWidget {
  const GoodCupertino({super.key});

  @override
  State<GoodCupertino> createState() => _GoodCupertinoState();
}

class _GoodCupertinoState extends State<GoodCupertino> with _TextSize {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-cupertino',
      builder: (context, changed) => [
        TestId(
          'i07-good-cupertino-size',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Text size'),
              Semantics(
                value: _word(size),
                increasedValue: _word(size + 1),
                decreasedValue: _word(size - 1),
                child: SizedBox(
                  width: double.infinity,
                  child: CupertinoSlider(
                    value: size.toDouble(),
                    max: _last.toDouble(),
                    divisions: _last,
                    onChanged: (value) => choose(value.round(), changed),
                  ),
                ),
              ),
              ExcludeSemantics(child: Text(_word(size))),
            ],
          ),
        ),
        _StepButtons(
          slug: 'good-cupertino',
          size: size,
          onChanged: (value) => choose(value, changed),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-stuck-step
/// The slider of `good-material` without `divisions`. `onChanged` rounds to
/// the nearest size, so a tap and a drag work. A screen reader's step and an
/// arrow key are 5% of the range (10% on iOS and macOS), which rounds back
/// to the size it was: they never change anything.
class BadStuckStep extends StatefulWidget {
  const BadStuckStep({super.key});

  @override
  State<BadStuckStep> createState() => _BadStuckStepState();
}

class _BadStuckStepState extends State<BadStuckStep> with _TextSize {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-stuck-step',
      builder: (context, changed) => [
        TestId(
          'i07-bad-stuck-step-size',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Text size'),
              Slider(
                value: size.toDouble(),
                max: _last.toDouble(),
                semanticFormatterCallback: (value) => _word(value.round()),
                onChanged: (value) => choose(value.round(), changed),
              ),
              ExcludeSemantics(child: Text(_word(size))),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-no-adjust
/// The slider of `good-cupertino` with its semantics replaced by a name and
/// a value: `excludeSemantics` takes out the percentages, and the slider's
/// role and its increase and decrease actions with them. A screen reader
/// reads the name and the value as it reads text, and a swipe up or down does
/// nothing. The buttons still work.
class BadNoAdjust extends StatefulWidget {
  const BadNoAdjust({super.key});

  @override
  State<BadNoAdjust> createState() => _BadNoAdjustState();
}

class _BadNoAdjustState extends State<BadNoAdjust> with _TextSize {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-no-adjust',
      builder: (context, changed) => [
        TestId(
          'i07-bad-no-adjust-size',
          child: Semantics(
            label: 'Text size',
            value: _word(size),
            excludeSemantics: true,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Text size'),
                SizedBox(
                  width: double.infinity,
                  child: CupertinoSlider(
                    value: size.toDouble(),
                    max: _last.toDouble(),
                    divisions: _last,
                    onChanged: (value) => choose(value.round(), changed),
                  ),
                ),
                Text(_word(size)),
              ],
            ),
          ),
        ),
        _StepButtons(
          slug: 'bad-no-adjust',
          size: size,
          onChanged: (value) => choose(value, changed),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-next-value
/// The slider of `good-cupertino` with `increasedValue` and `decreasedValue`
/// left out. The slider's own are read in their place, and they are
/// percentages: after the adjust action TalkBack's swipe up sends, from
/// Medium, TalkBack says "67%", not "Large" (FL-038).
class BadNextValue extends StatefulWidget {
  const BadNextValue({super.key});

  @override
  State<BadNextValue> createState() => _BadNextValueState();
}

class _BadNextValueState extends State<BadNextValue> with _TextSize {
  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-next-value',
      builder: (context, changed) => [
        TestId(
          'i07-bad-next-value-size',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Text size'),
              Semantics(
                value: _word(size),
                child: SizedBox(
                  width: double.infinity,
                  child: CupertinoSlider(
                    value: size.toDouble(),
                    max: _last.toDouble(),
                    divisions: _last,
                    onChanged: (value) => choose(value.round(), changed),
                  ),
                ),
              ),
              ExcludeSemantics(child: Text(_word(size))),
            ],
          ),
        ),
        _StepButtons(
          slug: 'bad-next-value',
          size: size,
          onChanged: (value) => choose(value, changed),
        ),
      ],
    );
  }
}
// #endregion

import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Motion that starts by itself and goes on for more than five seconds has a
// control that pauses it (WCAG 2.2.2), stops when the platform asks for less
// motion, and nothing flashes more than three times a second (WCAG 2.3.1).
// Each example moves or blinks through the framework's own repeating
// animation, `RepeatingAnimationBuilder`, whose documented `paused`
// parameter stops it where it is. The platforms ask for less motion through
// two flags: Android's "Remove animations" and the web's
// `prefers-reduced-motion` set `disableAnimations`, and iOS's Reduce Motion
// sets only `AccessibilityFeatures.reduceMotion` (V12, FL-502), so both are
// read, as V12's `good-motion` reads them. A repeating animation does not
// slow or stop for either flag by itself (FL-590). What each platform told
// the app, and what each example then drew over time, was measured
// (docs/specs/V09-reduced-motion.md).

// #region shared
/// Whether the platform asks for less motion: `disableAnimations` (Android's
/// "Remove animations", the web's `prefers-reduced-motion`) or
/// `AccessibilityFeatures.reduceMotion` (iOS's Reduce Motion, which sets
/// only that flag). Rebuilds [builder] when either changes.
class ReduceMotion extends StatefulWidget {
  const ReduceMotion({super.key, required this.builder});

  final Widget Function(BuildContext context, bool reduce) builder;

  @override
  State<ReduceMotion> createState() => _ReduceMotionState();
}

class _ReduceMotionState extends State<ReduceMotion>
    with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAccessibilityFeatures() => setState(() {});

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final features = View.of(context).platformDispatcher.accessibilityFeatures;
    final reduce =
        MediaQuery.disableAnimationsOf(context) || features.reduceMotion;
    return widget.builder(context, reduce);
  }
}

/// A delivery van that drives from one end of its track to the other and
/// back, every two seconds each way, while [paused] is false.
class VanTrack extends StatelessWidget {
  const VanTrack({super.key, required this.slug, required this.paused});

  final String slug;
  final bool paused;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 48,
      child: TestId(
        'v09-$slug-track',
        child: RepeatingAnimationBuilder<double>(
          animatable: Tween(begin: -1, end: 1),
          duration: const Duration(seconds: 2),
          repeatMode: RepeatMode.reverse,
          paused: paused,
          builder: (context, x, child) =>
              Align(alignment: Alignment(x, 0), child: child),
          child: const Icon(
            Icons.local_shipping_outlined,
            size: 40,
            semanticLabel: 'Delivery van',
          ),
        ),
      ),
    );
  }
}

/// A round light, 24 by 24, that fades out and back in: one flash in each
/// `2 * half` while [paused] is false. A light this small is under the
/// area WCAG 2.3.1 counts as a flash at any rate (the spec, section 3).
class BlinkingLight extends StatelessWidget {
  const BlinkingLight({
    super.key,
    required this.slug,
    required this.half,
    required this.paused,
  });

  final String slug;
  final Duration half;
  final bool paused;

  @override
  Widget build(BuildContext context) {
    final colour = Theme.of(context).colorScheme.onSurface;
    return TestId(
      'v09-$slug-status',
      child: Row(
        children: [
          SizedBox.square(
            dimension: 24,
            child: RepeatingAnimationBuilder<double>(
              animatable: Tween(begin: 1, end: 0),
              duration: half,
              repeatMode: RepeatMode.reverse,
              paused: paused,
              builder: (context, opacity, child) =>
                  Opacity(opacity: opacity, child: child),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: colour,
                  shape: BoxShape.circle,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          const Expanded(child: Text('Live: the match has started.')),
        ],
      ),
    );
  }
}

/// The button that pauses and plays the motion, named for what it does.
class PlayPauseButton extends StatelessWidget {
  const PlayPauseButton({
    super.key,
    required this.slug,
    required this.paused,
    required this.what,
    required this.onPressed,
  });

  final String slug;
  final bool paused;
  final String what;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return TestId(
      'v09-$slug-button',
      child: OutlinedButton(
        onPressed: onPressed,
        child: Text(paused ? 'Play $what' : 'Pause $what'),
      ),
    );
  }
}

/// One flash a second: the light fades out over 500 ms and back in over
/// 500 ms.
const slowHalf = Duration(milliseconds: 500);

/// Four flashes a second: out over 125 ms, back in over 125 ms.
const fastHalf = Duration(milliseconds: 125);
// #endregion

// #region good-pause
/// The van moves until the button pauses it, and starts paused when the
/// platform asks for less motion. The button plays it again; the user's own
/// choice then holds.
class GoodPause extends StatefulWidget {
  const GoodPause({super.key});

  @override
  State<GoodPause> createState() => _GoodPauseState();
}

class _GoodPauseState extends State<GoodPause> {
  bool? _chosen;

  @override
  Widget build(BuildContext context) {
    return ReduceMotion(
      builder: (context, reduce) {
        final paused = _chosen ?? reduce;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            VanTrack(slug: 'good-pause', paused: paused),
            const SizedBox(height: 8),
            PlayPauseButton(
              slug: 'good-pause',
              paused: paused,
              what: 'animation',
              onPressed: () => setState(() => _chosen = !paused),
            ),
          ],
        );
      },
    );
  }
}
// #endregion

// #region good-blink
/// The light blinks once a second, under WCAG 2.3.1's three flashes, until
/// the button stops it, and is still when the platform asks for less
/// motion.
class GoodBlink extends StatefulWidget {
  const GoodBlink({super.key});

  @override
  State<GoodBlink> createState() => _GoodBlinkState();
}

class _GoodBlinkState extends State<GoodBlink> {
  bool? _chosen;

  @override
  Widget build(BuildContext context) {
    return ReduceMotion(
      builder: (context, reduce) {
        final paused = _chosen ?? reduce;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BlinkingLight(slug: 'good-blink', half: slowHalf, paused: paused),
            const SizedBox(height: 8),
            PlayPauseButton(
              slug: 'good-blink',
              paused: paused,
              what: 'blinking',
              onPressed: () => setState(() => _chosen = !paused),
            ),
          ],
        );
      },
    );
  }
}
// #endregion

// #region bad-no-pause
/// The van of `good-pause`, still when the platform asks for less motion,
/// with no button: otherwise it moves for as long as the screen is open.
class BadNoPause extends StatelessWidget {
  const BadNoPause({super.key});

  @override
  Widget build(BuildContext context) {
    return ReduceMotion(
      builder: (context, reduce) =>
          VanTrack(slug: 'bad-no-pause', paused: reduce),
    );
  }
}
// #endregion

// #region bad-ignores-setting
/// The van and button of `good-pause`, paused by the button alone: it moves
/// when the platform asks for less motion.
class BadIgnoresSetting extends StatefulWidget {
  const BadIgnoresSetting({super.key});

  @override
  State<BadIgnoresSetting> createState() => _BadIgnoresSettingState();
}

class _BadIgnoresSettingState extends State<BadIgnoresSetting> {
  bool _paused = false;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        VanTrack(slug: 'bad-ignores-setting', paused: _paused),
        const SizedBox(height: 8),
        PlayPauseButton(
          slug: 'bad-ignores-setting',
          paused: _paused,
          what: 'animation',
          onPressed: () => setState(() => _paused = !_paused),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-fast-flash
/// The light, button and setting of `good-blink`, blinking four times a
/// second: over WCAG 2.3.1's three flashes. Drawn here 24 by 24, under the
/// area the criterion counts, so that the example itself is not a hazard;
/// its rate is the defect (the spec, section 3).
class BadFastFlash extends StatefulWidget {
  const BadFastFlash({super.key});

  @override
  State<BadFastFlash> createState() => _BadFastFlashState();
}

class _BadFastFlashState extends State<BadFastFlash> {
  bool? _chosen;

  @override
  Widget build(BuildContext context) {
    return ReduceMotion(
      builder: (context, reduce) {
        final paused = _chosen ?? reduce;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            BlinkingLight(
              slug: 'bad-fast-flash',
              half: fastHalf,
              paused: paused,
            ),
            const SizedBox(height: 8),
            PlayPauseButton(
              slug: 'bad-fast-flash',
              paused: paused,
              what: 'blinking',
              onPressed: () => setState(() => _chosen = !paused),
            ),
          ],
        );
      },
    );
  }
}
// #endregion

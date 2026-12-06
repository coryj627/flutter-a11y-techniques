import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../catalog/test_id.dart';

// Content follows the device when it turns, and can be seen and used in
// portrait and in landscape (WCAG 1.3.4). The good example sets no
// orientation and lays out by the orientation `MediaQuery` gives, the
// screen's: its picture beside its text when the screen is wider than it is
// tall. Each bad example takes one step that restricts it to one
// orientation: `SystemChrome.setPreferredOrientations` locks the screen to
// portrait while it is open; a `RotatedBox` draws the landscape layout on
// its side in portrait; a message replaces the content in landscape. What
// each platform did when the device turned was measured
// (docs/specs/V07-device-orientation.md).

// #region shared
/// The route's line.
const routeLine = 'Your route has four stops and takes twelve minutes.';

/// The picture's name.
const mapLabel = 'Map of the route';

/// What `bad-portrait-message` shows in landscape.
const turnMessage = 'Turn your device to portrait to see your route.';

/// What every example keeps in its state: how many stops were added, and
/// the focus node of the button that adds one. They belong to the example,
/// not to its layout, so they outlive a change of layout.
mixin RouteState<T extends StatefulWidget> on State<T> {
  int count = 0;
  final focusNode = FocusNode();

  void add() => setState(() => count++);

  @override
  void dispose() {
    focusNode.dispose();
    super.dispose();
  }
}

/// A route: a picture, a line, how many stops were added, and a button that
/// adds one, in a `Flex` along [direction]. Along a row the text takes the
/// width the picture leaves; down a column it takes its own height. The
/// children are the same in both, so a change of direction keeps them, and
/// the button its focus.
class RouteCard extends StatelessWidget {
  const RouteCard({
    super.key,
    required this.slug,
    required this.direction,
    required this.count,
    required this.onAdd,
    required this.focusNode,
  });

  final String slug;
  final Axis direction;
  final int count;
  final VoidCallback onAdd;
  final FocusNode focusNode;

  @override
  Widget build(BuildContext context) {
    final row = direction == Axis.horizontal;
    return Flex(
      direction: direction,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TestId(
          'v07-$slug-map',
          child: const Icon(
            Icons.map_outlined,
            size: 96,
            semanticLabel: mapLabel,
          ),
        ),
        const SizedBox(width: 16, height: 16),
        // A flex of 0 down a column, which has no height to share out. The
        // semantics container keeps the text's reading order its own: beside
        // the taller picture, the framework would otherwise read the count
        // and the button before the line (FL-420). With explicitChildNodes
        // each part stays a stop of its own, as S11's good-columns has it.
        Flexible(
          flex: row ? 1 : 0,
          child: Semantics(
            container: true,
            explicitChildNodes: true,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TestId('v07-$slug-line', child: const Text(routeLine)),
                const SizedBox(height: 8),
                TestId('v07-$slug-count', child: Text('Stops added: $count')),
                const SizedBox(height: 8),
                TestId(
                  'v07-$slug-add',
                  child: FilledButton(
                    focusNode: focusNode,
                    onPressed: onAdd,
                    child: const Text('Add a stop'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The direction the good example lays its card out in: a row when the
/// screen is landscape, a column when it is portrait.
Axis directionFor(BuildContext context) =>
    MediaQuery.orientationOf(context) == Orientation.landscape
    ? Axis.horizontal
    : Axis.vertical;
// #endregion

// #region good-follows-device
/// Sets no orientation, so the screen turns with the device. The layout
/// follows the screen's orientation, which `MediaQuery.orientationOf`
/// gives: the picture above the text in portrait, beside it in landscape.
/// The count and the button's focus are the example's, and outlive the turn.
class GoodFollowsDevice extends StatefulWidget {
  const GoodFollowsDevice({super.key});

  @override
  State<GoodFollowsDevice> createState() => _GoodFollowsDeviceState();
}

class _GoodFollowsDeviceState extends State<GoodFollowsDevice> with RouteState {
  @override
  Widget build(BuildContext context) {
    return RouteCard(
      slug: 'good-follows-device',
      direction: directionFor(context),
      count: count,
      onAdd: add,
      focusNode: focusNode,
    );
  }
}
// #endregion

// #region bad-locked-portrait
/// `good-follows-device`'s card, with a lock to portrait asked for while
/// the example is open: `SystemChrome.setPreferredOrientations` with
/// portrait up alone, and the empty list, the platform's default, when it
/// closes. On Android and iOS, when the device turns, the screen does not.
/// On the web the page asks the browser for the lock; on a desktop
/// browser the view still turns, and a phone's browser was not measured.
class BadLockedPortrait extends StatefulWidget {
  const BadLockedPortrait({super.key});

  @override
  State<BadLockedPortrait> createState() => _BadLockedPortraitState();
}

class _BadLockedPortraitState extends State<BadLockedPortrait> with RouteState {
  @override
  void initState() {
    super.initState();
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);
  }

  @override
  void dispose() {
    SystemChrome.setPreferredOrientations(const []);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return RouteCard(
      slug: 'bad-locked-portrait',
      direction: directionFor(context),
      count: count,
      onAdd: add,
      focusNode: focusNode,
    );
  }
}
// #endregion

// #region bad-rotated
/// `good-follows-device`'s landscape layout at every orientation: in
/// portrait it is laid out 480 wide and turned a quarter with a
/// `RotatedBox`, so that it is drawn as in landscape, on its side.
class BadRotated extends StatefulWidget {
  const BadRotated({super.key});

  @override
  State<BadRotated> createState() => _BadRotatedState();
}

class _BadRotatedState extends State<BadRotated> with RouteState {
  @override
  Widget build(BuildContext context) {
    final portrait = MediaQuery.orientationOf(context) == Orientation.portrait;
    return RotatedBox(
      quarterTurns: portrait ? 1 : 0,
      child: SizedBox(
        width: portrait ? 480 : null,
        child: RouteCard(
          slug: 'bad-rotated',
          direction: Axis.horizontal,
          count: count,
          onAdd: add,
          focusNode: focusNode,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-portrait-message
/// `good-follows-device`'s card in portrait; in landscape a message asking
/// the user to turn the device replaces it, so the route can be neither
/// seen nor used.
class BadPortraitMessage extends StatefulWidget {
  const BadPortraitMessage({super.key});

  @override
  State<BadPortraitMessage> createState() => _BadPortraitMessageState();
}

class _BadPortraitMessageState extends State<BadPortraitMessage>
    with RouteState {
  @override
  Widget build(BuildContext context) {
    if (MediaQuery.orientationOf(context) == Orientation.landscape) {
      return const TestId(
        'v07-bad-portrait-message-message',
        child: Text(turnMessage),
      );
    }
    return RouteCard(
      slug: 'bad-portrait-message',
      direction: Axis.vertical,
      count: count,
      onAdd: add,
      focusNode: focusNode,
    );
  }
}
// #endregion

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// #region shared
/// What a popover example builds around its button: the button itself
/// ([trigger]), and the content shown in the popover ([content]), from the
/// state of the trail card [card].
typedef _PopoverBuilder = Widget Function(
  BuildContext context,
  _CardState card,
);

/// A trail card: the trail's name and length, a count of the times the
/// popover has closed ("Closed: 0"), so that people and tests can see that
/// a key, a tap, or a command closed it, a button, Directions, and a
/// button, Difficulty, that shows a popover about the climb.
class _Card extends StatefulWidget {
  const _Card({required this.slug, required this.popover, this.back = true});

  final String slug;
  final _PopoverBuilder popover;

  /// Whether Back closes the popover; without it Back pops the screen
  /// under the popover (FL-481).
  final bool back;

  @override
  State<_Card> createState() => _CardState();
}

class _CardState extends State<_Card> {
  /// Opens and closes the popover; the anchor widget attaches to it.
  final MenuController controller = MenuController();

  /// The focus node of Difficulty. The anchor puts keyboard focus back on
  /// it when the popover closes.
  final FocusNode opener = FocusNode(debugLabel: 'Difficulty');

  /// The popover's heading, and the button, for VoiceOver to be sent to.
  final GlobalKey heading = GlobalKey(debugLabel: 'heading');
  final GlobalKey button = GlobalKey(debugLabel: 'button');

  bool _open = false;
  int _closed = 0;

  /// Set by a tap outside the popover, which closes it: VoiceOver then
  /// stays where the user put it. The anchor's own handler of the same tap
  /// may close the popover first, so this is read a frame later.
  bool _tappedOutside = false;

  /// Whether the popover is shown.
  bool get open => _open;

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c11-${widget.slug}-$part';

  @override
  void dispose() {
    opener.dispose();
    super.dispose();
  }

  /// For the anchor's `onOpen`.
  void opened() {
    setState(() => _open = true);
    _sendVoiceOverTo(heading, () => _open);
  }

  /// For the anchor's `onClose`: whatever closed the popover, it is
  /// counted.
  void closed() {
    setState(() {
      _open = false;
      _closed++;
    });
    _sendVoiceOverTo(button, () {
      final tappedOutside = _tappedOutside;
      _tappedOutside = false;
      return !_open && !tappedOutside;
    });
  }

  /// For the popover's `TapRegion`: a tap anywhere outside the popover and
  /// its button closes it.
  void tappedOutside() {
    _tappedOutside = true;
    controller.close();
  }

  void toggle() => controller.isOpen ? controller.close() : controller.open();

  /// On iOS, VoiceOver stays on the button when the popover opens, and
  /// does not follow keyboard focus (docs/specs/C11-popover.md, section
  /// 7). As the iOS reference does, it is sent into the popover, to its
  /// heading, when it opens, and back to the button when it closes,
  /// with the SDK's `FocusSemanticEvent`, one frame later, once the node
  /// is in the tree, and only if [still] holds then. TalkBack and the
  /// web's screen readers follow keyboard focus, which the anchor moves
  /// itself, so nothing is sent to them.
  void _sendVoiceOverTo(GlobalKey key, bool Function() still) {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.iOS) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !still()) return;
      key.currentContext?.findRenderObject()?.sendSemanticsEvent(
        const FocusSemanticEvent(),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    Widget card = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Ridge loop', style: Theme.of(context).textTheme.titleMedium),
        const Text('8 km, about three hours.'),
        Semantics(
          key: ValueKey<String>(id('count')),
          identifier: id('count'),
          child: Text('Closed: $_closed'),
        ),
        TestId(
          id('next'),
          child: TextButton(onPressed: () {}, child: const Text('Directions')),
        ),
        // Last on the card: on the web an anchor's popover is put after
        // the other children of the button's parent.
        widget.popover(context, this),
      ],
    );
    if (widget.back) {
      // Android's Back, the browser's Back, and VoiceOver's escape gesture
      // made outside the popover ask the Navigator to pop the screen. While
      // the popover is shown, this closes it instead (FL-481).
      card = PopScope(
        canPop: !_open,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) controller.close();
        },
        child: card,
      );
    }
    return card;
  }
}

/// On iOS, the state is also put in the value, as C05 does: Flutter does
/// not pass `expanded` to iOS (FL-260).
String? _iosStateValue(bool open) =>
    !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS
    ? (open ? 'expanded' : 'collapsed')
    : null;

/// Difficulty, the button that shows and hides the popover. With [state],
/// it says whether the popover is shown: `expanded`, which `TestId` merges
/// into the button's own node, and on iOS the value.
Widget _trigger(_CardState card, {bool state = true}) => KeyedSubtree(
  key: card.button,
  child: TestId(
    card.id('open'),
    child: Semantics(
      expanded: state ? card.open : null,
      value: state ? _iosStateValue(card.open) : null,
      child: OutlinedButton(
        focusNode: card.opener,
        onPressed: card.toggle,
        child: const Text('Difficulty'),
      ),
    ),
  ),
);

/// What the popover says: a heading, a line, and a button that closes it.
/// [autofocus] puts keyboard focus on the button when the popover opens.
List<Widget> _content(
  BuildContext context,
  _CardState card, {
  bool autofocus = false,
}) => [
  Semantics(
    key: card.heading,
    // A level, not only `header`: the engines read the level (FL-003,
    // FL-005).
    headingLevel: 3,
    child: Text('Moderate', style: Theme.of(context).textTheme.titleMedium),
  ),
  const Text('300 m of climbing.'),
  TestId(
    card.id('close'),
    child: TextButton(
      autofocus: autofocus,
      onPressed: card.controller.close,
      child: const Text('Close'),
    ),
  ),
];

/// The popover's own node, for screen readers: its parts stay nodes of
/// their own, and TalkBack's Dismiss action and VoiceOver's escape gesture
/// made inside it close it. Its `TapRegion` is in the anchor's group, the
/// anchor's controller, so a tap in it is not a tap outside, and a tap
/// outside closes it.
Widget _popoverSemantics(_CardState card, Widget child) => TapRegion(
  groupId: card.controller,
  onTapOutside: (_) => card.tappedOutside(),
  child: Semantics(
    key: ValueKey<String>(card.id('popover')),
    identifier: card.id('popover'),
    explicitChildNodes: true,
    onDismiss: card.controller.close,
    child: child,
  ),
);
// #endregion

// #region good-widgets
/// The popover drawn with `RawMenuAnchor`, the widgets layer's anchor for
/// something shown over the screen next to a control. Its overlay builder
/// places the popover under the button, or over it, in a `TapRegion` of
/// the anchor's group and a `FocusScope`, as its documentation and sample
/// show. `RawMenuAnchor` closes it on a tap outside, and on Escape while
/// keyboard focus is on the button or in the popover, and puts focus back
/// on the button; `autofocus` on the popover's button, in the popover's
/// own focus scope, moves keyboard focus into it when it opens. The
/// button's state, Back, the dismiss action, and VoiceOver's move on iOS
/// are added by hand.
class GoodWidgets extends StatelessWidget {
  const GoodWidgets({super.key});

  @override
  Widget build(BuildContext context) =>
      _Card(slug: 'good-widgets', popover: _raw);
}

Widget _raw(BuildContext context, _CardState card, {bool state = true}) =>
    RawMenuAnchor(
      controller: card.controller,
      childFocusNode: card.opener,
      onOpen: card.opened,
      onClose: card.closed,
      overlayBuilder: (context, info) {
        // Under the button, or over it when there is more room there, as
        // MenuAnchor does; the popover scrolls when it is taller than the
        // room.
        final width = (info.overlaySize.width - info.anchorRect.left - 16)
            .clamp(0.0, 280.0);
        final below = info.overlaySize.height - info.anchorRect.bottom - 16;
        final above = info.anchorRect.top - 16;
        final under = below >= above;
        return Positioned(
          top: under ? info.anchorRect.bottom + 4 : null,
          bottom: under
              ? null
              : info.overlaySize.height - info.anchorRect.top + 4,
          left: info.anchorRect.left,
          width: width,
          child: _popoverSemantics(
            card,
            FocusScope(
              child: Material(
                elevation: 4,
                borderRadius: BorderRadius.circular(8),
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxHeight: under ? below : above),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      spacing: 4,
                      children: _content(context, card, autofocus: true),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
      child: _trigger(card, state: state),
    );
// #endregion

// #region good-material
/// The popover drawn with Material's `MenuAnchor`, whose panel can hold any
/// widgets. It closes on Escape and on a tap outside, and puts keyboard
/// focus back on the button. `autofocus` on the popover's button moves
/// keyboard focus into the popover when it opens; without it, Tab goes on
/// to the rest of the screen, not into the popover (`bad-tab-skips`). The
/// button's state, Back, the dismiss action, and VoiceOver's move on iOS
/// are added by hand.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) =>
      _Card(slug: 'good-material', popover: _menuAnchor);
}

Widget _menuAnchor(
  BuildContext context,
  _CardState card, {
  bool autofocus = true,
}) => MenuAnchor(
  controller: card.controller,
  childFocusNode: card.opener,
  onOpen: card.opened,
  onClose: card.closed,
  menuChildren: [
    _popoverSemantics(
      card,
      ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 280),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 4,
            children: _content(context, card, autofocus: autofocus),
          ),
        ),
      ),
    ),
  ],
  child: _trigger(card),
);
// #endregion

// #region bad-no-state
class BadNoState extends StatelessWidget {
  const BadNoState({super.key});

  // Defect: the button does not say whether the popover is shown. A screen
  // reader hears "Difficulty, button" whether it is open or not.
  @override
  Widget build(BuildContext context) => _Card(
    slug: 'bad-no-state',
    popover: (context, card) => _raw(context, card, state: false),
  );
}
// #endregion

// #region bad-tab-skips
class BadTabSkips extends StatelessWidget {
  const BadTabSkips({super.key});

  // Defect: no autofocus in the popover. Keyboard focus stays on
  // Difficulty, and on Android and iOS Tab goes on to the rest of the
  // screen: MenuAnchor's panel is a focus scope of its own, which Tab does
  // not enter. (On the web the browser's Tab goes into it, by the order of
  // the page.)
  @override
  Widget build(BuildContext context) => _Card(
    slug: 'bad-tab-skips',
    popover: (context, card) => _menuAnchor(context, card, autofocus: false),
  );
}
// #endregion

// #region bad-back-leaves
class BadBackLeaves extends StatelessWidget {
  const BadBackLeaves({super.key});

  // Defect: no PopScope. Android's Back, TalkBack's Back gesture, and the
  // browser's Back pop the screen under the popover, and take the user off
  // it.
  @override
  Widget build(BuildContext context) =>
      const _Card(slug: 'bad-back-leaves', popover: _raw, back: false);
}
// #endregion

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// Lays out one example, says what its last action was, and counts the
/// actions, so people and tests can confirm that a tap and a long press did
/// what their labels say. Both lines are plain text, not live regions, so
/// that what a screen reader says on a control is the control's own speech.
class _Demo extends StatefulWidget {
  const _Demo({required this.slug, required this.builder});

  final String slug;
  final List<Widget> Function(ValueChanged<String> did) builder;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  String _last = 'none';
  int _count = 0;

  void _did(String action) => setState(() {
    _last = action;
    _count++;
  });

  Widget _line(String part, String text) => Semantics(
    key: ValueKey<String>('i06-${widget.slug}-$part'),
    identifier: 'i06-${widget.slug}-$part',
    container: true,
    child: Text(text),
  );

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        ...widget.builder(_did),
        _line('last', 'Last action: $_last'),
        _line('count', 'Actions: $_count'),
      ],
    );
  }
}
// #endregion

// #region good-button
/// A button whose name does not say what it does. `onTapHint` labels its tap
/// action, so TalkBack says "Double-tap to show order details" and not
/// "Double-tap to activate". Android puts the gesture in front: the label is
/// only the rest of the sentence.
///
/// A Material button keeps its semantics in a node of its own, and has no
/// parameter for the label. `TestId` is a `MergeSemantics`, which puts the
/// label on the button's node; without one it is lost (`bad-label-lost`).
class GoodButton extends StatelessWidget {
  const GoodButton({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-button',
      builder: (did) => [
        TestId(
          'i06-good-button-order',
          child: Semantics(
            onTapHint: 'show order details',
            child: FilledButton(
              onPressed: () => did('order details shown'),
              child: const Text('Order 1042'),
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-long-press
/// A list row with two actions, each with a label: a tap opens the message,
/// and a long press pins it. TalkBack says "Double-tap to open message" and
/// "Double-tap and hold to pin message".
///
/// Once the message is pinned a long press unpins it, and the label says so.
/// "Pinned" is in the row's own text, so the row's node changes together
/// with the label (see `good-state`). The button under the row does the same
/// as the long press, for the keyboard, for the web, and for everyone who
/// does not find a long press.
class GoodLongPress extends StatefulWidget {
  const GoodLongPress({super.key});

  @override
  State<GoodLongPress> createState() => _GoodLongPressState();
}

class _GoodLongPressState extends State<GoodLongPress> {
  bool _pinned = false;

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-long-press',
      builder: (did) {
        void pin() {
          setState(() => _pinned = !_pinned);
          did(_pinned ? 'message pinned' : 'message unpinned');
        }

        return [
          TestId(
            'i06-good-long-press-message',
            child: Semantics(
              onTapHint: 'open message',
              onLongPressHint: _pinned ? 'unpin message' : 'pin message',
              child: ListTile(
                title: const Text('Ana Ruiz'),
                subtitle: Text(
                  _pinned ? 'Lunch on Friday? Pinned' : 'Lunch on Friday?',
                ),
                onTap: () => did('message opened'),
                onLongPress: pin,
              ),
            ),
          ),
          TestId(
            'i06-good-long-press-pin',
            child: OutlinedButton(
              onPressed: pin,
              child: Text(_pinned ? 'Unpin message' : 'Pin message'),
            ),
          ),
        ];
      },
    );
  }
}
// #endregion

// #region good-state
/// A row whose tap does the opposite of what it did before: the label
/// changes with the state, "resume downloads" and "pause downloads".
///
/// The state is in the row's own text, so the row's name changes in the same
/// frame as the label. That is needed: Flutter sends Android a node again
/// only when something other than its labels has changed (FL-280), as
/// `bad-stale-label` shows.
class GoodState extends StatefulWidget {
  const GoodState({super.key});

  @override
  State<GoodState> createState() => _GoodStateState();
}

class _GoodStateState extends State<GoodState> {
  bool _running = false;

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-state',
      builder: (did) => [
        TestId(
          'i06-good-state-downloads',
          child: Semantics(
            onTapHint: _running ? 'pause downloads' : 'resume downloads',
            child: ListTile(
              title: const Text('Downloads'),
              subtitle: Text(_running ? 'Running' : 'Paused'),
              onTap: () {
                setState(() => _running = !_running);
                did(_running ? 'downloads resumed' : 'downloads paused');
              },
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-cupertino
/// The same on a `CupertinoButton`, which has no parameter for the label
/// either. It keeps no node of its own, so the label would reach it without
/// a merge.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-cupertino',
      builder: (did) => [
        TestId(
          'i06-good-cupertino-card',
          child: Semantics(
            onTapHint: 'change payment card',
            child: CupertinoButton.tinted(
              onPressed: () => did('payment card changed'),
              child: const Text('Visa ending 4242'),
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-label-lost
/// The button of `good-button` with no `MergeSemantics` round it (and so no
/// `TestId`). The button's node is its own, the label stays outside it, and
/// nothing warns of it: TalkBack says "Double-tap to activate".
class BadLabelLost extends StatelessWidget {
  const BadLabelLost({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-label-lost',
      builder: (did) => [
        Semantics(
          onTapHint: 'show order details',
          child: FilledButton(
            onPressed: () => did('order details shown'),
            child: const Text('Order 1042'),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-gesture-in-label
/// The button of `good-button` with the gesture in its label. TalkBack says
/// the gesture itself, so it is heard twice.
class BadGestureInLabel extends StatelessWidget {
  const BadGestureInLabel({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-gesture-in-label',
      builder: (did) => [
        TestId(
          'i06-bad-gesture-in-label-order',
          child: Semantics(
            onTapHint: 'double-tap to show order details',
            child: FilledButton(
              onPressed: () => did('order details shown'),
              child: const Text('Order 1042'),
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-sentence-label
/// The button of `good-button` with a sentence for a label, worded as a hint
/// is (S15). After "Double-tap to" it makes no sentence.
class BadSentenceLabel extends StatelessWidget {
  const BadSentenceLabel({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-sentence-label',
      builder: (did) => [
        TestId(
          'i06-bad-sentence-label-order',
          child: Semantics(
            onTapHint: 'Shows the order details.',
            child: FilledButton(
              onPressed: () => did('order details shown'),
              child: const Text('Order 1042'),
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-stale-label
/// The row of `good-state` with its state in a text above it. The code
/// changes the label as `good-state` does, but nothing else on the row's
/// node changes, so Flutter does not send it again (FL-280): with downloads
/// running TalkBack still says "Double-tap to resume downloads", and the
/// double tap pauses them.
class BadStaleLabel extends StatefulWidget {
  const BadStaleLabel({super.key});

  @override
  State<BadStaleLabel> createState() => _BadStaleLabelState();
}

class _BadStaleLabelState extends State<BadStaleLabel> {
  bool _running = false;

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-stale-label',
      builder: (did) => [
        Semantics(
          key: const ValueKey<String>('i06-bad-stale-label-state'),
          identifier: 'i06-bad-stale-label-state',
          container: true,
          child: Text(_running ? 'Running' : 'Paused'),
        ),
        TestId(
          'i06-bad-stale-label-downloads',
          child: Semantics(
            onTapHint: _running ? 'pause downloads' : 'resume downloads',
            child: ListTile(
              title: const Text('Downloads'),
              onTap: () {
                setState(() => _running = !_running);
                did(_running ? 'downloads resumed' : 'downloads paused');
              },
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-long-press-unlabelled
/// The row of `good-long-press` with no `onLongPressHint`. TalkBack says
/// that there is a long press and not what it does: "Double-tap and hold to
/// long press".
class BadLongPressUnlabelled extends StatefulWidget {
  const BadLongPressUnlabelled({super.key});

  @override
  State<BadLongPressUnlabelled> createState() => _BadLongPressUnlabelledState();
}

class _BadLongPressUnlabelledState extends State<BadLongPressUnlabelled> {
  bool _pinned = false;

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-long-press-unlabelled',
      builder: (did) {
        void pin() {
          setState(() => _pinned = !_pinned);
          did(_pinned ? 'message pinned' : 'message unpinned');
        }

        return [
          TestId(
            'i06-bad-long-press-unlabelled-message',
            child: Semantics(
              onTapHint: 'open message',
              child: ListTile(
                title: const Text('Ana Ruiz'),
                subtitle: Text(
                  _pinned ? 'Lunch on Friday? Pinned' : 'Lunch on Friday?',
                ),
                onTap: () => did('message opened'),
                onLongPress: pin,
              ),
            ),
          ),
          TestId(
            'i06-bad-long-press-unlabelled-pin',
            child: OutlinedButton(
              onPressed: pin,
              child: Text(_pinned ? 'Unpin message' : 'Pin message'),
            ),
          ),
        ];
      },
    );
  }
}
// #endregion

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// A `Dismissible` gives its row a swipe and nothing else: no control, no key,
// and no name for what the swipe does (docs/flutter-limitations.md, FL-920).
// `Semantics(customSemanticsActions:)` offers the same by name to a screen
// reader on Android and iOS, and to nobody on the web (FL-022). So each good
// example has both the actions and buttons that everyone can see.
// The probe that chose this is in docs/evidence/probes/i05.

// #region shared
/// The trails every example starts with.
const trails = ['Lake loop', 'Mill path', 'Fern walk'];

/// The trails, what has been marked in them, and the visible line that says
/// what the last change did. The line is a live region, so a screen reader
/// says it while the user stays where they are.
class _Trails extends StatefulWidget {
  const _Trails({
    required this.slug,
    required this.instruction,
    required this.row,
  });

  final String slug;

  /// Tells everyone what can be done with a trail, and how.
  final String instruction;
  final Widget Function(BuildContext context, _TrailsState list, String trail)
  row;

  @override
  State<_Trails> createState() => _TrailsState();
}

class _TrailsState extends State<_Trails> {
  final List<String> _shown = [...trails];
  final Set<String> _walked = {};
  final Set<String> _saved = {};
  String _status = 'Nothing changed yet';

  bool walked(String trail) => _walked.contains(trail);

  bool saved(String trail) => _saved.contains(trail);

  /// What the row says of [trail] below its name.
  String details(String trail) =>
      '${walked(trail) ? 'Walked' : 'Not walked'}, '
      '${saved(trail) ? 'saved' : 'not saved'}';

  /// Every way of changing a trail ends in one of these: the swipe, the
  /// buttons, and the named actions.
  void toggleWalked(String trail) => setState(() {
    if (!_walked.remove(trail)) _walked.add(trail);
    _status = '$trail is now ${walked(trail) ? 'walked' : 'not walked'}';
  });

  void toggleSaved(String trail) => setState(() {
    if (!_saved.remove(trail)) _saved.add(trail);
    _status = '$trail is now ${saved(trail) ? 'saved' : 'not saved'}';
  });

  void remove(String trail) => setState(() {
    _shown.remove(trail);
    _status = '$trail was removed';
  });

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 8,
    children: [
      Text(widget.instruction),
      Column(
        children: [
          for (final trail in _shown)
            KeyedSubtree(
              key: ValueKey(trail),
              child: widget.row(context, this, trail),
            ),
        ],
      ),
      Semantics(
        identifier: 'i05-${widget.slug}-status',
        liveRegion: true,
        child: Text(_status),
      ),
    ],
  );
}

/// The named actions of [trail], round its whole row. `container` makes the
/// row one node, and a child that makes no node of its own joins it, so that
/// the name and the actions are on the same stop.
class _TrailActions extends StatelessWidget {
  const _TrailActions({
    required this.list,
    required this.trail,
    required this.child,
  });

  final _TrailsState list;
  final String trail;
  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    customSemanticsActions: {
      list.walked(trail)
          ? const CustomSemanticsAction(label: 'Mark as not walked')
          : const CustomSemanticsAction(label: 'Mark as walked'): () =>
          list.toggleWalked(trail),
      list.saved(trail)
          ? const CustomSemanticsAction(label: 'Do not save')
          : const CustomSemanticsAction(label: 'Save'): () =>
          list.toggleSaved(trail),
    },
    child: child,
  );
}

/// A row that is swiped to mark its trail as walked. `confirmDismiss` makes
/// the change and answers no, so the row slides back and stays in the list,
/// and nobody's focus is on something that has gone.
class _SwipeToMark extends StatelessWidget {
  const _SwipeToMark({
    required this.list,
    required this.trail,
    required this.child,
  });

  final _TrailsState list;
  final String trail;
  final Widget child;

  @override
  Widget build(BuildContext context) => Dismissible(
    key: ValueKey(trail),
    confirmDismiss: (_) async {
      list.toggleWalked(trail);
      return false;
    },
    background: ColoredBox(
      color: Theme.of(context).colorScheme.secondaryContainer,
    ),
    child: child,
  );
}

/// The two visible buttons of [trail], named by their tooltips. Their `style`
/// draws an outline round the one that has keyboard focus: the focus tint is
/// too faint to see (FL-430).
class _TrailButtons extends StatelessWidget {
  const _TrailButtons({
    required this.slug,
    required this.list,
    required this.trail,
  });

  final String slug;
  final _TrailsState list;
  final String trail;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final style = ButtonStyle(
      side: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.focused)
            ? BorderSide(color: colors.onSurface, width: 2)
            : null,
      ),
    );
    final walked = list.walked(trail);
    final saved = list.saved(trail);
    final id = 'i05-$slug-${trail.split(' ').first.toLowerCase()}';
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        TestId(
          '$id-walked',
          child: IconButton(
            style: style,
            tooltip: 'Mark $trail as ${walked ? 'not walked' : 'walked'}',
            onPressed: () => list.toggleWalked(trail),
            icon: Icon(walked ? Icons.check_circle : Icons.check),
          ),
        ),
        TestId(
          '$id-saved',
          child: IconButton(
            style: style,
            tooltip: '${saved ? 'Do not save' : 'Save'} $trail',
            onPressed: () => list.toggleSaved(trail),
            icon: Icon(saved ? Icons.bookmark : Icons.bookmark_border),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// Each row offers its two functions three ways: a swipe (one of them), a
/// visible button for each, and a named action for each on the row itself.
///
/// The named actions go round the `Dismissible`. Inside it they would be on a
/// second node, and the swipe's own scroll actions would stay on an outer one
/// with no name (FL-920).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) => _Trails(
    slug: 'good-material',
    instruction:
        'Mark a trail as walked with its button or by swiping it, and save '
        'it with its other button.',
    row: (context, list, trail) => _TrailActions(
      list: list,
      trail: trail,
      child: _SwipeToMark(
        list: list,
        trail: trail,
        child: ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(trail),
          subtitle: Text(list.details(trail)),
          trailing: _TrailButtons(
            slug: 'good-material',
            list: list,
            trail: trail,
          ),
        ),
      ),
    ),
  );
}
// #endregion

// #region good-cupertino
/// The same with Cupertino's tile and buttons. Cupertino has no widget for
/// swipe actions, so the swipe is a `Dismissible`'s here too.
///
/// The tile's own subtitle colour is too faint on a light page (FL-517) and
/// its default focus ring too (FL-431), so both are set to the label colour.
/// On the web Enter does not press a `CupertinoButton`; Space does (FL-002).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    final label = CupertinoColors.label.resolveFrom(context);
    Widget button(String id, String name, IconData icon, VoidCallback press) =>
        TestId(
          id,
          child: CupertinoButton(
            padding: EdgeInsets.zero,
            minimumSize: const Size.square(48),
            focusColor: label,
            onPressed: press,
            child: Icon(icon, semanticLabel: name),
          ),
        );
    return _Trails(
      slug: 'good-cupertino',
      instruction:
          'Mark a trail as walked with its button or by swiping it, and save '
          'it with its other button.',
      row: (context, list, trail) {
        final walked = list.walked(trail);
        final saved = list.saved(trail);
        final id = 'i05-good-cupertino-${trail.split(' ').first.toLowerCase()}';
        return _TrailActions(
          list: list,
          trail: trail,
          child: _SwipeToMark(
            list: list,
            trail: trail,
            child: CupertinoListTile(
              padding: const EdgeInsets.symmetric(vertical: 8),
              title: Text(trail, maxLines: 3),
              subtitle: Text(
                list.details(trail),
                maxLines: 3,
                style: TextStyle(color: label),
              ),
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  button(
                    '$id-walked',
                    'Mark $trail as ${walked ? 'not walked' : 'walked'}',
                    walked
                        ? CupertinoIcons.check_mark_circled_solid
                        : CupertinoIcons.check_mark,
                    () => list.toggleWalked(trail),
                  ),
                  button(
                    '$id-saved',
                    '${saved ? 'Do not save' : 'Save'} $trail',
                    saved
                        ? CupertinoIcons.bookmark_fill
                        : CupertinoIcons.bookmark,
                    () => list.toggleSaved(trail),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
// #endregion

// #region bad-swipe-only
class BadSwipeOnly extends StatelessWidget {
  const BadSwipeOnly({super.key});

  // Defect: a Dismissible as it comes. Nothing but a swipe removes a trail:
  // no control, no key, and no named action (FL-920).
  @override
  Widget build(BuildContext context) => _Trails(
    slug: 'bad-swipe-only',
    instruction: 'Swipe a trail to remove it.',
    row: (context, list, trail) => Dismissible(
      key: ValueKey(trail),
      onDismissed: (_) => list.remove(trail),
      background: ColoredBox(
        color: Theme.of(context).colorScheme.secondaryContainer,
      ),
      child: ListTile(contentPadding: EdgeInsets.zero, title: Text(trail)),
    ),
  );
}
// #endregion

// #region bad-actions-only
class BadActionsOnly extends StatelessWidget {
  const BadActionsOnly({super.key});

  // Defect: good-material without its buttons. What the named actions do has
  // no visible control, so it is there for a screen reader's user alone, and
  // on the web for nobody.
  @override
  Widget build(BuildContext context) => _Trails(
    slug: 'bad-actions-only',
    instruction: 'Swipe a trail to mark it as walked.',
    row: (context, list, trail) => _TrailActions(
      list: list,
      trail: trail,
      child: _SwipeToMark(
        list: list,
        trail: trail,
        child: ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(trail),
          subtitle: Text(list.details(trail)),
        ),
      ),
    ),
  );
}
// #endregion

// #region bad-unnamed-stop
class BadUnnamedStop extends StatelessWidget {
  const BadUnnamedStop({super.key});

  // Defect: the actions go round a Card, which makes a node of its own. So
  // the actions are on an outer node with no name, which TalkBack never stops
  // on, and the trail's own node has no actions (FL-811).
  @override
  Widget build(BuildContext context) => _Trails(
    slug: 'bad-unnamed-stop',
    instruction: 'Mark a trail as walked, or save it, with its buttons.',
    row: (context, list, trail) => _TrailActions(
      list: list,
      trail: trail,
      child: Card(
        child: ListTile(
          title: Text(trail),
          subtitle: Text(list.details(trail)),
          trailing: _TrailButtons(
            slug: 'bad-unnamed-stop',
            list: list,
            trail: trail,
          ),
        ),
      ),
    ),
  );
}
// #endregion

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Flutter's reorderable lists move an item by dragging it, and by custom
// actions that assistive technology on Android and iOS is offered (FL-810).
// `Draggable` and `DragTarget` move it by dragging alone (FL-812). So each
// good example adds the same moves as ordinary controls: choose a trail with
// a radio button, then press a button below the list.
//
// The buttons are below the list, and not one pair in each row, because a
// button in a row moves with the row, and in a browser an element that is
// moved loses keyboard focus. A button outside the list never moves.
// The probe that chose this is in docs/evidence/probes/i13.

// #region shared
/// The trails every example starts with.
const trails = ['Lake loop', 'Mill path', 'Fern walk', 'Ridge way'];

/// The order every example starts with, the trail that is chosen in it, and
/// the visible line that says what the last move did. The line is a live
/// region, so a screen reader says it while the user stays where they are.
class _Plan extends StatefulWidget {
  const _Plan({
    required this.slug,
    required this.instruction,
    required this.builder,
  });

  final String slug;

  /// Tells everyone that the trails can be moved, and how.
  final String instruction;
  final Widget Function(BuildContext context, _PlanState plan) builder;

  @override
  State<_Plan> createState() => _PlanState();
}

class _PlanState extends State<_Plan> {
  final List<String> order = [...trails];

  /// One `GlobalKey` a trail, for the rows of a `ReorderableList`: with it a
  /// row that moves keeps its widgets and their keyboard focus. With a
  /// `ValueKey` it is built again (FL-813).
  final Map<String, GlobalKey> rowKeys = {
    for (final trail in trails) trail: GlobalKey(),
  };
  String chosen = trails.first;
  String _status = 'Nothing moved yet';

  void choose(String? trail) => setState(() => chosen = trail ?? chosen);

  void say(String status) => setState(() => _status = status);

  /// Puts [trail] at index [to]. Every way of moving a trail ends here: the
  /// drag, the buttons, and the list's own actions.
  void moveTo(String trail, int to) {
    order
      ..remove(trail)
      ..insert(to, trail);
    say('$trail is now ${to + 1} of ${order.length}');
  }

  /// What a button does that moves [trail] by one place, or null to disable
  /// it where the trail is already first or last.
  VoidCallback? step(String trail, int by) {
    final to = order.indexOf(trail) + by;
    if (to < 0 || to >= order.length) return null;
    return () => moveTo(trail, to);
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: 8,
    children: [
      Text(widget.instruction),
      widget.builder(context, this),
      Semantics(
        identifier: 'i13-${widget.slug}-status',
        liveRegion: true,
        child: Text(_status),
      ),
    ],
  );
}

/// Two named lists of trails, each a `DragTarget` that takes the trails of
/// the other. [builder] draws the rows and what goes with them.
class _TwoLists extends StatefulWidget {
  const _TwoLists({required this.onMoved, required this.builder});

  final ValueChanged<String> onMoved;
  final Widget Function(BuildContext context, _TwoListsState lists) builder;

  @override
  State<_TwoLists> createState() => _TwoListsState();
}

class _TwoListsState extends State<_TwoLists> {
  final Map<String, List<String>> _lists = {
    'Ideas': [...trails.take(3)],
    'Saturday': [trails.last],
  };

  String otherList(String trail) =>
      _lists['Ideas']!.contains(trail) ? 'Saturday' : 'Ideas';

  void move(String trail, String to) {
    setState(() {
      for (final list in _lists.values) {
        list.remove(trail);
      }
      _lists[to]!.add(trail);
    });
    widget.onMoved('$trail is now in $to');
  }

  /// Both lists, each under its heading, with [row] for each trail.
  Widget both(Widget Function(String trail, Widget handle) row) => Column(
    children: [
      for (final MapEntry(key: name, value: list) in _lists.entries)
        DragTarget<String>(
          onWillAcceptWithDetails: (drag) => !list.contains(drag.data),
          onAcceptWithDetails: (drag) => move(drag.data, name),
          builder: (context, dragged, _) => Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              border: Border.all(
                color: Theme.of(context).colorScheme.outline,
                width: dragged.isEmpty ? 1 : 3,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(container: true, headingLevel: 3, child: Text(name)),
                for (final trail in list)
                  row(
                    trail,
                    Draggable<String>(
                      data: trail,
                      feedback: Material(
                        elevation: 4,
                        child: Padding(
                          padding: const EdgeInsets.all(8),
                          child: Text(trail),
                        ),
                      ),
                      child: const Padding(
                        padding: EdgeInsets.all(12),
                        child: Icon(Icons.drag_handle),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
    ],
  );

  @override
  Widget build(BuildContext context) => widget.builder(context, this);
}

/// The radio buttons that choose a trail, under the text that names their
/// group: a `RadioGroup` has no label parameter, and text inside it that is
/// in no node of its own is its name (FL-046).
class _TrailToMove extends StatelessWidget {
  const _TrailToMove({required this.plan, required this.child});

  final _PlanState plan;
  final Widget child;

  @override
  Widget build(BuildContext context) => RadioGroup<String>(
    groupValue: plan.chosen,
    onChanged: plan.choose,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [const Text('Trail to move'), child],
    ),
  );
}
// #endregion

// #region good-material
/// Material: a `ReorderableListView` whose rows have a radio button, the
/// trail's name and a drag handle, and two `TextButton`s below the list that
/// name the trail they move. Each is disabled where the trail cannot go
/// further, which moves keyboard focus off it (FL-633).
///
/// The list wraps each row in one semantics node that has its own actions,
/// "Move up" and the rest, and the radio button and its name join that
/// node. A `RadioListTile` would not: it makes a node of its own, and leaves
/// the actions on one with no name (FL-811). So the row is a `Row`, and a
/// `GestureDetector` that adds no semantics lets a tap on the name choose
/// the trail.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'good-material',
    instruction:
        'Put the trails in the order you will walk them. Choose a trail and '
        'use the buttons, or drag it by its handle.',
    builder: (context, plan) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _TrailToMove(
          plan: plan,
          child: ReorderableListView(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            buildDefaultDragHandles: false,
            onReorderItem: (from, to) => plan.moveTo(plan.order[from], to),
            children: [
              for (final (index, trail) in plan.order.indexed)
                GestureDetector(
                  key: ValueKey(trail),
                  behavior: HitTestBehavior.opaque,
                  excludeFromSemantics: true,
                  onTap: () => plan.choose(trail),
                  child: Row(
                    children: [
                      Radio<String>(value: trail),
                      Expanded(child: Text(trail)),
                      ReorderableDragStartListener(
                        index: index,
                        child: const Padding(
                          padding: EdgeInsets.all(12),
                          child: Icon(Icons.drag_handle),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
        for (final (part, by) in [('up', -1), ('down', 1)])
          TestId(
            'i13-good-material-$part',
            child: TextButton(
              onPressed: plan.step(plan.chosen, by),
              child: Text('Move ${plan.chosen} $part'),
            ),
          ),
      ],
    ),
  );
}
// #endregion

// #region good-cupertino
/// Cupertino: the same with `CupertinoListTile`s in a `ReorderableList`,
/// since Cupertino has no reorderable list of its own. The list joins each
/// tile's `CupertinoRadio`, its title and the list's own actions in one
/// node. With the tile's own `onTap` the radio button would be a node of its
/// own, with no name (FL-811), so the tap on the name is a
/// `GestureDetector`'s, as in `good-material`. A disabled `CupertinoButton`
/// reports no disabled state (FL-001), and on the web Enter does not press
/// it; Space does (FL-002).
///
/// By default a radio button that is not chosen hardly shows (FL-817). Two
/// parameters repair it: `inactiveColor` paints it, and a light
/// `CupertinoTheme` round the radio button alone keeps that colour opaque,
/// since on a dark page it is painted at 14% to 29%. `focusColor` makes the
/// focus ring show on a light page (FL-431).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'good-cupertino',
    instruction:
        'Put the trails in the order you will walk them. Choose a trail and '
        'use the buttons, or drag it by its handle.',
    builder: (context, plan) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _TrailToMove(
          plan: plan,
          child: ReorderableList(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: plan.order.length,
            onReorderItem: (from, to) => plan.moveTo(plan.order[from], to),
            itemBuilder: (context, index) {
              final trail = plan.order[index];
              return GestureDetector(
                key: plan.rowKeys[trail],
                behavior: HitTestBehavior.opaque,
                excludeFromSemantics: true,
                onTap: () => plan.choose(trail),
                child: CupertinoListTile(
                  padding: EdgeInsets.zero,
                  leadingSize: 48,
                  leading: CupertinoTheme(
                    data: const CupertinoThemeData(
                      brightness: Brightness.light,
                    ),
                    child: CupertinoRadio<String>(
                      value: trail,
                      inactiveColor: Theme.of(context).colorScheme.outline,
                      focusColor: CupertinoColors.label.resolveFrom(context),
                    ),
                  ),
                  title: Text(trail),
                  trailing: ReorderableDragStartListener(
                    index: index,
                    child: const Padding(
                      padding: EdgeInsets.all(12),
                      child: Icon(CupertinoIcons.line_horizontal_3),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        for (final (part, by) in [('up', -1), ('down', 1)])
          TestId(
            'i13-good-cupertino-$part',
            child: CupertinoButton(
              focusColor: CupertinoColors.label.resolveFrom(context),
              onPressed: plan.step(plan.chosen, by),
              child: Text('Move ${plan.chosen} $part'),
            ),
          ),
      ],
    ),
  );
}
// #endregion

// #region good-widgets
/// The widgets layer: two lists, and a trail is moved from one to the other
/// by dragging its `Draggable` handle to a `DragTarget`. Neither widget
/// gives a screen reader or the keyboard anything (FL-812), so the button
/// below the lists is the only alternative, on every platform. It always
/// moves the chosen trail to the list it is not in, so it is never disabled.
class GoodWidgets extends StatelessWidget {
  const GoodWidgets({super.key});

  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'good-widgets',
    instruction:
        'Plan your Saturday. Choose a trail and use the button, or drag it '
        'to the other list by its handle.',
    builder: (context, plan) => _TwoLists(
      onMoved: plan.say,
      builder: (context, lists) {
        final other = lists.otherList(plan.chosen);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _TrailToMove(
              plan: plan,
              child: lists.both(
                (trail, handle) => RadioListTile<String>(
                  key: ValueKey(trail),
                  contentPadding: EdgeInsets.zero,
                  value: trail,
                  title: Text(trail),
                  secondary: handle,
                ),
              ),
            ),
            TestId(
              'i13-good-widgets-move',
              child: TextButton(
                onPressed: () => lists.move(plan.chosen, other),
                child: Text('Move ${plan.chosen} to $other'),
              ),
            ),
          ],
        );
      },
    ),
  );
}
// #endregion

// #region bad-actions-only
class BadActionsOnly extends StatelessWidget {
  const BadActionsOnly({super.key});

  // Defect: a ReorderableListView as it comes. Nothing on the screen moves a
  // trail but a drag, and no key does. The list's own actions are offered to
  // assistive technology on Android and iOS only (FL-810); on the web they
  // do not reach the page (FL-022), and there this is the same as
  // bad-drag-only.
  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'bad-actions-only',
    instruction:
        'Put the trails in the order you will walk them. On a phone, hold a '
        'trail and then drag it; on a computer, drag it by its handle.',
    builder: (context, plan) => ReorderableListView(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      onReorderItem: (from, to) => plan.moveTo(plan.order[from], to),
      children: [
        for (final trail in plan.order)
          ListTile(key: ValueKey(trail), title: Text(trail)),
      ],
    ),
  );
}
// #endregion

// #region bad-drag-only
class BadDragOnly extends StatelessWidget {
  const BadDragOnly({super.key});

  // Defect: good-widgets with nothing but the drag. Nobody can move a trail
  // without dragging it: there is no button, no key, and nothing for a
  // screen reader on any platform.
  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'bad-drag-only',
    instruction:
        'Plan your Saturday. Drag a trail to the other list by its handle.',
    builder: (context, plan) => _TwoLists(
      onMoved: plan.say,
      builder: (context, lists) => lists.both(
        (trail, handle) => ListTile(
          key: ValueKey(trail),
          contentPadding: EdgeInsets.zero,
          title: Text(trail),
          trailing: handle,
        ),
      ),
    ),
  );
}
// #endregion

// #region bad-focus-lost
class BadFocusLost extends StatelessWidget {
  const BadFocusLost({super.key});

  // Defect: the buttons are in the rows of a ReorderableList. A move builds
  // the two rows that change places again, their buttons with them, and
  // keyboard focus goes to the last control used outside those rows: often
  // another trail's button, which the next Enter presses (FL-813).
  @override
  Widget build(BuildContext context) => _Plan(
    slug: 'bad-focus-lost',
    instruction:
        'Put the trails in the order you will walk them. Use the buttons, or '
        'drag a trail by its handle.',
    builder: (context, plan) => ReorderableList(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: plan.order.length,
      onReorderItem: (from, to) => plan.moveTo(plan.order[from], to),
      itemBuilder: (context, index) {
        final trail = plan.order[index];
        final id = 'i13-bad-focus-lost-${trail.split(' ').first.toLowerCase()}';
        return Row(
          key: ValueKey(trail),
          children: [
            ReorderableDragStartListener(
              index: index,
              child: const Padding(
                padding: EdgeInsets.all(12),
                child: Icon(Icons.drag_handle),
              ),
            ),
            Expanded(child: Text(trail)),
            for (final (part, by, icon, end) in [
              ('up', -1, Icons.arrow_upward, 'first'),
              ('down', 1, Icons.arrow_downward, 'last'),
            ])
              TestId(
                '$id-$part',
                child: IconButton(
                  tooltip: 'Move $trail $part',
                  onPressed:
                      plan.step(trail, by) ??
                      () => plan.say('$trail is already $end'),
                  icon: Icon(icon),
                ),
              ),
          ],
        );
      },
    ),
  );
}
// #endregion

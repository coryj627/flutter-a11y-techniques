import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Every example is a Flutter widget for the pattern, used through its own
// documented parameters; nothing is built round it. What none of them
// gives is in docs/flutter-limitations.md and is not built here: no widget
// says that its button opens a menu (FL-775); `MenuAnchor` and
// `CupertinoMenuAnchor` give the button no expanded state and the menu and
// its items no roles (FL-776); `PopupMenuButton`'s button leaves the tree
// while its menu is open (FL-777). The probe that chose these widgets is in
// docs/evidence/probes/c14.

// #region shared
/// The choices of every menu, in order.
const sortChoices = ['Name', 'Date', 'Size'];

/// What a menu example builds: its button and menu, from the state of the
/// list [list]. [choose] is what an item does when it is chosen.
typedef _MenuBuilder = Widget Function(
  BuildContext context,
  _PhotosState list,
  ValueChanged<String> choose,
);

/// A list of photos: its title, a line that says how it is sorted ("Sorted
/// by: Name"), so that people and tests can see which item was chosen, a
/// button, Share, and the menu's button, Sort, last: on the web an anchor's
/// menu is put after the other children of the button's parent, so the
/// menu comes straight after its button in the page.
class _Photos extends StatefulWidget {
  const _Photos({required this.slug, required this.menu});

  final String slug;
  final _MenuBuilder menu;

  @override
  State<_Photos> createState() => _PhotosState();
}

class _PhotosState extends State<_Photos> {
  /// The focus node of Sort. An anchor puts keyboard focus back on it when
  /// its menu closes (`childFocusNode`).
  final FocusNode sort = FocusNode(debugLabel: 'Sort');

  String _sortedBy = sortChoices.first;

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c14-${widget.slug}-$part';

  @override
  void dispose() {
    sort.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Trip photos', style: Theme.of(context).textTheme.titleMedium),
        Semantics(
          key: ValueKey<String>(id('status')),
          identifier: id('status'),
          child: Text('Sorted by: $_sortedBy'),
        ),
        TestId(
          id('next'),
          child: TextButton(onPressed: () {}, child: const Text('Share')),
        ),
        widget.menu(
          context,
          this,
          (choice) => setState(() => _sortedBy = choice),
        ),
      ],
    );
  }
}
// #endregion

// #region good-anchor
/// Material's `MenuAnchor`, with its button's focus node as
/// `childFocusNode`, as its documentation's sample has it, and
/// `MenuItemButton`s. `autofocus` on the first item puts keyboard focus on
/// it when the menu opens, so Enter and Space open the menu on its first
/// item, and the arrow keys move between items; without it focus stays on
/// Sort (`bad-no-autofocus`). The anchor closes the menu on Escape and on a
/// choice, and puts focus back on Sort.
class GoodAnchor extends StatelessWidget {
  const GoodAnchor({super.key});

  @override
  Widget build(BuildContext context) =>
      const _Photos(slug: 'good-anchor', menu: _menuAnchor);
}

Widget _menuAnchor(
  BuildContext context,
  _PhotosState list,
  ValueChanged<String> choose, {
  bool autofocus = true,
}) => MenuAnchor(
  childFocusNode: list.sort,
  menuChildren: [
    for (final choice in sortChoices)
      TestId(
        list.id(choice.toLowerCase()),
        child: MenuItemButton(
          autofocus: autofocus && choice == sortChoices.first,
          onPressed: () => choose(choice),
          child: Text(choice),
        ),
      ),
  ],
  builder: (context, controller, child) => TestId(
    list.id('open'),
    child: OutlinedButton(
      focusNode: list.sort,
      onPressed: () =>
          controller.isOpen ? controller.close() : controller.open(),
      child: const Text('Sort'),
    ),
  ),
);
// #endregion

// #region good-popup
/// Material's `PopupMenuButton` with an icon, named by its `tooltip`. Its
/// menu is a route: Back closes it, the screen reader moves into it, and
/// its items are menu items. Its button says "collapsed" on Android and
/// the web while the menu is closed.
class GoodPopup extends StatelessWidget {
  const GoodPopup({super.key});

  @override
  Widget build(BuildContext context) =>
      const _Photos(slug: 'good-popup', menu: _popup);
}

Widget _popup(
  BuildContext context,
  _PhotosState list,
  ValueChanged<String> choose, {
  bool icon = true,
}) => TestId(
  list.id('open'),
  child: PopupMenuButton<String>(
    tooltip: icon ? 'Sort' : null,
    icon: icon ? const Icon(Icons.sort) : null,
    onSelected: choose,
    itemBuilder: (context) => [
      for (final choice in sortChoices)
        PopupMenuItem<String>(
          value: choice,
          // PopupMenuItem takes no wrapper: the identifier goes in its
          // child, and the item's own MergeSemantics folds it into the
          // item's node.
          child: TestId(list.id(choice.toLowerCase()), child: Text(choice)),
        ),
    ],
    child: icon
        ? null
        : const Padding(padding: EdgeInsets.all(12), child: Text('Sort')),
  ),
);
// #endregion

// #region good-cupertino
/// Cupertino's `CupertinoMenuAnchor`, with a `CupertinoButton` whose focus
/// node is `childFocusNode`, as its documentation's sample has it, and
/// `CupertinoMenuItem`s. `autofocus` on the first item puts keyboard focus
/// on it when the menu opens. The anchor closes the menu on Escape and on a
/// choice, and puts focus back on Sort.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) =>
      _Photos(slug: 'good-cupertino', menu: _cupertino);
}

Widget _cupertino(
  BuildContext context,
  _PhotosState list,
  ValueChanged<String> choose,
) => CupertinoMenuAnchor(
  childFocusNode: list.sort,
  menuChildren: [
    for (final choice in sortChoices)
      TestId(
        list.id(choice.toLowerCase()),
        child: CupertinoMenuItem(
          autofocus: choice == sortChoices.first,
          onPressed: () => choose(choice),
          child: Text(choice),
        ),
      ),
  ],
  builder: (context, controller, child) => TestId(
    list.id('open'),
    child: CupertinoButton(
      focusNode: list.sort,
      onPressed: () =>
          controller.isOpen ? controller.close() : controller.open(),
      child: const Text('Sort'),
    ),
  ),
);
// #endregion

// #region bad-no-autofocus
class BadNoAutofocus extends StatelessWidget {
  const BadNoAutofocus({super.key});

  // Defect: no autofocus on the first item. Enter and Space open the menu
  // and leave keyboard focus on Sort. On Android and iOS Tab goes on to the
  // rest of the screen and never enters the menu, and the arrow keys go to
  // whatever is nearest: the menu here, as it is below Sort, but another
  // control where one is nearer (FL-778).
  @override
  Widget build(BuildContext context) => _Photos(
    slug: 'bad-no-autofocus',
    menu: (context, list, choose) =>
        _menuAnchor(context, list, choose, autofocus: false),
  );
}
// #endregion

// #region bad-popup-child
class BadPopupChild extends StatelessWidget {
  const BadPopupChild({super.key});

  // Defect: a PopupMenuButton with a child instead of an icon. It builds an
  // InkWell in a Tooltip, which on Android and iOS is not a button (FL-401):
  // a screen reader hears "Sort, Show menu", and no role.
  @override
  Widget build(BuildContext context) => _Photos(
    slug: 'bad-popup-child',
    menu: (context, list, choose) => _popup(context, list, choose, icon: false),
  );
}
// #endregion

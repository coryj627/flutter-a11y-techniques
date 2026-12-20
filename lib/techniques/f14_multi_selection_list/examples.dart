import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// Every example is a list of Flutter widgets that can each be chosen, used
// through their own documented parameters, in a list made with the list
// roles and named by its visible label (S08). What none of them gives is in
// docs/flutter-limitations.md and is not built here: no widget or role makes
// a list from which several items can be chosen, a listbox (FL-650); no
// parameter makes the list one keyboard stop, and on the web the arrow keys
// do not move between its items (FL-791). The probe that chose these widgets
// is in docs/evidence/probes/f14.

// #region shared
/// The items every example chooses from, in order. The first is chosen at
/// the start, so that both states are on the screen.
const toppings = ['Cheese', 'Olives', 'Peppers'];

/// The list's visible label. It says that several items can be chosen.
const toppingsLabel = 'Toppings, choose any';

/// What an example builds for one item: [name], whether it is [chosen], and
/// [toggle], which chooses it or takes the choice away.
typedef _ItemBuilder = Widget Function(
  String name,
  bool chosen,
  VoidCallback toggle,
);

/// An order form: its title, "Pizza order", a line that says what is chosen
/// ("Chosen: Cheese, Olives"), so that people and tests can see the choice
/// change, the list of toppings, and a button, Order, after it.
///
/// The list has the list roles (`SemanticsRole.list` and `listItem`) and is
/// named by its visible label, which is left out of the semantics so that
/// it is read once. Each item stays a node of its own inside its list item
/// (`explicitChildNodes`).
class _OrderForm extends StatefulWidget {
  const _OrderForm({required this.slug, required this.item});

  final String slug;
  final _ItemBuilder item;

  @override
  State<_OrderForm> createState() => _OrderFormState();
}

class _OrderFormState extends State<_OrderForm> {
  final Set<String> _chosen = {toppings.first};

  /// The test identifier of the part [part] of this example.
  String _id(String part) => 'f14-${widget.slug}-$part';

  @override
  Widget build(BuildContext context) {
    final chosen = [
      for (final t in toppings)
        if (_chosen.contains(t)) t,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Pizza order', style: Theme.of(context).textTheme.titleMedium),
        Semantics(
          key: ValueKey<String>(_id('status')),
          identifier: _id('status'),
          child: Text('Chosen: ${chosen.isEmpty ? 'none' : chosen.join(', ')}'),
        ),
        ExcludeSemantics(child: Text(toppingsLabel)),
        Semantics(
          key: ValueKey<String>(_id('list')),
          identifier: _id('list'),
          role: SemanticsRole.list,
          label: toppingsLabel,
          explicitChildNodes: true,
          child: Column(
            children: [
              for (final t in toppings)
                Semantics(
                  role: SemanticsRole.listItem,
                  explicitChildNodes: true,
                  child: TestId(
                    _id(t.toLowerCase()),
                    child: widget.item(
                      t,
                      _chosen.contains(t),
                      () => setState(
                        () => _chosen.contains(t)
                            ? _chosen.remove(t)
                            : _chosen.add(t),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        TestId(
          _id('next'),
          child: TextButton(onPressed: () {}, child: const Text('Order')),
        ),
      ],
    );
  }
}
// #endregion

// #region good-checkbox-list
/// Material's `CheckboxListTile` for each item, in the named list: each item
/// is a checkbox, checked or not, that Space, Enter or a tap changes, and
/// each is a keyboard stop of its own.
class GoodCheckboxList extends StatelessWidget {
  const GoodCheckboxList({super.key});

  @override
  Widget build(BuildContext context) => _OrderForm(
    slug: 'good-checkbox-list',
    item: (name, chosen, toggle) => CheckboxListTile(
      value: chosen,
      onChanged: (_) => toggle(),
      title: Text(name),
    ),
  );
}
// #endregion

// #region bad-selected-tiles
class BadSelectedTiles extends StatelessWidget {
  const BadSelectedTiles({super.key});

  // Defect: Material's `ListTile` with `selected`, the way the iOS source
  // builds a list of buttons with the selected trait, and the value "Not
  // selected" on each tile that is not chosen, as the same source says to
  // add. On Android and iOS a chosen item is "selected" and the others "Not
  // selected". On the web the engine writes `selected` as `aria-current`, so
  // a chosen item is a "current item", not a selected one (FL-201): a screen
  // reader user hears a state that means something else.
  //
  // A chosen tile's value is the empty string, not null: a value that goes
  // from text to null replaces the tile's semantics node, and TalkBack and
  // VoiceOver then leave the item for the app bar's Back (FL-651).
  @override
  Widget build(BuildContext context) => _OrderForm(
    slug: 'bad-selected-tiles',
    item: (name, chosen, toggle) => Semantics(
      value: chosen ? '' : 'Not selected',
      child: ListTile(
        selected: chosen,
        onTap: toggle,
        title: Text(name),
        trailing: chosen ? const Icon(Icons.check) : null,
      ),
    ),
  );
}
// #endregion

// #region bad-check-mark-only
class BadCheckMarkOnly extends StatelessWidget {
  const BadCheckMarkOnly({super.key});

  // Defect: Material's `ListTile` with a check mark beside the chosen items
  // and nothing else. The tile is a button that a tap or a key toggles, but
  // which items are chosen is shown only by the drawn mark: a screen reader
  // says nothing about it, on any platform.
  @override
  Widget build(BuildContext context) => _OrderForm(
    slug: 'bad-check-mark-only',
    item: (name, chosen, toggle) => ListTile(
      onTap: toggle,
      title: Text(name),
      trailing: chosen ? const Icon(Icons.check) : null,
    ),
  );
}
// #endregion

import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Every example is a Flutter widget for a text field with suggestions, used
// through its own documented parameters. What none of them gives is in
// docs/flutter-limitations.md and is not built here: no widget has the role
// of a combo box (FL-660), `Autocomplete` says nothing about whether its
// list is open (FL-661), and the suggestion the arrow keys reach is not
// conveyed (FL-662). The probe that chose these widgets is in
// docs/evidence/probes/f15.

// #region shared
/// The places every example suggests, in order.
const destinations = [
  'Lisbon',
  'London',
  'Lyon',
  'Madrid',
  'Paris',
  'Prague',
  'Rome',
  'Vienna',
];

/// The suggestions for [text], as `Autocomplete`'s own sample makes them:
/// none for no text, else every place that contains the text, case
/// ignored. "l" gives Lisbon, London and Lyon; "lo" London alone.
Iterable<String> suggestionsFor(String text) => text.isEmpty
    ? const Iterable<String>.empty()
    : destinations.where(
        (place) => place.toLowerCase().contains(text.toLowerCase()),
      );

/// What an example builds: its field, from the state of the form [form].
/// [choose] is what the field calls when a suggestion is chosen.
typedef _FieldBuilder = Widget Function(
  BuildContext context,
  _TripState form,
  ValueChanged<String> choose,
);

/// A trip form: its title, a line that says what is chosen ("Going to:
/// London"), so that people and tests can see a choice land, the field,
/// and a button, Search, after it.
class _Trip extends StatefulWidget {
  const _Trip({required this.slug, required this.field});

  final String slug;
  final _FieldBuilder field;

  @override
  State<_Trip> createState() => _TripState();
}

class _TripState extends State<_Trip> {
  String? goingTo;

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'f15-${widget.slug}-$part';

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Book a trip', style: Theme.of(context).textTheme.titleMedium),
        Semantics(
          key: ValueKey<String>(id('status')),
          identifier: id('status'),
          child: Text('Going to: ${goingTo ?? 'not chosen'}'),
        ),
        widget.field(context, this, (place) => setState(() => goingTo = place)),
        // Room for the list of suggestions, which opens below the field.
        const SizedBox(height: 220),
        TestId(
          id('next'),
          child: TextButton(onPressed: () {}, child: const Text('Search')),
        ),
      ],
    );
  }
}
// #endregion

// #region good-autocomplete
/// Material's `Autocomplete`, with its field built by `fieldViewBuilder`
/// so that the field has a label, "Destination". Typing opens the list of
/// suggestions below it; the field announces "Search results found" when
/// the list appears and "No results found" when it empties (heard on iOS;
/// on the web written to a live region that VoiceOver did not read, and
/// not sent on Android, FL-663). Down and Up move through the list, Enter chooses, Escape
/// closes it. `onEditingComplete`, given, keeps keyboard focus on the field
/// after Enter, where a `TextFormField`'s default gives focus up.
class GoodAutocomplete extends StatelessWidget {
  const GoodAutocomplete({super.key});

  @override
  Widget build(BuildContext context) => _Trip(
    slug: 'good-autocomplete',
    field: (context, form, choose) => TestId(
      form.id('field'),
      child: Autocomplete<String>(
        optionsBuilder: (value) => suggestionsFor(value.text),
        onSelected: choose,
        fieldViewBuilder: (context, controller, focusNode, onFieldSubmitted) =>
            TextFormField(
              controller: controller,
              focusNode: focusNode,
              decoration: const InputDecoration(labelText: 'Destination'),
              onEditingComplete: () {},
              onFieldSubmitted: (_) => onFieldSubmitted(),
            ),
      ),
    ),
  );
}
// #endregion

// #region good-dropdown-menu
/// The places as entries of a `DropdownMenu`, made once, so that a rebuild
/// of the form does not hand the menu a new list, which drops the entry
/// the arrow keys reached.
final _entries = [
  for (final place in destinations)
    DropdownMenuEntry<String>(value: place, label: place),
];

/// Material's `DropdownMenu` as an editable combo box, Material 3's
/// exposed drop-down menu: `requestFocusOnTap: true` lets the field take
/// focus and typing, `enableFilter: true` filters the list by the text,
/// and `showTrailingIcon: false` leaves out the arrow button, which has no
/// name. The field says whether its list is open (not on the web, FL-661);
/// Down and Up put the suggestion they reach in the field, Enter chooses,
/// Escape closes the list.
class GoodDropdownMenu extends StatelessWidget {
  const GoodDropdownMenu({super.key});

  @override
  Widget build(BuildContext context) => _Trip(
    slug: 'good-dropdown-menu',
    // A container with the test identifier, not `TestId`: on the web its
    // `MergeSemantics` round a `DropdownMenu` adds a keyboard stop on no
    // element before the field and a second stop on the field (measured in
    // the probe, docs/evidence/probes/f15, fixture p12).
    field: (context, form, choose) => Semantics(
      key: ValueKey<String>(form.id('field')),
      identifier: form.id('field'),
      container: true,
      explicitChildNodes: true,
      child: DropdownMenu<String>(
        label: const Text('Destination'),
        requestFocusOnTap: true,
        enableFilter: true,
        showTrailingIcon: false,
        onSelected: (place) {
          if (place != null) choose(place);
        },
        dropdownMenuEntries: _entries,
      ),
    ),
  );
}
// #endregion

// #region bad-no-label
/// `good-autocomplete` with one change: its field has no `labelText`, and
/// "Destination" is plain text above it, as in `Autocomplete`'s own
/// sample. The field has no name.
class BadNoLabel extends StatelessWidget {
  const BadNoLabel({super.key});

  @override
  Widget build(BuildContext context) => _Trip(
    slug: 'bad-no-label',
    field: (context, form, choose) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('Destination'),
        TestId(
          form.id('field'),
          child: Autocomplete<String>(
            optionsBuilder: (value) => suggestionsFor(value.text),
            onSelected: choose,
            fieldViewBuilder:
                (context, controller, focusNode, onFieldSubmitted) =>
                    TextFormField(
                      controller: controller,
                      focusNode: focusNode,
                      onEditingComplete: () {},
                      onFieldSubmitted: (_) => onFieldSubmitted(),
                    ),
          ),
        ),
      ],
    ),
  );
}
// #endregion

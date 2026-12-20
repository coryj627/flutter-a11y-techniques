import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

// #region shared
/// One example: a control under a visible label, and a line that says what
/// is chosen ("Chosen: Week", "Chosen: Italic, Underline", "Chosen: none"),
/// so that people and tests can see what a tap or a key chose.
///
/// With [grouped], the label and the control are one semantics container,
/// `Semantics(container: true)`, which the label's text names: the group's
/// name is its visible label. Without it the label is a text of its own
/// beside the control.
class _Example extends StatefulWidget {
  const _Example({
    required this.slug,
    required this.label,
    required this.options,
    required this.initial,
    required this.control,
    this.grouped = true,
  });

  final String slug;
  final String label;

  /// Every option, in order: its value and its name.
  final List<(String, String)> options;
  final Set<String> initial;
  final bool grouped;

  /// The control, from what is chosen now and how to change it.
  final Widget Function(
    BuildContext context,
    Set<String> chosen,
    ValueChanged<Set<String>> choose,
  )
  control;

  @override
  State<_Example> createState() => _ExampleState();
}

class _ExampleState extends State<_Example> {
  late Set<String> _chosen = {...widget.initial};

  String _id(String part) => 'f17-${widget.slug}-$part';

  @override
  Widget build(BuildContext context) {
    final names = [
      for (final (value, name) in widget.options)
        if (_chosen.contains(value)) name,
    ];
    final labelled = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text(widget.label, style: Theme.of(context).textTheme.titleSmall),
        widget.control(context, _chosen, (v) => setState(() => _chosen = v)),
      ],
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        if (widget.grouped)
          Semantics(
            key: ValueKey<String>(_id('group')),
            identifier: _id('group'),
            container: true,
            child: labelled,
          )
        else
          labelled,
        Semantics(
          key: ValueKey<String>(_id('chosen')),
          identifier: _id('chosen'),
          child: Text('Chosen: ${names.isEmpty ? 'none' : names.join(', ')}'),
        ),
      ],
    );
  }
}

/// The calendar's views. Year is not available yet: its segment is
/// disabled.
const _views = [
  ('day', 'Day'),
  ('week', 'Week'),
  ('month', 'Month'),
  ('year', 'Year'),
];
const _disabledView = 'year';

/// The text styles, each an icon.
const _styles = [
  ('bold', 'Bold', Icons.format_bold),
  ('italic', 'Italic', Icons.format_italic),
  ('underline', 'Underline', Icons.format_underline),
];

/// The test identifier of a `SegmentedButton`'s segment. It is put inside
/// the segment's label or icon: each segment is a `MergeSemantics`, so the
/// identifier joins the segment's own node and does not split its name
/// (measured; docs/evidence/probes/f17/flutter_test_identifier.txt).
Widget _segmentId(String slug, String value, Widget child) => Semantics(
  key: ValueKey<String>('f17-$slug-$value'),
  identifier: 'f17-$slug-$value',
  child: child,
);

/// A `SegmentedButton` of the text styles, several at once, none needed.
/// Each icon segment is named by its `tooltip`, unless [named] is false.
Widget _styleButton(
  String slug,
  Set<String> chosen,
  ValueChanged<Set<String>> choose, {
  bool named = true,
}) => SegmentedButton<String>(
  multiSelectionEnabled: true,
  emptySelectionAllowed: true,
  selected: chosen,
  onSelectionChanged: choose,
  segments: [
    for (final (value, name, icon) in _styles)
      ButtonSegment(
        value: value,
        tooltip: named ? name : null,
        icon: _segmentId(slug, value, Icon(icon)),
      ),
  ],
);

/// A `SegmentedButton` of the calendar's views, one at a time.
Widget _viewButton(
  String slug,
  Set<String> chosen,
  ValueChanged<Set<String>> choose,
) => SegmentedButton<String>(
  selected: chosen,
  onSelectionChanged: choose,
  segments: [
    for (final (value, name) in _views)
      ButtonSegment(
        value: value,
        enabled: value != _disabledView,
        label: _segmentId(slug, value, Text(name)),
      ),
  ],
);
// #endregion

// #region good-material
/// Material's `SegmentedButton`, one view at a time: Day, Week, Month, and
/// Year, which is disabled (`ButtonSegment.enabled: false`). The label,
/// "Calendar view", and the control are in a `Semantics(container: true)`,
/// which the label names. Each segment is a button that is selected or
/// not; on no platform is it a radio button (FL-680). Each segment is a
/// Tab stop of its own, and the arrow keys do not choose (FL-681).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) => _Example(
    slug: 'good-material',
    label: 'Calendar view',
    options: _views,
    initial: const {'week'},
    control: (context, chosen, choose) =>
        _viewButton('good-material', chosen, choose),
  );
}
// #endregion

// #region good-multi
/// Material's `SegmentedButton` with `multiSelectionEnabled` and
/// `emptySelectionAllowed`: Bold, Italic, and Underline, each an icon named
/// by its `ButtonSegment.tooltip`, any of them on at once. The label, "Text
/// style", names the group as in `good-material`. Each segment is a button
/// that is selected or not, which says nothing while it is off (FL-201).
class GoodMulti extends StatelessWidget {
  const GoodMulti({super.key});

  @override
  Widget build(BuildContext context) => _Example(
    slug: 'good-multi',
    label: 'Text style',
    options: [for (final (value, name, _) in _styles) (value, name)],
    initial: const {'italic'},
    control: (context, chosen, choose) =>
        _styleButton('good-multi', chosen, choose),
  );
}
// #endregion

// #region good-cupertino
/// Cupertino's `CupertinoSlidingSegmentedControl`, one view at a time, with
/// Year in `disabledChildren`. The label names the group as in
/// `good-material`. The control is one Tab stop, and the arrow keys choose,
/// as a radio group's do; its segments sit in a radio group of its own that
/// has no name (FL-046), and the disabled segment is not reported as
/// disabled (FL-682).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) => _Example(
    slug: 'good-cupertino',
    label: 'Calendar view',
    options: _views,
    initial: const {'week'},
    control: (context, chosen, choose) =>
        CupertinoSlidingSegmentedControl<String>(
          groupValue: chosen.single,
          disabledChildren: const {_disabledView},
          onValueChanged: (value) {
            if (value != null) choose({value});
          },
          children: {
            for (final (value, name) in _views)
              // The padding makes each segment at least 48 high: the
              // control's own height is 31 (measured).
              value: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 15,
                ),
                child: Text(name),
              ),
          },
        ),
  );
}
// #endregion

// #region bad-icons-unnamed
/// `good-multi` with no `tooltip` on its segments.
class BadIconsUnnamed extends StatelessWidget {
  const BadIconsUnnamed({super.key});

  // Defect: each segment is an icon with no name. A screen reader says
  // "button" and its state, and nothing says which style it is.
  @override
  Widget build(BuildContext context) => _Example(
    slug: 'bad-icons-unnamed',
    label: 'Text style',
    options: [for (final (value, name, _) in _styles) (value, name)],
    initial: const {'italic'},
    control: (context, chosen, choose) =>
        _styleButton('bad-icons-unnamed', chosen, choose, named: false),
  );
}
// #endregion

// #region bad-group-unnamed
/// `good-material` with the label beside the control, not in a container
/// with it.
class BadGroupUnnamed extends StatelessWidget {
  const BadGroupUnnamed({super.key});

  // Defect: the segments are in no group, and nothing names them: "Calendar
  // view" is a text of its own before them.
  @override
  Widget build(BuildContext context) => _Example(
    slug: 'bad-group-unnamed',
    label: 'Calendar view',
    options: _views,
    initial: const {'week'},
    grouped: false,
    control: (context, chosen, choose) =>
        _viewButton('bad-group-unnamed', chosen, choose),
  );
}
// #endregion

// #region bad-toggle-buttons
/// Material's older `ToggleButtons`, made to keep one view at a time by
/// the app: a press chooses that view alone.
class BadToggleButtons extends StatelessWidget {
  const BadToggleButtons({super.key});

  // Defect: each segment is a checkbox (a switch on iOS), the role of a
  // choice that can be one of several, for a choice of one.
  @override
  Widget build(BuildContext context) => _Example(
    slug: 'bad-toggle-buttons',
    label: 'Calendar view',
    options: _views.sublist(0, 3),
    initial: const {'week'},
    control: (context, chosen, choose) => ToggleButtons(
      isSelected: [
        for (final (value, _) in _views.sublist(0, 3)) chosen.contains(value),
      ],
      onPressed: (i) => choose({_views[i].$1}),
      children: [
        for (final (_, name) in _views.sublist(0, 3))
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text(name),
          ),
      ],
    ),
  );
}
// #endregion

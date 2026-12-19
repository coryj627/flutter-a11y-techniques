import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Every example is a Flutter widget for choosing one value, used through its
// own documented parameters; a name is given with Flutter's own semantics
// widgets where the widget has no label. What none of them gives is in
// docs/flutter-limitations.md and is not built here: no widget has the role
// of a select, and the chosen value is part of the name (FL-640); the open
// list does not say which item is chosen (FL-641); a `CupertinoPicker` takes
// no keyboard focus (FL-644). The probe that chose these widgets is in
// docs/evidence/probes/f13.

// #region shared
/// The values every example chooses from, in order. The first is chosen at
/// the start.
const paymentTypes = ['Card', 'Transfer', 'Voucher'];

/// What an example builds: its control, from the state of the form [form].
/// [choose] is what the control calls when a value is chosen.
typedef _ControlBuilder = Widget Function(
  BuildContext context,
  _CheckoutState form,
  ValueChanged<String> choose,
);

/// A checkout form: its title, a line that says what is chosen ("Paying by:
/// Card"), so that people and tests can see the value change, the control,
/// and a button, Pay, after it.
class _Checkout extends StatefulWidget {
  const _Checkout({required this.slug, required this.control});

  final String slug;
  final _ControlBuilder control;

  @override
  State<_Checkout> createState() => _CheckoutState();
}

class _CheckoutState extends State<_Checkout> {
  String paidBy = paymentTypes.first;

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'f13-${widget.slug}-$part';

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Checkout', style: Theme.of(context).textTheme.titleMedium),
        Semantics(
          key: ValueKey<String>(id('status')),
          identifier: id('status'),
          child: Text('Paying by: $paidBy'),
        ),
        widget.control(
          context,
          this,
          (value) => setState(() => paidBy = value),
        ),
        TestId(
          id('next'),
          child: TextButton(onPressed: () {}, child: const Text('Pay')),
        ),
      ],
    );
  }
}

/// A `CupertinoPicker` of the payment types, starting on [selected], named
/// by the visible text above it: `MergeSemantics` folds the text and the
/// picker into one node, so the picker's own node, which has the value and
/// the adjust actions, takes the text as its name. A picker has no label of
/// its own.
class _NamedPicker extends StatefulWidget {
  const _NamedPicker({required this.selected, required this.choose});

  final String selected;
  final ValueChanged<String> choose;

  @override
  State<_NamedPicker> createState() => _NamedPickerState();
}

class _NamedPickerState extends State<_NamedPicker> {
  late final FixedExtentScrollController _controller =
      FixedExtentScrollController(
        initialItem: paymentTypes.indexOf(widget.selected),
      );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Each row grows with the user's text size.
    final extent = MediaQuery.textScalerOf(context).scale(32);
    return MergeSemantics(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Payment type'),
          SizedBox(
            height: extent * 3.5,
            child: CupertinoPicker(
              itemExtent: extent,
              scrollController: _controller,
              onSelectedItemChanged: (index) =>
                  widget.choose(paymentTypes[index]),
              children: [
                for (final type in paymentTypes) Center(child: Text(type)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
// #endregion

// #region good-form-field
/// Material's `DropdownButtonFormField`, named by its decoration's
/// `labelText`. The button says it is collapsed or expanded; its menu opens
/// with keyboard focus on the chosen item, the arrow keys move, Enter and
/// Space choose, and Escape closes it with focus back on the button. Its
/// menu is a route, so Back closes it.
class GoodFormField extends StatelessWidget {
  const GoodFormField({super.key});

  @override
  Widget build(BuildContext context) => _Checkout(
    slug: 'good-form-field',
    control: (context, form, choose) => TestId(
      form.id('control'),
      child: DropdownButtonFormField<String>(
        initialValue: form.paidBy,
        decoration: const InputDecoration(labelText: 'Payment type'),
        items: [
          for (final type in paymentTypes)
            DropdownMenuItem(value: type, child: Text(type)),
        ],
        onChanged: (value) => choose(value!),
      ),
    ),
  );
}
// #endregion

// #region good-picker
/// Cupertino's `CupertinoPicker`, a wheel shown in the page, named by the
/// text above it. A screen reader reads it as one adjustable control whose
/// value is the item in the middle; swiping up or down moves it.
class GoodPicker extends StatelessWidget {
  const GoodPicker({super.key});

  @override
  Widget build(BuildContext context) => _Checkout(
    slug: 'good-picker',
    control: (context, form, choose) => TestId(
      form.id('control'),
      child: _NamedPicker(selected: form.paidBy, choose: choose),
    ),
  );
}
// #endregion

// #region good-popup-picker
/// The picker in a popup, as `CupertinoPicker`'s own sample builds it: a
/// `CupertinoButton` that shows the chosen value opens the wheel in
/// `showCupertinoModalPopup`. Unlike the sample's, the button shows the
/// label too, before the value, so that its name is "Payment type" with the
/// value after it, and the whole of it is the button; and the popup takes
/// the height of the picker, which grows with the text. The popup closes on
/// a tap outside it, on Back, and on Escape.
class GoodPopupPicker extends StatelessWidget {
  const GoodPopupPicker({super.key});

  @override
  Widget build(BuildContext context) => _Checkout(
    slug: 'good-popup-picker',
    control: (context, form, choose) => TestId(
      form.id('control'),
      child: CupertinoButton(
        onPressed: () => showCupertinoModalPopup<void>(
          context: context,
          builder: (context) => Container(
            padding: const EdgeInsets.only(top: 6),
            color: CupertinoColors.systemBackground.resolveFrom(context),
            // A popup has no Material under it: its label takes the
            // Cupertino text style the picker's items have.
            child: DefaultTextStyle(
              style: CupertinoTheme.of(context).textTheme.textStyle,
              child: SafeArea(
                top: false,
                child: _NamedPicker(selected: form.paidBy, choose: choose),
              ),
            ),
          ),
        ),
        child: Wrap(
          spacing: 8,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [const Text('Payment type'), Text(form.paidBy)],
        ),
      ),
    ),
  );
}
// #endregion

// #region bad-no-label
class BadNoLabel extends StatelessWidget {
  const BadNoLabel({super.key});

  // Defect: a `DropdownButton` as its own sample builds it, with the label
  // as plain text beside it. The button has no name: a screen reader says
  // only the chosen value, "Card", and nothing says what it is for.
  @override
  Widget build(BuildContext context) => _Checkout(
    slug: 'bad-no-label',
    control: (context, form, choose) => Row(
      spacing: 16,
      children: [
        const Text('Payment type'),
        TestId(
          form.id('control'),
          child: DropdownButton<String>(
            value: form.paidBy,
            items: [
              for (final type in paymentTypes)
                DropdownMenuItem(value: type, child: Text(type)),
            ],
            onChanged: (value) => choose(value!),
          ),
        ),
      ],
    ),
  );
}
// #endregion

// #region bad-select-only-menu
class BadSelectOnlyMenu extends StatelessWidget {
  const BadSelectOnlyMenu({super.key});

  // Defect: Material 3's `DropdownMenu` made a select with `selectOnly`, as
  // its documentation says to. On the web its node is a button with no name
  // and no value: the label and the chosen value are on a text field that
  // the web leaves out (FL-642), so a screen reader hears an unnamed button.
  // `requestFocusOnTap` and no trailing icon make the field the keyboard
  // stop off the web, a node whose value is the highlighted entry, so FL-643
  // is not part of it. A documented exception to one defect: Back leaves
  // the screen with the list open (FL-481), which comes with the widget and
  // no parameter removes.
  @override
  Widget build(BuildContext context) => _Checkout(
    slug: 'bad-select-only-menu',
    // A container with the test identifier, not `TestId`: its
    // `MergeSemantics` would fold the open menu, which is a descendant of
    // the field in the semantics tree, into the field's node.
    control: (context, form, choose) => Semantics(
      key: ValueKey<String>(form.id('control')),
      identifier: form.id('control'),
      container: true,
      explicitChildNodes: true,
      child: DropdownMenu<String>(
        label: const Text('Payment type'),
        initialSelection: form.paidBy,
        selectOnly: true,
        requestFocusOnTap: true,
        showTrailingIcon: false,
        onSelected: (value) => choose(value!),
        dropdownMenuEntries: [
          for (final type in paymentTypes)
            DropdownMenuEntry(value: type, label: type),
        ],
      ),
    ),
  );
}
// #endregion

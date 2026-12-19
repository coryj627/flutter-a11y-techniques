import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// Lays out one example and reports how many changes were typed into its
/// fields, so people and tests can confirm that typing reached them. A
/// value the example fills in itself is not counted: only what the user
/// types is.
class _Demo extends StatefulWidget {
  const _Demo({required this.slug, required this.builder});

  final String slug;
  final List<Widget> Function(BuildContext context, VoidCallback changed)
  builder;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  int _count = 0;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 16,
      children: [
        ...widget.builder(context, () => setState(() => _count++)),
        Semantics(
          key: ValueKey<String>('f05-${widget.slug}-count'),
          identifier: 'f05-${widget.slug}-count',
          liveRegion: true,
          child: Text('Changes: $_count'),
        ),
      ],
    );
  }
}

/// A Material text field with a visible label that stays visible. What it
/// holds is in [controller], or starts as [initialValue].
Widget _field({
  required String id,
  required String label,
  VoidCallback? changed,
  TextEditingController? controller,
  String? initialValue,
  Iterable<String>? autofillHints,
  TextInputType? keyboardType,
  TextCapitalization capitalization = TextCapitalization.none,
  TextInputAction action = TextInputAction.next,
}) {
  return TestId(
    id,
    child: TextFormField(
      controller: controller,
      initialValue: initialValue,
      autofillHints: autofillHints,
      keyboardType: keyboardType,
      textCapitalization: capitalization,
      textInputAction: action,
      onChanged: changed == null ? null : (_) => changed(),
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
      ),
    ),
  );
}

/// The two parts of an address, with the purpose of each for autofill
/// (F04): a street address and a postal code.
List<Widget> _address({
  required String slug,
  required String which,
  required String prefix,
  required TextEditingController street,
  required TextEditingController postal,
  required VoidCallback changed,
}) {
  return [
    _field(
      id: 'f05-$slug-$which-street',
      label: '$prefix street address',
      controller: street,
      autofillHints: const [AutofillHints.fullStreetAddress],
      keyboardType: TextInputType.streetAddress,
      capitalization: TextCapitalization.words,
      changed: changed,
    ),
    _field(
      id: 'f05-$slug-$which-postal',
      label: '$prefix postal code',
      controller: postal,
      autofillHints: const [AutofillHints.postalCode],
      capitalization: TextCapitalization.characters,
      changed: changed,
    ),
  ];
}

/// The first step of a two-step return: the order number, and Next. Next
/// opens the second step as a new screen, a route pushed on the app's
/// Navigator. With [carryOver] the second step starts with the order number
/// entered here; without it, it starts empty.
class _OrderSteps extends StatefulWidget {
  const _OrderSteps({required this.slug, required this.carryOver});

  final String slug;
  final bool carryOver;

  @override
  State<_OrderSteps> createState() => _OrderStepsState();
}

class _OrderStepsState extends State<_OrderSteps> {
  final _order = TextEditingController();

  @override
  void dispose() {
    _order.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final slug = widget.slug;
    return _Demo(
      slug: slug,
      builder: (context, changed) => [
        _field(
          id: 'f05-$slug-order',
          label: 'Order number',
          controller: _order,
          capitalization: TextCapitalization.characters,
          action: TextInputAction.done,
          changed: changed,
        ),
        TestId(
          'f05-$slug-next',
          child: FilledButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => _ConfirmStep(
                  slug: slug,
                  order: widget.carryOver ? _order.text : null,
                ),
              ),
            ),
            child: const Text('Next'),
          ),
        ),
      ],
    );
  }
}

/// The second step, a screen of its own: the order number again, to
/// confirm or correct, the reason for the return, which is new, and Send
/// request. The order number field starts with [order] (`initialValue`),
/// or empty when it is null.
class _ConfirmStep extends StatefulWidget {
  const _ConfirmStep({required this.slug, required this.order});

  final String slug;
  final String? order;

  static const title = 'Step 2 of 2: Confirm your return';

  @override
  State<_ConfirmStep> createState() => _ConfirmStepState();
}

class _ConfirmStepState extends State<_ConfirmStep> {
  int _sent = 0;

  @override
  Widget build(BuildContext context) {
    final slug = widget.slug;
    // As every screen of the app: the title names the screen for the
    // browser (`Title`) and is its level 1 heading (S06).
    return Title(
      title: _ConfirmStep.title,
      color: Theme.of(context).colorScheme.primary,
      child: Scaffold(
        appBar: AppBar(
          title: Semantics(
            headingLevel: 1,
            child: const Text(_ConfirmStep.title),
          ),
        ),
        body: SafeArea(
          // As the app's screens: the group keeps the app bar's Back out
          // of the body's focus order once the body has scrolled
          // (docs/flutter-limitations.md, FL-422).
          child: FocusTraversalGroup(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 16,
                children: [
                  _field(
                    id: 'f05-$slug-confirm-order',
                    label: 'Order number',
                    initialValue: widget.order,
                    capitalization: TextCapitalization.characters,
                  ),
                  _field(
                    id: 'f05-$slug-reason',
                    label: 'Reason for return',
                    capitalization: TextCapitalization.sentences,
                    action: TextInputAction.done,
                  ),
                  TestId(
                    'f05-$slug-send',
                    child: FilledButton(
                      onPressed: () => setState(() => _sent++),
                      child: const Text('Send request'),
                    ),
                  ),
                  // Not a live region: one would be announced as the step
                  // opens, in place of where focus went (first web
                  // VoiceOver recording, Chromium).
                  Semantics(
                    identifier: 'f05-$slug-sent',
                    child: Text('Requests sent: $_sent'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
// #endregion

// #region good-same-as-shipping
/// Checkout with a shipping and a billing address. Ticking "Billing
/// address same as shipping address" copies the shipping address into the
/// billing fields, as the controllers' text, so the user does not type it
/// twice. The copied address is the billing fields' own value: it is shown
/// in them, read with each field's name, and can still be edited. Ticking
/// copies it once; unticking leaves the fields as they are.
class GoodSameAsShipping extends StatefulWidget {
  const GoodSameAsShipping({super.key});

  @override
  State<GoodSameAsShipping> createState() => _GoodSameAsShippingState();
}

class _GoodSameAsShippingState extends State<GoodSameAsShipping> {
  static const slug = 'good-same-as-shipping';
  final _shipStreet = TextEditingController();
  final _shipPostal = TextEditingController();
  final _billStreet = TextEditingController();
  final _billPostal = TextEditingController();
  bool _same = false;

  @override
  void dispose() {
    for (final c in [_shipStreet, _shipPostal, _billStreet, _billPostal]) {
      c.dispose();
    }
    super.dispose();
  }

  void _setSame(bool same) {
    setState(() => _same = same);
    if (same) {
      _billStreet.text = _shipStreet.text;
      _billPostal.text = _shipPostal.text;
    }
  }

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: slug,
      builder: (context, changed) => [
        ..._address(
          slug: slug,
          which: 'ship',
          prefix: 'Shipping',
          street: _shipStreet,
          postal: _shipPostal,
          changed: changed,
        ),
        TestId(
          'f05-$slug-same',
          child: CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            value: _same,
            onChanged: (value) => _setSame(value!),
            title: const Text('Billing address same as shipping address'),
          ),
        ),
        ..._address(
          slug: slug,
          which: 'bill',
          prefix: 'Billing',
          street: _billStreet,
          postal: _billPostal,
          changed: changed,
        ),
      ],
    );
  }
}
// #endregion

// #region good-steps
/// A return in two steps. The second step asks for the order number again,
/// to confirm it, and starts with the number entered in the first step
/// (`TextFormField.initialValue`): the user can check it and go on, or
/// correct it, without typing it again.
class GoodSteps extends StatelessWidget {
  const GoodSteps({super.key});

  @override
  Widget build(BuildContext context) =>
      const _OrderSteps(slug: 'good-steps', carryOver: true);
}
// #endregion

// #region good-cupertino
/// The shipping and billing addresses with Cupertino controls. A
/// `CupertinoTextField` has no label of its own (FL-016), so each is given
/// the visible text above it as its name, and that text is left out of the
/// semantics so it is not read twice. "Billing address same as shipping
/// address" is a `CupertinoSwitch` at the end of a `CupertinoListTile`, as
/// the `CupertinoSwitch` documentation shows it; switching it on copies the
/// shipping address into the billing fields.
class GoodCupertino extends StatefulWidget {
  const GoodCupertino({super.key});

  @override
  State<GoodCupertino> createState() => _GoodCupertinoState();
}

class _GoodCupertinoState extends State<GoodCupertino> {
  static const slug = 'good-cupertino';
  final _shipStreet = TextEditingController();
  final _shipPostal = TextEditingController();
  final _billStreet = TextEditingController();
  final _billPostal = TextEditingController();
  bool _same = false;

  @override
  void dispose() {
    for (final c in [_shipStreet, _shipPostal, _billStreet, _billPostal]) {
      c.dispose();
    }
    super.dispose();
  }

  void _toggle() {
    setState(() => _same = !_same);
    if (_same) {
      _billStreet.text = _shipStreet.text;
      _billPostal.text = _shipPostal.text;
    }
  }

  Widget _row({
    required String id,
    required String label,
    required TextEditingController controller,
    required String hint,
    required VoidCallback changed,
  }) {
    // The visible label sits above the field, not beside it as a row's
    // prefix, so that a long label fits at 200% text on a narrow phone.
    return CupertinoFormRow(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ExcludeSemantics(child: Text(label)),
          TestId(
            id,
            child: Semantics(
              label: label,
              child: CupertinoTextField.borderless(
                controller: controller,
                autofillHints: [hint],
                textInputAction: TextInputAction.next,
                onChanged: (_) => changed(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _section(String which, String prefix, VoidCallback changed) {
    final street = which == 'ship' ? _shipStreet : _billStreet;
    final postal = which == 'ship' ? _shipPostal : _billPostal;
    return [
      CupertinoFormSection.insetGrouped(
        margin: EdgeInsets.zero,
        children: [
          _row(
            id: 'f05-$slug-$which-street',
            label: '$prefix street address',
            controller: street,
            hint: AutofillHints.fullStreetAddress,
            changed: changed,
          ),
          _row(
            id: 'f05-$slug-$which-postal',
            label: '$prefix postal code',
            controller: postal,
            hint: AutofillHints.postalCode,
            changed: changed,
          ),
        ],
      ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: slug,
      builder: (context, changed) => [
        ..._section('ship', 'Shipping', changed),
        TestId(
          'f05-$slug-same',
          child: MergeSemantics(
            // A list tile is 44 high; the row is kept at 48, the size of a
            // touch target on Android.
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: CupertinoListTile(
                padding: EdgeInsets.zero,
                title: const Text(
                  'Billing address same as shipping address',
                  maxLines: 3,
                ),
                trailing: CupertinoSwitch(
                  value: _same,
                  onChanged: (_) => _toggle(),
                ),
                onTap: _toggle,
              ),
            ),
          ),
        ),
        ..._section('bill', 'Billing', changed),
      ],
    );
  }
}
// #endregion

// #region bad-asks-again
/// The same return in two steps, with one difference: the second step's
/// order number starts empty. The number entered in the first step is not
/// carried over, and nothing on the second step offers it to pick, so the
/// user has to remember it and type it again.
class BadAsksAgain extends StatelessWidget {
  const BadAsksAgain({super.key});

  @override
  Widget build(BuildContext context) =>
      const _OrderSteps(slug: 'bad-asks-again', carryOver: false);
}
// #endregion

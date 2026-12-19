import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../catalog/test_id.dart';

// Flutter has no stepper or spin button widget (FL-630): Material's
// `Stepper` is a multi-step wizard, Cupertino has no counterpart of iOS's
// `Stepper`, and `SemanticsRole.spinButton` is not implemented. Every
// example here is the nearest thing the SDK's own widgets give, used through
// their documented parameters: a number field between two step buttons, or
// a value between two step buttons. None of them is a spin button. None is
// one control with a range (FL-631), and none takes the arrow, Home, or End
// keys. What each leaves unmet is in docs/specs/F12-stepper-spinbutton.md.
// The probe that chose these widgets is in docs/evidence/probes/f12.

// #region shared
/// The lowest and highest value of every example, and where each starts:
/// one step below the top, so one press of Increase reaches the limit.
const stepMin = 1;
const stepMax = 5;
const stepStart = 4;

/// A value from [stepMin] to [stepMax] with two step buttons, each
/// disabled (`onPressed: null`) at its limit. [builder] lays it out.
class _Stepped extends StatefulWidget {
  const _Stepped({required this.builder, this.field = false});

  final Widget Function(BuildContext context, _SteppedState s) builder;

  /// Whether the example has a number field that shows and sets the value.
  final bool field;

  @override
  State<_Stepped> createState() => _SteppedState();
}

class _SteppedState extends State<_Stepped> {
  int? value = stepStart;
  late final TextEditingController text = TextEditingController(
    text: '$stepStart',
  );

  @override
  void dispose() {
    text.dispose();
    super.dispose();
  }

  /// What a step button does, or null to disable it: at its limit, or
  /// beyond it, where a value was typed out of range (49, 0). The step back
  /// from beyond a limit goes to that limit. So a button never moves the
  /// value against its name.
  VoidCallback? step(int by) {
    final current = value;
    if (current == null) return null;
    if (by > 0 ? current >= stepMax : current <= stepMin) return null;
    final next = (current + by).clamp(stepMin, stepMax);
    return () {
      setState(() => value = next);
      if (widget.field) text.text = '$next';
    };
  }

  /// What the field does with what is typed: the digits it keeps set the
  /// value. Nothing here keeps it in range; nothing in Flutter would tell a
  /// screen reader it was out of range (FL-631).
  void typed(String s) => setState(() => value = int.tryParse(s));

  @override
  Widget build(BuildContext context) => widget.builder(context, this);
}
// #endregion

// #region good-material
/// Material: a `TextField` for numbers, with Flutter's own digits-only
/// formatter and its label, between two `IconButton`s named by their
/// `tooltip`. A button is disabled at its limit. Three stops, not one spin
/// button: a keyboard user's Enter on the button that reaches a limit hands
/// focus to the control focused before it (FL-633).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) => _material('good-material');
}

Widget _material(String slug, {bool named = true}) => _Stepped(
  field: true,
  builder: (context, s) => Row(
    children: [
      TestId(
        'f12-$slug-down',
        child: IconButton(
          tooltip: named ? 'Decrease quantity' : null,
          onPressed: s.step(-1),
          icon: const Icon(Icons.remove),
        ),
      ),
      Expanded(
        child: TestId(
          'f12-$slug-field',
          child: TextField(
            controller: s.text,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            onChanged: s.typed,
            decoration: const InputDecoration(
              labelText: 'Quantity',
              border: OutlineInputBorder(),
            ),
          ),
        ),
      ),
      TestId(
        'f12-$slug-up',
        child: IconButton(
          tooltip: named ? 'Increase quantity' : null,
          onPressed: s.step(1),
          icon: const Icon(Icons.add),
        ),
      ),
    ],
  ),
);
// #endregion

// #region good-cupertino
/// Cupertino: a `CupertinoTextField` for numbers between two
/// `CupertinoButton`s whose icons have a `semanticLabel`. The field has no
/// label of its own (FL-016), so, as in F01, it is given the visible text as
/// its name and that text is left out of the semantics. A disabled
/// `CupertinoButton` reports no disabled state (FL-001), and on the web
/// Enter does not press it (FL-002).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) => _Stepped(
    field: true,
    builder: (context, s) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 4,
      children: [
        const ExcludeSemantics(child: Text('Quantity')),
        Row(
          children: [
            TestId(
              'f12-good-cupertino-down',
              child: CupertinoButton(
                onPressed: s.step(-1),
                child: const Icon(
                  CupertinoIcons.minus,
                  semanticLabel: 'Decrease quantity',
                ),
              ),
            ),
            Expanded(
              child: TestId(
                'f12-good-cupertino-field',
                child: Semantics(
                  label: 'Quantity',
                  child: CupertinoTextField(
                    controller: s.text,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    onChanged: s.typed,
                  ),
                ),
              ),
            ),
            TestId(
              'f12-good-cupertino-up',
              child: CupertinoButton(
                onPressed: s.step(1),
                child: const Icon(
                  CupertinoIcons.plus,
                  semanticLabel: 'Increase quantity',
                ),
              ),
            ),
          ],
        ),
      ],
    ),
  );
}
// #endregion

// #region good-live-value
/// A value between two `IconButton`s, the way an iOS stepper looks, with no
/// field. The value's text is a live region, so each change is announced
/// with the screen reader left on the button. There is nothing to type, and
/// the same focus hand-off at a limit as `good-material` (FL-633).
class GoodLiveValue extends StatelessWidget {
  const GoodLiveValue({super.key});

  @override
  Widget build(BuildContext context) => _tickets('good-live-value');
}

Widget _tickets(String slug, {bool live = true}) => _Stepped(
  builder: (context, s) => Wrap(
    crossAxisAlignment: WrapCrossAlignment.center,
    spacing: 8,
    children: [
      TestId(
        'f12-$slug-down',
        child: IconButton(
          tooltip: 'Decrease tickets',
          onPressed: s.step(-1),
          icon: const Icon(Icons.remove),
        ),
      ),
      Semantics(
        identifier: 'f12-$slug-value',
        liveRegion: live ? true : null,
        child: Text('Tickets: ${s.value}'),
      ),
      TestId(
        'f12-$slug-up',
        child: IconButton(
          tooltip: 'Increase tickets',
          onPressed: s.step(1),
          icon: const Icon(Icons.add),
        ),
      ),
    ],
  ),
);
// #endregion

// #region bad-unnamed-buttons
class BadUnnamedButtons extends StatelessWidget {
  const BadUnnamedButtons({super.key});

  // Defect: the step buttons have an icon and no tooltip. A screen reader
  // says "Button" for each, and nothing says which way it steps.
  @override
  Widget build(BuildContext context) =>
      _material('bad-unnamed-buttons', named: false);
}
// #endregion

// #region bad-silent-value
class BadSilentValue extends StatelessWidget {
  const BadSilentValue({super.key});

  // Defect: the value's text is not a live region. A step changes it on the
  // screen and a screen reader, left on the button, says nothing.
  @override
  Widget build(BuildContext context) =>
      _tickets('bad-silent-value', live: false);
}
// #endregion

import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../catalog/test_id.dart';

// #region shared
/// Lays out one example and reports how many times its fields changed, so
/// people and tests can confirm that typing reached them.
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
          key: ValueKey<String>('f04-${widget.slug}-count'),
          identifier: 'f04-${widget.slug}-count',
          liveRegion: true,
          child: Text('Changes: $_count'),
        ),
      ],
    );
  }
}

/// A Material text field with a visible label that stays visible.
Widget _field({
  required String id,
  required String label,
  required VoidCallback changed,
  Iterable<String>? autofillHints = const <String>[],
  TextInputType? keyboardType,
  TextInputAction? action,
  TextCapitalization capitalization = TextCapitalization.none,
  bool obscureText = false,
  bool autocorrect = true,
}) {
  return TestId(
    id,
    child: TextField(
      autofillHints: autofillHints,
      keyboardType: keyboardType,
      textInputAction: action,
      textCapitalization: capitalization,
      obscureText: obscureText,
      autocorrect: autocorrect,
      onChanged: (_) => changed(),
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
      ),
    ),
  );
}
// #endregion

// #region good-address
/// A delivery address. Each field names what it collects about the user
/// with an autofill hint, and `AutofillGroup` tells the platform the fields
/// belong together, so it can offer to fill in the whole address at once.
///
/// `AutofillHints.addressCity` and `addressState` have no web value, and an
/// untranslated hint is passed on as it is, which is no `autocomplete`
/// token. As the `autofillHints` documentation advises for such a hint, the
/// web is given the HTML token itself.
class GoodAddress extends StatelessWidget {
  const GoodAddress({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-address',
      builder: (context, changed) => [
        AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 16,
            children: [
              _field(
                id: 'f04-good-address-name',
                label: 'Full name',
                autofillHints: const [AutofillHints.name],
                keyboardType: TextInputType.name,
                capitalization: TextCapitalization.words,
                action: TextInputAction.next,
                changed: changed,
              ),
              _field(
                id: 'f04-good-address-street',
                label: 'Street address',
                autofillHints: const [AutofillHints.fullStreetAddress],
                keyboardType: TextInputType.streetAddress,
                capitalization: TextCapitalization.words,
                action: TextInputAction.next,
                changed: changed,
              ),
              _field(
                id: 'f04-good-address-city',
                label: 'City',
                autofillHints: [
                  kIsWeb ? 'address-level2' : AutofillHints.addressCity,
                ],
                capitalization: TextCapitalization.words,
                action: TextInputAction.next,
                changed: changed,
              ),
              _field(
                id: 'f04-good-address-region',
                label: 'State or region',
                autofillHints: [
                  kIsWeb ? 'address-level1' : AutofillHints.addressState,
                ],
                capitalization: TextCapitalization.words,
                action: TextInputAction.next,
                changed: changed,
              ),
              _field(
                id: 'f04-good-address-postal',
                label: 'Postal code',
                autofillHints: const [AutofillHints.postalCode],
                capitalization: TextCapitalization.characters,
                autocorrect: false,
                action: TextInputAction.done,
                changed: changed,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-new-account
/// Creating an account. The email and the new password name their purposes
/// and are one autofill group, so a password manager can offer a strong
/// password and save the two together. Creating the account calls
/// `TextInput.finishAutofillContext()`, which tells the platform the form
/// is done, so it can offer to save what was entered.
class GoodNewAccount extends StatefulWidget {
  const GoodNewAccount({super.key});

  @override
  State<GoodNewAccount> createState() => _GoodNewAccountState();
}

class _GoodNewAccountState extends State<GoodNewAccount> {
  int _created = 0;

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-new-account',
      builder: (context, changed) => [
        AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 16,
            children: [
              _field(
                id: 'f04-good-new-account-email',
                label: 'Email',
                autofillHints: const [AutofillHints.email],
                keyboardType: TextInputType.emailAddress,
                autocorrect: false,
                action: TextInputAction.next,
                changed: changed,
              ),
              _field(
                id: 'f04-good-new-account-password',
                label: 'New password',
                autofillHints: const [AutofillHints.newPassword],
                obscureText: true,
                action: TextInputAction.done,
                changed: changed,
              ),
            ],
          ),
        ),
        TestId(
          'f04-good-new-account-create',
          child: FilledButton(
            onPressed: () {
              TextInput.finishAutofillContext();
              setState(() => _created++);
            },
            child: const Text('Create account'),
          ),
        ),
        Semantics(
          identifier: 'f04-good-new-account-created',
          liveRegion: true,
          child: Text('Accounts created: $_created'),
        ),
      ],
    );
  }
}
// #endregion

// #region good-one-time-code
/// A code sent to the user to confirm a sign-in. The hint lets the platform
/// offer the code from the message it arrived in. A one-time code is not
/// one of WCAG's input purposes, so 1.3.5 does not require it; it is shown
/// because the platforms define it.
class GoodOneTimeCode extends StatelessWidget {
  const GoodOneTimeCode({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'good-one-time-code',
      builder: (context, changed) => [
        _field(
          id: 'f04-good-one-time-code-code',
          label: 'Verification code',
          autofillHints: const [AutofillHints.oneTimeCode],
          keyboardType: TextInputType.number,
          action: TextInputAction.done,
          changed: changed,
        ),
      ],
    );
  }
}
// #endregion

// #region good-cupertino
/// Cupertino fields take the same autofill hints and group. A
/// `CupertinoTextField` has no label of its own (FL-016), so it is given the
/// visible text above it as its name, and that text is left out of the
/// semantics so it is not read twice.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    Widget row({
      required String label,
      required String id,
      required String hint,
      required TextInputAction action,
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
                  autofillHints: [hint],
                  keyboardType: TextInputType.name,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: action,
                  onChanged: (_) => changed(),
                ),
              ),
            ),
          ],
        ),
      );
    }

    return _Demo(
      slug: 'good-cupertino',
      builder: (context, changed) => [
        AutofillGroup(
          child: CupertinoFormSection.insetGrouped(
            margin: EdgeInsets.zero,
            children: [
              row(
                label: 'Given name',
                id: 'f04-good-cupertino-given',
                hint: AutofillHints.givenName,
                action: TextInputAction.next,
                changed: changed,
              ),
              row(
                label: 'Family name',
                id: 'f04-good-cupertino-family',
                hint: AutofillHints.familyName,
                action: TextInputAction.done,
                changed: changed,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-autofill-off
class BadAutofillOff extends StatelessWidget {
  const BadAutofillOff({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-autofill-off',
      builder: (context, changed) => [
        _field(
          id: 'f04-bad-autofill-off-postal',
          label: 'Postal code',
          // Defect: autofill is turned off for a field that collects the
          // user's postal code. Nothing tells the platform what it holds,
          // and it cannot offer to fill it in.
          autofillHints: null,
          capitalization: TextCapitalization.characters,
          autocorrect: false,
          action: TextInputAction.done,
          changed: changed,
        ),
      ],
    );
  }
}
// #endregion

// #region bad-wrong-hint
class BadWrongHint extends StatelessWidget {
  const BadWrongHint({super.key});

  @override
  Widget build(BuildContext context) {
    return _Demo(
      slug: 'bad-wrong-hint',
      builder: (context, changed) => [
        _field(
          id: 'f04-bad-wrong-hint-family',
          label: 'Family name',
          // Defect: the hint says the field holds the user's full name, not
          // their family name, so the platform offers the whole name here.
          autofillHints: const [AutofillHints.name],
          keyboardType: TextInputType.name,
          capitalization: TextCapitalization.words,
          action: TextInputAction.done,
          changed: changed,
        ),
      ],
    );
  }
}
// #endregion

// #region bad-no-group
class BadNoGroup extends StatelessWidget {
  const BadNoGroup({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: no AutofillGroup. Each field still names its purpose, but the
    // platform is told about one field at a time, so it cannot offer to
    // fill or save the email and the new password together.
    return _Demo(
      slug: 'bad-no-group',
      builder: (context, changed) => [
        _field(
          id: 'f04-bad-no-group-email',
          label: 'Email',
          autofillHints: const [AutofillHints.email],
          keyboardType: TextInputType.emailAddress,
          autocorrect: false,
          action: TextInputAction.next,
          changed: changed,
        ),
        _field(
          id: 'f04-bad-no-group-password',
          label: 'New password',
          autofillHints: const [AutofillHints.newPassword],
          obscureText: true,
          action: TextInputAction.done,
          changed: changed,
        ),
      ],
    );
  }
}
// #endregion

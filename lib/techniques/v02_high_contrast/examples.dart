import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// When the user asks the system for more contrast (Increase Contrast on
// iOS, the contrast level on Android 14 and later, forced colours on the
// web), Flutter sets `MediaQueryData.highContrast`. An app answers with
// colours that have more contrast. Material's widgets take their colours
// from the theme, so the answer is a theme: `MaterialApp.highContrastTheme`
// and `highContrastDarkTheme` for a whole app, whose colour scheme
// `ColorScheme.fromSeed(contrastLevel: 1.0)` makes. Cupertino's colours are
// `CupertinoDynamicColor`s, which resolve to their high-contrast variant by
// themselves when the flag is on, wherever they are resolved against a
// context. The catalog's `MaterialApp` (lib/app/app.dart) is shared and has
// no high-contrast theme, so the Material examples choose their theme
// round themselves, from `MediaQuery.highContrastOf`, as `MaterialApp`
// does (docs/specs/V02-high-contrast.md, section 5). Every colour the
// examples show was measured from rendered pixels.

// #region shared
/// The seed of the catalog app's colour scheme (lib/app/app.dart).
const seed = Colors.indigo;

/// [theme] with no ink splash. The splash, drawn over a control's pressed
/// highlight while a mouse button is held, takes its text under 4.5:1 on
/// the web (V01's FL-515); without it the press still shows.
ThemeData withoutSplash(ThemeData theme) =>
    theme.copyWith(splashFactory: NoSplash.splashFactory);

/// The theme for a request for more contrast: the app's seed with
/// `contrastLevel: 1.0`, "high" in the Material guideline's terms.
ThemeData highContrastTheme(Brightness brightness) => withoutSplash(
  ThemeData(
    colorScheme: ColorScheme.fromSeed(
      seedColor: seed,
      brightness: brightness,
      contrastLevel: 1.0,
    ),
  ),
);

/// A short contact form: a line of text, an email field with its label
/// floating so that its hint shows at rest, and a button. Its colours are
/// the theme's round it. [prefix] is the start of its test identifiers;
/// with [error] the field shows an error.
class ContactForm extends StatelessWidget {
  const ContactForm({super.key, required this.prefix, this.error});

  final String prefix;
  final String? error;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('We reply within two days.'),
        const SizedBox(height: 16),
        TestId(
          '$prefix-email',
          child: TextField(
            decoration: InputDecoration(
              labelText: 'Email',
              hintText: 'Required',
              hintMaxLines: 2,
              floatingLabelBehavior: FloatingLabelBehavior.always,
              errorText: error,
              errorMaxLines: 3,
              border: const OutlineInputBorder(),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Align(
          alignment: Alignment.centerLeft,
          child: TestId(
            '$prefix-send',
            child: OutlinedButton(onPressed: () {}, child: const Text('Send')),
          ),
        ),
      ],
    );
  }
}

/// A Cupertino field with a visible label above it, which also names it (a
/// Cupertino field has no label of its own, FL-016). Its placeholder and
/// its edge are drawn in [grey].
class CupertinoEmailField extends StatelessWidget {
  const CupertinoEmailField({super.key, required this.id, required this.grey});

  final String id;
  final CupertinoDynamicColor grey;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const ExcludeSemantics(child: Text('Email')),
        const SizedBox(height: 4),
        TestId(
          id,
          child: Semantics(
            label: 'Email',
            child: CupertinoTextField(
              placeholder: 'Required',
              placeholderStyle: TextStyle(color: grey),
              decoration: BoxDecoration(
                color: CupertinoColors.systemBackground,
                border: Border.fromBorderSide(BorderSide(color: grey)),
                borderRadius: const BorderRadius.all(Radius.circular(5)),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// The form in the theme for more contrast when the platform asks for it,
/// and in the app's own theme otherwise. `MediaQuery.highContrastOf`
/// rebuilds the example when the request changes. With it on, every text
/// is 7:1 or more and every edge 3:1 or more, light and dark.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Theme(
      data: MediaQuery.highContrastOf(context)
          ? highContrastTheme(theme.brightness)
          : withoutSplash(theme),
      child: const ContactForm(prefix: 'v02-good-material'),
    );
  }
}
// #endregion

// #region good-cupertino
/// The field's grey as one `CupertinoDynamicColor` with a high-contrast
/// variant for each brightness: `systemGrey`'s high-contrast colours as
/// its normal ones, #6C6C70 and #AEAEB2, and the labels' own greys,
/// #3C3C43 and #EBEBF5, opaque, for more contrast. Cupertino resolves it
/// against the context, so the field follows the platform's request with
/// nothing else to do.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  static const grey = CupertinoDynamicColor.withBrightnessAndContrast(
    color: Color(0xFF6C6C70),
    darkColor: Color(0xFFAEAEB2),
    highContrastColor: Color(0xFF3C3C43),
    darkHighContrastColor: Color(0xFFEBEBF5),
  );

  @override
  Widget build(BuildContext context) {
    return const CupertinoEmailField(
      id: 'v02-good-cupertino-email',
      grey: grey,
    );
  }
}
// #endregion

// #region bad-ignores-preference
/// The same form, always in the app's own theme.
class BadIgnoresPreference extends StatelessWidget {
  const BadIgnoresPreference({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: the platform's request for more contrast is not read, so
    // every colour stays as it is without it.
    return Theme(
      data: withoutSplash(Theme.of(context)),
      child: const ContactForm(prefix: 'v02-bad-ignores-preference'),
    );
  }
}
// #endregion

// #region bad-hovered-error
/// `good-material` with the field showing an error.
class BadHoveredError extends StatelessWidget {
  const BadHoveredError({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Theme(
      data: MediaQuery.highContrastOf(context)
          ? highContrastTheme(theme.brightness)
          : withoutSplash(theme),
      // Defect: with a pointer over the field, Material draws the label and
      // the edge of a field in error in `onErrorContainer`, on the page;
      // in the scheme for more contrast that is about 1:1 against the page
      // (FL-522).
      child: const ContactForm(
        prefix: 'v02-bad-hovered-error',
        error: 'Enter an email address',
      ),
    );
  }
}
// #endregion

// #region bad-no-contrast-variant
/// `good-cupertino`'s field with its grey for light and dark only.
class BadNoContrastVariant extends StatelessWidget {
  const BadNoContrastVariant({super.key});

  // Defect: `withBrightness` gives the colour no high-contrast variant, so
  // with more contrast asked for the placeholder and the edge stay as
  // they are.
  static const grey = CupertinoDynamicColor.withBrightness(
    color: Color(0xFF6C6C70),
    darkColor: Color(0xFFAEAEB2),
  );

  @override
  Widget build(BuildContext context) {
    return const CupertinoEmailField(
      id: 'v02-bad-no-contrast-variant-email',
      grey: grey,
    );
  }
}
// #endregion

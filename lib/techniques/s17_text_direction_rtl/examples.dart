import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import '../../catalog/test_id.dart';

// Every good example is Flutter's own widgets used through their documented
// parameters: an Arabic locale given with `Localizations.override` and the
// SDK's `GlobalMaterialLocalizations.delegates` (flutter_localizations),
// which makes the layout, the keyboard's order, and the screen reader's
// order right to left together; and a left-to-right number kept whole in
// right-to-left text. The rest of this app is in English, so the examples
// give only their own part an Arabic locale, with `Localizations.override`.
// That is how this catalog shows a right-to-left locale on one screen; a real
// app in Arabic gives the locale once, to its `MaterialApp` (`locale`,
// `localizationsDelegates`, `supportedLocales`). The override has a cost:
// it gives its locale to the whole app for assistive technology, and keeps
// it after the screen is closed (docs/flutter-limitations.md, S16's FL-360),
// so each example with it says so on screen.

// #region shared
/// Three steps of an order, meant to be read in this order: 1 choose, 2
/// pay, 3 collect. In a right-to-left layout the first is on the right.
const steps = ['١ اختر', '٢ ادفع', '٣ استلم'];

/// "Previous", at the start of the row (the right), and "Next", at its end.
const previousLabel = 'السابق';
const nextLabel = 'التالي';

/// "For help call", and the number, which is written left to right.
const helpText = 'للمساعدة اتصل على';
const phoneNumber = '+1 555 0100';

/// The warning each example with the Arabic override shows above it: the
/// override's locale becomes the whole app's for assistive technology, and
/// stays.
const arabicNote = 'Once opened, the app is marked as Arabic until restarted.';

/// An Arabic locale for [child], from the SDK's own localizations
/// (flutter_localizations), under [arabicNote]. Its `WidgetsLocalizations`
/// give the text direction, right to left, to the layout, to the keyboard's
/// order, and to the order a screen reader reads in.
Widget arabic(BuildContext context, Widget child) => Column(
  crossAxisAlignment: CrossAxisAlignment.stretch,
  spacing: 8,
  children: [
    const Text(arabicNote),
    Localizations.override(
      context: context,
      locale: const Locale('ar'),
      delegates: GlobalMaterialLocalizations.delegates,
      child: child,
    ),
  ],
);

/// A 2 pixel outline in the page's text colour while a `TextButton` has
/// keyboard focus, through the button's own `style`, as in C18 and S11:
/// Material's own focus tint on a `TextButton` is under 3:1 against the page
/// (docs/flutter-limitations.md, FL-430).
ButtonStyle focusRing(ColorScheme colors) => ButtonStyle(
  side: WidgetStateProperty.resolveWith(
    (states) => states.contains(WidgetState.focused)
        ? BorderSide(color: colors.onSurface, width: 2)
        : null,
  ),
);

/// Holds how many times each button was pressed, and ends the example with
/// the two counts, in English, so that people and tests can see which
/// button ran.
class Pager extends StatefulWidget {
  const Pager({super.key, required this.slug, required this.builder});

  final String slug;
  final Widget Function(BuildContext context, PagerState pager) builder;

  @override
  State<Pager> createState() => PagerState();
}

class PagerState extends State<Pager> {
  int previous = 0;
  int next = 0;

  /// The test identifier of the part [name] of this example.
  String id(String name) => 's17-${widget.slug}-$name';

  Widget _button(
    BuildContext context,
    String name,
    String label,
    void Function() onPressed,
  ) => TestId(
    id(name),
    child: TextButton(
      style: focusRing(Theme.of(context).colorScheme),
      onPressed: onPressed,
      child: Text(label),
    ),
  );

  /// The three steps in a row, each in a third of the width, and under
  /// them "Previous" at the start and "Next" at the end. A step's text wraps
  /// inside its own third where large text needs it, so the parts keep
  /// their places at every text size. [stepsDirection] fixes the row of
  /// steps to one direction; null leaves it to the ambient direction.
  Widget content(BuildContext context, {TextDirection? stepsDirection}) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 12,
        children: [
          Row(
            textDirection: stepsDirection,
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 16,
            children: [for (final step in steps) Expanded(child: Text(step))],
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            spacing: 16,
            children: [
              Flexible(
                child: _button(
                  context,
                  'previous',
                  previousLabel,
                  () => setState(() => previous++),
                ),
              ),
              Flexible(
                child: _button(
                  context,
                  'next',
                  nextLabel,
                  () => setState(() => next++),
                ),
              ),
            ],
          ),
        ],
      );

  Widget _count(String name, String text) => Semantics(
    key: ValueKey<String>(id(name)),
    identifier: id(name),
    liveRegion: true,
    child: Text(text),
  );

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        widget.builder(context, this),
        _count('previous-count', 'Previous: $previous'),
        _count('next-count', 'Next: $next'),
      ],
    );
  }
}
// #endregion

// #region good-locale
/// The steps and the buttons in an Arabic locale. The layout is mirrored,
/// step 1 and "Previous" on the right, and a screen reader and Tab both go
/// from right to left: the order the framework gives a screen reader is
/// sorted in the locale's direction, and the keyboard's in the ambient
/// `Directionality`, which the locale sets.
class GoodLocale extends StatelessWidget {
  const GoodLocale({super.key});

  @override
  Widget build(BuildContext context) {
    return Pager(
      slug: 'good-locale',
      builder: (context, pager) => arabic(context, pager.content(context)),
    );
  }
}
// #endregion

// #region good-number
/// A phone number in Arabic text, given as its own `Text` with
/// `textDirection: TextDirection.ltr`, so that it is drawn left to right,
/// "+1 555 0100", whatever text is round it.
class GoodNumber extends StatelessWidget {
  const GoodNumber({super.key});

  @override
  Widget build(BuildContext context) {
    return arabic(
      context,
      const Wrap(
        spacing: 4,
        children: [
          Text(helpText),
          Text(phoneNumber, textDirection: TextDirection.ltr),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-directionality-only
class BadDirectionalityOnly extends StatelessWidget {
  const BadDirectionalityOnly({super.key});

  @override
  Widget build(BuildContext context) {
    return Pager(
      slug: 'bad-directionality-only',
      // Defect: right to left with `Directionality` alone, the locale left
      // English. The layout is mirrored and Tab goes right to left, but the
      // order a screen reader is given is sorted in the locale's direction,
      // left to right (FL-370): step 3 first, and "Next" before "Previous".
      builder: (context, pager) => Directionality(
        textDirection: TextDirection.rtl,
        child: pager.content(context),
      ),
    );
  }
}
// #endregion

// #region bad-fixed-direction
class BadFixedDirection extends StatelessWidget {
  const BadFixedDirection({super.key});

  @override
  Widget build(BuildContext context) {
    return Pager(
      slug: 'bad-fixed-direction',
      // Defect: the row of steps is fixed left to right in a right-to-left
      // locale. Step 1 is drawn on the left, so it is read last: a screen
      // reader, which goes right to left, reads 3, 2, 1.
      builder: (context, pager) => arabic(
        context,
        pager.content(context, stepsDirection: TextDirection.ltr),
      ),
    );
  }
}
// #endregion

// #region bad-number-mixed
class BadNumberMixed extends StatelessWidget {
  const BadNumberMixed({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: the number is part of the Arabic text, so the bidirectional
    // algorithm lays its groups out right to left: it is drawn
    // "0100 555 1+".
    return arabic(context, const Text('$helpText $phoneNumber'));
  }
}
// #endregion

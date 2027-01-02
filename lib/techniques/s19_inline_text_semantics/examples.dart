import 'package:flutter/material.dart';

// Flutter has not added semantics for a part of a text: a struck-through
// price, a bold word or a raised figure reaches a screen reader as plain
// words (FL-021). So the good examples say the meaning in words, in three
// ways: on the screen, in a label for the whole text, and in a label for one
// span. HTML embedded on the web was tried and left out: it leaves an empty
// Tab stop (FL-070).

// #region shared
/// An old price, or anything else that no longer holds.
const struck = TextStyle(decoration: TextDecoration.lineThrough);

/// A new price, or an allergen in a list of ingredients.
const strong = TextStyle(fontWeight: FontWeight.bold);

/// A list of ingredients with the allergens in bold.
const ingredients = TextSpan(
  children: [
    TextSpan(text: 'Ingredients: '),
    TextSpan(text: 'wheat', style: strong),
    TextSpan(text: ' flour, sugar, '),
    TextSpan(text: 'milk', style: strong),
    TextSpan(text: ', salt.'),
  ],
);
// #endregion

// #region good-words
/// An old and a new price, with "Was" and "now" on the screen. Everyone gets
/// the words, and the styles only add to them.
class GoodWords extends StatelessWidget {
  const GoodWords({super.key});

  @override
  Widget build(BuildContext context) {
    return const Text.rich(
      TextSpan(
        children: [
          TextSpan(text: 'Was '),
          TextSpan(text: r'$20', style: struck),
          TextSpan(text: ', now '),
          TextSpan(text: r'$15', style: strong),
        ],
      ),
    );
  }
}
// #endregion

// #region good-label
/// The same prices where there is no room for the words: `semanticsLabel`
/// on the whole text has them. The label takes the place of the text, so it
/// repeats both prices.
class GoodLabel extends StatelessWidget {
  const GoodLabel({super.key});

  @override
  Widget build(BuildContext context) {
    return const Text.rich(
      TextSpan(
        children: [
          TextSpan(text: r'$20', style: struck),
          TextSpan(text: ' '),
          TextSpan(text: r'$15', style: strong),
        ],
      ),
      semanticsLabel: r'Was $20, now $15',
    );
  }
}
// #endregion

// #region good-span-label
/// A power of ten: `semanticsLabel` on the one span that holds the raised 6.
/// Flutter puts the label in the span's place in the sentence, as it is, so
/// the label starts with the space that the screen does not show.
class GoodSpanLabel extends StatelessWidget {
  const GoodSpanLabel({super.key});

  @override
  Widget build(BuildContext context) {
    return const Text.rich(
      TextSpan(
        children: [
          TextSpan(text: 'The sample held 10'),
          TextSpan(text: '\u2076', semanticsLabel: ' to the power of 6'),
          TextSpan(text: ' cells.'),
        ],
      ),
    );
  }
}
// #endregion

// #region good-allergens
/// Ingredients with the allergens in bold, and a line that names them.
class GoodAllergens extends StatelessWidget {
  const GoodAllergens({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text.rich(ingredients),
        SizedBox(height: 8),
        Text('Allergens: wheat and milk.'),
      ],
    );
  }
}
// #endregion

// #region bad-line-through
class BadLineThrough extends StatelessWidget {
  const BadLineThrough({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: only the line through $20 says that it is the old price. A
    // screen reader gets "$20 $15" (FL-021).
    return const Text.rich(
      TextSpan(
        children: [
          TextSpan(text: r'$20', style: struck),
          TextSpan(text: ' '),
          TextSpan(text: r'$15', style: strong),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-bold
class BadBold extends StatelessWidget {
  const BadBold({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text.rich(ingredients),
        SizedBox(height: 8),
        // Defect: only the bold says which ingredients these are, and it does
        // not reach a screen reader (FL-021).
        Text('Allergens are in bold.'),
      ],
    );
  }
}
// #endregion

// #region bad-raised
class BadRaised extends StatelessWidget {
  const BadRaised({super.key});

  @override
  Widget build(BuildContext context) {
    return Text.rich(
      TextSpan(
        children: [
          const TextSpan(text: 'The sample held 10'),
          // Defect: only its place and size say that the 6 is a power. A
          // screen reader gets "10", "6", "cells" (FL-021).
          WidgetSpan(
            child: Transform.translate(
              offset: const Offset(0, -6),
              child: const Text('6', style: TextStyle(fontSize: 10)),
            ),
          ),
          const TextSpan(text: ' cells.'),
        ],
      ),
    );
  }
}
// #endregion

import 'package:flutter/material.dart';

// Two different needs, kept apart. A screen reader may say a code or an
// abbreviation as a number or a word where a person needs its characters:
// `TextSpan(spellOut: true)` marks that part, on Android and iOS. And a
// reader may need a word's pronunciation to know what it means (WCAG
// 3.1.6): that is given in the text, for everyone, on every platform.
// On the web the mark does nothing (FL-020). A language is S16's.

// #region good-spelled-code
/// A code inside a sentence: `TextSpan(spellOut: true)` round the code,
/// whose documentation names verification codes. The words are unchanged.
/// Android: a `TtsSpan` of type verbatim over the code alone, which
/// TalkBack hands to the speech engine. iOS: a spell-out attribute over the
/// same range (source read, not yet measured). Web: nothing (FL-020), so
/// this is a good example on Android and iOS only.
class GoodSpelledCode extends StatelessWidget {
  const GoodSpelledCode({super.key});

  @override
  Widget build(BuildContext context) {
    return const Text.rich(
      TextSpan(
        text: 'Your code is ',
        children: [
          TextSpan(text: '2525', spellOut: true),
          TextSpan(text: '.'),
        ],
      ),
    );
  }
}
// #endregion

// #region good-card-tile
/// The same mark inside a widget that merges its texts into one node: a
/// `ListTile` whose subtitle ends in a card's last digits. The mark moves
/// with the digits to their place in the tile's label. Nothing on the web
/// (FL-020). The tile does nothing when tapped, so it is a text, not a
/// button.
class GoodCardTile extends StatelessWidget {
  const GoodCardTile({super.key});

  @override
  Widget build(BuildContext context) {
    return const ListTile(
      title: Text('Payment card'),
      subtitle: Text.rich(
        TextSpan(
          text: 'Ending in ',
          children: [TextSpan(text: '2525', spellOut: true)],
        ),
      ),
    );
  }
}
// #endregion

// #region good-pronunciation
/// A word with two pronunciations and two meanings, and nothing else on the
/// screen to say which: its pronunciation follows it in parentheses (WCAG
/// technique G120). It is plain text, so everyone gets it, on every
/// platform.
class GoodPronunciation extends StatelessWidget {
  const GoodPronunciation({super.key});

  @override
  Widget build(BuildContext context) {
    return const Text('Bass (pronounced “base”) workshop');
  }
}
// #endregion

// #region bad-unmarked
class BadUnmarked extends StatelessWidget {
  const BadUnmarked({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: nothing marks the code, so the speech engine has to guess
    // whether it is a number.
    return const Text('Your code is 2525.');
  }
}
// #endregion

// #region bad-respelled
class BadRespelled extends StatelessWidget {
  const BadRespelled({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: the label is respelled to sound right, and replaces the word
    // for everything that reads the label, not for speech alone.
    return const Text(
      'The file is in JSON format.',
      semanticsLabel: 'The file is in Jason format.',
    );
  }
}
// #endregion

// #region bad-ambiguous
class BadAmbiguous extends StatelessWidget {
  const BadAmbiguous({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: "bass" is a fish or a low sound, by how it is pronounced, and
    // nothing says which.
    return const Text('Bass workshop');
  }
}
// #endregion

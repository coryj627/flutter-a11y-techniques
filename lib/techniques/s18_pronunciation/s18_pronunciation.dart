import '../../catalog/technique.dart';
import 'examples.dart';

/// S18 Pronunciation. Spec: docs/specs/S18-pronunciation.md.
/// Doc: docs/techniques/S18.md.
final s18Pronunciation = Technique(
  id: 'S18',
  title: 'Pronunciation',
  group: TechniqueGroup.semantics,
  summary:
      'A code or an abbreviation that is read character by character is '
      'marked so for a screen reader, and where a word\'s meaning depends on '
      'its pronunciation, the pronunciation is given in the text.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'TalkBack passes the mark to the speech engine. Google\'s engine, '
          'given the same text, made a different sound with the mark, close '
          'to the digits typed as words. Other engines were not tried. Nothing '
          'forces punctuation to be spoken here either, and no Android source '
          'asks for it.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Nothing in Flutter says that punctuation is always spoken, which the '
      'iOS reference asks for code, with a mechanism of iOS\'s own '
      '(limitation FL-970). Spelling out a code '
      'rests on the engine\'s source: not verified with VoiceOver yet.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'TextSpan(spellOut: true) leaves no trace in the page, so a code cannot '
      'be marked (limitation FL-020). A pronunciation given in the text works.',
    ),
  },
  wcag: const [WcagCriterion('3.1.6', 'Pronunciation', 'pronunciation')],
  sources: const [
    SourceLink(
      'iOS SwiftUI: VoiceOver Pronunciation',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/VoiceOverPronunciation.md',
    ),
    SourceLink(
      'Understanding 3.1.6 Pronunciation',
      'https://www.w3.org/WAI/WCAG22/Understanding/pronunciation.html',
    ),
    SourceLink(
      'WCAG technique G120: Providing the pronunciation immediately '
          'following the word',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G120',
    ),
    SourceLink(
      'W3C: Pronunciation Gap Analysis and Use Cases',
      'https://www.w3.org/TR/pronunciation-gap-analysis-and-use-cases/',
    ),
    SourceLink(
      'Android: TtsSpan',
      'https://developer.android.com/reference/android/text/style/TtsSpan',
    ),
    SourceLink(
      'Flutter API: TextSpan.spellOut',
      'https://api.flutter.dev/flutter/painting/TextSpan/spellOut.html',
    ),
    SourceLink(
      'Flutter API: TextSpan.semanticsLabel',
      'https://api.flutter.dev/flutter/painting/TextSpan/semanticsLabel.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-spelled-code',
      title: 'Code read by character',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodSpelledCode(),
    ),
    TechniqueExample.good(
      slug: 'good-card-tile',
      title: 'Card number in a list tile',
      variant: ExampleVariant.material,
      builder: (_) => const GoodCardTile(),
    ),
    TechniqueExample.good(
      slug: 'good-pronunciation',
      title: 'Pronunciation after the word',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodPronunciation(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unmarked',
      title: 'Code not marked',
      variant: ExampleVariant.widgets,
      defect:
          'A screen reader is not told to read the code character by '
          'character.',
      builder: (_) => const BadUnmarked(),
    ),
    TechniqueExample.bad(
      slug: 'bad-respelled',
      title: 'Word respelled for speech',
      variant: ExampleVariant.widgets,
      defect: 'Assistive technology is given “Jason”, not the word shown.',
      builder: (_) => const BadRespelled(),
    ),
    TechniqueExample.bad(
      slug: 'bad-ambiguous',
      title: 'Pronunciation not given',
      variant: ExampleVariant.widgets,
      defect: 'Nothing says which “bass” is meant, the fish or the low sound.',
      builder: (_) => const BadAmbiguous(),
    ),
  ],
);

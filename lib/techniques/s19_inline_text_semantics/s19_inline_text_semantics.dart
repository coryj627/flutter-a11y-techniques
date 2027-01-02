import '../../catalog/technique.dart';
import 'examples.dart';

/// S19 Inline text semantics, a limitation entry. Spec:
/// docs/specs/S19-inline-text-semantics.md. Doc: docs/techniques/S19.md.
final s19InlineTextSemantics = Technique(
  id: 'S19',
  title: 'Inline text semantics',
  group: TechniqueGroup.semantics,
  summary:
      'A meaning that a part of a text has from its style, such as an old '
      'price with a line through it, is said in words too. Flutter has not '
      'added semantics for a part of a text, so the style alone does not '
      'reach a screen reader.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Flutter has not added semantics for deleted, inserted, emphasised, '
      'raised or marked text. The whole text is one plain string, and '
      'TalkBack reads it with nothing said of the style (limitation FL-021). '
      'Say the meaning in words.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Flutter has not added semantics for deleted, inserted, emphasised, '
      'raised or marked text (limitation FL-021). Say the meaning in words. '
      'The examples have not been run on iOS yet.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Flutter has not added semantics for deleted, inserted, emphasised, '
      'raised or marked text. The whole text is one plain string in the '
      'browser\'s accessibility tree (limitation FL-021). Say the meaning in '
      'words. No screen reader has been run on the web yet.',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Attributed Strings',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AttributedStrings.md',
    ),
    SourceLink(
      'WCAG technique G117: Using text to convey information that is '
          'conveyed by variations in presentation of text',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G117',
    ),
    SourceLink(
      'WCAG failure F2: Using changes in text presentation to convey '
          'information without using the appropriate markup or text',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F2',
    ),
    SourceLink(
      'MDN: The del element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/del',
    ),
    SourceLink(
      'MDN: The em element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/em',
    ),
    SourceLink(
      'Flutter API: Text.semanticsLabel',
      'https://api.flutter.dev/flutter/widgets/Text/semanticsLabel.html',
    ),
    SourceLink(
      'Flutter API: TextSpan.semanticsLabel',
      'https://api.flutter.dev/flutter/painting/TextSpan/semanticsLabel.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-words',
      title: 'Prices with words',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodWords(),
    ),
    TechniqueExample.good(
      slug: 'good-label',
      title: 'Prices with a label',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodLabel(),
    ),
    TechniqueExample.good(
      slug: 'good-span-label',
      title: 'Power with a label',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodSpanLabel(),
    ),
    TechniqueExample.good(
      slug: 'good-allergens',
      title: 'Allergens named',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodAllergens(),
    ),
    TechniqueExample.bad(
      slug: 'bad-line-through',
      title: 'Old price by a line only',
      variant: ExampleVariant.widgets,
      defect: 'Nothing but the line says which price is the old one.',
      builder: (_) => const BadLineThrough(),
    ),
    TechniqueExample.bad(
      slug: 'bad-bold',
      title: 'Allergens by bold only',
      variant: ExampleVariant.widgets,
      defect: 'Nothing but the bold says which are the allergens.',
      builder: (_) => const BadBold(),
    ),
    TechniqueExample.bad(
      slug: 'bad-raised',
      title: 'Power by its place only',
      variant: ExampleVariant.widgets,
      defect: 'Nothing but its place says that the 6 is a power.',
      builder: (_) => const BadRaised(),
    ),
  ],
);

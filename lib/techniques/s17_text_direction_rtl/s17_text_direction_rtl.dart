import '../../catalog/technique.dart';
import 'examples.dart';

/// S17 Text direction and RTL layout. Spec:
/// docs/specs/S17-text-direction-rtl.md. Doc: docs/techniques/S17.md.
final s17TextDirectionRtl = Technique(
  id: 'S17',
  title: 'Text direction and RTL layout',
  group: TechniqueGroup.semantics,
  summary:
      'In a right-to-left locale the layout is mirrored, and a screen reader '
      'and the keyboard both go from right to left; a left-to-right number '
      'in right-to-left text is kept whole.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.applies(),
  },
  wcag: const [
    WcagCriterion('1.3.2', 'Meaningful Sequence', 'meaningful-sequence'),
  ],
  sources: const [
    SourceLink(
      'Understanding 1.3.2 Meaningful Sequence',
      'https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html',
    ),
    SourceLink(
      'WCAG technique H34: Unicode marks to mix text direction inline',
      'https://www.w3.org/WAI/WCAG22/Techniques/html/H34',
    ),
    SourceLink(
      'WCAG technique H56: the dir attribute on an inline element',
      'https://www.w3.org/WAI/WCAG22/Techniques/html/H56',
    ),
    SourceLink(
      'HTML: the dir attribute',
      'https://html.spec.whatwg.org/multipage/dom.html#the-dir-attribute',
    ),
    SourceLink(
      'HTML: the bdi element',
      'https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-bdi-element',
    ),
    SourceLink(
      'HTML: the bdo element',
      'https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-bdo-element',
    ),
    SourceLink(
      'Unicode Bidirectional Algorithm (UAX #9)',
      'https://www.unicode.org/reports/tr9/',
    ),
    SourceLink(
      'Flutter: Internationalizing Flutter apps',
      'https://docs.flutter.dev/ui/internationalization',
    ),
    SourceLink(
      'Flutter API: Localizations.override',
      'https://api.flutter.dev/flutter/widgets/Localizations/Localizations.override.html',
    ),
    SourceLink(
      'Flutter API: Directionality',
      'https://api.flutter.dev/flutter/widgets/Directionality-class.html',
    ),
    SourceLink(
      'Flutter API: Text.textDirection',
      'https://api.flutter.dev/flutter/widgets/Text/textDirection.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-locale',
      title: 'Steps in an Arabic locale',
      variant: ExampleVariant.material,
      builder: (_) => const GoodLocale(),
    ),
    TechniqueExample.good(
      slug: 'good-number',
      title: 'A number kept left to right',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodNumber(),
    ),
    TechniqueExample.bad(
      slug: 'bad-directionality-only',
      title: 'Right to left with Directionality alone',
      variant: ExampleVariant.material,
      defect: 'A screen reader reads the steps 3, 2, 1.',
      builder: (_) => const BadDirectionalityOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fixed-direction',
      title: 'Steps fixed left to right',
      variant: ExampleVariant.material,
      defect: 'Step 1 is drawn on the left and read last.',
      builder: (_) => const BadFixedDirection(),
    ),
    TechniqueExample.bad(
      slug: 'bad-number-mixed',
      title: 'A number inside Arabic text',
      variant: ExampleVariant.widgets,
      defect: 'The number is drawn as 0100 555 1+.',
      builder: (_) => const BadNumberMixed(),
    ),
  ],
);

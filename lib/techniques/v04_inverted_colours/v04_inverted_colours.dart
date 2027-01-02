import '../../catalog/technique.dart';
import 'examples.dart';

/// V04 Inverted colours. Spec: docs/specs/V04-inverted-colours.md. Doc:
/// docs/techniques/V04.md.
final v04InvertedColours = Technique(
  id: 'V04',
  title: 'Inverted colours',
  group: TechniqueGroup.visual,
  summary:
      'While the system inverts the colours of the screen, photos keep their '
      'own, and a one-colour icon is inverted with the page it is on.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'A photo does not keep its colours. Flutter inverts it channel by '
      'channel and Android\'s colour inversion keeps hues, so the two do not '
      'undo each other: greys come back, and colours come out with the '
      'opposite hue, orange as blue (limitation FL-962).',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Not verified. That Smart Invert reaches the app was measured '
          '(V12); what the display then shows was not, and the tests for iOS '
          'have not been run.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The app is never told that colours are inverted, so nothing in it can '
      'follow (limitation FL-501).',
    ),
  },
  wcag: const [
    WcagCriterion('1.4.11', 'Non-text Contrast', 'non-text-contrast'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Smart Invert',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SmartInvert.md',
    ),
    SourceLink(
      'Apple: accessibilityIgnoresInvertColors',
      'https://developer.apple.com/documentation/uikit/uiview/accessibilityignoresinvertcolors',
    ),
    SourceLink(
      'Android Accessibility Help: Color inversion',
      'https://support.google.com/accessibility/android/answer/11183305',
    ),
    SourceLink(
      'CSS Media Queries Level 5: inverted-colors',
      'https://www.w3.org/TR/mediaqueries-5/#inverted',
    ),
    SourceLink(
      'MDN: inverted-colors',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/inverted-colors',
    ),
    SourceLink(
      'Understanding 1.4.11 Non-text Contrast',
      'https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html',
    ),
    SourceLink(
      'Flutter API: MediaQueryData.invertColors',
      'https://api.flutter.dev/flutter/widgets/MediaQueryData/invertColors.html',
    ),
    SourceLink(
      'Flutter API: DecorationImage.invertColors',
      'https://api.flutter.dev/flutter/painting/DecorationImage/invertColors.html',
    ),
    SourceLink(
      'Flutter API: ImageIcon',
      'https://api.flutter.dev/flutter/widgets/ImageIcon-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-photo',
      title: 'Photo in an Image',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodPhoto(),
    ),
    TechniqueExample.good(
      slug: 'good-background',
      title: 'Photo as a background',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodBackground(),
    ),
    TechniqueExample.good(
      slug: 'good-one-colour',
      title: 'One-colour icon',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodOneColour(),
    ),
    TechniqueExample.bad(
      slug: 'bad-background',
      title: 'Background not told',
      variant: ExampleVariant.widgets,
      defect:
          'With inverted colours on, the photo is a negative: its light and '
          'dark are swapped.',
      builder: (_) => const BadBackground(),
    ),
    TechniqueExample.bad(
      slug: 'bad-one-colour',
      title: 'Icon inverted twice',
      variant: ExampleVariant.widgets,
      defect:
          'With inverted colours on, the icon is drawn in nearly the page\'s '
          'own colour.',
      builder: (_) => const BadOneColour(),
    ),
  ],
);

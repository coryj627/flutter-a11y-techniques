import '../../catalog/technique.dart';
import 'examples.dart';

/// V05 Text scaling. Spec: docs/specs/V05-text-scaling.md.
/// Doc: docs/techniques/V05.md.
final v05TextScaling = Technique(
  id: 'V05',
  title: 'Text scaling',
  group: TechniqueGroup.visual,
  summary:
      'Text grows with the user\'s text size setting, and nothing of it is '
      'cut off: no clamp on the scale, no line limit, no box of a fixed '
      'height, nothing that shrinks it back.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'A Text grows with the system font size, measured at 1.0 and 2.0, the '
      'largest; Android\'s scale is not linear: at 2.0, 14 point text is '
      'drawn at 26, 186%. Material\'s and Cupertino\'s bars cap their own '
      'text (limitation FL-550). A bar\'s title given a Text with the page\'s '
      'own scaler grows past the cap; NavigationBar and BottomNavigationBar '
      'labels are Strings, and nothing lifts theirs in place.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'A Text grows with the Larger Text size, measured up to the largest '
      'accessibility size, where 14 point text is drawn at 44, 312%. '
      'Material\'s and Cupertino\'s bars cap their own text (limitation '
      'FL-550). A bar\'s title given a Text with the page\'s own scaler grows '
      'past the cap; NavigationBar and BottomNavigationBar labels are '
      'Strings, and nothing lifts theirs in place.',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'Measured with the page\'s root font size, which Flutter takes as '
          'the text scale, and with the page sized as 200% browser zoom '
          'leaves it.',
    ),
  },
  wcag: const [WcagCriterion('1.4.4', 'Resize Text', 'resize-text')],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Dynamic Type',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DynamicType.md',
    ),
    SourceLink(
      'Android View: Text Resizing and Reflow',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/TextResizingAndReflow.md',
    ),
    SourceLink(
      'Understanding 1.4.4 Resize Text',
      'https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html',
    ),
    SourceLink(
      'F69: clipped, truncated or obscured text on resize',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F69',
    ),
    SourceLink(
      'Flutter API: MediaQuery.textScalerOf',
      'https://api.flutter.dev/flutter/widgets/MediaQuery/textScalerOf.html',
    ),
    SourceLink(
      'Flutter API: TextScaler',
      'https://api.flutter.dev/flutter/painting/TextScaler-class.html',
    ),
    SourceLink(
      'Flutter API: MediaQuery.withClampedTextScaling',
      'https://api.flutter.dev/flutter/widgets/MediaQuery/withClampedTextScaling.html',
    ),
    SourceLink(
      'Flutter API: Text.maxLines',
      'https://api.flutter.dev/flutter/widgets/Text/maxLines.html',
    ),
    SourceLink(
      'Flutter API: CupertinoListTile',
      'https://api.flutter.dev/flutter/cupertino/CupertinoListTile-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Text that follows the text size',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'List tile whose lines wrap',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.good(
      slug: 'good-rich',
      title: 'Rich text in two sizes',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodRich(),
    ),
    TechniqueExample.bad(
      slug: 'bad-clamped',
      title: 'Text scale clamped',
      variant: ExampleVariant.material,
      defect: 'The text stops growing at 130% of its size.',
      builder: (_) => const BadClamped(),
    ),
    TechniqueExample.bad(
      slug: 'bad-one-line',
      title: 'Line limited to one line',
      variant: ExampleVariant.material,
      defect: 'At large text sizes the second line is cut short.',
      builder: (_) => const BadOneLine(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fixed-height',
      title: 'Text in a box of fixed height',
      variant: ExampleVariant.material,
      defect: 'At large text sizes the second line is clipped.',
      builder: (_) => const BadFixedHeight(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fitted',
      title: 'Text shrunk to fit',
      variant: ExampleVariant.widgets,
      defect: 'The text is shrunk to fit its box and does not grow.',
      builder: (_) => const BadFitted(),
    ),
    TechniqueExample.bad(
      slug: 'bad-tile',
      title: 'List tile at its defaults',
      variant: ExampleVariant.cupertino,
      defect: 'At large text sizes the subtitle is cut short.',
      builder: (_) => const BadTile(),
    ),
  ],
);

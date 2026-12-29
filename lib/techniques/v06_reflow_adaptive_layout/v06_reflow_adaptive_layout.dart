import '../../catalog/technique.dart';
import 'examples.dart';

/// V06 Reflow and adaptive layout. Spec:
/// docs/specs/V06-reflow-adaptive-layout.md. Doc: docs/techniques/V06.md.
final v06ReflowAdaptiveLayout = Technique(
  id: 'V06',
  title: 'Reflow and adaptive layout',
  group: TechniqueGroup.visual,
  summary:
      'Content reflows to a width of 320 logical pixels with nothing cut '
      'off and nothing but a data table scrolling sideways, and text '
      'spacing the user sets loses nothing.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Measured at 320 by 640 dp from the layout and the screen. No '
          'Android setting changes text spacing.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Measured at the narrowest widths the simulators have, 402 and '
          '375 points; no iPhone is 320 points wide. No iOS setting changes '
          'text spacing.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Reflow measured at 320 CSS pixels and at 400% of 1280. Of the text '
      'spacing a user sets, Flutter draws no space after paragraphs '
      '(FL-560), and applies letter and word spacing set in em as the '
      'pixels of a 16-pixel font, whatever the text\'s size (FL-562).',
    ),
  },
  wcag: const [
    WcagCriterion('1.4.10', 'Reflow', 'reflow'),
    WcagCriterion('1.4.12', 'Text Spacing', 'text-spacing'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Responsive Layouts',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ResponsiveLayouts.md',
    ),
    SourceLink(
      'Android View: Text Resizing and Reflow',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/TextResizingAndReflow.md',
    ),
    SourceLink(
      'Android Compose: Adaptive Layouts',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/tree/main/app/src/main/java/com/cvshealth/accessibility/apps/composeaccessibilitytechniques/ui/adaptive_layouts',
    ),
    SourceLink(
      'Understanding 1.4.10 Reflow',
      'https://www.w3.org/WAI/WCAG22/Understanding/reflow.html',
    ),
    SourceLink(
      'Understanding 1.4.12 Text Spacing',
      'https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html',
    ),
    SourceLink(
      'Flutter API: Wrap',
      'https://api.flutter.dev/flutter/widgets/Wrap-class.html',
    ),
    SourceLink(
      'Flutter API: Expanded',
      'https://api.flutter.dev/flutter/widgets/Expanded-class.html',
    ),
    SourceLink(
      'Flutter API: LayoutBuilder',
      'https://api.flutter.dev/flutter/widgets/LayoutBuilder-class.html',
    ),
    SourceLink(
      'Flutter API: DataTable',
      'https://api.flutter.dev/flutter/material/DataTable-class.html',
    ),
    SourceLink(
      'Flutter API: NavigationRail',
      'https://api.flutter.dev/flutter/material/NavigationRail-class.html',
    ),
    SourceLink(
      'Flutter API: MediaQueryData.letterSpacingOverride',
      'https://api.flutter.dev/flutter/widgets/MediaQueryData/letterSpacingOverride.html',
    ),
    SourceLink(
      'Flutter docs: Adaptive and responsive design',
      'https://docs.flutter.dev/ui/adaptive-responsive',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-wrap',
      title: 'Tags that wrap',
      variant: ExampleVariant.material,
      builder: (_) => const GoodWrap(),
    ),
    TechniqueExample.good(
      slug: 'good-expanded',
      title: 'Line that wraps beside an icon',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodExpanded(),
    ),
    TechniqueExample.good(
      slug: 'good-scrolling-table',
      title: 'Table that scrolls sideways',
      variant: ExampleVariant.material,
      builder: (_) => const GoodScrollingTable(),
    ),
    TechniqueExample.good(
      slug: 'good-navigation-by-width',
      title: 'Navigation chosen by width',
      variant: ExampleVariant.material,
      builder: (_) => const GoodNavigationByWidth(),
    ),
    TechniqueExample.good(
      slug: 'good-text-spacing',
      title: 'Paragraph that grows',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodTextSpacing(),
    ),
    TechniqueExample.bad(
      slug: 'bad-scroll-row',
      title: 'Tags in a sideways scroll',
      variant: ExampleVariant.material,
      defect: 'On a narrow screen the tags scroll sideways.',
      builder: (_) => const BadScrollRow(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fixed-width',
      title: 'Line with a fixed width',
      variant: ExampleVariant.widgets,
      defect: 'On a narrow screen the line is cut off.',
      builder: (_) => const BadFixedWidth(),
    ),
    TechniqueExample.bad(
      slug: 'bad-extended-rail',
      title: 'Rail that is always wide',
      variant: ExampleVariant.material,
      defect: 'On a narrow screen the page text is cut off.',
      builder: (_) => const BadExtendedRail(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fixed-height',
      title: 'Paragraph of fixed height',
      variant: ExampleVariant.widgets,
      defect: 'With more text spacing its last line is cut off.',
      builder: (_) => const BadFixedHeight(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// C27 Charts. Spec: docs/specs/C27-charts.md. Doc: docs/techniques/C27.md.
final c27Charts = Technique(
  id: 'C27',
  title: 'Charts',
  group: TechniqueGroup.components,
  summary:
      'Each data point of a chart is exposed with its name and its value in '
      'words, both follow the data when it changes, and no series or status '
      'is told by colour alone, in the drawing or in the words.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Flutter has no chart widget, so the app exposes each point '
          '(FL-870), and the points of one painter are a flat list, so each '
          'names its series (FL-873). The year button of the good example '
          'draws a focus outline of its own, because Material\'s focus tint is '
          'too faint (FL-430).',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Flutter has no chart widget, so the app exposes each point '
          '(FL-870), and the points of one painter are a flat list, so each '
          'names its series (FL-873). Flutter has no counterpart of iOS\'s '
          'audio graphs (FL-025), which the iOS reference does not ask for. The '
          'year button of the good example draws a focus outline of its own, '
          'because Material\'s focus tint is too faint (FL-430).',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'Flutter has no chart widget, so the app exposes each point '
          '(FL-870), and the points of one painter are a flat list, so each '
          'names its series (FL-873). The year button of the good example '
          'draws a focus outline of its own, because Material\'s focus tint is '
          'too faint (FL-430). A Material button\'s text can lose contrast while '
          'a mouse button is held on it (FL-515).',
    ),
  },
  wcag: const [
    WcagCriterion('1.1.1', 'Non-text Content', 'non-text-content'),
    WcagCriterion(
      '1.3.3',
      'Sensory Characteristics',
      'sensory-characteristics',
    ),
    WcagCriterion('1.4.1', 'Use of Color', 'use-of-color'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Charts',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Charts.md',
    ),
    SourceLink(
      'Android Compose: Text Alternatives',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/content/TextAlternatives.md',
    ),
    SourceLink(
      'W3C: Understanding Use of Color',
      'https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html',
    ),
    SourceLink(
      'W3C: G111 Using color and pattern',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G111',
    ),
    SourceLink(
      'W3C: F13 Text alternative without what colour conveys',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F13',
    ),
    SourceLink(
      'W3C: F20 Text alternative not updated',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F20',
    ),
    SourceLink(
      'MDN: The canvas element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas',
    ),
    SourceLink(
      'Flutter API: CustomPainter.semanticsBuilder',
      'https://api.flutter.dev/flutter/rendering/CustomPainter/semanticsBuilder.html',
    ),
    SourceLink(
      'Flutter API: CustomPainterSemantics',
      'https://api.flutter.dev/flutter/rendering/CustomPainterSemantics-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-data-points',
      title: 'Bar chart with a node for each bar',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodDataPoints(),
    ),
    TechniqueExample.good(
      slug: 'good-series-shapes',
      title: 'Two lines told apart by shape',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodSeriesShapes(),
    ),
    TechniqueExample.bad(
      slug: 'bad-nothing-exposed',
      title: 'Drawn chart with no data points exposed',
      variant: ExampleVariant.widgets,
      defect:
          'A screen reader goes from the text above the chart to the text '
          'under it: no quarter\'s number of orders is read. The chart has '
          'no data points, and the numbers and quarters round it are hidden '
          'from the screen reader, as they are in the good chart.',
      builder: (_) => const BadNothingExposed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-bare-values',
      title: 'Data points with no names',
      variant: ExampleVariant.widgets,
      defect:
          'A screen reader reads four numbers of orders and never which '
          'quarter each one is for.',
      builder: (_) => const BadBareValues(),
    ),
    TechniqueExample.bad(
      slug: 'bad-colour-only',
      title: 'Two lines told apart by colour alone',
      variant: ExampleVariant.widgets,
      defect:
          'Someone who cannot tell red from green cannot tell this year\'s '
          'line from last year\'s.',
      builder: (_) => const BadColourOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-colour-in-alternative',
      title: 'Words that say a colour and not what it means',
      variant: ExampleVariant.widgets,
      defect:
          'A screen reader says that red bars are below the target, and '
          'never which quarters those are or how many orders the target is.',
      builder: (_) => const BadColourInAlternative(),
    ),
    TechniqueExample.bad(
      slug: 'bad-stale-points',
      title: 'Data points left at the old numbers',
      variant: ExampleVariant.widgets,
      defect:
          'After the button shows the other year, the bars change and a '
          'screen reader still reads the first year\'s numbers.',
      builder: (_) => const BadStalePoints(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// F18 Rating control.
/// Spec: docs/specs/F18-rating-control.md.
/// Doc: docs/techniques/F18.md.
final f18RatingControl = Technique(
  id: 'F18',
  title: 'Rating control',
  group: TechniqueGroup.forms,
  summary:
      'A star rating sets a number of stars. It has the visible text beside '
      'it as its name, says it is a control that can be set, and reports '
      'its value in stars, not as a percentage. Flutter has no rating '
      'widget: a Slider or a radio group is used.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'The radio group meets every requirement on the web. The slider '
          'has no name there: Flutter 3.47 puts the label on an element '
          'around the slider element (limitation FL-028).',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'Android View: RatingBar Controls',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/RatingBarControls.md',
    ),
    SourceLink(
      'ARIA APG: Rating Radio Group example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/radio/examples/radio-rating/',
    ),
    SourceLink(
      'Flutter API: Slider.semanticFormatterCallback',
      'https://api.flutter.dev/flutter/material/Slider/semanticFormatterCallback.html',
    ),
    SourceLink(
      'Flutter API: RadioGroup',
      'https://api.flutter.dev/flutter/widgets/RadioGroup-class.html',
    ),
    SourceLink(
      'Flutter API: RadioListTile',
      'https://api.flutter.dev/flutter/material/RadioListTile-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-slider',
      title: 'Slider whose value is read in stars',
      variant: ExampleVariant.material,
      builder: (_) => const GoodSlider(),
    ),
    TechniqueExample.good(
      slug: 'good-radio',
      title: 'Radio group of star ratings',
      variant: ExampleVariant.material,
      builder: (_) => const GoodRadio(),
    ),
    TechniqueExample.bad(
      slug: 'bad-percent',
      title: 'Rating slider read as a percentage',
      variant: ExampleVariant.material,
      defect:
          'The screen says "3 of 5 stars" and a screen reader says "60%". On '
          'the web the slider has no name either, a limitation of the widget '
          '(FL-028) that cannot be separated from it.',
      builder: (_) => const BadPercent(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unlabelled',
      title: 'Rating slider with text above it, not joined',
      variant: ExampleVariant.material,
      defect:
          'The slider has no name: a screen reader says "3 of 5 stars" and '
          '"slider", and nothing says what is rated.',
      builder: (_) => const BadUnlabelled(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-value',
      title: 'Rating slider that reports no value',
      variant: ExampleVariant.material,
      defect:
          'Only the drawn stars show the rating: a screen reader hears '
          '"Rating" and "slider" and never how many stars are chosen. On the '
          'web the slider has no name either, a limitation of the widget '
          '(FL-028) that cannot be separated from it, and the browser reads '
          'its stand-in number "1" (FL-125).',
      builder: (_) => const BadNoValue(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// F11 Multi-thumb (range) slider.
/// Spec: docs/specs/F11-range-slider.md.
/// Doc: docs/techniques/F11.md.
final f11RangeSlider = Technique(
  id: 'F11',
  title: 'Multi-thumb (range) slider',
  group: TechniqueGroup.forms,
  summary:
      'A range slider sets a range with two thumbs. Each thumb is a slider '
      'of its own, with a name that tells it from the other, a value in the '
      'words the screen uses, limits set by the other thumb, the arrow, '
      'Home, and End keys, and a way to set it with a tap as well as a drag. '
      'Flutter\'s RangeSlider gives each thumb its value and lets a tap move '
      'it, and gives it no name and no keys.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Neither thumb of a RangeSlider has a name, and no parameter gives '
      'one (FL-620): TalkBack says "\$200, Slider" and "\$600, Slider", '
      'after "Price" on the label. Tab '
      'reaches each thumb, and no key moves it: the arrow keys move focus '
      'to other controls (FL-621). There is no workaround in the SDK. The '
      'values, the adjust actions and a tap on the track work.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Neither thumb of a RangeSlider has a name, and no parameter gives '
      'one (FL-620): VoiceOver says "Price", then "\$200 adjustable" and '
      '"\$600 adjustable". Tab '
      'reaches each thumb, and no key moves it (FL-621). There is no '
      'workaround in the SDK. The values, the adjust actions and a tap on '
      'the track work.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Neither thumb of a RangeSlider has a name, and no parameter gives '
      'one (FL-620); the label "Price" names a group around them. Tab '
      'reaches each thumb, the arrow keys do nothing, and Home and End move '
      'it one step (FL-621). Each thumb\'s limits are stand-ins of 0 and 2 '
      '(FL-125), so the other thumb\'s value is not given as a limit. There '
      'is no workaround in the SDK.',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('2.5.7', 'Dragging Movements', 'dragging-movements'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'Android Compose: Slider and RangeSlider Controls',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/SliderAndRangeSliderControls.md',
    ),
    SourceLink(
      'ARIA APG: Slider (Multi-Thumb) pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/',
    ),
    SourceLink(
      'ARIA APG: Horizontal Multi-Thumb Slider example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/slider-multithumb/examples/slider-multithumb/',
    ),
    SourceLink(
      'ARIA APG: Slider pattern (keyboard interaction)',
      'https://www.w3.org/WAI/ARIA/apg/patterns/slider/',
    ),
    SourceLink(
      'WCAG: G216 Providing single point activation for a control slider',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G216',
    ),
    SourceLink(
      'Flutter API: RangeSlider',
      'https://api.flutter.dev/flutter/material/RangeSlider-class.html',
    ),
    SourceLink(
      'Flutter API: RangeSlider.semanticFormatterCallback',
      'https://api.flutter.dev/flutter/material/RangeSlider/semanticFormatterCallback.html',
    ),
    SourceLink(
      'Flutter API: RangeLabels',
      'https://api.flutter.dev/flutter/material/RangeLabels-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Range slider under its label, values in dollars',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.bad(
      slug: 'bad-merged',
      title: 'Range slider merged with its label',
      variant: ExampleVariant.material,
      defect:
          'The two thumbs are merged into one slider: a screen reader reads '
          'and moves the minimum price only, and cannot reach the maximum.',
      builder: (_) => const BadMerged(),
    ),
    TechniqueExample.bad(
      slug: 'bad-percent-value',
      title: 'Range slider read as percentages',
      variant: ExampleVariant.material,
      defect:
          'The screen says "\$200 to \$600" and a screen reader says "20%" '
          'and "60%".',
      builder: (_) => const BadPercentValue(),
    ),
  ],
);

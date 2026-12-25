import '../../catalog/technique.dart';
import 'examples.dart';

/// I07 Adjustable (increase / decrease).
/// Spec: docs/specs/I07-adjustable.md.
/// Doc: docs/techniques/I07.md.
final i07Adjustable = Technique(
  id: 'I07',
  title: 'Adjustable (increase / decrease)',
  group: TechniqueGroup.interaction,
  summary:
      'A control whose value goes up and down in steps says its name, its '
      'value in words, and that it can be adjusted. One adjust gesture moves '
      'it one step, and what is spoken afterwards is the value it now has. '
      'Flutter\'s sliders and wheel picker send the actions themselves.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Limitations the good examples meet: a CupertinoSlider takes no '
          'keyboard focus, so its step buttons are its keyboard (FL-120); a '
          'CupertinoButton disabled at a limit is not reported as disabled '
          '(FL-001) and hands keyboard focus to the control focused before '
          'it (FL-633); and a Material Slider\'s keyboard focus is reported '
          'on Back, while the arrow keys move the slider (FL-692).',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Limitations the good examples meet: a CupertinoSlider takes no '
          'keyboard focus, so its step buttons are its keyboard (FL-120); '
          'and a CupertinoButton disabled at a limit is not reported as '
          'disabled (FL-001) and hands keyboard focus to the control '
          'focused before it (FL-633).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'On the web an adjustable control has no name: Flutter 3.47 makes '
      'every one a slider element and puts the label on an element around it '
      '(limitation FL-028, fixed in Flutter 3.50 according to its source). '
      'There is no workaround in the SDK. Besides that, the numbers of its '
      'range in the page are stand-ins (FL-125), a CupertinoSlider takes no '
      'keyboard focus (FL-120), and a CupertinoButton is not pressed by '
      'Enter (FL-002), is not reported as disabled (FL-001) and loses focus '
      'when it is disabled at a limit (FL-633).',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Adjustable Action',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AdjustableAction.md',
    ),
    SourceLink(
      'Apple: accessibilityIncrement()',
      'https://developer.apple.com/documentation/objectivec/nsobject-swift.class/accessibilityincrement()',
    ),
    SourceLink(
      'ARIA APG: Slider pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/slider/',
    ),
    SourceLink(
      'MDN: aria-valuetext',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext',
    ),
    SourceLink(
      'Flutter API: Slider.divisions',
      'https://api.flutter.dev/flutter/material/Slider/divisions.html',
    ),
    SourceLink(
      'Flutter API: Slider.semanticFormatterCallback',
      'https://api.flutter.dev/flutter/material/Slider/semanticFormatterCallback.html',
    ),
    SourceLink(
      'Flutter API: CupertinoSlider',
      'https://api.flutter.dev/flutter/cupertino/CupertinoSlider-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.increasedValue',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/increasedValue.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Material slider that moves one text size a step',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino slider read in words, with step buttons',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-stuck-step',
      title: 'Slider whose step is too small to change it',
      variant: ExampleVariant.material,
      defect:
          'Swiping up or down with a screen reader, or pressing an arrow '
          'key, does nothing: the text size stays Medium. Only a tap or a '
          'drag changes it. On the web the slider has no name either, a '
          'limitation of the widget (FL-028) that cannot be separated from '
          'it.',
      builder: (_) => const BadStuckStep(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-adjust',
      title: 'Slider read as plain text',
      variant: ExampleVariant.cupertino,
      defect:
          'The slider is read as text, only its name and its value: nothing '
          'says it can be adjusted, and swiping up or down does not change it. '
          'Not part of this defect: at Extra large its button Larger, and at '
          'Small its Smaller, is not reported as disabled, a limitation of '
          'the widget (FL-001).',
      builder: (_) => const BadNoAdjust(),
    ),
    TechniqueExample.bad(
      slug: 'bad-next-value',
      title: 'Slider that says a percentage after each step on Android',
      variant: ExampleVariant.cupertino,
      defect:
          'After the adjust action TalkBack\'s swipe up sends, from Medium, '
          'the screen says "Large" and TalkBack says "67%". This is on '
          'Android only: iOS and the web say the value the slider then has. '
          'Not part of this defect, but limitations of the widgets: on the '
          'web the slider has no name (FL-028), and a step button at its '
          'limit is not reported as disabled (FL-001).',
      builder: (_) => const BadNextValue(),
    ),
  ],
);

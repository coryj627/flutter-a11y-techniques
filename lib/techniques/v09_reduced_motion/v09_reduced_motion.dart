import '../../catalog/technique.dart';
import 'examples.dart';

/// V09 Reduced motion and animation control. Spec:
/// docs/specs/V09-reduced-motion.md. Doc: docs/techniques/V09.md.
final v09ReducedMotion = Technique(
  id: 'V09',
  title: 'Reduced motion and animation control',
  group: TechniqueGroup.visual,
  summary:
      'Motion that starts by itself and lasts more than five seconds has a '
      'control that pauses it and stops when the platform asks for less '
      'motion, and nothing flashes more than three times a second.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Remove animations sets disableAnimations. A repeating animation '
          'does not stop for it by itself (limitation FL-590): the examples '
          'pause theirs.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Reduce Motion sets only reduceMotion, which the examples read '
      '(FL-502). Dim Flashing Lights reaches no Flutter app (FL-025), so '
      'flashing content cannot stop for it.',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'prefers-reduced-motion sets both flags. A repeating animation '
          'does not stop for it by itself (limitation FL-590): the examples '
          'pause theirs.',
    ),
  },
  wcag: const [
    WcagCriterion('2.2.2', 'Pause, Stop, Hide', 'pause-stop-hide'),
    WcagCriterion(
      '2.3.1',
      'Three Flashes or Below Threshold',
      'three-flashes-or-below-threshold',
    ),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Reduce Motion',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ReduceMotion.md',
    ),
    SourceLink(
      'iOS SwiftUI: Dim Flashing Lights',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DimFlashingLights.md',
    ),
    SourceLink(
      'Android View: Animation Control',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/AnimationControl.md',
    ),
    SourceLink(
      'Understanding 2.2.2 Pause, Stop, Hide',
      'https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html',
    ),
    SourceLink(
      'Understanding 2.3.1 Three Flashes or Below Threshold',
      'https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html',
    ),
    SourceLink(
      'Flutter API: RepeatingAnimationBuilder',
      'https://api.flutter.dev/flutter/widgets/RepeatingAnimationBuilder-class.html',
    ),
    SourceLink(
      'Flutter API: MediaQueryData.disableAnimations',
      'https://api.flutter.dev/flutter/widgets/MediaQueryData/disableAnimations.html',
    ),
    SourceLink(
      'Flutter API: AccessibilityFeatures.reduceMotion',
      'https://api.flutter.dev/flutter/dart-ui/AccessibilityFeatures/reduceMotion.html',
    ),
    SourceLink(
      'Flutter API: AnimationBehavior',
      'https://api.flutter.dev/flutter/animation/AnimationBehavior.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-pause',
      title: 'Animation with a pause button',
      variant: ExampleVariant.material,
      builder: (_) => const GoodPause(),
    ),
    TechniqueExample.good(
      slug: 'good-blink',
      title: 'Light that blinks once a second',
      variant: ExampleVariant.material,
      builder: (_) => const GoodBlink(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-pause',
      title: 'Animation with no pause',
      variant: ExampleVariant.widgets,
      defect: 'The van moves and cannot be paused.',
      builder: (_) => const BadNoPause(),
    ),
    TechniqueExample.bad(
      slug: 'bad-ignores-setting',
      title: 'Animation that ignores the setting',
      variant: ExampleVariant.material,
      defect: 'It moves when the system asks for less motion.',
      builder: (_) => const BadIgnoresSetting(),
    ),
    TechniqueExample.bad(
      slug: 'bad-fast-flash',
      title: 'Light that flashes fast',
      variant: ExampleVariant.material,
      defect: 'The light flashes four times a second.',
      builder: (_) => const BadFastFlash(),
    ),
  ],
);

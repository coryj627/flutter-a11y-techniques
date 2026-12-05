import '../../catalog/technique.dart';
import 'examples.dart';

/// V07 Device orientation. Spec: docs/specs/V07-device-orientation.md.
/// Doc: docs/techniques/V07.md.
final v07DeviceOrientation = Technique(
  id: 'V07',
  title: 'Device orientation',
  group: TechniqueGroup.visual,
  summary:
      'Content turns with the device and can be seen and used in portrait '
      'and in landscape: no screen is locked to one orientation, drawn on '
      'its side, or replaced in the other.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Measured at 320 by 640 dp, turned with the user rotation and '
          'auto-rotate off. A lock is honoured.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Measured on the iPhone 17 simulator, turned with '
          'XCUIDevice.orientation. A lock is honoured.',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'Measured as a viewport of 320 by 640 turned to 640 by 320. A lock '
          'is passed to the browser (screen.orientation.lock); on a desktop '
          'browser it has no effect on the viewport (Chromium resolves it, '
          'WebKit leaves it pending). A phone\'s browser was not measured.',
    ),
  },
  wcag: const [WcagCriterion('1.3.4', 'Orientation', 'orientation')],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Device Orientation',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DeviceOrientation.md',
    ),
    SourceLink(
      'Android View: Device Orientation',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/DeviceOrientation.md',
    ),
    SourceLink(
      'Understanding 1.3.4 Orientation',
      'https://www.w3.org/WAI/WCAG22/Understanding/orientation.html',
    ),
    SourceLink(
      'WCAG failure F97: locking the orientation',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F97',
    ),
    SourceLink(
      'WCAG failure F100: a message to turn the device',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F100',
    ),
    SourceLink(
      'ACT rule b33eff: orientation not restricted by CSS transforms',
      'https://www.w3.org/WAI/standards-guidelines/act/rules/b33eff/',
    ),
    SourceLink(
      'Flutter API: SystemChrome.setPreferredOrientations',
      'https://api.flutter.dev/flutter/services/SystemChrome/setPreferredOrientations.html',
    ),
    SourceLink(
      'Flutter API: MediaQuery.orientationOf',
      'https://api.flutter.dev/flutter/widgets/MediaQuery/orientationOf.html',
    ),
    SourceLink(
      'Flutter API: OrientationBuilder',
      'https://api.flutter.dev/flutter/widgets/OrientationBuilder-class.html',
    ),
    SourceLink(
      'Flutter API: RotatedBox',
      'https://api.flutter.dev/flutter/widgets/RotatedBox-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-follows-device',
      title: 'Layout that follows the device',
      variant: ExampleVariant.material,
      builder: (_) => const GoodFollowsDevice(),
    ),
    TechniqueExample.bad(
      slug: 'bad-locked-portrait',
      title: 'Screen locked to portrait',
      variant: ExampleVariant.material,
      defect: 'On Android and iOS, the screen stays in portrait.',
      builder: (_) => const BadLockedPortrait(),
    ),
    TechniqueExample.bad(
      slug: 'bad-rotated',
      title: 'Layout turned on its side',
      variant: ExampleVariant.material,
      defect: 'In portrait the content is drawn on its side.',
      builder: (_) => const BadRotated(),
    ),
    TechniqueExample.bad(
      slug: 'bad-portrait-message',
      title: 'Message in landscape',
      variant: ExampleVariant.material,
      defect: 'In landscape a message replaces the content.',
      builder: (_) => const BadPortraitMessage(),
    ),
  ],
);

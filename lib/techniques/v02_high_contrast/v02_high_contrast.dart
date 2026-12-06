import '../../catalog/technique.dart';
import 'examples.dart';

/// V02 High contrast preference. Spec: docs/specs/V02-high-contrast.md.
/// Doc: docs/techniques/V02.md.
final v02HighContrast = Technique(
  id: 'V02',
  title: 'High contrast preference',
  group: TechniqueGroup.visual,
  summary:
      'When the user asks the system for more contrast, the app answers '
      'with colours of more contrast, and its text keeps 4.5:1 or more in '
      'light and dark either way.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Only the contrast level of Android 14 and later reaches the app, and '
      'a change of it starts the app again, losing what it held in memory; '
      '"High contrast text" sets nothing (V12, FL-504). The medium level is '
      'told as high, so it cannot be answered as medium (FL-520). No '
      'documented parameter fills either gap. Both good examples answer the '
      'level, measured from the emulator\'s screenshots.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Increase Contrast reaches the app while it runs. Measured from the '
          'simulator\'s screenshots.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Only forced colours set the high-contrast flag: '
      'prefers-contrast: more, which a system\'s contrast setting sets, '
      'reaches no app (V12, FL-501), and no documented parameter reads it. '
      'Under forced colours Flutter draws its own colours, not the user\'s '
      '(FL-521).',
    ),
  },
  wcag: const [
    WcagCriterion('1.4.3', 'Contrast (Minimum)', 'contrast-minimum'),
    WcagCriterion('1.4.6', 'Contrast (Enhanced)', 'contrast-enhanced'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Increase Contrast',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/IncreaseContrast.md',
    ),
    SourceLink(
      'Understanding 1.4.3 Contrast (Minimum)',
      'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
    ),
    SourceLink(
      'Understanding 1.4.6 Contrast (Enhanced)',
      'https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html',
    ),
    SourceLink(
      'WCAG technique G174: Providing a control with a sufficient contrast '
          'ratio that allows users to switch to a presentation that uses '
          'sufficient contrast',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G174',
    ),
    SourceLink(
      'MDN: forced-colors',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors',
    ),
    SourceLink(
      'MDN: prefers-contrast',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast',
    ),
    SourceLink(
      'Flutter API: MediaQueryData.highContrast',
      'https://api.flutter.dev/flutter/widgets/MediaQueryData/highContrast.html',
    ),
    SourceLink(
      'Flutter API: MediaQuery.highContrastOf',
      'https://api.flutter.dev/flutter/widgets/MediaQuery/highContrastOf.html',
    ),
    SourceLink(
      'Flutter API: MaterialApp.highContrastTheme',
      'https://api.flutter.dev/flutter/material/MaterialApp/highContrastTheme.html',
    ),
    SourceLink(
      'Flutter API: MaterialApp.highContrastDarkTheme',
      'https://api.flutter.dev/flutter/material/MaterialApp/highContrastDarkTheme.html',
    ),
    SourceLink(
      'Flutter API: ColorScheme.fromSeed',
      'https://api.flutter.dev/flutter/material/ColorScheme/ColorScheme.fromSeed.html',
    ),
    SourceLink(
      'Flutter API: ColorScheme.highContrastLight',
      'https://api.flutter.dev/flutter/material/ColorScheme/ColorScheme.highContrastLight.html',
    ),
    SourceLink(
      'Flutter API: CupertinoDynamicColor.withBrightnessAndContrast',
      'https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor/CupertinoDynamicColor.withBrightnessAndContrast.html',
    ),
    SourceLink(
      'Flutter API: ThemeData.useSystemColors',
      'https://api.flutter.dev/flutter/material/ThemeData/useSystemColors.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Theme with more contrast on request',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino grey with a contrast variant',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-ignores-preference',
      title: 'Theme that ignores the request',
      variant: ExampleVariant.material,
      defect: 'Asking for more contrast changes nothing.',
      builder: (_) => const BadIgnoresPreference(),
    ),
    TechniqueExample.bad(
      slug: 'bad-hovered-error',
      title: 'Field in error under the contrast theme',
      variant: ExampleVariant.material,
      defect: 'With more contrast, hovering hides the label.',
      builder: (_) => const BadHoveredError(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-contrast-variant',
      title: 'Cupertino grey with no contrast variant',
      variant: ExampleVariant.cupertino,
      defect: 'Asking for more contrast changes nothing.',
      builder: (_) => const BadNoContrastVariant(),
    ),
  ],
);

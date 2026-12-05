import '../../catalog/technique.dart';
import 'examples.dart';

/// V03 Dark and light themes. Spec: docs/specs/V03-dark-light-themes.md.
/// Doc: docs/techniques/V03.md.
final v03DarkLightThemes = Technique(
  id: 'V03',
  title: 'Dark and light themes',
  group: TechniqueGroup.visual,
  summary:
      'The app follows the system\'s light or dark appearance, also when it '
      'changes while the app runs, and its text and pictures keep their '
      'contrast in both.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Measured from the emulator\'s screenshots in light and dark mode, '
          'and on a change while the app ran.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Measured from the simulator\'s screenshots in light and dark mode, '
          'and on a change while the app ran.',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'Measured from Chromium\'s screenshots under the browser\'s light '
          'and dark colour scheme, and on a change while the app ran.',
    ),
  },
  wcag: const [
    WcagCriterion('1.4.3', 'Contrast (Minimum)', 'contrast-minimum'),
    WcagCriterion('1.4.11', 'Non-text Contrast', 'non-text-contrast'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Dark Mode',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DarkMode.md',
    ),
    SourceLink(
      'Android View: Dark Theme',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/DarkTheme.md',
    ),
    SourceLink(
      'Android Compose: Dark and Light Themes',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/app/src/main/java/com/cvshealth/accessibility/apps/composeaccessibilitytechniques/ui/dark_and_light_themes/DarkAndLightThemes.kt',
    ),
    SourceLink(
      'Understanding 1.4.3 Contrast (Minimum)',
      'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
    ),
    SourceLink(
      'Understanding 1.4.11 Non-text Contrast',
      'https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html',
    ),
    SourceLink(
      'Flutter API: MaterialApp.darkTheme',
      'https://api.flutter.dev/flutter/material/MaterialApp/darkTheme.html',
    ),
    SourceLink(
      'Flutter API: MaterialApp.themeMode',
      'https://api.flutter.dev/flutter/material/MaterialApp/themeMode.html',
    ),
    SourceLink(
      'Flutter API: Theme',
      'https://api.flutter.dev/flutter/material/Theme-class.html',
    ),
    SourceLink(
      'Flutter API: Theme.brightnessOf',
      'https://api.flutter.dev/flutter/material/Theme/brightnessOf.html',
    ),
    SourceLink(
      'Flutter API: CupertinoDynamicColor.resolveFrom',
      'https://api.flutter.dev/flutter/cupertino/CupertinoDynamicColor/resolveFrom.html',
    ),
    SourceLink(
      'Flutter API: Image.color',
      'https://api.flutter.dev/flutter/widgets/Image/color.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Text in the theme\'s colours',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino colour resolved',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.good(
      slug: 'good-tinted-image',
      title: 'Picture in the theme\'s colour',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodTintedImage(),
    ),
    TechniqueExample.good(
      slug: 'good-section-theme',
      title: 'Section theme that keeps the mode',
      variant: ExampleVariant.material,
      builder: (_) => const GoodSectionTheme(),
    ),
    TechniqueExample.bad(
      slug: 'bad-hard-coded',
      title: 'Text in a fixed colour',
      variant: ExampleVariant.material,
      defect: 'In dark mode the first line is black on the dark page.',
      builder: (_) => const BadHardCoded(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unresolved',
      title: 'Cupertino colour not resolved',
      variant: ExampleVariant.cupertino,
      defect: 'In dark mode the second line stays black.',
      builder: (_) => const BadUnresolved(),
    ),
    TechniqueExample.bad(
      slug: 'bad-image',
      title: 'Picture drawn for a light page',
      variant: ExampleVariant.widgets,
      defect: 'In dark mode the black picture is lost on the page.',
      builder: (_) => const BadImage(),
    ),
    TechniqueExample.bad(
      slug: 'bad-forced-light',
      title: 'Section theme fixed to light',
      variant: ExampleVariant.material,
      defect: 'In dark mode the section stays light.',
      builder: (_) => const BadForcedLight(),
    ),
    TechniqueExample.bad(
      slug: 'bad-half-theme',
      title: 'Section theme Cupertino ignores',
      variant: ExampleVariant.material,
      defect: 'In dark mode the tile is white on the light section.',
      builder: (_) => const BadHalfTheme(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// S07 Landmarks and regions. Spec: docs/specs/S07-landmarks-regions.md. Doc:
/// docs/techniques/S07.md.
final s07LandmarksRegions = Technique(
  id: 'S07',
  title: 'Landmarks and regions',
  group: TechniqueGroup.semantics,
  summary:
      'Each section of a page that the layout sets apart is a landmark that '
      'says what it is, so that a screen reader can list the sections and '
      'jump to one. Two landmarks of one role have names that tell them '
      'apart.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Nothing says that a section is a landmark: a landmark role changes '
      'nothing in the tree or in what TalkBack says (limitation FL-019). A '
      'landmark\'s name is a stop of its own that says the name and nothing '
      'else (FL-320). No workaround was found. Headings are what a TalkBack '
      'user can move by, and every section of the examples has one or is '
      'next to one.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Nothing says that a section is a landmark (limitation FL-019), and a '
      'landmark\'s name is a stop of its own, not heard with the first thing '
      'in the section (FL-320). No workaround was found. Measured with '
      'earlier probes; these examples have not been run on iOS.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No way to a search landmark was found, one of the eight (limitation '
      'FL-900). The other seven work in Chromium\'s tree. Main, navigation, '
      'complementary, content info, region and form are roles; the banner is '
      'a container with the header flag. Flutter\'s Form widget is no '
      'landmark, since it cannot be given a name (FL-901). '
      'VoiceOver has not been recorded, and other browsers were not measured.',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
    WcagCriterion('2.4.1', 'Bypass Blocks', 'bypass-blocks'),
  ],
  sources: const [
    SourceLink(
      'APG: Landmark Regions',
      'https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/',
    ),
    SourceLink(
      'MDN: landmark role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/landmark_role',
    ),
    SourceLink(
      'MDN: main role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/main_role',
    ),
    SourceLink(
      'MDN: complementary role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/complementary_role',
    ),
    SourceLink(
      'MDN: contentinfo role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/contentinfo_role',
    ),
    SourceLink(
      'MDN: region role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/region_role',
    ),
    SourceLink(
      'MDN: form role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/form_role',
    ),
    SourceLink(
      'MDN: banner role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/banner_role',
    ),
    SourceLink(
      'MDN: search role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/search_role',
    ),
    SourceLink(
      'iOS SwiftUI: Containers',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Containers.md',
    ),
    SourceLink(
      'Flutter: Web accessibility',
      'https://docs.flutter.dev/ui/accessibility/web-accessibility',
    ),
    SourceLink(
      'Flutter API: SemanticsRole',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.header',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/header.html',
    ),
    SourceLink(
      'Flutter API: Form',
      'https://api.flutter.dev/flutter/widgets/Form-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-page',
      title: 'Page in five landmarks',
      variant: ExampleVariant.material,
      builder: (_) => const GoodPage(),
    ),
    TechniqueExample.good(
      slug: 'good-named-regions',
      title: 'Regions named by their headings',
      variant: ExampleVariant.material,
      builder: (_) => const GoodNamedRegions(),
    ),
    TechniqueExample.good(
      slug: 'good-form',
      title: 'Form with a name',
      variant: ExampleVariant.material,
      builder: (_) => const GoodForm(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-landmarks',
      title: 'Page with no landmarks',
      variant: ExampleVariant.material,
      defect:
          'Only the layout shows the page\'s sections: a screen reader has no '
          'landmark to list or jump to.',
      builder: (_) => const BadNoLandmarks(),
    ),
    TechniqueExample.bad(
      slug: 'bad-main-round-all',
      title: 'Main landmark round the whole screen',
      variant: ExampleVariant.material,
      defect:
          'A jump to the main content lands on the app bar, with the '
          'navigation still to pass.',
      builder: (_) => const BadMainRoundAll(),
    ),
    TechniqueExample.bad(
      slug: 'bad-same-name',
      title: 'Two regions with one name',
      variant: ExampleVariant.material,
      defect:
          'Both regions are called "Details": nothing in a list of landmarks '
          'tells one from the other.',
      builder: (_) => const BadSameName(),
    ),
    TechniqueExample.bad(
      slug: 'bad-form-no-name',
      title: 'Form with no name',
      variant: ExampleVariant.material,
      defect: 'The form has no name, so it is not a landmark.',
      builder: (_) => const BadFormNoName(),
    ),
  ],
);

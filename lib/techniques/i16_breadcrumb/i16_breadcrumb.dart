import '../../catalog/technique.dart';
import 'examples.dart';

/// I16 Breadcrumb. Spec: docs/specs/I16-breadcrumb.md. Doc:
/// docs/techniques/I16.md.
final i16Breadcrumb = Technique(
  id: 'I16',
  title: 'Breadcrumb',
  group: TechniqueGroup.interaction,
  summary:
      'A breadcrumb trail is a named landmark that holds the way down to the '
      'current page: a list of the pages above it, in order, each of which '
      'opens its page, and the current page last.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'TalkBack reads the name "Breadcrumb", "In list", each crumb as a '
          'button and the current page as text, in order. The good examples '
          'also meet smaller limitations: nothing says that the trail is a '
          'landmark (FL-019), its name is a stop of its own (FL-320), and '
          'the list has no size (FL-311).',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'VoiceOver reads each crumb as a button and the current page as text, '
      'in order. But Flutter has no group that VoiceOver names: the name '
      '"Breadcrumb" is a stop of its own before the crumbs, and the first '
      'crumb is read without it (limitation FL-320). There is no '
      'workaround. The good examples also meet smaller limitations: nothing '
      'says that the trail is a landmark (FL-019) or that the crumbs are a '
      'list (FL-310).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No Flutter widget makes a link (limitation FL-221), and there is no '
      'breadcrumb widget (FL-840), so the crumbs are buttons. A link can be '
      'made by hand with Semantics(link: true, linkUrl:), as C03 does. '
      'VoiceOver in Chromium says "Home button 1 of 3". The rest works: it '
      'says "Breadcrumb navigation", "list 3 items" and the current page as '
      '"Watering cans 3 of 3", in order, and the Tab key works. The '
      'Cupertino example also meets a limitation of its buttons: Enter does '
      'nothing (FL-002). Other browsers were not measured.',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
    WcagCriterion('2.4.8', 'Location', 'location'),
  ],
  sources: const [
    SourceLink(
      'APG: Breadcrumb pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/',
    ),
    SourceLink(
      'APG: Breadcrumb example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/examples/breadcrumb/',
    ),
    SourceLink(
      'WCAG technique G65: Providing a breadcrumb trail',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G65',
    ),
    SourceLink(
      'WCAG technique ARIA26: aria-current',
      'https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA26',
    ),
    SourceLink(
      'MDN: The navigation section element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav',
    ),
    SourceLink(
      'MDN: The ordered list element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/ol',
    ),
    SourceLink(
      'MDN: Breadcrumb navigation recipe',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/How_to/Layout_cookbook/Breadcrumb_navigation',
    ),
    SourceLink(
      'MDN: aria-current',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current',
    ),
    SourceLink(
      'iOS SwiftUI: Grouping Controls',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/GroupingControls.md',
    ),
    SourceLink(
      'Understanding 2.4.8 Location',
      'https://www.w3.org/WAI/WCAG22/Understanding/location.html',
    ),
    SourceLink(
      'Flutter API: SemanticsRole',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
    SourceLink(
      'Flutter API: TextButton',
      'https://api.flutter.dev/flutter/material/TextButton-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoButton',
      'https://api.flutter.dev/flutter/cupertino/CupertinoButton-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Trail of text buttons',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Trail of Cupertino buttons',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-current-looks-only',
      title: 'Current page as one more crumb',
      variant: ExampleVariant.material,
      defect:
          'Only weight and colour tell the current page from the pages above '
          'it: a screen reader reads it as one more button.',
      builder: (_) => const BadCurrentLooksOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-landmark',
      title: 'Crumbs with no landmark or name',
      variant: ExampleVariant.material,
      defect: 'Nothing says that the crumbs are a breadcrumb trail.',
      builder: (_) => const BadNoLandmark(),
    ),
  ],
);

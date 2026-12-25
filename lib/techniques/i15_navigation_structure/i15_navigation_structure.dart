import '../../catalog/technique.dart';
import 'examples.dart';

/// I15 Navigation structure. Spec: docs/specs/I15-navigation-structure.md.
/// Doc: docs/techniques/I15.md.
final i15NavigationStructure = Technique(
  id: 'I15',
  title: 'Navigation structure',
  group: TechniqueGroup.interaction,
  summary:
      'The app\'s main destinations are one group, in the same order on '
      'every screen. Each has a name and a role, says whether it is the '
      'current one, and works from the keyboard, and the group can be '
      'skipped.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No bar gives everything the Compose reference asks for. A '
      'NavigationBar\'s destinations are in no list, even with a list role '
      'round the bar (limitation FL-850), and at its defaults its labels '
      'stop growing at 130% of the text size (FL-550). A '
      'BottomNavigationBar\'s are in a list once it has that role, and at '
      'its defaults its labels do not grow at all (FL-550). Font sizes '
      'computed from the page\'s own scaler do lift both, a custom solution '
      'that is not built. Name, state, order and keyboard work. The good example also '
      'meets smaller limitations: the pane title stays the first screen\'s '
      '(FL-305), the landmark does nothing (FL-019), and each destination is '
      'a Tab stop of its own (FL-852).',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'VoiceOver says each destination\'s name, place, whether it is '
          'selected, and "Button". On the simulator, the first way back '
          'from the bar after a destination is opened can pass over the new '
          'title; the next way through reads it. The good example also meets '
          'smaller limitations: a destination is a button and the bar is no '
          'tab bar (FL-850), each destination is a Tab stop of its own '
          '(FL-852), a new screen\'s title is not said when it opens '
          '(FL-302), the landmark does nothing (FL-019), and the labels stop '
          'growing at 130% of the text size (FL-550).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'A NavigationBar\'s destinations are tabs and a BottomNavigationBar\'s '
      'are buttons: neither gives links (limitation FL-831). '
      'Landmark, name, current one, order and Tab key work. The good example '
      'also meets the limitations of NavigationBar\'s tabs: no tab panels '
      '(FL-830), a tab list with no name (FL-851), no arrow keys (FL-852), '
      'and labels that stop growing at 130% of the text size (FL-550). After '
      'Back the browser keeps the closed screen\'s title (FL-300).',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('2.4.1', 'Bypass Blocks', 'bypass-blocks'),
    WcagCriterion('3.2.3', 'Consistent Navigation', 'consistent-navigation'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Navigation',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Navigation.md',
    ),
    SourceLink(
      'Android Compose: NavigationBar Layouts',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/NavigationBarLayouts.md',
    ),
    SourceLink(
      'MDN: The navigation section element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav',
    ),
    SourceLink(
      'MDN: ARIA navigation role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/navigation_role',
    ),
    SourceLink(
      'Understanding 2.4.1 Bypass Blocks',
      'https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html',
    ),
    SourceLink(
      'Understanding 3.2.3 Consistent Navigation',
      'https://www.w3.org/WAI/WCAG22/Understanding/consistent-navigation.html',
    ),
    SourceLink(
      'WCAG technique G61: repeated components in the same order',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G61',
    ),
    SourceLink(
      'WCAG technique ARIA11: landmarks',
      'https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11',
    ),
    SourceLink(
      'WCAG technique ARIA26: aria-current',
      'https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA26',
    ),
    SourceLink(
      'Flutter API: NavigationBar',
      'https://api.flutter.dev/flutter/material/NavigationBar-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsRole.navigation',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-navigation-bar',
      title: 'Navigation bar',
      variant: ExampleVariant.material,
      builder: (_) => const GoodNavigationBar(),
    ),
    TechniqueExample.bad(
      slug: 'bad-order-changes',
      title: 'Destinations that change order',
      variant: ExampleVariant.material,
      defect: 'The destinations are in a different order on each screen.',
      builder: (_) => const BadOrderChanges(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-current',
      title: 'Navigation of plain buttons',
      variant: ExampleVariant.material,
      defect:
          'A screen reader is not told which destination is the current one.',
      builder: (_) => const BadNoCurrent(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-bypass',
      title: 'Navigation before every page',
      variant: ExampleVariant.material,
      defect:
          'Nothing lets the user skip the repeated destinations: they have '
          'no landmark, and the page\'s title is not a heading.',
      builder: (_) => const BadNoBypass(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// C07 Tabs.
/// Spec: docs/specs/C07-tabs.md.
/// Doc: docs/techniques/C07.md.
final c07Tabs = Technique(
  id: 'C07',
  title: 'Tabs',
  group: TechniqueGroup.components,
  summary:
      'Tabs that say their name and which is open, each with a panel that has '
      "its tab's name and keeps its own structure.",
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'A tab has its name, its place and its open state but no role, and the '
      'bar and the panel have none (FL-850). Not the reason, but the good '
      "examples meet them too: a group's name and a panel's are read as items "
      'of their own (FL-320), each tab is a Tab stop of its own (FL-852), and '
      "a panel takes its tab's name only when the app gives it (FL-853).",
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'A tab has its name, its place and its open state but no role, and the '
      'bar and the panel have none (FL-850). The name of the group round the '
      'tabs is read as an item of its own, not with them (FL-320). Not the '
      'reason, but the good examples meet them too: each tab is a Tab stop of '
      "its own (FL-852), a panel takes its tab's name only when the app gives "
      'it (FL-853), and in the simulator VoiceOver stops once with no speech '
      'where the bar scrolls (FL-855).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The tab list cannot be named (FL-851). Each tab is a Tab stop, and '
      'the arrow keys, Home and End do nothing (FL-852). Nothing ties a tab '
      'to its panel (FL-853).',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Tabs',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Tabs.md',
    ),
    SourceLink(
      'Android Compose: Tab Rows',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/TabRows.md',
    ),
    SourceLink(
      'ARIA APG: Tabs pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/tabs/',
    ),
    SourceLink(
      'MDN: tab role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tab_role',
    ),
    SourceLink(
      'MDN: tablist role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tablist_role',
    ),
    SourceLink(
      'MDN: tabpanel role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tabpanel_role',
    ),
    SourceLink(
      'Flutter API: TabBar',
      'https://api.flutter.dev/flutter/material/TabBar-class.html',
    ),
    SourceLink(
      'Flutter API: Tab',
      'https://api.flutter.dev/flutter/material/Tab-class.html',
    ),
    SourceLink(
      'Flutter API: TabBarView',
      'https://api.flutter.dev/flutter/material/TabBarView-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoTabBar',
      'https://api.flutter.dev/flutter/cupertino/CupertinoTabBar-class.html',
    ),
    SourceLink(
      'Flutter API: Semantics.explicitChildNodes',
      'https://api.flutter.dev/flutter/widgets/Semantics/explicitChildNodes.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A TabBar, each panel named by its tab',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-scrollable-icons',
      title: 'Icon tabs with names, one with a count',
      variant: ExampleVariant.material,
      builder: (_) => const GoodScrollableIcons(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-selected-state',
      title: 'Text buttons used as tabs',
      variant: ExampleVariant.material,
      defect:
          'Nothing says which panel is open: the line under the open tab is '
          'only drawn. (On the web the buttons have no tab role either, which '
          'cannot be separated here.)',
      builder: (_) => const BadNoSelectedState(),
    ),
    TechniqueExample.bad(
      slug: 'bad-panel-merged',
      title: 'A panel whose parts are one item',
      variant: ExampleVariant.material,
      defect:
          "The panel's heading and its two texts are one item: one long "
          "heading on Android and iOS, the panel's name on the web. Nothing "
          "gives the panel its tab's name either; both come from putting the "
          'page straight into the TabBarView.',
      builder: (_) => const BadPanelMerged(),
    ),
    TechniqueExample.bad(
      slug: 'bad-cupertino-tab-bar',
      title: 'CupertinoTabBar and the keyboard',
      variant: ExampleVariant.cupertino,
      defect:
          "Flutter's Tab key never reaches the tabs. (On Android and iOS, "
          "opening a tab also loses a screen reader's place. On the web the "
          'tabs are also buttons with aria-current, in no tab list, and the '
          'panel is no tab panel. Neither can be separated here.)',
      builder: (_) => const BadCupertinoTabBar(),
    ),
  ],
);

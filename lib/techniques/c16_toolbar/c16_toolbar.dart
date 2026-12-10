import '../../catalog/technique.dart';
import 'examples.dart';

/// C16 Toolbar. Spec: docs/specs/C16-toolbar.md. Doc: docs/techniques/C16.md.
final c16Toolbar = Technique(
  id: 'C16',
  title: 'Toolbar',
  group: TechniqueGroup.components,
  summary:
      'A toolbar groups a few controls, each named and reachable from the '
      'keyboard; on the web it is one container with the toolbar role and a '
      'name, one Tab stop, with the arrow keys moving between its controls. '
      'Flutter\'s toolbar is the AppBar: its actions are named buttons, and '
      'on the web it is no toolbar.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.limitation(
      'The iOS reference asks for the large content viewer on a toolbar\'s '
      'buttons, so that people who use large text can read a button that '
      'does not grow. Flutter has no large content viewer (FL-025), and no '
      'workaround. The buttons are named, and the arrow keys move between '
      'them.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Flutter has no toolbar role (FL-790): the AppBar is no container of '
      'its own on the web, and a named Semantics container is a group. '
      'Every button of a toolbar is a Tab stop of its own, with no '
      'parameter to make the toolbar one stop (FL-791), and the arrow keys '
      'scroll the page unless the app maps them to DirectionalFocusIntent, '
      'as good-widgets does. There is no workaround for the role or the '
      'single Tab stop.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Toolbars',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Toolbars.md',
    ),
    SourceLink(
      'APG: Toolbar pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/',
    ),
    SourceLink(
      'MDN: ARIA toolbar role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/toolbar_role',
    ),
    SourceLink(
      'Flutter API: AppBar',
      'https://api.flutter.dev/flutter/material/AppBar-class.html',
    ),
    SourceLink(
      'Flutter API: IconButton.tooltip',
      'https://api.flutter.dev/flutter/material/IconButton/tooltip.html',
    ),
    SourceLink(
      'Flutter API: DirectionalFocusIntent',
      'https://api.flutter.dev/flutter/widgets/DirectionalFocusIntent-class.html',
    ),
    SourceLink(
      'Flutter API: FocusTraversalGroup',
      'https://api.flutter.dev/flutter/widgets/FocusTraversalGroup-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsRole',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'An AppBar whose actions are named icon buttons',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-widgets',
      title: 'A named group of icon buttons, with the arrow keys',
      variant: ExampleVariant.widgets,
      customSolution:
          'The group, its name and the arrow keys on the web are put '
          'together by hand from Semantics, FocusTraversalGroup and '
          'Shortcuts, since Flutter has no toolbar widget for the body of a '
          'screen and no toolbar role (FL-790).',
      builder: (_) => const GoodWidgets(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed',
      title: 'An icon button with no name',
      variant: ExampleVariant.material,
      defect:
          'The Print button has no name: a screen reader says only '
          '"button".',
      builder: (_) => const BadUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-keyboard',
      title: 'Icons that the keyboard cannot reach',
      variant: ExampleVariant.widgets,
      defect:
          'Tab goes past the toolbar, and the keyboard cannot press its '
          'buttons.',
      builder: (_) => const BadNoKeyboard(),
    ),
  ],
);

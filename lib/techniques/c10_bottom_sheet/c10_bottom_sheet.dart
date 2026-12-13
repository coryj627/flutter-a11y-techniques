import '../../catalog/technique.dart';
import 'examples.dart';

/// C10 Bottom sheet.
/// Spec: docs/specs/C10-bottom-sheet.md.
/// Doc: docs/techniques/C10.md.
final c10BottomSheet = Technique(
  id: 'C10',
  title: 'Bottom sheet',
  group: TechniqueGroup.components,
  summary:
      'A modal sheet drawn up from the bottom of the screen is a dialog to '
      'assistive technology, named by its title, with the title as a '
      'heading; focus goes into it when it opens, the screen behind it is '
      'out of reach while it is open, Escape and the platform\'s way back '
      'close it, its drag handle is a button that closes it, and focus goes '
      'back to the control that opened it when it closes.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No bottom sheet gives itself a dialog role or a name from its title '
      '(FL-740): showModalBottomSheet names its route "Dialog", which '
      'TalkBack says as the pane title when it opens, and '
      'showCupertinoModalPopup scopes no route, so TalkBack says nothing. '
      'The good examples add Semantics(role: dialog, scopesRoute, '
      'explicitChildNodes, namesRoute, label:) round the content, the '
      'project\'s own fill, which made the pane title the sheet\'s title on '
      'Android 17 (measured in the widget tests, the Android test, and '
      'TalkBack). There is no workaround with the sheets\' own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'No bottom sheet gives itself a dialog role or a name from its title '
      '(FL-740): the Material sheet\'s route has no name on iOS, and the '
      'Cupertino popup scopes no route. iOS has no dialog role, and '
      'VoiceOver says nothing like one: it goes to the sheet\'s first '
      'element as it opens. The good examples add the same Semantics round '
      'the content as on Android, the project\'s own fill, which names the '
      'route by the title (widget tests) and gives XCUITest an element '
      'labelled by it (iOS 27.2 simulator); VoiceOver did not read that '
      'element. There is no workaround with the sheets\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No bottom sheet gives itself a dialog role or a name from its title '
      '(FL-740): Chromium\'s tree has no dialog, only an element with no '
      'role named "Dialog" or nothing, and the browser\'s focus stays on '
      'flutter-view as the sheet opens (FL-741); with VoiceOver in Chromium '
      'that can leave VoiceOver on the scrim, where VO-Right says the sheet '
      'but never enters it (FL-743). The good examples add the '
      'same Semantics round the content, the project\'s own fill, which gave '
      'a modal dialog named by the title and moved the browser\'s focus to '
      'the title (measured in Chromium), where VoiceOver starts. And while a tooltip still counts as '
      'open after a mouse hover, Flutter takes Escape for the tooltip before '
      'the app\'s default Escape shortcut reaches the sheet (FL-484), so '
      'Escape, the sheet\'s standard way out, can do nothing: measured for '
      'C08\'s dialog, which is closed by the same shortcut, 20 of 20 runs. '
      'The keyboard is not trapped: a second Escape, or Tab to a button of '
      'the sheet and Enter, closes it. There is no workaround with the '
      'sheets\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.4.3', 'Focus Order', 'focus-order'),
    WcagCriterion('2.1.2', 'No Keyboard Trap', 'no-keyboard-trap'),
  ],
  sources: const [
    SourceLink(
      'APG: Dialog (Modal) pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
    ),
    SourceLink(
      'iOS reference: Sheets',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Sheets.md',
    ),
    SourceLink(
      'Android Compose reference: ModalBottomSheet layouts',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/ModalBottomSheetLayouts.md',
    ),
    SourceLink(
      'HTML: the dialog element',
      'https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element',
    ),
    SourceLink(
      'Flutter API: showModalBottomSheet',
      'https://api.flutter.dev/flutter/material/showModalBottomSheet.html',
    ),
    SourceLink(
      'Flutter API: showCupertinoModalPopup',
      'https://api.flutter.dev/flutter/cupertino/showCupertinoModalPopup.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.scopesRoute',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/scopesRoute.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A Material bottom sheet named by its title',
      variant: ExampleVariant.material,
      customSolution:
          'A Semantics built by hand round the sheet\'s content, with the '
          'dialog role, scopesRoute, explicitChildNodes, namesRoute and the '
          'title as its label, gives it the role and the name '
          'showModalBottomSheet does not (FL-740), and on the web moves the '
          'browser\'s focus into it (FL-741).',
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'A Cupertino popup named by its title',
      variant: ExampleVariant.cupertino,
      customSolution:
          'A Semantics built by hand round the popup\'s content, with the '
          'dialog role, scopesRoute, explicitChildNodes, namesRoute and the '
          'title as its label, gives it the role, the route and the name '
          'showCupertinoModalPopup does not (FL-740), and on the web moves '
          'the browser\'s focus into it (FL-741); and an Actions built by '
          'hand round each CupertinoButton so that Enter works on the web '
          '(FL-002).',
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed',
      title: 'A Material bottom sheet as it comes',
      variant: ExampleVariant.material,
      defect: 'The sheet is no dialog named by its title.',
      builder: (_) => const BadUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-not-dismissible',
      title: 'A Material bottom sheet that cannot be dismissed',
      variant: ExampleVariant.material,
      defect:
          'Escape does not close the sheet, and neither does a tap outside '
          'it.',
      builder: (_) => const BadNotDismissible(),
    ),
    TechniqueExample.bad(
      slug: 'bad-persistent',
      title: 'A choice in a persistent bottom sheet',
      variant: ExampleVariant.material,
      defect:
          'The sheet is not modal: the screen behind it stays in reach, and '
          'Escape does not close it.',
      builder: (_) => const BadPersistent(),
    ),
  ],
);

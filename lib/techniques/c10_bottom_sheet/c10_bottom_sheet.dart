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
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.limitation(
      'In Chromium, while a tooltip still counts as open after a mouse '
      'hover, Flutter takes Escape for the tooltip before the app\'s '
      'default Escape shortcut reaches the sheet (limitation FL-484), so '
      'Escape, the sheet\'s standard way out, can do nothing. Measured for '
      'C08\'s dialog, which is closed by the same shortcut: with the mouse '
      'resting on the example screen\'s Back, the first Escape within about '
      '100 ms of opening the dialog from the keyboard left it open in 20 of '
      '20 runs, and with the mouse off the app bar closed it in 10 of 10. '
      'The keyboard is not trapped: a second Escape, or Tab to a button of '
      'the sheet and Enter, closes it. No workaround is built into the '
      'example.',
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
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'A Cupertino popup named by its title',
      variant: ExampleVariant.cupertino,
      customSolution:
          'An Actions built by hand round each CupertinoButton so that Enter '
          'works on the web (FL-002); the popup is showCupertinoModalPopup, '
          'given the dialog role and its title as its name as '
          'good-material\'s sheet is (FL-740).',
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

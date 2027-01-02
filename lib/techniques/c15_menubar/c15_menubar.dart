import '../../catalog/technique.dart';
import 'examples.dart';

/// C15 Menubar. Spec: docs/specs/C15-menubar.md. Doc: docs/techniques/C15.md.
final c15Menubar = Technique(
  id: 'C15',
  title: 'Menubar',
  group: TechniqueGroup.components,
  summary:
      'A menu bar is a row of menus that stays on the screen, such as File '
      'and View. It can be reached and opened from the keyboard, the arrow '
      'keys move along the bar and in its menus, and on the web it has the '
      'menubar role and a name. Flutter\'s MenuBar takes no keyboard focus '
      'while it is closed: the page needs a key of its own that opens it, '
      'such as F10. It has no role of a menu bar, and its items are not '
      'menu items.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Tab goes past a closed MenuBar, so a key of the app\'s own has to '
      'open it (FL-945). Its buttons and plain items have no role; only '
      'checkbox and radio items do (FL-023). Nothing says that a button '
      'opens a menu (FL-775), and Back leaves the screen with a menu open '
      '(FL-481). '
      'There is no workaround for the roles with the widgets\' own '
      'parameters. Measured on Android 17.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Not yet measured on iOS for this technique: this rests on the probes '
      'of batch 0 and of C14. The bar\'s buttons and items are static text, '
      'with no button role (FL-023), and nothing says that a menu is open '
      '(FL-260). Tab goes past a closed MenuBar in the widget tests as iOS, '
      'where accelerators are off too, so a key of the app\'s own has to '
      'open it (FL-945).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The bar is a group and its items are buttons, a checkbox and radio '
      'buttons: no menubar, menu or menuitem role (FL-023), and no '
      'aria-haspopup (FL-775). Tab goes past a closed MenuBar, so a key of '
      'the app\'s own has to open it (FL-945). The browser\'s Back leaves '
      'the page with a menu open (FL-481). There is no workaround for the '
      'roles with the widgets\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'ARIA Authoring Practices Guide: Menu and Menubar pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/menubar/',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Editor menubar example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/menubar/examples/menubar-editor/',
    ),
    SourceLink(
      'MDN: ARIA menubar role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menubar_role',
    ),
    SourceLink(
      'Understanding 2.1.1 Keyboard',
      'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html',
    ),
    SourceLink(
      'Flutter API: MenuBar',
      'https://api.flutter.dev/flutter/material/MenuBar-class.html',
    ),
    SourceLink(
      'Flutter API: SubmenuButton',
      'https://api.flutter.dev/flutter/material/SubmenuButton-class.html',
    ),
    SourceLink(
      'Flutter API: CallbackShortcuts',
      'https://api.flutter.dev/flutter/widgets/CallbackShortcuts-class.html',
    ),
    SourceLink(
      'Flutter API: ShortcutRegistrar',
      'https://api.flutter.dev/flutter/widgets/ShortcutRegistrar-class.html',
    ),
    SourceLink(
      'Google Chrome Help: Chrome keyboard shortcuts',
      'https://support.google.com/chrome/answer/157179',
    ),
    SourceLink(
      'Flutter API: MenuAcceleratorLabel',
      'https://api.flutter.dev/flutter/material/MenuAcceleratorLabel-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-shortcut',
      title: 'MenuBar that F10 opens',
      variant: ExampleVariant.material,
      builder: (_) => const GoodShortcut(),
    ),
    TechniqueExample.good(
      slug: 'good-accelerators',
      title: 'MenuBar with F10 and Alt letters',
      variant: ExampleVariant.material,
      builder: (_) => const GoodAccelerators(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-shortcut',
      title: 'MenuBar as it comes',
      variant: ExampleVariant.material,
      defect:
          'No key opens the menus: Tab goes past the bar, and someone who '
          'uses only a keyboard cannot reach any command in it.',
      builder: (_) => const BadNoShortcut(),
    ),
    TechniqueExample.bad(
      slug: 'bad-accelerators-only',
      title: 'MenuBar with Alt letters only',
      variant: ExampleVariant.material,
      defect:
          'On Android, an iPhone, an iPad and a Mac no key opens the menus: '
          'Alt and a letter work only on Windows and Linux.',
      builder: (_) => const BadAcceleratorsOnly(),
    ),
  ],
);

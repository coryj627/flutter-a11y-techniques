import '../../catalog/technique.dart';
import 'examples.dart';

/// C14 Menu and menu button. Spec: docs/specs/C14-menu-button.md.
/// Doc: docs/techniques/C14.md.
final c14MenuButton = Technique(
  id: 'C14',
  title: 'Menu and menu button',
  group: TechniqueGroup.components,
  summary:
      'A menu button is a button that says it opens a menu and whether the '
      'menu is open; Enter and Space open the menu on its first item, the '
      'arrow keys move between its items, Escape closes it, and focus goes '
      'back to the button after Escape and after a choice. Flutter\'s menus '
      'meet only part of the keyboard pattern, and which part depends on the '
      'widget and the platform: PopupMenuButton opens on no item, and on the '
      'web its arrow keys do nothing; Home and End work only in '
      'CupertinoMenuAnchor, whose button Enter does not open on the web; and '
      'Tab stays in every menu. None says that its button opens a menu, and '
      'none gives the button, the menu, and its items all their roles and '
      'states on any platform.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No widget says its button opens a menu (FL-775). MenuAnchor and '
      'CupertinoMenuAnchor give the button no expanded state and the menu '
      'and its items no roles (FL-776), and Back pops the screen with the '
      'menu open (FL-481); TalkBack stays on the button when a '
      'CupertinoMenuAnchor opens (FL-783). PopupMenuButton has the roles and '
      '"collapsed", but its button leaves the tree while the menu is open, '
      'so "expanded" is never said (FL-777), and Enter opens it on the menu, '
      'not its first item (FL-780). Measured on Android 17. There is no '
      'workaround with the widgets\' own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'No widget says its button opens a menu (FL-775), and iOS gets no '
      'expanded state from Flutter (FL-260): VoiceOver says "Sort, Button" '
      'open and closed. Nothing on iOS says menu or menu item; the items of '
      'MenuAnchor and CupertinoMenuAnchor are not even buttons (FL-776), and '
      'VoiceOver stays on their button when the menu opens (FL-783). '
      'PopupMenuButton moves VoiceOver into its menu. Measured on the iOS 27 '
      'simulator. There is no workaround with the widgets\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No widget puts aria-haspopup on its button (FL-775). MenuAnchor and '
      'CupertinoMenuAnchor give the button no aria-expanded and the menu and '
      'its items no menu roles: the items are buttons (FL-776), and the '
      'browser\'s Back pops the screen with the menu open (FL-481). '
      'PopupMenuButton has role menu and menuitem and aria-expanded false, '
      'but its button leaves the page while the menu is open (FL-777), and '
      'the arrow keys do nothing in its menu (FL-779). Enter does not open a '
      'CupertinoMenuAnchor\'s CupertinoButton (FL-002). There is no '
      'workaround with the widgets\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'ARIA Authoring Practices Guide: Menu Button pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Menu and Menubar pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/menubar/',
    ),
    SourceLink(
      'iOS SwiftUI: Menus',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Menus.md',
    ),
    SourceLink(
      'Android Compose: Dropdown menus',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/DropdownMenus.md',
    ),
    SourceLink(
      'MDN: aria-haspopup',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-haspopup',
    ),
    SourceLink(
      'Flutter API: MenuAnchor',
      'https://api.flutter.dev/flutter/material/MenuAnchor-class.html',
    ),
    SourceLink(
      'Flutter API: MenuItemButton.autofocus',
      'https://api.flutter.dev/flutter/material/MenuItemButton/autofocus.html',
    ),
    SourceLink(
      'Flutter API: PopupMenuButton',
      'https://api.flutter.dev/flutter/material/PopupMenuButton-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoMenuAnchor',
      'https://api.flutter.dev/flutter/cupertino/CupertinoMenuAnchor-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-anchor',
      title: 'MenuAnchor with focus on its first item',
      variant: ExampleVariant.material,
      builder: (_) => const GoodAnchor(),
    ),
    TechniqueExample.good(
      slug: 'good-popup',
      title: 'PopupMenuButton with an icon',
      variant: ExampleVariant.material,
      builder: (_) => const GoodPopup(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'CupertinoMenuAnchor with focus on its first item',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-autofocus',
      title: 'MenuAnchor as it comes',
      variant: ExampleVariant.material,
      defect:
          'The menu opens but keyboard focus stays on its button. On '
          'Android and iOS Tab never enters the menu, and the arrow keys '
          'reach it only if it is the nearest thing below the button.',
      builder: (_) => const BadNoAutofocus(),
    ),
    TechniqueExample.bad(
      slug: 'bad-popup-child',
      title: 'PopupMenuButton with a child',
      variant: ExampleVariant.material,
      defect:
          'On Android and iOS the menu\'s button is not a button: a screen '
          'reader says its name and "Show menu", and no role.',
      builder: (_) => const BadPopupChild(),
    ),
  ],
);

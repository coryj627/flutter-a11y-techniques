import '../../catalog/technique.dart';
import 'examples.dart';

/// C08 Modal dialog.
/// Spec: docs/specs/C08-modal-dialog.md.
/// Doc: docs/techniques/C08.md.
final c08ModalDialog = Technique(
  id: 'C08',
  title: 'Modal dialog',
  group: TechniqueGroup.components,
  summary:
      'A dialog shown over the screen is a dialog to assistive technology, '
      'named by its title, with the title as a heading; keyboard focus goes '
      'into it and stays in it, the screen behind it is out of reach while '
      'it is open, and focus goes back to the control that opened it when '
      'it closes.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.limitation(
      'In Chromium, while a tooltip still counts as open after a mouse '
      'hover, Flutter takes Escape for the tooltip before the app\'s '
      'default Escape shortcut reaches the dialog (limitation FL-484), so '
      'Escape, the dialog\'s standard way out, can do nothing. In a probe, '
      'with the mouse resting on the example screen\'s Back, the first '
      'Escape within about 100 ms of opening good-material\'s dialog from '
      'the keyboard left it open in 20 of 20 runs, and with the mouse off '
      'the app bar closed it in 10 of 10. The keyboard is not trapped: a '
      'second Escape about two seconds later closed it in 10 of 10, and '
      'Tab to Cancel and Enter in 10 of 10. No workaround is built into the '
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
      'HTML: the dialog element',
      'https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element',
    ),
    SourceLink(
      'MDN: ARIA dialog role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/dialog_role',
    ),
    SourceLink(
      'iOS: accessibilityViewIsModal',
      'https://developer.apple.com/documentation/objectivec/nsobject-swift.class/accessibilityviewismodal',
    ),
    SourceLink(
      'Flutter API: showDialog',
      'https://api.flutter.dev/flutter/material/showDialog.html',
    ),
    SourceLink(
      'Flutter API: Dialog',
      'https://api.flutter.dev/flutter/material/Dialog-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.namesRoute',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A Material dialog named by its title',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed',
      title: 'A Material dialog with no name',
      variant: ExampleVariant.material,
      defect: 'The dialog has no name of its own.',
      builder: (_) => const BadUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-focus-left-behind',
      title: 'A Material dialog that leaves focus behind it',
      variant: ExampleVariant.material,
      defect:
          'Keyboard focus stays on the screen behind the dialog: Tab goes '
          'to the controls behind it, and Escape does not close it.',
      builder: (_) => const BadFocusLeftBehind(),
    ),
    TechniqueExample.bad(
      slug: 'bad-overlay',
      title: 'A dialog drawn in the overlay, with no route',
      variant: ExampleVariant.widgets,
      defect:
          'Nothing makes it modal for the keyboard: focus stays on the '
          'screen behind it, Tab goes to the controls behind it, and Escape '
          'does not close it; and it is no dialog, with no name.',
      builder: (_) => const BadOverlay(),
    ),
  ],
);

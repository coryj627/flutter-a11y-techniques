import '../../catalog/technique.dart';
import 'examples.dart';

/// C09 Alert and confirmation dialog.
/// Spec: docs/specs/C09-alert-dialog.md.
/// Doc: docs/techniques/C09.md.
final c09AlertDialog = Technique(
  id: 'C09',
  title: 'Alert and confirmation dialog',
  group: TechniqueGroup.components,
  summary:
      'An alert that asks before something is lost is an alert dialog to '
      'assistive technology, named by its title; when it opens, keyboard '
      'focus goes to the choice that loses nothing, every choice can be '
      'reached and made from the keyboard, Escape answers it as Cancel '
      'does, and focus goes back to the control that opened it.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.limitation(
      'Three gaps on the web. AlertDialog\'s semanticLabel, the title, '
      'names a node inside the alert, not the alert: the alert dialog '
      'element has no accessible name. VoiceOver on macOS names the alert '
      'from its content and then reads the inner node again, as a group '
      'named by the title; a screen reader that goes by the accessible name '
      'alone gets none (limitation FL-721). An alert dialog cannot be both named and described: the '
      'engine gives the alert dialog element its description only when the '
      'alert does not name itself, so the message, which an alert dialog '
      'should have as its description, is not one (limitation FL-720); it '
      'is not announced as the alert opens, but can be reached in it, after '
      'the title. '
      'And in Chromium, while a tooltip still counts as open after a mouse '
      'hover, Flutter takes Escape for the tooltip before the app\'s '
      'default Escape shortcut reaches the alert (limitation FL-484), so '
      'Escape, the alert\'s standard way out, can do nothing; the keyboard '
      'is not trapped, since Cancel is focused and a second Escape closes '
      'it. No workaround is built into the example for any of them.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.4.3', 'Focus Order', 'focus-order'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('2.1.2', 'No Keyboard Trap', 'no-keyboard-trap'),
  ],
  sources: const [
    SourceLink(
      'APG: Alert and Message Dialogs pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/',
    ),
    SourceLink(
      'APG: Dialog (Modal) pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
    ),
    SourceLink(
      'MDN: ARIA alertdialog role',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/alertdialog_role',
    ),
    SourceLink(
      'HTML: the dialog element',
      'https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element',
    ),
    SourceLink(
      'iOS reference: Alerts',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Alerts.md',
    ),
    SourceLink(
      'iOS reference: Confirmation Dialogs',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ConfirmationDialogs.md',
    ),
    SourceLink(
      'Flutter API: AlertDialog',
      'https://api.flutter.dev/flutter/material/AlertDialog-class.html',
    ),
    SourceLink(
      'Flutter API: showDialog',
      'https://api.flutter.dev/flutter/material/showDialog.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.namesRoute',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A Material alert named by its title, focus on Cancel',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed',
      title: 'A Material alert with its own name',
      variant: ExampleVariant.material,
      defect:
          'The alert is not named by its title: it is "Alert", or has no '
          'name at all.',
      builder: (_) => const BadUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-focus-on-delete',
      title: 'A Material alert with focus on Delete',
      variant: ExampleVariant.material,
      defect:
          'Focus starts on Delete: the first Enter or Space deletes the '
          'photos.',
      builder: (_) => const BadFocusOnDelete(),
    ),
    TechniqueExample.bad(
      slug: 'bad-dialog-role',
      title: 'An alert shown as a plain dialog',
      variant: ExampleVariant.material,
      defect: 'It is a dialog, not an alert dialog.',
      builder: (_) => const BadDialogRole(),
    ),
    TechniqueExample.bad(
      slug: 'bad-cupertino',
      title: 'A Cupertino alert',
      variant: ExampleVariant.cupertino,
      defect:
          'The keyboard can neither answer it nor close it: its buttons take '
          'no focus, and Escape does nothing.',
      builder: (_) => const BadCupertino(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// F13 Select, picker, and listbox. Spec:
/// docs/specs/F13-select-picker-listbox.md. Doc: docs/techniques/F13.md.
final f13SelectPickerListbox = Technique(
  id: 'F13',
  title: 'Select, picker, and listbox',
  group: TechniqueGroup.forms,
  summary:
      'A control for choosing one value from a set says its name, that it is '
      'a list to choose from, the value chosen, and whether its list is '
      'open; the open list says which item is chosen; the keyboard opens it '
      'on the chosen item, moves with the arrow keys, chooses with Enter or '
      'Space, and closes with Escape, back on the control. Flutter\'s '
      'DropdownButtonFormField meets the keyboard part and names itself from '
      'its label, but on no platform is it more than a button whose name '
      'holds the value, and its open list marks no item as chosen. '
      'CupertinoPicker is an adjustable control a screen reader can move, '
      'and no keyboard reaches it.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No widget for choosing one value has the role of a drop-down list, '
      'and the chosen value is part of the name (FL-640). The open list '
      'does not say which item is chosen (FL-641). A CupertinoPicker takes '
      'no keyboard focus (FL-644). Measured on Android 17. There is no '
      'workaround with the widgets\' own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'No widget for choosing one value has the role of a pop-up button, '
      'and the chosen value is part of the name (FL-640); iOS gets no '
      'expanded state from Flutter (FL-260). The open list does not say '
      'which item is chosen (FL-641). A CupertinoPicker takes no keyboard '
      'focus (FL-644). Measured on the iOS 27 simulator. There is no '
      'workaround with the widgets\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No widget for choosing one value is a combobox: DropdownButton is a '
      'button whose name holds the value (FL-640). The open list is a menu '
      'that marks no item as chosen (FL-641). A CupertinoPicker takes no '
      'keyboard focus (FL-644), and its slider has no name (FL-028); with '
      'VoiceOver on, its slider does not keep DOM focus, as a native range '
      'input does (FL-647). Enter does not activate the CupertinoButton that opens a picker in a popup '
      '(FL-002). There is no workaround with the widgets\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Pickers',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Pickers.md',
    ),
    SourceLink(
      'Android Views: Dropdown selection menus',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/DropdownSelectionMenus.md',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Listbox pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/listbox/',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Select-only combobox example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/',
    ),
    SourceLink(
      'MDN: <select>',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select',
    ),
    SourceLink(
      'MDN: <option>',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/option',
    ),
    SourceLink(
      'MDN: <optgroup>',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/optgroup',
    ),
    SourceLink(
      'Flutter API: DropdownButtonFormField',
      'https://api.flutter.dev/flutter/material/DropdownButtonFormField-class.html',
    ),
    SourceLink(
      'Flutter API: DropdownMenu.selectOnly',
      'https://api.flutter.dev/flutter/material/DropdownMenu/selectOnly.html',
    ),
    SourceLink(
      'Flutter API: CupertinoPicker',
      'https://api.flutter.dev/flutter/cupertino/CupertinoPicker-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-form-field',
      title: 'DropdownButtonFormField with a label',
      variant: ExampleVariant.material,
      builder: (_) => const GoodFormField(),
    ),
    TechniqueExample.good(
      slug: 'good-picker',
      title: 'CupertinoPicker named by its label',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodPicker(),
    ),
    TechniqueExample.good(
      slug: 'good-popup-picker',
      title: 'CupertinoPicker in a popup',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodPopupPicker(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-label',
      title: 'DropdownButton with its label beside it',
      variant: ExampleVariant.material,
      defect:
          'The control has no name: a screen reader says only the chosen '
          'value, and nothing says what it is for.',
      builder: (_) => const BadNoLabel(),
    ),
    TechniqueExample.bad(
      slug: 'bad-select-only-menu',
      title: 'DropdownMenu with selectOnly',
      variant: ExampleVariant.material,
      defect:
          'On the web the control has no name and no value: a screen reader '
          'hears an unnamed button (FL-642, 4.1.2). A documented exception to '
          'one defect: the widget also lets Back leave the screen with its '
          'list open (FL-481, no success criterion failed on its own, since '
          'Escape closes the list), which no parameter removes and which '
          'cannot be separated from it without a hand-built control.',
      builder: (_) => const BadSelectOnlyMenu(),
    ),
  ],
);

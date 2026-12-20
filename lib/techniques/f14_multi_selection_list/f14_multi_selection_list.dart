import '../../catalog/technique.dart';
import 'examples.dart';

/// F14 Multi-selection list. Spec: docs/specs/F14-multi-selection-list.md.
/// Doc: docs/techniques/F14.md.
final f14MultiSelectionList = Technique(
  id: 'F14',
  title: 'Multi-selection list',
  group: TechniqueGroup.forms,
  summary:
      'A list from which several items can be chosen has a name, says that '
      'it is such a list, and says of every item whether it is chosen; the '
      'keyboard reaches the list, moves between its items with the arrow '
      'keys, and chooses or unchooses the item with focus with Space. '
      'Flutter has no such list: the closest is a list of CheckboxListTiles '
      'with the list roles, named by its label, where each item is a '
      'checkbox and a keyboard stop of its own. ListTile\'s selected state '
      'reads as selected on Android and iOS, and as "current" on the web.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No widget or role makes a list from which several items can be '
      'chosen: the list roles give a list that TalkBack enters with "In '
      'list", with no number of items and nothing that says several can be '
      'chosen (FL-650, FL-311). TalkBack says no state for an item that is '
      'not checked (FL-045). No parameter makes the list one keyboard stop '
      '(FL-791). Measured on Android 17. There is no workaround with the '
      'widgets\' own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'No widget or role makes a list from which several items can be '
      'chosen, and the list roles give iOS a container of no particular '
      'kind (FL-650, FL-310). A CheckboxListTile is a switch, read "on" or '
      '"off" (FL-035). No parameter makes the list one keyboard stop '
      '(FL-791). Measured on the iOS 27 simulator. There is no workaround '
      'with the widgets\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No widget or role makes a listbox: the list roles give a list of '
      'list items with a checkbox in each, and nothing is a listbox or an '
      'option, or says that several can be chosen (FL-650). No parameter '
      'makes the list one Tab stop, and the arrow keys do not move between '
      'its items (FL-791). ListTile\'s selected state is written as '
      'aria-current (FL-201). There is no workaround with the widgets\' own '
      'parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Multi-selection lists',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/MultiSelectionLists.md',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Listbox pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/listbox/',
    ),
    SourceLink(
      'MDN: <select> (the multiple attribute)',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/select',
    ),
    SourceLink(
      'Flutter API: CheckboxListTile',
      'https://api.flutter.dev/flutter/material/CheckboxListTile-class.html',
    ),
    SourceLink(
      'Flutter API: ListTile.selected',
      'https://api.flutter.dev/flutter/material/ListTile/selected.html',
    ),
    SourceLink(
      'Flutter API: SemanticsRole',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-checkbox-list',
      title: 'CheckboxListTiles in a named list',
      variant: ExampleVariant.material,
      builder: (_) => const GoodCheckboxList(),
    ),
    TechniqueExample.bad(
      slug: 'bad-selected-tiles',
      title: 'ListTiles with selected',
      variant: ExampleVariant.material,
      defect:
          'On the web a chosen item is a "current item", not a selected one: '
          'the selected state is written as aria-current (FL-201, 4.1.2). '
          'On Android and iOS it reads "selected" and "Not selected".',
      builder: (_) => const BadSelectedTiles(),
    ),
    TechniqueExample.bad(
      slug: 'bad-check-mark-only',
      title: 'ListTiles with a check mark',
      variant: ExampleVariant.material,
      defect:
          'Which items are chosen is shown only by a drawn check mark: a '
          'screen reader says nothing about it.',
      builder: (_) => const BadCheckMarkOnly(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// I13 Drag and drop alternatives.
/// Spec: docs/specs/I13-drag-and-drop-alternatives.md.
/// Doc: docs/techniques/I13.md.
final i13DragAndDropAlternatives = Technique(
  id: 'I13',
  title: 'Drag and drop alternatives',
  group: TechniqueGroup.interaction,
  summary:
      'Whatever can be moved by dragging can also be moved with single taps '
      'or clicks on visible, named controls, and from the keyboard. The move '
      'is announced, and focus stays where the user can move the item again. '
      'Flutter\'s lists and Draggable come with no such control, so the '
      'controls are the app\'s to add: a trail is chosen with a radio button '
      'and moved with buttons that never move themselves.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Limitations the good examples meet: a move button that is '
          'disabled at an end of the list hands keyboard focus to the '
          'control focused before it: with plain Tab, for any trail that was '
          'not first, the button that moves it back, so one press too many '
          'undoes the move (FL-633); a disabled CupertinoButton is reported enabled '
          '(FL-001); TalkBack says no state for a radio button that is not '
          'chosen (FL-045); the name of the radio group is a text before it, '
          'not a group\'s name (FL-320); and after one of a list\'s own Move '
          'actions TalkBack\'s focus goes to the top of the screen (FL-814). '
          'After a move button it stays on the button.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Limitations the good examples meet: a move button that is '
          'disabled at an end of the list hands keyboard focus to the '
          'control focused before it: with plain Tab, for any trail that was '
          'not first, the button that moves it back, so one press too many '
          'undoes the move (FL-633); a disabled CupertinoButton is reported enabled '
          '(FL-001); a radio button is a button to VoiceOver (FL-047); and '
          'the name of the radio group is a text before it, not a group\'s '
          'name (FL-320). VoiceOver says that a trail of the two lists has '
          'actions. Not verified there: the actions\' names, that VoiceOver '
          'performs them, and where its cursor goes afterwards; the row\'s '
          'node is a new one on iOS too (FL-814).',
    ),
    AppPlatform.web: PlatformStatus.applies(
      note:
          'Limitations the good examples meet: a move button that is '
          'disabled at an end of the list hands keyboard focus to the '
          'control focused before it: with plain Tab, for any trail that was '
          'not first, the button that moves it back, so one press too many '
          'undoes the move (FL-633); a disabled CupertinoButton is reported enabled '
          '(FL-001), and Enter does not press a CupertinoButton, Space does '
          '(FL-002); and the status line\'s first text is announced as the '
          'screen opens (FL-010). The lists\' own Move up and Move down '
          'actions do not reach the page (FL-022); the buttons do their work.',
    ),
  },
  wcag: const [
    WcagCriterion('2.5.7', 'Dragging Movements', 'dragging-movements'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('2.4.3', 'Focus Order', 'focus-order'),
    WcagCriterion('4.1.3', 'Status Messages', 'status-messages'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Drag and Drop',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DragDrop.md',
    ),
    SourceLink(
      'Understanding SC 2.5.7: Dragging Movements',
      'https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html',
    ),
    SourceLink(
      'G219: Ensuring that an alternative is available for dragging movements',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G219',
    ),
    SourceLink(
      'Understanding SC 2.1.1: Keyboard',
      'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Listbox with rearrangeable options',
      'https://www.w3.org/WAI/ARIA/apg/patterns/listbox/examples/listbox-rearrangeable/',
    ),
    SourceLink(
      'MDN: draggable',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/draggable',
    ),
    SourceLink(
      'Flutter API: ReorderableListView',
      'https://api.flutter.dev/flutter/material/ReorderableListView-class.html',
    ),
    SourceLink(
      'Flutter API: ReorderableList',
      'https://api.flutter.dev/flutter/widgets/ReorderableList-class.html',
    ),
    SourceLink(
      'Flutter API: Draggable',
      'https://api.flutter.dev/flutter/widgets/Draggable-class.html',
    ),
    SourceLink(
      'Flutter API: RadioGroup',
      'https://api.flutter.dev/flutter/widgets/RadioGroup-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.liveRegion',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Reorderable list with move buttons',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino reorderable list with move buttons',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.good(
      slug: 'good-widgets',
      title: 'Two lists with a drag handle and a move button',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodWidgets(),
    ),
    TechniqueExample.bad(
      slug: 'bad-actions-only',
      title: 'Reorderable list as it comes',
      variant: ExampleVariant.material,
      defect:
          'Someone who cannot drag finds no button and no key that moves a '
          'trail. On Android and iOS a screen reader is offered the list\'s '
          'own actions; on the web nothing is, so there this is the same as '
          'the two lists with a drag handle and nothing else.',
      builder: (_) => const BadActionsOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-drag-only',
      title: 'Two lists with a drag handle and nothing else',
      variant: ExampleVariant.widgets,
      defect:
          'Nobody can move a trail to the other list without dragging it: '
          'there is no button, no key, and nothing for a screen reader. On '
          'the web the reorderable list as it comes is the same.',
      builder: (_) => const BadDragOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-focus-lost',
      title: 'Move buttons in the rows that move',
      variant: ExampleVariant.widgets,
      defect:
          'After one move keyboard focus is not on the button just pressed '
          'but on the last control used outside the two rows that changed '
          'places, often another trail\'s button: pressing Enter again moves '
          'the wrong trail.',
      builder: (_) => const BadFocusLost(),
    ),
  ],
);

import '../../catalog/technique.dart';
import 'examples.dart';

/// I14 Scrolling regions. Spec: docs/specs/I14-scrolling-regions.md.
/// Doc: docs/techniques/I14.md.
final i14ScrollingRegions = Technique(
  id: 'I14',
  title: 'Scrolling regions',
  group: TechniqueGroup.interaction,
  summary:
      'Everything in a part of the screen that scrolls can be brought into '
      'view with a keyboard, and with a single tap where it scrolls '
      'sideways. A screen of text is its route\'s primary scroll view; a box '
      'on a page has controls in it that take focus.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'A part that scrolls should be a focus stop of its own, with controls '
      'in it or not. No scroll view is one, and none has a parameter for it '
      '(limitation FL-820). The good examples, a screen of text and a box '
      'with controls in it, scroll with the keyboard all the same. For text '
      'alone a read-only TextField with maxLines is such a stop, and shows '
      'its focus. Its controller needs a selection at the start of the text, '
      'or the first arrow key goes to the end; all of its text is one stop '
      'and one utterance, and it holds plain text only, no headings and no '
      'controls. A scroll key goes only to the nearest scroll view round '
      'the focused control, and is used up there when that one scrolls the '
      'other way or is at its end (limitation FL-821). '
      'Tab scrolls only towards the end of a view, and Shift+Tab only '
      'towards its start, so after the view was scrolled away they can leave '
      'focus out of sight. A callback on the policy of every traversal group '
      'corrects that; the good examples and the page round them have one '
      '(limitation FL-826). '
      'In good-cupertino '
      'the navigation bar\'s own Back button takes the keyboard\'s focus in '
      'an element with no name (limitation FL-303).',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'No scroll view takes keyboard focus, and none has a parameter for '
          'it (limitation FL-820). A box of text alone can be a read-only '
          'TextField with maxLines, which takes focus, shows it, and scrolls '
          'with the arrow keys. Its controller needs a selection at the '
          'start of the text, or the first arrow key goes to the end; all of '
          'its text is one stop and one utterance, and it holds plain text '
          'only, no headings and no controls. A scroll key goes only to the '
          'nearest scroll view round the focused control (limitation '
          'FL-821). '
          'Tab scrolls only towards the end of a view, and Shift+Tab only '
          'towards its start, so after the view was scrolled away they can '
          'leave focus out of sight. A callback on the policy of every '
          'traversal group corrects that; the good examples and the page '
          'round them have one (limitation FL-826). '
          'This is for a hardware '
          'keyboard with Full Keyboard Access off; with it on nothing was '
          'verified (limitation FL-824). In the simulator VoiceOver\'s move '
          'forward, sent through XCTest, left out what was out of view '
          '(limitation FL-823), and stopped once with no speech before the '
          'first part (limitation FL-855). In good-cupertino the navigation '
          'bar\'s own Back button takes the tap in an element with no name '
          '(limitation FL-303).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The good examples, a screen of text and a box with controls in it, '
      'scroll with the keyboard. For a box of text alone, no scroll view '
      'takes focus or has a parameter for it, and each text widget that '
      'does take focus lacks something. A SelectionArea shows no focus and '
      'does not tell the page that it has it (limitation FL-820). A '
      'read-only TextField has no text in the page until it is focused '
      '(limitation FL-632). A SelectableText is an empty, disabled field '
      'that shows no focus (limitation FL-245). A scroll key goes only to '
      'the nearest scroll view round the focused control, and is used up there '
      'when that one scrolls the other way or is at its end (limitation '
      'FL-821). '
      'Tab scrolls only towards the end of a view, and Shift+Tab only '
      'towards its start, so after the view was scrolled away they can leave '
      'focus out of sight. A callback on the policy of every traversal group '
      'corrects that; the good examples and the page round them have one '
      '(limitation FL-826). '
      'In good-cupertino Space presses Done and Enter does not '
      '(limitation FL-002). In good-material and good-cupertino the browser '
      'tab keeps the title of the opened screen after it closes (limitation '
      'FL-300). In Chromium VoiceOver\'s reading of their text takes focus '
      'off Back, and the scroll keys are then expected, not measured, to do '
      'nothing until the next Tab (limitation FL-827).',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('1.4.10', 'Reflow', 'reflow'),
    WcagCriterion('2.5.7', 'Dragging Movements', 'dragging-movements'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Scroll Views',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ScrollViews.md',
    ),
    SourceLink(
      'iOS SwiftUI: Horizontal Scroll Views',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/HorizontalScrollViews.md',
    ),
    SourceLink(
      'Android Compose: Scrolling Columns',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/ScrollingColumns.md',
    ),
    SourceLink(
      'ACT rule 0ssw9k: Scrollable content can be reached with sequential focus navigation',
      'https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/',
    ),
    SourceLink(
      'MDN: overflow, accessibility',
      'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/overflow#accessibility',
    ),
    SourceLink(
      'Understanding 2.1.1 Keyboard',
      'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html',
    ),
    SourceLink(
      'Understanding 1.4.10 Reflow',
      'https://www.w3.org/WAI/WCAG22/Understanding/reflow.html',
    ),
    SourceLink(
      'Understanding 2.5.7 Dragging Movements',
      'https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html',
    ),
    SourceLink(
      'Flutter API: ScrollView.primary',
      'https://api.flutter.dev/flutter/widgets/ScrollView/primary.html',
    ),
    SourceLink(
      'Flutter API: PrimaryScrollController',
      'https://api.flutter.dev/flutter/widgets/PrimaryScrollController-class.html',
    ),
    SourceLink(
      'Flutter API: ScrollAction',
      'https://api.flutter.dev/flutter/widgets/ScrollAction-class.html',
    ),
    SourceLink(
      'Flutter API: FocusTraversalPolicy.requestFocusCallback',
      'https://api.flutter.dev/flutter/widgets/FocusTraversalPolicy/requestFocusCallback.html',
    ),
    SourceLink(
      'Flutter API: RawScrollbar',
      'https://api.flutter.dev/flutter/widgets/RawScrollbar-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Screen of text the scroll keys move',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino screen of text the scroll keys move',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.good(
      slug: 'good-controls-inside',
      title: 'Scrolling box with a button in each part',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodControlsInside(),
    ),
    TechniqueExample.good(
      slug: 'good-sideways-cards',
      title: 'Sideways cards with a scrollbar to tap',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodSidewaysCards(),
    ),
    TechniqueExample.bad(
      slug: 'bad-text-box',
      title: 'Scrolling box of text alone',
      variant: ExampleVariant.widgets,
      defect:
          'Tab goes past the box and no key scrolls it, so someone with a '
          'keyboard cannot read past its first lines.',
      builder: (_) => const BadTextBox(),
    ),
    TechniqueExample.bad(
      slug: 'bad-own-controller',
      title: 'Screen of text the scroll keys do not move',
      variant: ExampleVariant.material,
      defect:
          'The scroll keys do nothing, so someone with a keyboard cannot '
          'read past the first screen of the text.',
      builder: (_) => const BadOwnController(),
    ),
  ],
);

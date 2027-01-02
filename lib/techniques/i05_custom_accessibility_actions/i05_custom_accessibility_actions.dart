import '../../catalog/technique.dart';
import 'examples.dart';

/// I05 Custom accessibility actions.
/// Spec: docs/specs/I05-custom-accessibility-actions.md.
/// Doc: docs/techniques/I05.md.
final i05CustomAccessibilityActions = Technique(
  id: 'I05',
  title: 'Custom accessibility actions',
  group: TechniqueGroup.interaction,
  summary:
      'What a row does when it is swiped, or with its small buttons, is also '
      'offered by name in the screen reader\'s actions menu, on the row '
      'itself. That menu is an addition: every function also has a visible '
      'button that works with a tap and from the keyboard.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'A Dismissible\'s own swipe is two scroll actions that TalkBack '
          'does not mention (FL-920), so the named actions and the buttons '
          'are the app\'s to add.',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Not verified by this technique\'s own tests, which have not run on '
          'iOS. VoiceOver said "Actions available" for the same mechanism in '
          'earlier probes and in I13.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Named actions do not reach the page, and there is no workaround '
      '(FL-022). The visible buttons do the same.',
    ),
  },
  wcag: const [
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
    WcagCriterion('2.5.1', 'Pointer Gestures', 'pointer-gestures'),
    WcagCriterion('2.5.7', 'Dragging Movements', 'dragging-movements'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Accessibility Actions',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AccessibilityActions.md',
    ),
    SourceLink(
      'iOS SwiftUI: Swipe Actions',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SwipeActions.md',
    ),
    SourceLink(
      'Android Compose: Custom Accessibility Actions',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/CustomAccessibilityActions.md',
    ),
    SourceLink(
      'Android Views: Custom Accessibility Actions',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/CustomAccessibilityActions.md',
    ),
    SourceLink(
      'Understanding SC 2.1.1: Keyboard',
      'https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html',
    ),
    SourceLink(
      'Understanding SC 2.5.1: Pointer Gestures',
      'https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html',
    ),
    SourceLink(
      'Understanding SC 2.5.7: Dragging Movements',
      'https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html',
    ),
    SourceLink(
      'Flutter API: CustomSemanticsAction',
      'https://api.flutter.dev/flutter/semantics/CustomSemanticsAction-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.customSemanticsActions',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/customSemanticsActions.html',
    ),
    SourceLink(
      'Flutter API: Dismissible',
      'https://api.flutter.dev/flutter/widgets/Dismissible-class.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Swipeable rows with buttons and named actions',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino rows with buttons and named actions',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-swipe-only',
      title: 'Dismissible as it comes',
      variant: ExampleVariant.material,
      defect:
          'Someone who cannot swipe cannot remove a trail: there is no '
          'button and no key, and no screen reader is told that a trail can '
          'be removed.',
      builder: (_) => const BadSwipeOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-actions-only',
      title: 'Named actions with no visible control',
      variant: ExampleVariant.material,
      defect:
          'Someone who cannot swipe and uses no screen reader cannot mark a '
          'trail as walked, and nobody else learns that it can be saved: '
          'there is no button and no key. On the web a screen reader is not '
          'offered the actions either.',
      builder: (_) => const BadActionsOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed-stop',
      title: 'Actions on a node with no name',
      variant: ExampleVariant.material,
      defect:
          'On Android and iOS the actions are not on the trail but on a node '
          'round it that has no name. TalkBack never stops there, so its '
          'user does not learn of the actions.',
      builder: (_) => const BadUnnamedStop(),
    ),
  ],
);

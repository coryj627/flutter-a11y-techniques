import '../../catalog/technique.dart';
import 'examples.dart';

/// I06 Action labels.
/// Spec: docs/specs/I06-action-labels.md.
/// Doc: docs/techniques/I06.md.
final i06ActionLabels = Technique(
  id: 'I06',
  title: 'Action labels',
  group: TechniqueGroup.interaction,
  summary:
      'A control whose name does not say what it does has a label on its tap '
      'action, and one on its long press, so that TalkBack says "Double-tap '
      'to show order details" and not "Double-tap to activate". The label is '
      'only what comes after the gesture, and it is true for the state the '
      'control is in.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note:
          'Flutter does not send a label that changes alone: something else '
          'on the same control, such as its name or its state, must change '
          'with it (limitation FL-280). Its buttons and tiles have no '
          'parameter for a label; Semantics round them gives it (FL-910).',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'iOS has no label for a tap or a long press, and Flutter ignores '
      'onTapHint and onLongPressHint there (limitation FL-911). VoiceOver '
      'says nothing of what the action does. The closest is a hint (S15).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'On the web nothing of onTapHint or onLongPressHint is in the page, and '
      'ARIA has no label for an action (limitation FL-911). The closest is a '
      'hint, which is a description there (S15).',
    ),
  },
  wcag: const [WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value')],
  sources: const [
    SourceLink(
      'Android Views: Accessibility Action Labels',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/AccessibilityActionLabels.md',
    ),
    SourceLink(
      'Android Compose: Custom Click Labels',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/CustomClickLabels.md',
    ),
    SourceLink(
      'Android: Accessibility API defaults (click and long-click labels)',
      'https://developer.android.com/develop/ui/compose/accessibility/api-defaults',
    ),
    SourceLink(
      'Android: Principles for improving app accessibility',
      'https://developer.android.com/guide/topics/ui/accessibility/principles',
    ),
    SourceLink(
      'Flutter API: SemanticsHintOverrides.onTapHint',
      'https://api.flutter.dev/flutter/semantics/SemanticsHintOverrides/onTapHint.html',
    ),
    SourceLink(
      'Flutter API: SemanticsHintOverrides.onLongPressHint',
      'https://api.flutter.dev/flutter/semantics/SemanticsHintOverrides/onLongPressHint.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-button',
      title: 'Button that says what a double tap shows',
      variant: ExampleVariant.material,
      builder: (_) => const GoodButton(),
    ),
    TechniqueExample.good(
      slug: 'good-long-press',
      title: 'Row with a label for the tap and for the long press',
      variant: ExampleVariant.material,
      builder: (_) => const GoodLongPress(),
    ),
    TechniqueExample.good(
      slug: 'good-state',
      title: 'Row whose label changes with its state',
      variant: ExampleVariant.material,
      builder: (_) => const GoodState(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino button that says what a double tap changes',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-label-lost',
      title: 'Label that never reaches the button',
      variant: ExampleVariant.material,
      defect:
          'The code gives the button a label for its tap, and TalkBack still '
          'says "Double-tap to activate": nobody hears what the button does. '
          'This is on Android; on iOS and the web no label is read at all.',
      builder: (_) => const BadLabelLost(),
    ),
    TechniqueExample.bad(
      slug: 'bad-gesture-in-label',
      title: 'Label that repeats the gesture',
      variant: ExampleVariant.material,
      defect:
          'TalkBack says the gesture twice: "Double-tap to double-tap to '
          'show order details". This is on Android; on iOS and the web no '
          'label is read at all.',
      builder: (_) => const BadGestureInLabel(),
    ),
    TechniqueExample.bad(
      slug: 'bad-sentence-label',
      title: 'Label worded as a sentence of its own',
      variant: ExampleVariant.material,
      defect:
          'TalkBack says "Double-tap to Shows the order details.", which is '
          'no sentence. This is on Android; on iOS and the web no label is '
          'read at all.',
      builder: (_) => const BadSentenceLabel(),
    ),
    TechniqueExample.bad(
      slug: 'bad-stale-label',
      title: 'Label that stays behind when the state changes',
      variant: ExampleVariant.material,
      defect:
          'With downloads running, TalkBack still says "Double-tap to resume '
          'downloads", and the double tap pauses them. This is on Android; on '
          'iOS and the web no label is read at all.',
      builder: (_) => const BadStaleLabel(),
    ),
    TechniqueExample.bad(
      slug: 'bad-long-press-unlabelled',
      title: 'Long press that does not say what it does',
      variant: ExampleVariant.material,
      defect:
          'TalkBack says that the row can be held, "Double-tap and hold to '
          'long press", and not that this pins the message. This is on '
          'Android; on iOS and the web nothing says so of any long press.',
      builder: (_) => const BadLongPressUnlabelled(),
    ),
  ],
);

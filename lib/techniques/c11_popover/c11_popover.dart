import '../../catalog/technique.dart';
import 'examples.dart';

/// C11 Popover. Spec: docs/specs/C11-popover.md. Doc: docs/techniques/C11.md.
final c11Popover = Technique(
  id: 'C11',
  title: 'Popover',
  group: TechniqueGroup.components,
  summary:
      'A popover is shown next to the button that opens it, and goes on '
      'Escape, on a tap outside it, and on the platform\'s Back and dismiss '
      'commands; the button says whether it is open, and keyboard focus and '
      'the screen reader move into the popover when it opens. Flutter has '
      'no popover widget: its anchors give the placing, Escape, and the '
      'return of focus, and the rest is added by hand.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'No Flutter anchor gives its button an expanded state (C14\'s probe), '
      'and Back pops the screen with the popover open (FL-481). The good '
      'examples add Semantics(expanded:), which reaches TalkBack on Android '
      '16 (API 36) and later only: on Android 15 and earlier the button has '
      'no state (FL-261, source read; measured on Android 17 only). They '
      'add a PopScope for Back. There is no workaround with the anchors\' '
      'own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'No Flutter anchor gives its button an expanded state (C14\'s probe), '
      'and expanded has no effect on iOS (FL-260): VoiceOver says no state. '
      'The good examples put "collapsed" or "expanded" in the button\'s '
      'value, the project\'s own fill, not a documented one. Nothing closes '
      'the popover on VoiceOver\'s escape gesture (FL-481), and VoiceOver '
      'does not follow keyboard focus into it (FL-184): the examples add the '
      'dismiss action and send VoiceOver with a FocusSemanticEvent. There is '
      'no workaround with the anchors\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'No Flutter anchor gives its button an expanded state (C14\'s probe): '
      'Difficulty has aria-expanded only because the good examples add '
      'Semantics(expanded:). The browser\'s Back pops the screen with the '
      'popover open (FL-481, bad-back-leaves): the examples add a PopScope. '
      'Escape, a click outside, the move of focus into the popover '
      '(autofocus in a FocusScope) and back to the button are the anchors\' '
      'own. There is no workaround with the anchors\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.4.3', 'Focus Order', 'focus-order'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Popovers',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Popovers.md',
    ),
    SourceLink(
      'MDN: Using the Popover API',
      'https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using',
    ),
    SourceLink(
      'HTML: the popover attribute',
      'https://html.spec.whatwg.org/multipage/popover.html',
    ),
    SourceLink(
      'HTML: close requests',
      'https://html.spec.whatwg.org/multipage/interaction.html#close-requests',
    ),
    SourceLink(
      'Flutter API: RawMenuAnchor',
      'https://api.flutter.dev/flutter/widgets/RawMenuAnchor-class.html',
    ),
    SourceLink(
      'Flutter API: MenuAnchor',
      'https://api.flutter.dev/flutter/material/MenuAnchor-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.expanded',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/expanded.html',
    ),
    SourceLink(
      'Flutter API: PopScope',
      'https://api.flutter.dev/flutter/widgets/PopScope-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.onDismiss',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/onDismiss.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A popover in a MenuAnchor, with focus moved into it',
      variant: ExampleVariant.material,
      customSolution:
          'MenuAnchor places the popover, closes it on Escape and a tap '
          'outside, and puts focus back on the button; the button\'s '
          'expanded state, a PopScope for Back, the dismiss action, and on '
          'iOS the move of VoiceOver into the popover and back are added by '
          'hand, since no Flutter anchor has them (FL-481, FL-184).',
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-widgets',
      title: 'A popover in a RawMenuAnchor, with focus moved into it',
      variant: ExampleVariant.widgets,
      customSolution:
          'RawMenuAnchor closes the popover on Escape and a tap outside, '
          'and puts focus back on the button; the placing is the app\'s, '
          'in its overlay builder, and the button\'s expanded state, a '
          'PopScope for Back, the dismiss action, and on iOS the move of '
          'VoiceOver into the popover and back are added by hand, since no '
          'Flutter anchor has them (FL-481, FL-184).',
      builder: (_) => const GoodWidgets(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-state',
      title: 'A button that does not say the popover is open',
      variant: ExampleVariant.widgets,
      defect:
          'The button sounds the same whether its popover is open or '
          'closed.',
      builder: (_) => const BadNoState(),
    ),
    TechniqueExample.bad(
      slug: 'bad-tab-skips',
      title: 'A popover that Tab goes past',
      variant: ExampleVariant.material,
      defect:
          'Keyboard focus stays on the button when the popover opens; on '
          'Android and iOS Tab goes on to the rest of the screen and never '
          'into the popover.',
      builder: (_) => const BadTabSkips(),
    ),
    TechniqueExample.bad(
      slug: 'bad-back-leaves',
      title: 'A popover that Back goes past',
      variant: ExampleVariant.widgets,
      defect:
          'Back leaves the screen with the popover open, instead of '
          'closing it.',
      builder: (_) => const BadBackLeaves(),
    ),
  ],
);

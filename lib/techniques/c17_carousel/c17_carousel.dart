import '../../catalog/technique.dart';
import 'examples.dart';

/// What the good examples meet on every platform. None of it leaves a
/// requirement unmet.
const _everywhere =
    'The good examples also meet these: neither view gives the number of '
    'slides (FL-861), a PageView has no keys (FL-463), a slide\'s own scroll '
    'view uses up Page Down (FL-821), an animated page change does not '
    'follow the request for less motion (FL-590), a live text is also said '
    'when the screen opens (FL-010), and a TextButton, Save, shows focus with '
    'a faint tint (FL-430). In a CarouselView each slide is a control by '
    'default (FL-862), and Tab stops on the unseen next one (FL-864).';
const _group =
    'Nothing says "carousel" or "slide" here either (FL-860); only a web '
    'document asks for it, so it is not counted. A group\'s name is read as '
    'text of its own (FL-320).';
const _end = 'A CarouselView\'s animateToItem can stop short (FL-865).';

/// C17 Carousel. Spec: docs/specs/C17-carousel.md.
/// Doc: docs/techniques/C17.md.
final c17Carousel = Technique(
  id: 'C17',
  title: 'Carousel',
  group: TechniqueGroup.components,
  summary:
      'Buttons named Previous slide and Next slide do what a swipe does. '
      'Which slide is shown, "Slide 2 of 5", is text, and is said when it '
      'changes. A slide out of view is out of the reading order and the Tab '
      'order, and no slide moves by itself unless something stops it.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(
      note: '$_everywhere $_group $_end',
    ),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          '$_everywhere $_group VoiceOver makes one stop that says nothing '
          'before a slide of a CarouselView (FL-855).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Nothing says "carousel" or "slide": Flutter has no role description, '
      'so each is a plain named group (FL-860). $_everywhere $_end The '
      'first End from its slide can move its element and not the page '
      '(FL-866). A mouse button held on a Material button lowers the '
      'contrast of its text (FL-515).',
    ),
  },
  wcag: const [
    WcagCriterion('2.2.2', 'Pause, Stop, Hide', 'pause-stop-hide'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.5.1', 'Pointer Gestures', 'pointer-gestures'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Carousels',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Carousels.md',
    ),
    SourceLink(
      'ARIA APG: Carousel pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/carousel/',
    ),
    SourceLink(
      'Understanding 2.2.2 Pause, Stop, Hide',
      'https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html',
    ),
    SourceLink(
      'Understanding 2.5.1 Pointer Gestures',
      'https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html',
    ),
    SourceLink(
      'MDN: aria-roledescription',
      'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-roledescription',
    ),
    SourceLink(
      'Flutter API: CarouselView',
      'https://api.flutter.dev/flutter/material/CarouselView-class.html',
    ),
    SourceLink(
      'Flutter API: PageView',
      'https://api.flutter.dev/flutter/widgets/PageView-class.html',
    ),
    SourceLink(
      'Flutter API: Semantics.liveRegion',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-widgets',
      title: 'A PageView with Previous slide and Next slide',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodWidgets(),
    ),
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A CarouselView with Previous slide and Next slide',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-stop',
      title: 'Slides that change by themselves',
      variant: ExampleVariant.widgets,
      defect:
          'The slide changes every four seconds, and nothing on the screen '
          'stops it.',
      builder: (_) => const BadNoStop(),
    ),
    TechniqueExample.bad(
      slug: 'bad-swipe-only',
      title: 'Slides that only a swipe changes',
      variant: ExampleVariant.widgets,
      defect: 'No key and no single tap changes the slide: only a swipe does.',
      builder: (_) => const BadSwipeOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-dots-only',
      title: 'Dots that say which slide is shown',
      variant: ExampleVariant.material,
      defect:
          'Which slide is shown, and of how many, is told by a row of dots '
          'alone: a screen reader is told nothing.',
      builder: (_) => const BadDotsOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-tappable-slides',
      title: 'CarouselView left as it comes',
      variant: ExampleVariant.material,
      defect:
          'Every slide is offered as a control, a Tab stop with a tap action, '
          'and activating it does nothing. The next slide, out of view, is a '
          'Tab stop too.',
      builder: (_) => const BadTappableSlides(),
    ),
  ],
);

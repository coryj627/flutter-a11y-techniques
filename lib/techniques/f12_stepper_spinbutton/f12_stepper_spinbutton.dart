import '../../catalog/technique.dart';
import 'examples.dart';

/// F12 Stepper / spinbutton.
/// Spec: docs/specs/F12-stepper-spinbutton.md.
/// Doc: docs/techniques/F12.md.
final f12StepperSpinbutton = Technique(
  id: 'F12',
  title: 'Stepper / spinbutton',
  group: TechniqueGroup.forms,
  summary:
      'A stepper or spin button sets a number by stepping it up and down: '
      'one control, named by its label, that reports its value, minimum and '
      'maximum, that a screen reader can step, and that the arrow, Home and '
      'End keys move. Flutter has no such widget. The examples are the '
      'nearest thing its widgets give, a number field or a value between two '
      'step buttons; none of them is a spin button, and none meets the '
      'pattern on any platform.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Flutter has no stepper or spin button widget, and its spin button '
      'role is not implemented (FL-630): the nearest is a field and two '
      'buttons, three stops with no range, which no screen reader can step '
      'and whose field the arrow, Home and End keys do not change (FL-631). '
      'TalkBack does not say a filled field\'s label (FL-015). When the step '
      'button with keyboard focus is disabled at its limit, focus goes to '
      'the control focused before it, which the next Enter presses '
      '(FL-633). There is no workaround with the widgets\' own parameters.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Flutter has no stepper or spin button widget (FL-630): the nearest '
      'is a field and two buttons, three stops with no range and no '
      'adjustable trait, whose field the arrow keys do not change (FL-631). '
      'When the step button with keyboard focus is disabled at its limit, '
      'focus goes to the control focused before it (FL-633), and VoiceOver\'s '
      'cursor can leave it for the screen\'s Back (FL-634). There is no '
      'workaround with the widgets\' own parameters.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Flutter has no stepper or spin button widget and writes no '
      'spinbutton role (FL-630): the nearest is a text box and two buttons, '
      'with no aria-valuemin or aria-valuemax, whose arrow, Home and End '
      'keys do not change the value (FL-631). The text box has no value in '
      'the page until it is focused, and keeps an old one after (FL-632), so '
      'a step is not seen there. When the focused step button is disabled at '
      'its limit, focus goes to the control focused before it (FL-633). '
      'Enter does not press a CupertinoButton (FL-002). There is no '
      'workaround with the widgets\' own parameters.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('4.1.3', 'Status Messages', 'status-messages'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Steppers',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Steppers.md',
    ),
    SourceLink(
      'ARIA Authoring Practices Guide: Spinbutton pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/',
    ),
    SourceLink(
      'MDN: <input type="number">',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number',
    ),
    SourceLink(
      'Flutter API: TextField',
      'https://api.flutter.dev/flutter/material/TextField-class.html',
    ),
    SourceLink(
      'Flutter API: FilteringTextInputFormatter.digitsOnly',
      'https://api.flutter.dev/flutter/services/FilteringTextInputFormatter/digitsOnly-constant.html',
    ),
    SourceLink(
      'Flutter API: IconButton.tooltip',
      'https://api.flutter.dev/flutter/material/IconButton/tooltip.html',
    ),
    SourceLink(
      'Flutter API: CupertinoTextField',
      'https://api.flutter.dev/flutter/cupertino/CupertinoTextField-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.liveRegion',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'Number field between two icon buttons',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino number field between two buttons',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.good(
      slug: 'good-live-value',
      title: 'Value between two icon buttons, announced',
      variant: ExampleVariant.material,
      builder: (_) => const GoodLiveValue(),
    ),
    TechniqueExample.bad(
      slug: 'bad-unnamed-buttons',
      title: 'Step buttons with only an icon',
      variant: ExampleVariant.material,
      defect:
          'The step buttons have no name: a screen reader says "Button" for '
          'each, and nothing says which one increases the quantity.',
      builder: (_) => const BadUnnamedButtons(),
    ),
    TechniqueExample.bad(
      slug: 'bad-silent-value',
      title: 'Value between two icon buttons, not announced',
      variant: ExampleVariant.material,
      defect:
          'A step changes the number on the screen, and a screen reader, '
          'left on the button, says nothing.',
      builder: (_) => const BadSilentValue(),
    ),
  ],
);

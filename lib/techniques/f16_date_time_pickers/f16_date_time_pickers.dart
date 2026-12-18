import '../../catalog/technique.dart';
import 'examples.dart';

/// F16 Date and time pickers.
/// Spec: docs/specs/F16-date-time-pickers.md.
/// Doc: docs/techniques/F16.md.
final f16DateTimePickers = Technique(
  id: 'F16',
  title: 'Date and time pickers',
  group: TechniqueGroup.forms,
  summary:
      'A date or a time is chosen with Flutter\'s own pickers, opened from a '
      'button whose name says what it sets and what is chosen. The picker is '
      'a dialog named by its title, with focus going in and coming back; '
      'its calendar\'s days are named by their whole date, with the chosen '
      'day, today and the days that cannot be chosen told apart; and every '
      'part can be used from the keyboard, the time by typing it.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.limitation(
      'The time picker\'s hour and minute are sliders with no name on the '
      'web (limitation FL-028, fixed in Flutter 3.50 according to its '
      'source), and, as for every dialog, while a tooltip still counts as '
      'open after a mouse hover Flutter takes Escape for the tooltip before '
      'it reaches the picker (FL-484). No parameter of the pickers fills '
      'either gap.',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('2.1.1', 'Keyboard', 'keyboard'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Date & Time Pickers',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DateTimePickers.md',
    ),
    SourceLink(
      'APG: Date Picker Dialog Example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/',
    ),
    SourceLink(
      'MDN: <input type="date">',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date',
    ),
    SourceLink(
      'MDN: <input type="time">',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time',
    ),
    SourceLink(
      'Flutter API: showDatePicker',
      'https://api.flutter.dev/flutter/material/showDatePicker.html',
    ),
    SourceLink(
      'Flutter API: showTimePicker',
      'https://api.flutter.dev/flutter/material/showTimePicker.html',
    ),
    SourceLink(
      'Flutter API: CupertinoDatePicker',
      'https://api.flutter.dev/flutter/cupertino/CupertinoDatePicker-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsProperties.namesRoute',
      'https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-date',
      title: 'A button that opens the Material date picker',
      variant: ExampleVariant.material,
      builder: (_) => const GoodDate(),
    ),
    TechniqueExample.good(
      slug: 'good-time',
      title: 'A button that opens the Material time picker',
      variant: ExampleVariant.material,
      builder: (_) => const GoodTime(),
    ),
    TechniqueExample.bad(
      slug: 'bad-read-only-field',
      title: 'A read-only field that opens the date picker on a tap',
      variant: ExampleVariant.material,
      defect:
          'Only a tap opens the picker: on the field, Enter and Space do '
          'nothing, so the keyboard cannot choose a date.',
      builder: (_) => const BadReadOnlyField(),
    ),
    TechniqueExample.bad(
      slug: 'bad-dial-only',
      title: 'A time picker that only has its dial',
      variant: ExampleVariant.material,
      defect:
          'The keyboard cannot set the time: no key changes the hour or the '
          'minute, and there is no field to type it in.',
      builder: (_) => const BadDialOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-cupertino-wheel',
      title: 'A Cupertino date wheel',
      variant: ExampleVariant.cupertino,
      defect:
          'The wheels take no keyboard focus: Tab goes past them, and no key '
          'changes the date.',
      builder: (_) => const BadCupertinoWheel(),
    ),
  ],
);

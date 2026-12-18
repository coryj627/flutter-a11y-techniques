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
    AppPlatform.android: PlatformStatus.limitation(
      'The Material calendar is no grid: it has no grid, row or column '
      'header roles, and the weekday letters over its columns are out of '
      'the tree; each day\'s name says its weekday (FL-670). Of the APG date '
      'picker\'s keys only the arrows move between days: Home, End, Page Up, '
      'Page Down and Shift with Page Up or Page Down do nothing (FL-671). The '
      'time picker\'s dial takes no keys, so the keyboard sets the time only '
      'by typing it (FL-672), and Cupertino\'s wheels take no keyboard focus '
      'at all (FL-673). No parameter of the pickers fills these gaps.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'The Material calendar is no grid: it has no grid, row or column '
      'header roles, and the weekday letters over its columns are out of '
      'the tree; each day\'s name says its weekday (FL-670). Of the APG date '
      'picker\'s keys only the arrows move between days: Home, End, Page Up, '
      'Page Down and Shift with Page Up or Page Down do nothing (FL-671). The '
      'time picker\'s dial takes no keys, so the keyboard sets the time only '
      'by typing it (FL-672), and Cupertino\'s wheels take no keyboard focus '
      'at all (FL-673). No parameter of the pickers fills these gaps.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'As on Android and iOS: no grid (FL-670), only the arrow keys in the '
      'calendar (FL-671), no key on the time picker\'s dial (FL-672), and '
      'Cupertino\'s wheels out of keyboard reach (FL-673). On the web also: '
      'the time picker\'s hour and minute are sliders with no name (FL-028), '
      'the chosen day is aria-current, not selected (FL-201), a picker '
      'opened from the keyboard gives the browser\'s focus to a button that '
      'Enter and Space do not reach until a Tab (FL-674), the time picker '
      'gives it to nothing, so VoiceOver is not told it opened (FL-676), '
      'VoiceOver\'s moves pass over the calendar\'s year button (FL-678), '
      'and with the mouse '
      'resting on a button with a tooltip the first Escape does not close '
      'the picker (FL-484). No parameter of the pickers fills these gaps.',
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
      title: 'A Cupertino date wheel as the only way to choose the date',
      variant: ExampleVariant.cupertino,
      defect:
          'Two limitations of the widget that cannot be separated: the wheels '
          'take no keyboard focus, so Tab goes past them and no key changes '
          'the date; and a screen reader hears each wheel by its value alone, '
          '"January", "15", "2027", with nothing saying which part of the '
          'date it sets.',
      builder: (_) => const BadCupertinoWheel(),
    ),
  ],
);

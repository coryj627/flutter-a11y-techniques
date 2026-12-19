# Spec: F16 Date and time pickers

Status: Draft 1 (2026-12-18), written with the build. Built in wave 6,
remaining forms ([plan](../plan.md)). Flutter pin: 3.47.5.

This spec covers choosing a date and choosing a time with Flutter's own
pickers: the control that opens a picker, the picker as a dialog, the
calendar's days and its keys, the time picker's hour and minute, typing
the date or the time instead, and Cupertino's wheels. Left to others:

| Left out | Owner |
| --- | --- |
| The dialog itself: its role, its name, focus going in, staying in, and coming back ([FL-700](../flutter-limitations.md#fl-700) to [FL-703](../flutter-limitations.md#fl-703)) | [C08 Modal dialog](C08-modal-dialog.md); the pickers are named the way C08's good example is, and asserted here, not derived again |
| Escape, Back and the screen readers' dismiss commands ([FL-480](../flutter-limitations.md#fl-480) to [FL-484](../flutter-limitations.md#fl-484)) | [I08 Dismiss and escape](I08-dismiss-and-escape.md); FL-484 measured again here for the date picker (section 7) |
| Where focus goes when something opens or closes | [I03 Focus management](I03-focus-management.md) |
| How a typed field's format is given and how its errors are conveyed | [F02 Input instructions](F02-input-instructions.md) and [F06 Error identification](F06-error-identification.md): the pickers' typed fields are given a label with the format and errors that say what to type, and what reaches assistive technology is theirs ([FL-180](../flutter-limitations.md#fl-180), [FL-181](../flutter-limitations.md#fl-181)) |
| Sliders in general, and the web's unnamed slider ([FL-028](../flutter-limitations.md#fl-028), [FL-125](../flutter-limitations.md#fl-125)) | [F10 Slider](F10-slider.md) |
| Date range pickers (`showDateRangePicker`) | Not yet covered (section 5): measured in the probe, [FL-675](../flutter-limitations.md#fl-675) |

## 1. Rule

A date or a time is chosen from a control whose name says what it sets and
what is chosen. The picker it opens is a dialog named by its title, with
focus going into it and back to the control when it closes. Its calendar's
days are named by their whole date, with the chosen day, today and the
days that cannot be chosen told apart, and month and year controls named
by what they do. Every part can be used from the keyboard, with the keys a
date picker is known to answer to, and the date and the time can be typed
instead, in a field that says the format and whose errors say what to
type.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation ([FL-670](../flutter-limitations.md#fl-670), [FL-671](../flutter-limitations.md#fl-671), [FL-672](../flutter-limitations.md#fl-672), [FL-673](../flutter-limitations.md#fl-673)) | Limitation (the same) | Limitation (the same, and [FL-028](../flutter-limitations.md#fl-028), [FL-201](../flutter-limitations.md#fl-201), [FL-674](../flutter-limitations.md#fl-674), [FL-676](../flutter-limitations.md#fl-676), [FL-678](../flutter-limitations.md#fl-678), [FL-484](../flutter-limitations.md#fl-484)) |

On every platform two requirements of the APG's date picker are unmet by
Material's calendar, and no parameter of `showDatePicker` meets them: R4,
the calendar as a grid with its day names as column headers
([FL-670](../flutter-limitations.md#fl-670)), and R6's keys beyond the
arrows, Home, End, Page Up, Page Down and Shift with Page Up or Page Down
([FL-671](../flutter-limitations.md#fl-671)). The time picker's dial
takes no keys ([FL-672](../flutter-limitations.md#fl-672)), so R8 is met
only by its typed mode, which `good-time` keeps; and no Cupertino picker
can be reached from the keyboard at all
([FL-673](../flutter-limitations.md#fl-673)), so there is no good
Cupertino example. On the web, besides: the time picker's hour and minute
are sliders with no name ([FL-028](../flutter-limitations.md#fl-028));
the chosen day's state is `aria-current`, which VoiceOver reads as
"current item", not selected ([FL-201](../flutter-limitations.md#fl-201));
a picker opened from the keyboard gives the browser's focus to its first
button while Flutter's focus stays on the dialog, so Enter and Space there
do nothing until a Tab ([FL-674](../flutter-limitations.md#fl-674)); the
time picker gives the browser's focus to nothing in it, so VoiceOver is
neither moved into it nor told its name
([FL-676](../flutter-limitations.md#fl-676)); and
with the mouse resting on a button with a tooltip the first Escape does
not close the picker ([FL-484](../flutter-limitations.md#fl-484)).

The pickers are named by their titles with `Semantics(namesRoute: true,
label:)` round the dialog, through the pickers' documented `builder`, as
C08's good example names its dialog: no parameter of a picker names its
dialog on the web ([FL-700](../flutter-limitations.md#fl-700)). Nothing is
built by hand.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web; on iOS Escape is sent as Command+period, on iOS 27 and later (I08).
Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The control that opens a picker, the picker's dialog, each day (its name, its selected and disabled states), the month and year buttons, the time picker's hour and minute, and each Cupertino wheel are components with a name, a role and a value or state |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | A date and a time must be chosen from the keyboard: the control must open the picker from the keyboard (`bad-read-only-field` does not), the time must be set from it (`bad-dial-only` cannot), and the wheels must take its focus (`bad-cupertino-wheel` does not) |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The control that opens the picker is a button (or a labelled field) named by what it sets and the value chosen, and opens it from the keyboard | [APG: Date Picker Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) (the "Choose Date" button, labelled with the date chosen); [MDN: `<input type="date">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/date) (a labelled control) |
| R2 | The picker is a modal dialog named by its title; focus goes into it when it opens and back to the control when it closes; Escape closes it | APG: Date Picker Dialog (`role="dialog"`, `aria-modal`, `aria-labelledby` its heading; focus to the selected date; Escape closes and focus returns to the button); C08 R1 to R7 |
| R3 | Each day is named by its whole date; the chosen day is selected; a day that cannot be chosen is disabled; today can be told | APG: Date Picker Dialog (each gridcell's accessible name is its full date, `aria-selected="true"` on the chosen day, `aria-disabled` on one that cannot be chosen); [iOS: Date & Time Pickers](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DateTimePickers.md) (the system's picker reads each date in full) |
| R4 | The calendar is a grid with the day names as its column headers | APG: Date Picker Dialog (`role="grid"`, `th` with `abbr` for each day of the week) |
| R5 | The month and year controls are buttons named by what they do, and the month shown is said when it changes | APG: Date Picker Dialog ("Previous Month", "Next Month", "Previous Year", "Next Year" buttons; the month and year heading is a live region) |
| R6 | The calendar's keys: the arrows move a day and a week, Home and End to the start and end of the week, Page Up and Page Down a month, Shift with Page Up and Page Down a year; Enter and Space choose; Tab moves through the dialog | APG: Date Picker Dialog (keyboard support) |
| R7 | The date and the time can be typed instead, in a field whose label says the format, and whose errors say what to type | MDN: `<input type="date">`, [`<input type="time">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/time) (typed segments; the browser's picker is optional); APG: Date Picker Dialog (the text field, labelled with its format); [F02](F02-input-instructions.md), [F06](F06-error-identification.md) |
| R8 | The hour and the minute can be set from the keyboard and by a screen reader, and say which they are and their value | MDN: `<input type="time">` (each segment set with the arrow keys or typed); iOS: Date & Time Pickers (each wheel is adjustable) |
| R9 | Each wheel of a wheel picker is adjustable by a screen reader and by the keyboard, and says which part of the date or time it sets | iOS: Date & Time Pickers (VoiceOver reads and adjusts each component; Full Keyboard Access reaches it) |

Flutter references for the mechanisms used:

- [`showDatePicker`](https://api.flutter.dev/flutter/material/showDatePicker.html) (`initialDate`, `firstDate`, `lastDate`, `currentDate`, `selectableDayPredicate`, `helpText`, `fieldLabelText`, `errorFormatText`, `errorInvalidText`, `builder`; `DatePickerEntryMode`)
- [`showTimePicker`](https://api.flutter.dev/flutter/material/showTimePicker.html) (`initialTime`, `helpText`, `initialEntryMode`, `builder`; `TimePickerEntryMode`)
- [`CupertinoDatePicker`](https://api.flutter.dev/flutter/cupertino/CupertinoDatePicker-class.html) (`mode`, `initialDateTime`, `minimumDate`, `maximumDate`)
- [`SemanticsProperties.namesRoute`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/namesRoute.html), as C08
- `MaterialLocalizations.formatFullDate`, `formatTimeOfDay`, `dateHelpText`

Radix comparison bar: Radix has no date picker; the bar is the APG's date
picker dialog and the browser's own `<input type="date">` and
`<input type="time">`.

## 5. Examples

Every example is the same screen: booking a ferry to Brier Island, with
fixed dates. The pickers are given their own today, Tuesday, January 12,
2027 (`currentDate`), never the clock's; the departure starts as Friday,
January 15, 2027 at 9:30 AM; dates can be chosen from January 1, 2026 to
December 31, 2027, except Wednesday, January 20, 2027, when no ferry sails
(`selectableDayPredicate`), which the screen says.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-date` | Material | A button that opens the Material date picker | `OutlinedButton.icon` named "Departure date: Friday, January 15, 2027", which calls `showDatePicker` with the dates above, `helpText` as its title, `fieldLabelText` with the format ("Departure date (mm/dd/yyyy)"), `errorFormatText` and `errorInvalidText` that say what to type, and `builder` putting `Semantics(namesRoute: true, label:)` round the dialog | R1, R2, R3, R5, R6 (not Home, End or the Page keys, FL-671), R7; not R4 (FL-670) |
| `good-time` | Material | A button that opens the Material time picker | `OutlinedButton.icon` named "Departure time: 9:30 AM", which calls `showTimePicker` with `helpText` and the same `builder`; its keyboard button turns the dial into Hour and Minute fields | R1, R2, R7, R8 (by typing; the dial takes no keys, FL-672; on the web the hour and minute have no name, FL-028) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-read-only-field` | `good-date`'s picker opened from a read-only `TextField` by its `onTap`, a common way to make a date field. Only a tap calls `onTap`: Tab reaches the field, and Enter and Space there open nothing; the field has no tap action for assistive technology. A tap opens the picker (the positive control) | R1 | 2.1.1 |
| `bad-dial-only` | `good-time`'s picker shown with `TimePickerEntryMode.dialOnly`: no keyboard button and no field. Tab reaches the hour and the minute, but no key changes them (FL-672), so the keyboard cannot set the time; Space on PM changes AM to PM, and Tab and Space on Cancel close it (the positive controls) | R7, R8 | 2.1.1 |
| `bad-cupertino-wheel` | A `CupertinoDatePicker` in date mode as the only way to choose the date. Not one defect: two limitations of the widget that cannot be separated, both FL-673, since the widget has no parameter that names its wheels and naming them by hand would build what it lacks. (1) No wheel takes keyboard focus: Tab goes from Back to Book, and no key turns a wheel; Space on Book books the date (the positive control). (2) Each wheel is adjustable by a screen reader but named only by its value, "January", "15", "2027", so nothing says which part of the date it sets. Both are asserted at every layer. The shared rule holds: the picker is given `selectableDayPredicate: sailsOn`, which in date mode lets the 20th be chosen ([FL-677](../flutter-limitations.md#fl-677)), and Book refuses it ("Booked: no. No ferry sails on Wednesday, January 20, 2027.") | R9 | 2.1.1, 4.1.2 |

Not built:

- **A good Cupertino example.** `CupertinoDatePicker` and
  `CupertinoTimerPicker` take no keyboard focus on any platform, their
  wheels have no name, and on the web each is a slider with no name and
  stand-in values (FL-673, FL-028, FL-125). No parameter changes that, so
  `bad-cupertino-wheel` is the only Cupertino example.
- **A date range picker.** `showDateRangePicker` was probed (fixture
  `p12`): its dialog is unnamed, its days have the tap action but no
  button flag, so they are no buttons on Android and iOS, and Escape does
  not close it once Tab has moved focus into it (a `Dialog.fullscreen`
  with focus on a button did close, so the gap is the range picker's)
  ([FL-675](../flutter-limitations.md#fl-675)). Its good example would
  have to rebuild what the widget lacks, so it is a "Not yet covered" line.
- **`CalendarDatePicker` and `InputDatePickerFormField` on a screen.**
  Probed (`p13`, `p14`): the same days and the same typed field as the
  dialog's, so they would prove nothing more.
- **A widgets-layer picker.** There is none; a hand-built one is not
  built (framework widget first).

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or by
what Space does there (iOS, where XCUITest cannot see focus): Space on a
day chooses it, and the picker's header, "Select departure date" and the
date chosen, says which; Space on Book books the date. Each check that a
key does nothing presses it alone, reads again a second later, and is
followed in the same launch by a key or an action that does act there.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, with and without the picker shown: tap targets, labelled tap targets, and text contrast on every text of the screen and of the open picker; the contrast guideline leaves out only nodes that are disabled, as WCAG 1.4.3 does, here the 20th. Every example at 200% text on a 320 by 640 screen, with its picker shown. In a 412 by 914 view (the landscape layout of the default 800 by 600 has days 34.6 high): the buttons' names; the picker one dialog, named by its title, naming the route, with the screen behind out of the tree (as Android and as iOS); 31 days, each a button named by its whole date, the 15th the one selected, the 12th "Today", the 20th disabled with no tap; Previous month, Next month, Switch to input and the year button. FL-670: the weekday letters on the screen and out of the tree, no table, row, cell or column header role. The keyboard: Enter opens the picker; Tab goes Switch to input, the year, Previous month, Next month, the chosen day; the arrows move a day and a week, into February; the 20th is skipped; Space chooses; Tab to OK and Enter close it with focus on the button, which names the new date; Escape closes it the same way. FL-671: Home, End, Page Up, Page Down, Shift+Page Up and Shift+Page Down move nothing, then Left moves. Typing: the field "Departure date (mm/dd/yyyy)", its two errors, and a typed date set. The time: the hour and minute adjustable with values "Select hours 9" and "Select minutes 30" and no name, a screen reader's increase moving the hour; Hour and Minute fields after the keyboard button, a typed time set. `bad-dial-only`: no keyboard button; FL-672: on the hour, the arrows, a digit and the Page keys change nothing, then Space on PM does. `bad-read-only-field`: a read-only text field with no tap action; Enter and Space open nothing; a tap does. `bad-cupertino-wheel`: three adjustable wheels with values January, 15, 2027 and no name, an increase turning the month; FL-673: Tab goes Back, Book; the keys turn nothing; Space books; FL-677: five increases on the day reach the 20th, and Book refuses it, then books the 21st |
| L3 web | Run at 412 by 915. The buttons by role and name; one modal `dialog` named by its title, the screen behind gone; 31 day buttons, the 20th disabled; the chosen day `aria-current="true"`, the 30 others `"false"`, no `aria-selected` (FL-201); FL-670: no grid, row, column header or cell, and no weekday letter; the keyboard as on L1 (the first Tab gives Flutter's focus to Switch to input, FL-674), FL-671 the same keys; FL-674: as the picker opens DOM focus is on Switch to input, and Enter and Space there do nothing, then a Tab and Enter switch to the field; FL-676: as the time picker opens, and on the first two Tabs, DOM focus is on the `flutter-view`, the third Tab on AM, with the date picker's Switch to input as the control; FL-484: with the mouse resting on Next month the first Escape leaves the picker open and a second closes it; typing: the field's name, its value once focused, the errors in Chromium's tree, a date typed and OK. The time picker: FL-028, the hour and minute `input type=range` with no `aria-label` and `aria-valuetext` "Select hours 9", "Select minutes 30"; AM and PM radios; typing. `bad-dial-only` and FL-672 as on L1, the time read from the header's name. `bad-read-only-field`: a textbox named "Departure date", read-only with its value once focused; Enter and Space open nothing; a click does. `bad-cupertino-wheel`: three unnamed sliders; FL-673 as on L1. The web VoiceOver judges, on made-up phrases |
| L3 Android | The buttons by class and name; the pane title of the app's window, the picker's title, and nothing of the screen behind; 31 `Button` days, the 15th selected, the 20th disabled with no click, no weekday letter; the keyboard by `isFocused`, as L1; FL-671 the same keys; Escape; the typed field; the hour and minute `SeekBar`s, AM and PM `RadioButton`s, the scroll action as increase; the time's typed fields; `bad-dial-only` and FL-672; `bad-read-only-field` a `View` (the engine's class for a read-only text field), not editable, its text the date and its hint the label, with no click; Enter and Space opening nothing, a tap opening the picker; `bad-cupertino-wheel` three `SeekBar`s named by their values alone, FL-673, and the 20th reached with the scroll action and refused by Book (FL-677) |
| L3 iOS | The buttons by type and label; the picker's element named by its title, the screen behind gone; 31 day buttons, the 15th selected, the 20th not enabled, no weekday letter; the keyboard by Space and the header, as section 6's first paragraph says; FL-671; Escape (Command+period, iOS 27 and later) with Space then opening the picker again from its button; the hour and minute with their values and no label; `bad-dial-only` and FL-672, its positive control by Tab and Space on Cancel; `bad-read-only-field`'s label and value; Enter and Space, each in a launch of its own after two Tabs, opening nothing, then Shift+Tab and Enter pressing Back, which shows the stop had been the field; a tap opening it; `bad-cupertino-wheel`'s three unlabelled wheels and FL-673 |
| L4 TalkBack | The buttons; what TalkBack says as each picker opens; the chosen day, today, the 20th, Next month and the header; the hour, its new value after the scroll action, the minute and AM; the read-only field; each wheel and the month's new value |
| L4 VoiceOver iOS | The buttons, what VoiceOver says as each picker opens, the date picker's parts forward to the 21st, the time picker's hour and its new value after a swipe up; the read-only field and what a double tap on it does; the wheels and the month's new value after a swipe up |
| L4 VoiceOver web | Chromium only. Each row judged whole in `web_tests/vo/f16_vo_walks.js`: the buttons; the date picker named by its title as it opens with VoiceOver's activation, and nothing of the screen behind; the time picker announced as no dialog, VoiceOver on its barrier, "Dismiss" (FL-676); six moves that read Previous month and Next month and pass over the year button (FL-678); the year button read where VoiceOver's cursor is put, and two moves back from Previous month that pass over it again; the first control read on each screen (the openers, the field, the wheel) with or without VoiceOver's "group" for the screen's unnamed group (`docs/evidence/probes/f16/web_opener_group.txt`); the chosen day and today, each where VoiceOver's cursor is put; the time picker's hour; the read-only field, and VoiceOver's activation of it opening the picker, named and shown; Escape: the button read, the picker closed, focus back on the button; a wheel. Wrong is final: each row's verdict is held on every new phrase and when its capture ends, and each observation of the page (shown, closed, focus) is checked as it is read, so a wrong reading is printed and fails the run even when a later step throws and a retry passes (`tool/test_voiceover_web_f16.py`, fault injection through `tool/voiceover_web.py`). Every capture of speech is a row's and judged (the cursor is put on Previous month with nothing captured); a row with no speech of the page, or VoiceOver's hints alone, or a phrase holding a macOS notification, is incomplete, never right, and the walk is recorded again. The picker counts as shown with OK and Cancel both there and as closed with both gone (one without the other is neither), each read in one browser snapshot, the last read kept at the 5 s polling deadline and never read again; focus is one read |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/f16](../evidence/probes/f16/README.md), with the raw
output of each platform: fifteen fixtures (`p1` to `p15`), every picker
the SDK has, measured in widget tests as Android and as iOS, in Chromium,
on the Android emulator and on the iOS simulator with and without
VoiceOver.

### The button and the dialog

- The buttons are named by what they set and the value: TalkBack "Departure
  date: Friday, January 15, 2027 / Button", VoiceOver on the web
  "Departure date: Friday, January 15, 2027 button". After a date is
  chosen the name says the new date (L1, L3 on every platform).
- **No picker names its dialog by its parameters**, as C08 found for
  every Material dialog ([FL-700](../flutter-limitations.md#fl-700)): with
  the defaults (`p1`, `p4`) the route has no name and on the web the
  dialog is `dialog ""`. `helpText` is the title drawn, not the name.
  `Semantics(namesRoute: true, label:)` round the dialog, given by the
  pickers' documented `builder`, names it: Android's pane title is "Select
  departure date" (and "Select departure time", in `bad-dial-only` too);
  TalkBack says it as the picker opens ("Friday, January 15, 2027 / Select
  departure date / Select departure date Fri, Jan 15"); Chromium's tree has
  one modal `dialog "Select departure date"`; VoiceOver on the web says
  "Select departure date dialog with 5 items".
- The screen behind is out of every tree while a picker is open, and focus
  comes back to the button when it closes, by OK, Cancel or Escape (C08).
- On iOS and Android the barrier is an element, "Dismiss", reached by
  VoiceOver and listed by UI Automator, as for every Material dialog.
- **FL-674, web.** Opened from the keyboard, the date picker puts the
  browser's focus on Switch to input while Flutter's focus is on the
  dialog: Enter and Space there do nothing until a Tab. C08's dialog put
  the browser's focus on its title, a text, where the mismatch does not
  show; here the first focusable node is a button.
- **FL-676, web.** The time picker, opened by Enter, a click or
  VoiceOver's activation, leaves the browser's focus on the `flutter-view`,
  on no element of it, and the first two Tabs, to the hour and the minute,
  leave it there; the third reaches AM. VoiceOver went to the barrier,
  "Dismiss", and said nothing of the dialog, in two recordings. The date
  picker in the same launch puts it on Switch to input (FL-674's
  mismatch). The engine's default focus for a route stops at the first
  node whose role says it took focus; the time picker's first is the hour's
  slider.
- **FL-484, web.** With the mouse resting on Next month for a second and a
  half, the first Escape left the picker open in 5 of 5 runs, and a second
  Escape closed it; with the mouse off the controls the first Escape closed
  it in 3 of 3 (`docs/evidence/probes/f16/web_fl484.txt`). Kept as a web
  test.

### The calendar

- **Days.** Each day is a button named by its day number and whole date,
  "15, Friday, January 15, 2027", on every platform. The chosen day has the
  selected state on Android and iOS (TalkBack: "selected. / 15, Friday,
  January 15, 2027") and `aria-current="true"` on the web, every other day
  `"false"`, no `aria-selected` ([FL-201](../flutter-limitations.md#fl-201)):
  VoiceOver says "15, Friday, January 15, 2027 current item button". Today
  carries ", Today" in its name ("12, Tuesday, January 12, 2027, Today").
  The day `selectableDayPredicate` refuses is disabled, with no tap or
  click action (TalkBack: "Button. disabled").
- **No grid** ([FL-670](../flutter-limitations.md#fl-670)): no table, row,
  cell or column header role on any platform; the weekday letters are
  drawn and have no node; the days are a flat run of buttons in a group.
- **Month and year.** Previous month and Next month are buttons; the year
  button is named "Select year" and the month shown, "Select year\nJanuary
  2027", and its name changes when the arrows cross into February. In the
  web VoiceOver walk from Switch to input, six moves read the header's
  group end, Previous month (its name and tooltip, then its name), Next
  month, and the first days; the year button is passed over
  ([FL-678](../flutter-limitations.md#fl-678)). Followed up in review
  round 1: the year button is in the DOM between the header and Previous
  month, Tab reaches it, iOS VoiceOver reaches it by swipes, and web
  VoiceOver reads it, "Select year January 2027 button", when its cursor
  is put on it; but VO-Left from Previous month reads the header group's
  end, then Switch to input. Not a walk bug: the same moves reach every
  other control (`docs/evidence/probes/f16/web_year_button.txt`). Judged:
  the moves forward and back must pass over it, and the cursor put on it
  must read it.
- **Keys** ([FL-671](../flutter-limitations.md#fl-671)): Tab goes Switch to
  input, the year, Previous month, Next month, the chosen day. The arrows
  move a day and a week, skip the 20th, and cross into February; Space
  chooses (the header then says the day); Enter on a day chooses it and
  does not close the picker. Home, End, Page Up, Page Down and Shift with
  Page Up or Page Down move nothing, on L1, the web, Android and iOS.

### Typing the date

The pencil button, Switch to input, turns the calendar into one field
labelled by `fieldLabelText`, "Departure date (mm/dd/yyyy)" (the format
from `MaterialLocalizations.dateHelpText`), its value "01/15/2027" (on
Android the label is the field's hint text). `errorFormatText` and
`errorInvalidText` are shown under it on OK: "Enter the date as
mm/dd/yyyy." and "No ferry sails on that date.", which on the web are in
Chromium's tree as text after the field. How an error is conveyed beyond
that is F06's. After Enter on Switch to input, focus stays on the same
button, now Switch to calendar; the next Tab reaches the field.

### The time picker

- The dial is out of every tree. The hour and the minute are adjustable,
  with no label and the value "Select hours 9", "Select minutes 30"
  (iOS's 24-hour simulator: "Select hours 09"). Android: `SeekBar`s;
  TalkBack says "Select hours 9 / Select hours 9 / Slider / "Swipe up" or
  "Swipe down" to adjust", and after the scroll action only the new value,
  "10 / Slider" (the node's `increasedValue`). The web: `<input
  type="range">` with no name and `aria-valuetext` "Select hours 9"
  ([FL-028](../flutter-limitations.md#fl-028)); VoiceOver says the dialog's
  name, "Select hours 9 slider", and the header. AM and PM are radio
  buttons ("checked. / AM / Radio button").
- **No key changes the hour or the minute**
  ([FL-672](../flutter-limitations.md#fl-672)): arrows, digits, Page Up and
  Page Down, on L1, the web, Android and iOS. The keyboard button, "Switch
  to text input mode", gives Hour and Minute fields (Android: hints "Hour",
  "Minute", values "9", "30"), where a time is typed. With
  `TimePickerEntryMode.dialOnly` the button is gone (`bad-dial-only`).

### The read-only field

A read-only `TextField` with `onTap` has no tap action in the semantics
tree (`onTap` is documented as a pointer callback), so Enter and Space on
it, and on the web the keyboard, open nothing; a tap does. On Android the
engine gives a read-only text field the plain `View` class, not
`EditText`, not editable, with the value as its text and the label as its
hint; TalkBack says "Departure date / Friday, January 15, 2027", no role
and no hint. On the web it is a read-only textbox whose value appears once
it has focus; VoiceOver says "Friday, January 15, 2027 contents selected
Departure date clickable text", and VoiceOver's activation, which clicks,
opens the picker: the defect is the keyboard's, not VoiceOver's on the web.

### Cupertino

Each wheel of `CupertinoDatePicker` is adjustable with its value only:
Android `SeekBar`s read "January / January / Slider / ...", the web
sliders with no name ("January slider"), iOS adjustables with no label.
Tab goes from Back to Book, past them, and no key turns them
([FL-673](../flutter-limitations.md#fl-673)). The time and date-and-time
modes and `CupertinoTimerPicker` were the same in the probe (`p8` to
`p10`); the timer picker's wheels read "1hour", "30min.", "0sec." after a
text "hour min. sec.".

### The range picker

`showDateRangePicker` (`p12`): a full-screen dialog with no name; its days
have the tap action, selected or not, and no button flag, so they are no
buttons on Android and iOS; Escape closes it at once but not after one to
four Tabs (Close, Save, the pencil, the start date), in the widget test and
in Chromium; a `Dialog.fullscreen` with focus on a button closed on Escape
([FL-675](../flutter-limitations.md#fl-675)). Not built (section 5).

### VoiceOver on iOS

As the date picker opens VoiceOver says "Friday, January 15, 2027", then
the picker's name, "Select departure date"; moving forward it reads the
header, Switch to input, "Select year January 2027 Button", Previous
month, Next month and each day: "selected 15, Friday, January 15, 2027
Button", "12, Tuesday, January 12, 2027, Today Button", "20, Wednesday,
January 20, 2027 dimmed Button". The time picker: "Select departure time"
as it opens, then "Select hours 09 adjustable ...", and after a swipe up
"Select hours 10". The read-only field is "Departure date Friday, January
15, 2027", with no trait, and VoiceOver's double tap opens the picker.
Each Cupertino wheel is read by its value, "January adjustable ...", and a
swipe up says "February". (iPhone 17, iOS 27.2, 24-hour clock.)

### Test tools

- The iOS simulator was found with VoiceOver left on by another run
  (2026-12-18): every XCUITest tap then only moved VoiceOver's cursor,
  while hardware keys still reached the app. `setUp` now turns VoiceOver
  off for every test but the VoiceOver one.
- Not checked against plain HTML: VoiceOver's readings on the web were not
  compared with a browser's own `<input type="date">` or `<input
  type="time">`, which `tool/voiceover_web.py` cannot record. FL-674 and
  FL-676 rest on where the browser's focus is, read from the DOM, with the
  date picker in the same build as the control, not on VoiceOver alone.
- A macOS notification banner was read in the middle of one web VoiceOver
  row in the first recording; the row was recorded again, and the banner's
  text is in no committed transcript.

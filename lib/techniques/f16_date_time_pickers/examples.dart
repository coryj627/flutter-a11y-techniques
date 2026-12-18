import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Every example is a Flutter picker used through its own documented
// parameters: `showDatePicker`, `showTimePicker` and `CupertinoDatePicker`.
// The picker dialogs are named with `Semantics(namesRoute: true, label:)`
// given through their `builder`, as C08 names its dialog (FL-700). What the
// pickers do not give is in docs/flutter-limitations.md and is not built
// here. The probe that chose these widgets is in docs/evidence/probes/f16.
// Dates are fixed, never today's: the pickers are given their own today.

// #region shared
/// The day the pickers treat as today: Tuesday, January 12, 2027.
final DateTime pickerToday = DateTime(2027, 1, 12);

/// The departure date each example starts with: Friday, January 15, 2027.
final DateTime firstDeparture = DateTime(2027, 1, 15);

/// The earliest and the latest date that can be chosen.
final DateTime earliestDeparture = DateTime(2026, 1, 1);
final DateTime latestDeparture = DateTime(2027, 12, 31);

/// The departure time each example starts with: 9:30 AM.
const TimeOfDay firstDepartureTime = TimeOfDay(hour: 9, minute: 30);

/// No ferry sails on Wednesday, January 20, 2027: the calendar shows that
/// day and it cannot be chosen.
bool sailsOn(DateTime day) =>
    !(day.year == 2027 && day.month == 1 && day.day == 20);

/// What the screen says about the day that cannot be chosen.
const noSailingNote = 'No ferry sails on Wednesday, January 20.';

/// The dialog's title, shown at its top: its name too.
const dateTitle = 'Select departure date';
const timeTitle = 'Select departure time';

/// Gives a picker dialog its title as its name: on the web no parameter of
/// a picker names its dialog (FL-700), and on Android the name is the pane
/// title TalkBack reads as it opens. `showDatePicker` and `showTimePicker`
/// put their dialog in [child]; this `Semantics` sits straight round it.
Widget namedDialog(String title, Widget? child) =>
    Semantics(namesRoute: true, label: title, child: child);

/// Shows the Material date picker for a departure from [current]: a
/// calendar, with its button to switch to typing the date. The typed
/// field's label gives the format; its errors say what to type.
Future<DateTime?> pickDepartureDate(BuildContext context, DateTime current) {
  final format = MaterialLocalizations.of(context).dateHelpText;
  return showDatePicker(
    context: context,
    initialDate: current,
    firstDate: earliestDeparture,
    lastDate: latestDeparture,
    currentDate: pickerToday,
    selectableDayPredicate: sailsOn,
    helpText: dateTitle,
    fieldLabelText: 'Departure date ($format)',
    errorFormatText: 'Enter the date as $format.',
    errorInvalidText: 'No ferry sails on that date.',
    builder: (context, child) => namedDialog(dateTitle, child),
  );
}

/// An example's screen: a title, then its [children], each spaced.
Widget exampleScreen(BuildContext context, List<Widget> children) => Column(
  crossAxisAlignment: CrossAxisAlignment.start,
  spacing: 8,
  children: [
    Text(
      'Ferry to Brier Island',
      style: Theme.of(context).textTheme.titleMedium,
    ),
    ...children,
  ],
);

/// A line of text with the test identifier [id], for the tests to read.
Widget idText(String id, String text) =>
    Semantics(key: ValueKey<String>(id), identifier: id, child: Text(text));
// #endregion

// #region good-date
/// A button that opens Material's date picker. Its name is what it sets
/// and the date chosen: "Departure date: Friday, January 15, 2027". The
/// picker is a dialog named by its title. Its calendar's days are buttons
/// named by their whole date, the chosen one selected and today's said as
/// "Today"; a day that cannot be chosen is disabled. The arrow keys move
/// between days, and Space or Enter chooses one. Its pencil button turns
/// the calendar into a text field whose label gives the format. When it
/// closes, focus goes back to the button.
class GoodDate extends StatefulWidget {
  const GoodDate({super.key});

  @override
  State<GoodDate> createState() => _GoodDateState();
}

class _GoodDateState extends State<GoodDate> {
  DateTime _date = firstDeparture;

  Future<void> _pick() async {
    final picked = await pickDepartureDate(context, _date);
    if (picked != null && mounted) setState(() => _date = picked);
  }

  @override
  Widget build(BuildContext context) {
    final date = MaterialLocalizations.of(context).formatFullDate(_date);
    return exampleScreen(context, [
      TestId(
        'f16-good-date-open',
        child: OutlinedButton.icon(
          onPressed: _pick,
          icon: const Icon(Icons.calendar_today),
          label: Text('Departure date: $date'),
        ),
      ),
      const Text(noSailingNote),
    ]);
  }
}
// #endregion

// #region good-time
/// A button that opens Material's time picker. Its name is what it sets
/// and the time chosen: "Departure time: 9:30 AM". The picker is a dialog
/// named by its title. Its hour and minute are adjustable for screen
/// readers; for the keyboard, its keyboard button turns the dial into two
/// text fields, Hour and Minute. When it closes, focus goes back to the
/// button.
class GoodTime extends StatefulWidget {
  const GoodTime({super.key});

  @override
  State<GoodTime> createState() => _GoodTimeState();
}

class _GoodTimeState extends State<GoodTime> {
  TimeOfDay _time = firstDepartureTime;

  Future<void> _pick() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _time,
      helpText: timeTitle,
      builder: (context, child) => namedDialog(timeTitle, child),
    );
    if (picked != null && mounted) setState(() => _time = picked);
  }

  @override
  Widget build(BuildContext context) {
    final time = MaterialLocalizations.of(context).formatTimeOfDay(
      _time,
      alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
    );
    return exampleScreen(context, [
      TestId(
        'f16-good-time-open',
        child: OutlinedButton.icon(
          onPressed: _pick,
          icon: const Icon(Icons.schedule),
          label: Text('Departure time: $time'),
        ),
      ),
    ]);
  }
}
// #endregion

// #region bad-read-only-field
/// `good-date`'s picker, opened from a read-only `TextField` by its
/// `onTap`, a common way to make a field that opens a picker. Only a tap
/// calls `onTap`: no key opens the picker from the field.
class BadReadOnlyField extends StatefulWidget {
  const BadReadOnlyField({super.key});

  @override
  State<BadReadOnlyField> createState() => _BadReadOnlyFieldState();
}

class _BadReadOnlyFieldState extends State<BadReadOnlyField> {
  final TextEditingController _field = TextEditingController();
  DateTime _date = firstDeparture;
  bool _shown = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _field.text = MaterialLocalizations.of(context).formatFullDate(_date);
  }

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    setState(() => _shown = true);
    final picked = await pickDepartureDate(context, _date);
    if (!mounted) return;
    setState(() {
      if (picked != null) {
        _date = picked;
        _field.text = MaterialLocalizations.of(context).formatFullDate(picked);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return exampleScreen(context, [
      TestId(
        'f16-bad-read-only-field-field',
        child: TextField(
          controller: _field,
          readOnly: true,
          onTap: _pick,
          decoration: const InputDecoration(
            labelText: 'Departure date',
            suffixIcon: Icon(Icons.calendar_today),
          ),
        ),
      ),
      const Text(noSailingNote),
      // Whether the picker has been shown, so that a test can tell that a
      // key opened nothing.
      idText(
        'f16-bad-read-only-field-shown',
        'Picker shown: ${_shown ? 'yes' : 'no'}',
      ),
    ]);
  }
}
// #endregion

// #region bad-dial-only
/// `good-time`'s picker shown with `TimePickerEntryMode.dialOnly`: no
/// keyboard button, so the time cannot be typed, and no key changes the
/// hour or the minute on the dial.
class BadDialOnly extends StatefulWidget {
  const BadDialOnly({super.key});

  @override
  State<BadDialOnly> createState() => _BadDialOnlyState();
}

class _BadDialOnlyState extends State<BadDialOnly> {
  TimeOfDay _time = firstDepartureTime;

  Future<void> _pick() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _time,
      initialEntryMode: TimePickerEntryMode.dialOnly,
      helpText: timeTitle,
      builder: (context, child) => namedDialog(timeTitle, child),
    );
    if (picked != null && mounted) setState(() => _time = picked);
  }

  @override
  Widget build(BuildContext context) {
    final time = MaterialLocalizations.of(context).formatTimeOfDay(
      _time,
      alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
    );
    return exampleScreen(context, [
      TestId(
        'f16-bad-dial-only-open',
        child: OutlinedButton.icon(
          onPressed: _pick,
          icon: const Icon(Icons.schedule),
          label: Text('Departure time: $time'),
        ),
      ),
    ]);
  }
}
// #endregion

// #region bad-cupertino-wheel
/// A `CupertinoDatePicker` in date mode under its label, with the date it
/// is set to below it, and a Book button that books that date unless no
/// ferry sails on it. Screen readers adjust each wheel, but the wheels take
/// no keyboard focus: Tab goes past them to Book, and no key turns them;
/// and each wheel is named only by its value. The picker is given
/// `selectableDayPredicate`, but in date mode it lets the 20th be chosen
/// all the same (FL-677), so Book checks the day too.
class BadCupertinoWheel extends StatefulWidget {
  const BadCupertinoWheel({super.key});

  @override
  State<BadCupertinoWheel> createState() => _BadCupertinoWheelState();
}

class _BadCupertinoWheelState extends State<BadCupertinoWheel> {
  DateTime _date = firstDeparture;
  DateTime? _booked;
  DateTime? _refused;

  void _book() => setState(() {
    if (sailsOn(_date)) {
      _booked = _date;
      _refused = null;
    } else {
      _refused = _date;
    }
  });

  @override
  Widget build(BuildContext context) {
    final format = MaterialLocalizations.of(context).formatFullDate;
    final date = format(_date);
    final booked = _booked;
    final refused = _refused;
    return exampleScreen(context, [
      const Text(noSailingNote),
      const Text('Departure date'),
      SizedBox(
        height: 216,
        child: CupertinoDatePicker(
          mode: CupertinoDatePickerMode.date,
          initialDateTime: firstDeparture,
          minimumDate: earliestDeparture,
          maximumDate: latestDeparture,
          selectableDayPredicate: sailsOn,
          onDateTimeChanged: (date) => setState(() => _date = date),
        ),
      ),
      idText('f16-bad-cupertino-wheel-chosen', 'Chosen: $date'),
      TestId(
        'f16-bad-cupertino-wheel-book',
        child: CupertinoButton.filled(
          onPressed: _book,
          child: const Text('Book'),
        ),
      ),
      idText(
        'f16-bad-cupertino-wheel-booked',
        refused != null
            ? 'Booked: no. No ferry sails on ${format(refused)}.'
            : 'Booked: ${booked == null ? 'no' : format(booked)}',
      ),
    ]);
  }
}
// #endregion

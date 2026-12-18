# F16 probe: date and time pickers

The measurements F16 was built from (docs/specs/F16-date-time-pickers.md,
section 7), on Flutter 3.47.5, before the examples existed. The probe was
a throwaway screen, `lib/probe.dart` (kept here as `probe.dart.txt`), with
one button per fixture and a status bar ("KF:" the node or scope with
Flutter's keyboard focus, "Log:" what a picker returned). Every fixture
uses fixed dates: today Tuesday, January 12, 2027 (`currentDate`), the
initial date Friday, January 15, 2027, dates from January 1, 2026 to
December 31, 2027, January 20, 2027 not selectable, the time 9:30.

| Fixture | What it is |
| --- | --- |
| `p1` | `showDatePicker`, defaults |
| `p2` | `showDatePicker`, `builder` with `Semantics(namesRoute: true, label: 'Select date')` |
| `p3` | `showDatePicker`, `DatePickerEntryMode.input` |
| `p4` | `showTimePicker`, the dial |
| `p5` | `showTimePicker`, `TimePickerEntryMode.input` |
| `p6` | `showTimePicker`, `TimePickerEntryMode.dialOnly` |
| `p7`, `p8`, `p9` | `CupertinoDatePicker`, modes date, time, dateAndTime |
| `p10` | `CupertinoTimerPicker` |
| `p11` | a read-only `TextField` whose `onTap` opens `showDatePicker` |
| `p12` | `showDateRangePicker` |
| `p13` | `CalendarDatePicker` on the screen |
| `p14` | `InputDatePickerFormField` on the screen |
| `p15` | `showTimePicker`, `builder` naming the dialog |

| File | What it holds |
| --- | --- |
| `probe.dart.txt` | The probe screen |
| `probe_test.dart.txt`, `range_test.dart.txt` | Widget tests that dump each fixture's semantics tree as Android and as iOS and send keys; `range_test` sends Escape after 0 to 4 Tabs in the range picker, with a `Dialog.fullscreen` holding a button as the control |
| `flutter_test.txt` | Their output (`fvm flutter test test/probe/`) |
| `probe_f16.spec.js.txt`, `f16probe.config.js.txt` | The Chromium probe: the accessibility tree (CDP), DOM focus after each key, at 1280 by 720 and, in its "portrait" group, 412 by 915 |
| `web.txt`, `web_portrait.txt` | Their output |
| `cupertino_predicate_test.dart.txt` | A widget test, run once (2026-12-18, round 1 of review): `CupertinoDatePicker` with `selectableDayPredicate` refusing January 20, 2027; in date mode an increase on the 19th set the 20th (`onDateTimeChanged` 2027-01-20) (FL-677); in date-and-time mode the day column "Tue Jan 19" had no increased value and the probe's increase found no node, so that case stopped with an error, not looked into. Its output: `F16PROBE CupertinoDatePickerMode.date after increase on the 19th: onDateTimeChanged last 2027-01-20 00:00:00.000` |
| `web_fl484.txt` | FL-484 for the date picker, from a test run once in `web_tests/f16_date_time_pickers.spec.js` and then made the FL-484 test there: with the mouse resting on Next month for 1.5 seconds, the first Escape left the picker open in 5 of 5 runs and a second Escape 0.8 seconds later closed it; with the mouse off the controls, the first Escape closed it in 3 of 3 |
| `ProbeF16UITests.swift.txt`, `ios_probe.sh.txt` | The iOS simulator probe: elements by type, label, value, selected and enabled; keys; VoiceOver's speech (iPhone 17, iOS 27.2) |
| `ios.txt` | Its output, filtered to the probe's own lines |
| `probe_android.py.txt` | The Android emulator probe: UI Automator dumps and keys with `input keyevent`. It waited for the device lock for hours and was stopped unrun; the Android tree test measured the same things |
| `android-tree.txt` | The Android tree's `F16TREE` lines, logged by `F16DateTimePickersTest` in the final evidence run (class, name, state and actions of each part), copied from its logcat |

`flutter_test.txt` and `web_portrait.txt` were captured a second time on
2026-12-18: the first copies came from a scratch folder that another
engineer's probe also wrote to, and held their output, not F16's. The
files here are F16's, from the commands above.

What the probe found is in the spec's section 7, with the limitation
entries FL-670 to FL-675 and the existing entries it extended.

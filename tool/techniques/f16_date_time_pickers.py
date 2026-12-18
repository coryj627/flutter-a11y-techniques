"""Evidence tool registration for F16 Date and time pickers.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F16"
TITLE = "F16 Date and time pickers"
ANDROID_TEST = "F16DateTimePickersTest"
IOS_TEST = "F16DateTimePickersUITests"
WEB_VO_SPEC = "f16_date_time_pickers_vo.spec.js"

_DATE_TITLE = "Select departure date"
_TIME_TITLE = "Select departure time"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Provisional: replaced by whole-utterance rows from the
# first recording.
TALKBACK_EXPECT = {
    "f16-good-date-open": (["Departure date: Friday, January 15, 2027", "Button"], []),
    "f16-good-date-opened": ([_DATE_TITLE], ["Departure date:"]),
    "f16-good-date-chosen": (["15, Friday, January 15, 2027"], []),
    "f16-good-date-today": (["12, Tuesday, January 12, 2027, Today"], []),
    "f16-good-date-unavailable": (["20, Wednesday, January 20, 2027"], []),
    "f16-good-date-next": (["Next month"], []),
    "f16-good-date-header": ([_DATE_TITLE], []),
    "f16-good-time-open": (["Departure time: 9:30 AM", "Button"], []),
    "f16-good-time-opened": ([_TIME_TITLE], ["Departure time:"]),
    "f16-good-time-hour": (["Select hours 9"], []),
    "f16-good-time-hour-changed": (["Select hours 10"], []),
    "f16-good-time-minute": (["Select minutes 30"], []),
    "f16-good-time-am": (["AM"], []),
    "f16-bad-read-only-field-field": (["Departure date"], []),
    "f16-bad-cupertino-wheel-month": (["January"], []),
    "f16-bad-cupertino-wheel-month-changed": (["February"], []),
    "f16-bad-cupertino-wheel-day": (["15"], []),
    "f16-bad-cupertino-wheel-year": (["2027"], []),
}

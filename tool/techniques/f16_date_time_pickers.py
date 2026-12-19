"""Evidence tool registration for F16 Date and time pickers.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F16"
TITLE = "F16 Date and time pickers"
ANDROID_TEST = "F16DateTimePickersTest"
IOS_TEST = "F16DateTimePickersUITests"
WEB_VO_SPEC = "f16_date_time_pickers_vo.spec.js"

_DATE_TITLE = "Select departure date"
_TIME_TITLE = "Select departure time"

_ADJUST = '"Swipe up" or "Swipe down" to adjust'

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Each row is the whole utterances, in order ("==" in
# tool/talkback.py), as the first recording (2026-12-18) measured them, so
# that a name is never found inside a longer one.
TALKBACK_EXPECT = {
    # The buttons: named by what they set and the value chosen.
    "f16-good-date-open": (["== Departure date: Friday, January 15, 2027 / Button"], []),
    "f16-good-time-open": (["== Departure time: 9:30 AM / Button"], []),
    # As a picker opens: the pane title, the picker's title, which names
    # the route (FL-700's fill), with where TalkBack goes by itself.
    "f16-good-date-opened": (
        [f"== Friday, January 15, 2027 / {_DATE_TITLE} / {_DATE_TITLE} Fri, Jan 15"],
        ["Departure date:"],
    ),
    "f16-good-time-opened": (
        [f"== {_TIME_TITLE} / 9:30 AM {_TIME_TITLE}"],
        ["Departure time:"],
    ),
    # The calendar's days: each named by its whole date; the chosen day
    # selected, today "Today", the 20th disabled. No row or column is said
    # (FL-670).
    "f16-good-date-chosen": (["== selected. / 15, Friday, January 15, 2027"], []),
    "f16-good-date-today": (["== 12, Tuesday, January 12, 2027, Today / Button"], []),
    "f16-good-date-unavailable": (["== 20, Wednesday, January 20, 2027 / Button. disabled"], []),
    "f16-good-date-next": (["== Next month. Button"], []),
    "f16-good-date-header": ([f"== {_DATE_TITLE} Fri, Jan 15"], []),
    # The time picker's hour and minute: sliders whose value is their only
    # name; after the scroll action, as TalkBack's swipe up sends it, only
    # the new hour is said.
    "f16-good-time-hour": ([f"== Select hours 9 / Select hours 9 / Slider / {_ADJUST}"], []),
    "f16-good-time-hour-changed": (["== 10 / Slider"], []),
    "f16-good-time-minute": ([f"== Select minutes 30 / Select minutes 30 / Slider / {_ADJUST}"], []),
    "f16-good-time-am": (["== checked. / AM / Radio button / Double-tap to toggle"], []),
    # The read-only field: its label and value, and no role and no hint
    # that it can be activated (the engine's View class).
    "f16-bad-read-only-field-field": (["== Departure date / Friday, January 15, 2027"], []),
    # Cupertino's wheels: sliders named only by their value (FL-673).
    "f16-bad-cupertino-wheel-month": ([f"== January / January / Slider / {_ADJUST}"], []),
    "f16-bad-cupertino-wheel-month-changed": (["== February / Slider"], []),
    "f16-bad-cupertino-wheel-day": ([f"== 15 / 15 / Slider / {_ADJUST}"], []),
    "f16-bad-cupertino-wheel-year": ([f"== 2027 / 2027 / Slider / {_ADJUST}"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each example's button, and the button is activated with the click "
    "action, as a double tap does; what TalkBack says next is the `opened` row. Then TalkBack's "
    "focus is put, with ACTION_ACCESSIBILITY_FOCUS, on the picker's parts in turn: in the date "
    "picker the chosen day (the 15th), today (the 12th), the 20th, which cannot be chosen, Next "
    "month, and the header; in the time picker the hour, which is then sent the scroll action a "
    "swipe up sends (`hour-changed`), the minute and AM. On bad-read-only-field the field, and on "
    "bad-cupertino-wheel each wheel, the month sent the scroll action too (`month-changed`). A "
    "marker is logged before each, and what TalkBack says next is credited to it. Speech is read "
    "from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "VoiceOver's cursor is put on each example's button and a double tap made; what VoiceOver says "
    "next is the `opened` row. In the date picker VoiceOver then moves forward (a swipe right) "
    "until the 21st; in the time picker VoiceOver's cursor is put on the hour and a swipe up made. "
    "On bad-read-only-field a double tap is made on the field, and the row says whether the "
    "picker opened; on bad-cupertino-wheel VoiceOver moves through the wheels and a swipe up is "
    "made on the month. Speech is read from VoiceOver's own output",
    "Spoken",
)

VOICEOVER_WEB_METHOD = (
    "VoiceOver on macOS, in Chromium. VoiceOver's cursor is put on each example's button and "
    "VoiceOver's own activation (VO-Space) used; what VoiceOver says next is the `opened` row, "
    "judged for the date picker named by its title and nothing of the screen behind, and for the "
    "time picker, whose opening the browser's focus does not follow (FL-676), for no dialog "
    "announced and VoiceOver on its barrier, \"Dismiss\", each with the picker shown. In the date "
    "picker six moves forward (VO-Right) are recorded, judged to pass over the year button "
    "(FL-678); VoiceOver's cursor is put on the year button, the positive control, then on "
    "Previous month and two moves back (VO-Left) are recorded, judged to pass over it again; "
    "then the cursor is put on the chosen day and on today, and Escape is sent, judged for the "
    "button read, the picker closed and focus back on the button; in the time picker the cursor "
    "is put on the hour. The read-only field is read, then VoiceOver's activation used on it, "
    "judged for the picker named and shown. A wheel of bad-cupertino-wheel is read. The first "
    "control read on each screen may be followed by VoiceOver's \"group\", for the screen's "
    "unnamed group. Each row is judged whole in web_tests/vo/f16_vo_walks.js, and wrong is final: "
    "a row's verdict is held on every new phrase and when its capture ends, and each observation "
    "of the page is checked as it is read, so a wrong reading is printed even when a later step "
    "throws (tool/test_voiceover_web_f16.py). Every capture of speech is a row's and judged. A row "
    "with no speech of the page (nothing, or VoiceOver's hints alone) or with a phrase holding a "
    "macOS notification is incomplete, never right, and its walk is recorded again. The picker is "
    "shown when OK and Cancel are both there and closed when both are gone, each read in one "
    "snapshot of the page, the last read kept at the polling deadline; focus is one read"
)

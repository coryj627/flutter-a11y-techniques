"""Evidence tool registration for S17 Text direction and RTL layout.

Read by tool/evidence_common.py, which says what each name means."""

ID = "S17"
TITLE = "S17 Text direction and RTL layout"
ANDROID_TEST = "S17TextDirectionRtlTest"
IOS_TEST = "S17TextDirectionRtlUITests"
WEB_VO_SPEC = "s17_text_direction_rtl_vo.spec.js"

# Each part of the screen after the "Example" heading, as TalkBack reads it,
# one utterance each: a text is its text; a button its text, then "Button"
# (in English, the device's language, inside the Arabic locale too), then
# the usage hint TalkBack gives while a keyboard is attached, "Press select
# to activate". Written from what TalkBack said in the probe
# (docs/evidence/probes/s17/android-talkback.md). The walk moves with a
# keyboard (TalkBack's own "next" is a key), so that is the hint: the "=="
# form lets through only "Double-tap to activate" after a row's own
# utterances, so the keyboard's hint is written into the button rows, and a
# row without it, or with it twice, is wrong. In the probe one button row
# of fourteen, the first of o1, had no hint, with 2.5 seconds between
# presses; the walk waits 5 seconds after each press.
_STEPS = ["١ اختر", "٢ ادفع", "٣ استلم"]
_PARTS = {
    "note": ["Once opened, the app is marked as Arabic until restarted."],
    "step-1": [_STEPS[0]],
    "step-2": [_STEPS[1]],
    "step-3": [_STEPS[2]],
    "previous": ["السابق", "Button", "Press select to activate"],
    "next": ["التالي", "Button", "Press select to activate"],
    "previous-count": ["Previous: 0"],
    "next-count": ["Next: 0"],
    "help": ["للمساعدة اتصل على"],
    "phone": ["+1 555 0100"],
    "help-and-phone": ["للمساعدة اتصل على +1 555 0100"],
}
_MEANT = ["step-1", "step-2", "step-3", "previous", "next", "previous-count", "next-count"]

# Every example with the Arabic override starts with its note (FL-360, S16):
# opening it marks the app Arabic for assistive technology.


# The order each example is read in, one part per press of TalkBack's
# "next" after the "Example" heading: the order the Android tree test
# measures (S17TextDirectionRtlTest).
_ORDERS = {
    "good-locale": ["note"] + _MEANT,
    "good-number": ["note", "help", "phone"],
    # From the left: 3, 2, 1, and "Next" before "Previous" (FL-370).
    "bad-directionality-only": ["step-3", "step-2", "step-1", "next", "previous",
                                "previous-count", "next-count"],
    # Step 1, drawn on the left, last.
    "bad-fixed-direction": ["note", "step-3", "step-2", "step-1", "previous", "next",
                            "previous-count", "next-count"],
    # One node, the text in its logical order: the defect is in how it is
    # drawn, which TalkBack does not show.
    "bad-number-mixed": ["note", "help-and-phone"],
}


def _row(part):
    """A row judged by whole utterances: what TalkBack said after the press
    is exactly the part's utterances, in order, and nothing else, so a
    different part, a duplicated utterance, a missing or doubled hint, or a
    role word the part does not have fails."""
    return ([f"== {' / '.join(_PARTS[part])}"], [])


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). "s17-<example>-<n>" is what TalkBack said after its n-th
# press of "next" (Search and Right on a keyboard), counted from the
# "Example" heading: so each row checks both which part TalkBack moved to
# and what it said there.
TALKBACK_EXPECT = {
    f"s17-{slug}-{n}": _row(part)
    for slug, order in _ORDERS.items()
    for n, part in enumerate(order, 1)
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus put on the example's \"Example\" heading by action, then moved with TalkBack's "
    "own \"next\", Search (Meta) and Right on a keyboard registered with the shell's `uinput` tool, "
    "once per row: `<example>-<n>` is everything TalkBack said after the n-th press, so each row "
    "shows where TalkBack moved as well as what it said, and must be exactly that part's "
    "utterances, in order, and nothing more: a button's name, \"Button\", and the usage hint "
    "TalkBack gives with a keyboard attached, \"Press select to activate\". Speech read from TalkBack's "
    "verbose log. Each walk is judged whole: a wrong reading fails for good, and only a walk shown "
    "to be incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen, starting "
    "on Back, every reading kept, one the same as the reading before it included "
    "(S17Walk). The end is three equal readings in a row, and only with a witness: "
    "one move back must read the stop before the last; without it the walk fails. Every stop before the \"Example\" heading must be this "
    "example's own screen (its title read as a heading, and its lines), and the "
    "heading itself must be read with that screen's role word (\"Heading\", or "
    "\"عنوان\" where the Arabic override's locale is the app's, S16's FL-360), or the "
    "walk fails; what is shown is everything after the heading, in the order "
    "VoiceOver moved, and a walk that does not reach the end fails. VoiceOver's "
    "state is read before each walk and put back after it, checked; a failed "
    "restore fails the test (S17VoiceOverState, V12's pattern)",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, then `voiceOver.next()` to the end of the screen. "
    "VoiceOver's last phrase and the position of its cursor are read over "
    "AppleScript after every move: a move that changes the position, or that "
    "speaks a different phrase, is a stop; two moves in a row that do neither look "
    "like the end, which is accepted only with a witness (collectWalk, S12's): one "
    "move back must read the stop before the last at another position (or "
    "VoiceOver's help about it, of its role, at exactly its recorded position), and one move "
    "forward again the last stop at its position; a failed witness fails the walk "
    "for good, and both readings are shown as the walk's end row "
    "(`-walk-<n>-end`). One unchanged read followed by a move on is unresolved, a "
    "gap after the stops before it, shown on the walk's `-walk-<n>-unresolved` row "
    "(\"none\" when there are none). The walk captures its start too, before the first "
    "move (`-walk-<n>-start`), so that a new non-empty phrase is a stop even at the "
    "start's bounds; an unresolved read with words other than the phrase before it is "
    "judged as a stop. Every walk must read the whole screen, each stop "
    "in its place (judgeWalk, web_tests/vo/s17_vo_walks.js): the title and the "
    "description, the \"Example\" heading, and the expected list after it. Every stop "
    "is judged, gaps or not: before the first gap the stops must be the expected ones "
    "exactly, and across a gap the next stop must be the next expected one or the one "
    "after it. A wrong stop, before a gap or after it, a stop past the last expected "
    "one, empty or not, a walk that reached the end with an expected stop not read, a "
    "walk that ran out of moves, or a failed witness fails the test for good, and a "
    "later walk cannot make up for it; a walk with a gap or a stop read as an empty "
    "phrase and nothing wrong is incomplete, walked again, up to three walks, and "
    "never passes. Each walk is shown as it was captured, help messages included "
    "(`-walk-<n>`), with the cursor's position at each stop (`-walk-<n>-positions`). "
    "VoiceOver's own help message is left out by the judge only when the cursor is "
    "still at the stop before it and the role it names is the role that stop was read "
    "with; any other fails. One final \"end of group\" after the whole expected list, "
    "on an example whose last element is inside a group, is recorded and not judged, "
    "its witness the last expected stop back at its recorded position and \"end of "
    "group\" forward; anything else after the list fails. A \"/\" in a stop is escaped in its row. The Mac's "
    "VoiceOver state is read with `pgrep -x VoiceOver` before each test and put back "
    "after it, checked; a failed start, stop, or restore fails the test "
    "(web_tests/vo/s17_vo_state.js, V12's). No runner retries"
)

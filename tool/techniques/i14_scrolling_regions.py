"""Evidence tool registration for I14 Scrolling regions.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I14"
TITLE = "I14 Scrolling regions"
ANDROID_TEST = "I14ScrollingRegionsTest"
IOS_TEST = "I14ScrollingRegionsUITests"
WEB_VO_SPEC = "i14_scrolling_regions_vo.spec.js"

_BOOKING = (
    "Booking Book at least one hour before the boat leaves, and a place is held for you and for "
    "one bicycle."
)
_BOARDING = (
    "Boarding Boarding closes ten minutes before the boat leaves, so have your ticket ready at "
    "the gate."
)
_TAP = "Double-tap to activate"

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B / C" in
# tool/talkback.py's said()). The button that opens a screen is pressed in its
# own row, so the row ends with what TalkBack says as the screen opens: the
# screen's name and its Back button. Cupertino's Back has no action of its own,
# so TalkBack gives no hint for it (FL-303, as S06 recorded).
_OPENS = f"== Open ferry terms / Button / {_TAP} / Ferry terms / Back / Button"
_SCREEN = {
    "open": ([f"{_OPENS} / {_TAP}"], []),
    "booking": ([f"== {_BOOKING}"], []),
    "boarding": ([f"== {_BOARDING}"], []),
    "done": ([f"== Done / Button / {_TAP}"], []),
}
TALKBACK_EXPECT = {
    **{
        f"i14-{slug}-{name}": row
        for slug in ("good-material", "good-cupertino", "bad-own-controller")
        for name, row in _SCREEN.items()
    },
    "i14-good-cupertino-open": ([_OPENS], []),
    "i14-good-controls-inside-booking": ([f"== {_BOOKING}"], []),
    "i14-good-controls-inside-save-booking": ([f"== Save Booking / Button / {_TAP}"], []),
    "i14-good-controls-inside-continue": ([f"== Continue / Button / {_TAP}"], []),
    "i14-good-sideways-cards-alder": ([f"== Alder / Button / {_TAP}"], []),
    "i14-good-sideways-cards-chosen": (["== Chosen boat: none"], []),
    "i14-bad-text-box-booking": ([f"== {_BOOKING}"], []),
    "i14-bad-text-box-continue": ([f"== Continue / Button / {_TAP}"], []),
}

TALKBACK_METHOD = (
    "On each example that opens a screen, TalkBack's focus on its button, the button pressed with "
    "ACTION_CLICK, eight seconds for TalkBack to finish with the new screen, whose name and Back "
    "button it says in the opening button's row, then ACTION_ACCESSIBILITY_FOCUS on the first two parts of the text and on Done; on each other "
    "example the same action on the parts named. A marker is logged before each, and what TalkBack "
    "says until the next marker is credited to it. Speech is read from TalkBack's verbose log. "
    "Each walk is judged whole: a wrong reading fails for good, and only a walk shown to be "
    "incomplete is walked again. The defects of the two bad examples are the keyboard's: TalkBack "
    "reads them as it does the good examples"
)

VOICEOVER_WEB_METHOD = (
    "On each example that opens a screen, DOM focus on its button and VoiceOver's activation "
    "(VO-Space), then VO-Right from the Back button it lands on; on each other example DOM focus "
    "on the button the walk starts from, then VO-Right. VoiceOver's last phrase is read all "
    "through the walk (web_tests/vo/listener.js) and belongs to the row whose command had begun when "
    "the read began. Each command waits for VoiceOver's hint on what the one before made it say, or "
    "for a limit (web_tests/vo/speech_end.js), and the walk ends after the same wait. A row lasts until 3 s after its command ended (6 s as a screen opens); what came "
    "after that is marked '[late]', and is wrong if it is the page's speech. The page is read after "
    "each row: what has focus, and whether the part VoiceOver came to is in sight: at least 16 pixels "
    "of its height and 40 of its width inside the view that scrolls, everything round it that clips "
    "and the browser's viewport, which does not say that the move brought it there"
)

VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()`, on each example that opens a screen from the screen's "
    "title to Done, and on each other example from the \"Example\" heading to its last line. Read "
    "is what is in view: these moves leave out the parts of a scroll view that are out of view "
    "(docs/flutter-limitations.md, FL-823), and what a person's swipe on a device does was not "
    "checked. \"(no speech)\" is a stop that said nothing",
    "Spoken, in the order of the moves",
)

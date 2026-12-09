"""Evidence tool registration for C11 Popover.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C11"
TITLE = "C11 Popover"
ANDROID_TEST = "C11PopoverTest"
IOS_TEST = "C11PopoverUITests"
WEB_VO_SPEC = "c11_popover_vo.spec.js"

_ALL = ("good-material", "good-widgets", "bad-no-state", "bad-tab-skips", "bad-back-leaves")
# The examples whose Difficulty says whether the popover is shown.
_STATE = tuple(s for s in _ALL if s != "bad-no-state")
# The examples whose popover takes keyboard focus when it opens, which
# TalkBack follows (docs/evidence/probes/c11/android-talkback.md, p02).
_FOCUS_MOVES = tuple(s for s in _ALL if s != "bad-tab-skips")
_BACK_CLOSES = tuple(s for s in _ALL if s != "bad-back-leaves")

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). "Button" and "Heading" are matched as whole sentences, so a
# name cannot supply them; "collapsed" and "expanded" anywhere, and TalkBack
# says the open state as "fully expanded" (the probe's p09).
TALKBACK_EXPECT = {
    # Difficulty, closed: its name, its role, and its state.
    **{f"c11-{slug}-closed": (["Difficulty", "Button", "collapsed"], ["expanded"]) for slug in _STATE},
    "c11-bad-no-state-closed": (["Difficulty", "Button"], ["collapsed", "expanded"]),
    # Difficulty activated: TalkBack follows keyboard focus to Close.
    **{f"c11-{slug}-opened": (["Close", "Button"], ["Directions"]) for slug in _FOCUS_MOVES},
    # The defect's: keyboard focus stays on Difficulty, and so does
    # TalkBack, which says the new state.
    "c11-bad-tab-skips-opened": (["expanded"], ["Close", "Moderate"]),
    # What the popover holds, each on its own.
    **{f"c11-{slug}-heading": (["Moderate", "Heading"], []) for slug in _ALL},
    **{f"c11-{slug}-text": (["300 m of climbing."], []) for slug in _ALL},
    **{f"c11-{slug}-close": (["Close", "Button"], []) for slug in _ALL},
    # Difficulty again, with the popover shown.
    **{f"c11-{slug}-open": (["Difficulty", "Button", "expanded"], ["collapsed"]) for slug in _STATE},
    "c11-bad-no-state-open": (["Difficulty", "Button"], ["collapsed", "expanded"]),
    # TalkBack's Back gesture, from Close: the popover closes and TalkBack's
    # focus goes back to Difficulty, which it reads. Where its focus ends,
    # the test itself checks.
    **{f"c11-{slug}-back": (["Difficulty", "Button", "collapsed"], ["Moderate", "300 m of climbing."])
       for slug in _BACK_CLOSES if slug in _STATE and slug in _FOCUS_MOVES},
    # In bad-tab-skips keyboard focus never left Difficulty, so nothing
    # brings TalkBack back to it when the popover goes: it was found on the
    # app bar's Back. Only that it has left the popover is required.
    "c11-bad-tab-skips-back": ([], ["Moderate", "300 m of climbing."]),
    "c11-bad-no-state-back": (["Difficulty", "Button"], ["Moderate", "300 m of climbing.", "collapsed"]),
    # In bad-back-leaves the gesture leaves the screen, and TalkBack reads
    # the technique's own screen instead.
    "c11-bad-back-leaves-back": (["Popover"], ["Moderate", "300 m of climbing.", "Difficulty"]),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on Difficulty, the button is activated with the click action, as "
    "a double tap does, and what TalkBack says next is credited to the `opened` row; then "
    "TalkBack's focus is put on the popover's heading, its text, Close, and Difficulty in "
    "turn, a marker logged before each. Then on Close again, unmarked, so its speech is credited to "
    "the `open` row, and TalkBack's Back gesture is made, "
    "through `performGlobalAction(GLOBAL_ACTION_BACK)`, the call the gesture makes; what "
    "TalkBack says next is credited to the `back` row, and the test fails unless TalkBack's "
    "focus is on Difficulty for the last two seconds of an eight-second window (off the "
    "example, on the technique's own screen, in bad-back-leaves; off the popover in bad-tab-skips, whose "
    "keyboard focus never moved). Speech is read from "
    "TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Difficulty, which it reads (`button`), and "
    "`doubleTap()` activates it; what VoiceOver reads by itself next is `opened`, and then "
    "`moveForward()` three times (`then`). Then `tap()` and `doubleTap()` on Close, and what VoiceOver reads "
    "next is `closed`",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Difficulty by giving the element focus, and the button is "
    "activated with VoiceOver's own command (VO-Space); VoiceOver's last phrases are read "
    "over AppleScript for a few seconds after, with where DOM focus went. Then Escape is "
    "pressed through the system keyboard, as a VoiceOver user presses it, and the phrases "
    "after it are read, with whether the popover closed"
)

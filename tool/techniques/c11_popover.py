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
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end, as C08's are. A word match
# would let extra speech pass: "Close" is both the popover's button and a
# word TalkBack could say elsewhere, and "expanded" is inside "fully
# expanded". TalkBack says the state before the name when focus lands on
# Difficulty ("collapsed." and "fully expanded.", with a full stop) and
# without the full stop when it announces a change of state.
_CLOSED = "== collapsed. / Difficulty / Button"
_OPEN = "== fully expanded. / Difficulty / Button"
_PLAIN = "== Difficulty / Button"
TALKBACK_EXPECT = {
    # Difficulty, closed: its state, its name, and its role.
    **{f"c11-{slug}-closed": ([_CLOSED], []) for slug in _STATE},
    "c11-bad-no-state-closed": ([_PLAIN], []),
    # Difficulty activated: TalkBack announces the change of state, then
    # follows keyboard focus to Close; bad-no-state has no state to announce.
    **{f"c11-{slug}-opened": (["== fully expanded / Close / Button"], [])
       for slug in _FOCUS_MOVES if slug in _STATE},
    "c11-bad-no-state-opened": (["== Close / Button"], []),
    # The defect's: keyboard focus stays on Difficulty, and so does
    # TalkBack, which says the new state.
    "c11-bad-tab-skips-opened": (["== fully expanded"], []),
    # What the popover holds, each on its own.
    **{f"c11-{slug}-heading": (["== Moderate / Heading"], []) for slug in _ALL},
    **{f"c11-{slug}-text": (["== 300 m of climbing."], []) for slug in _ALL},
    **{f"c11-{slug}-close": (["== Close / Button"], []) for slug in _ALL},
    # Difficulty again, with the popover shown.
    **{f"c11-{slug}-open": ([_OPEN], []) for slug in _STATE},
    "c11-bad-no-state-open": ([_PLAIN], []),
    # Close again, the place the Back gesture is made from: a row of its
    # own, so that its speech is not credited to `open`.
    **{f"c11-{slug}-again": (["== Close / Button"], []) for slug in _ALL},
    # TalkBack's Back gesture, from Close: the popover closes, TalkBack
    # announces the change of state, and its focus goes back to Difficulty,
    # which it reads. Where its focus ends, the test itself checks.
    **{f"c11-{slug}-back": (["== collapsed / collapsed. / Difficulty / Button"], [])
       for slug in _BACK_CLOSES if slug in _STATE and slug in _FOCUS_MOVES},
    "c11-bad-no-state-back": ([_PLAIN], []),
    # In bad-tab-skips keyboard focus never left Difficulty, so nothing
    # brings TalkBack back to it when the popover goes: the state change is
    # announced, and TalkBack goes to the app bar's Back, the test checks.
    "c11-bad-tab-skips-back": (["== collapsed / Back / Button"], []),
    # In bad-back-leaves the gesture leaves the screen: TalkBack says the
    # technique's screen's title, its pane title, and goes to its Back.
    "c11-bad-back-leaves-back": (["== Popover / Back / Button"], []),
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds after "
    "it, so that a usage hint is spoken in the row of the element it is for. TalkBack's focus is "
    "put on Difficulty (`closed`); the button is activated with the click action, as a double "
    "tap does (`opened`); TalkBack's focus is put on the popover's heading, its text, Close, and "
    "Difficulty in turn (`heading`, `text`, `close`, `open`), then on Close again (`again`), and "
    "TalkBack's Back gesture is made from there, through `performGlobalAction(GLOBAL_ACTION_BACK)`, "
    "the call the gesture makes (`back`). The test also reads where TalkBack's focus is "
    "(`isAccessibilityFocused`): once the popover is open, on Close, or on Difficulty in "
    "bad-tab-skips; for the last two seconds after Back, on Difficulty with the example still "
    "shown and its count at 1, or, in bad-tab-skips, whose keyboard focus never left Difficulty, "
    "on the app bar's Back with the example still shown and its count at 1; in bad-back-leaves, "
    "on the Back of the technique's own screen, with the example gone. Speech is read from "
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

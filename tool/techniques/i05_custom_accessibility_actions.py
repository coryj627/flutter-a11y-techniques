"""Evidence tool registration for I05 Custom accessibility actions.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I05"
TITLE = "I05 Custom accessibility actions"
ANDROID_TEST = "I05CustomAccessibilityActionsTest"
IOS_TEST = "I05CustomAccessibilityActionsUITests"
WEB_VO_SPEC = "i05_custom_accessibility_actions_vo.spec.js"

# TalkBack's hint on a stop that has named actions.
_ACTIONS = "Actions available, use Tap with 3 fingers to view"
_ROW = "Mill path Not walked, not saved"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that must
# not be). Every row is a whole-utterance form ("== A / B" in said()): the
# row's utterances exactly, in order, with TalkBack's usage hint allowed once
# at the end.
TALKBACK_EXPECT = {
    **{f"i05-{slug}-row": ([f"== {_ROW} / {_ACTIONS}"], [])
       for slug in ("good-material", "good-cupertino", "bad-actions-only")},
    # Its own action Save, with TalkBack's focus left on the row.
    **{f"i05-{slug}-save": (["== Mill path is now saved"], [])
       for slug in ("good-material", "good-cupertino", "bad-actions-only")},
    # FL-920: one of the swipe's two scroll actions, which no one names.
    "i05-good-material-scroll": (["== Mill path is now walked"], []),
    # An IconButton's name is its tooltip, which TalkBack joins to the role; a
    # CupertinoButton's is its icon's label, and the role comes after a pause.
    "i05-good-material-button": (["== Mark Mill path as not walked. Button"], []),
    "i05-good-cupertino-button": (["== Mark Mill path as walked / Button"], []),
    # The defect: a name, and no word of the swipe or of any action.
    "i05-bad-swipe-only-row": (["== Mill path"], ["Actions available", "Double-tap"]),
    # The defect: the actions are on another node, which has no name.
    "i05-bad-unnamed-stop-row": ([f"== {_ROW}"], ["Actions available"]),
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds "
    "after it. TalkBack's focus is put on the trail Mill path (`row`). Where the trail has named "
    "actions, its action Save is performed, as TalkBack's Actions menu does, with TalkBack's "
    "focus left there (`save`); in `good-material` one of the swipe's own scroll actions is then "
    "performed in the same way (`scroll`). Then TalkBack's focus is put on the trail's first "
    "button (`button`). After each change the test also reads the status line and where TalkBack's "
    "focus is. The menu itself is not opened. Speech is read from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to the trail Lake loop, which it reads, and "
    "then, in the good examples, to the trail's first button; `doubleTap()` presses the button, "
    "and what VoiceOver says by itself over five seconds is read. In `bad-unnamed-stop` "
    "`moveBackward()` goes from the trail to the stop before it. `XCUIVoiceOverService` has no "
    "call that performs an action, so the named actions are heard to be there (\"Actions "
    "available\") and not performed",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "in the examples with buttons the first trail's first button is given DOM focus (`button`), "
    "and VoiceOver's cursor follows; then the pointer is moved to the corner of the page, so that "
    "no button's tooltip opens under it, and the button is activated with VoiceOver's own command "
    "(VO-Space), and the status line, the trail's own text and the name of the element with DOM "
    "focus are read in one browser call (`step`). In `bad-swipe-only` and `bad-actions-only`, "
    "which have no control, DOM focus is put on Back and VO-Right goes from there to the status "
    "line (`walk`). Before each command the walk waits for VoiceOver's hint on the stop before, or "
    "for a limit made from the length of what it said, and so once more after the last. A walk on "
    "which nothing was heard on three moves in a row ends there, incomplete, as does one whose end "
    "was not heard in 16 moves and the wait after them. VoiceOver's last phrase is read every 50 ms "
    "from the first action to the end. The page speech of a row must be what the row expects, in "
    "order, each phrase once. A row is judged when its listening ends, silence included; what is "
    "said after that is marked `later`, and never makes the row right. VoiceOver's hints are shown "
    "and are no speech of a row: one on which only a hint was heard is incomplete, and after the "
    "row's own words a hint that names a role the row does not have is wrong"
)

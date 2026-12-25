"""Evidence tool registration for I13 Drag and drop alternatives.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I13"
TITLE = "I13 Drag and drop alternatives"
ANDROID_TEST = "I13DragAndDropAlternativesTest"
IOS_TEST = "I13DragAndDropAlternativesUITests"
WEB_VO_SPEC = "i13_drag_and_drop_alternatives_vo.spec.js"

_ONE_LIST = ("good-material", "good-cupertino")

# TalkBack's hint on a trail that has the list's own actions (Move up, Move
# down), and on a radio button. TalkBack says both in one utterance.
_ACTIONS = "Actions available, use Tap with 3 fingers to view"
_TOGGLE = "Double-tap to toggle"

# Where TalkBack's focus goes when the node it is on is replaced: the first
# on the screen, the app bar's Back (FL-814, and bad-focus-lost's button).
_BACK = "Back / Button"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that must
# not be). Every row is a whole-utterance form ("== A / B" in said()): the
# row's utterances exactly, in order, with TalkBack's usage hint allowed once
# at the end.
TALKBACK_EXPECT = {
    # The chosen trail: state, name, role, and the list's own actions.
    **{f"i13-{slug}-trail": ([f"== checked. / Lake loop / Radio button / {_TOGGLE}. {_ACTIONS}"], [])
       for slug in _ONE_LIST},
    "i13-good-widgets-trail": ([f"== checked. / Lake loop / Radio button / {_TOGGLE}"], []),
    "i13-bad-actions-only-trail": ([f"== Lake loop / {_ACTIONS}"], []),
    # The defect: a name, and nothing that can be done with it.
    "i13-bad-drag-only-trail": (["== Lake loop"], ["Double-tap"]),
    "i13-bad-focus-lost-trail": ([f"== Lake loop / {_ACTIONS}"], []),
    # The move button, then its click action, as a double tap does, with
    # TalkBack's focus left there: the live region says the new place.
    **{f"i13-{slug}-button": (["== Move Lake loop down / Button"], []) for slug in _ONE_LIST},
    **{f"i13-{slug}-click": (["== Lake loop is now 2 of 4"], []) for slug in _ONE_LIST},
    "i13-good-widgets-button": (["== Move Lake loop to Saturday / Button"], []),
    "i13-good-widgets-click": (["== Lake loop is now in Saturday"], []),
    "i13-bad-focus-lost-button": (["== Move Fern walk up. Button"], []),
    # The defect: the button moved away from under TalkBack.
    "i13-bad-focus-lost-click": ([f"== Fern walk is now 2 of 4 / {_BACK}"], []),
    # Another trail, then the list's own Move down on it.
    **{f"i13-{slug}-row": ([f"== Mill path / Radio button / {_TOGGLE}. {_ACTIONS}"], []) for slug in _ONE_LIST},
    "i13-bad-actions-only-row": ([f"== Mill path / {_ACTIONS}"], []),
    **{f"i13-{slug}-own": ([f"== Mill path is now 2 of 4 / {_BACK}"], []) for slug in _ONE_LIST},
    "i13-bad-actions-only-own": ([f"== Mill path is now 3 of 4 / {_BACK}"], []),
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds "
    "after it. TalkBack's focus is put on the trail Lake loop (`trail`) and on a move button "
    "(`button`); the click action is performed on that button, as a double tap does, with "
    "TalkBack's focus left there (`click`). Where the list gives each trail its own actions, "
    "TalkBack's focus is put on Mill path (`row`) and its action Move down is performed, as "
    "TalkBack's actions menu does (`own`). After each move the test also reads the status line and "
    "the trails' order. "
    "Speech is read from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to the trail Lake loop, which it reads "
    "(`trail`), and then to a move button (`button`); `doubleTap()` presses the button, and what "
    "VoiceOver says by itself over five seconds is read (`after the double tap`); then "
    "`moveBackward()` and `moveForward()` show where its cursor is (`one back`, `one forward`), "
    "and the trails' order is read from the screen (`the order`). "
    "In `bad-actions-only` and `bad-drag-only`, which have no control, `moveForward()` goes from "
    "Lake loop to the status line. `XCUIVoiceOverService` has no call that performs an action, so "
    "the list's own actions are heard to be there (\"Actions available\") and not performed",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "the trail that is chosen, Lake loop, is given DOM focus on its radio button (`radio`), then "
    "a move button is (`button`; in `bad-focus-lost` another trail's button before it, "
    "`before`), and VoiceOver's cursor follows; then the pointer is moved to the corner of the "
    "page, so that no button's tooltip opens under it, and the button is activated with "
    "VoiceOver's own command (VO-Space), and the status line, the trails' order on the screen and the name of the "
    "element with DOM focus are read in one browser call (`step`). In `bad-actions-only` and "
    "`bad-drag-only`, which have no control, DOM focus is put on Back and VO-Right goes from there "
    "to the status line (`walk`). Before each command the walk waits for VoiceOver's hint on the "
    "stop before, or for a limit made from the length of what it said, and so once more after the "
    "last. A walk on which nothing was heard on three moves in a row ends there, incomplete, as does "
    "one whose end was not heard in 18 moves and the wait after them. VoiceOver's last phrase is "
    "read every 50 ms from the first action to the end. The page speech of a row must be what the row expects, in order, each "
    "phrase once. In `bad-focus-lost`'s `step` the order is free, and what counts is the page's "
    "state, the new place, and where VoiceOver ends: on the button that DOM focus went to, or at "
    "the top of the page; an attempt in which the new place was not heard is incomplete. A row is "
    "judged when its listening ends, silence included; what is said after that is marked `later`, "
    "and never makes the row right. VoiceOver's hints are shown and are no speech of a row: one "
    "on which only a hint was heard, late or not, is incomplete, as is one on which nothing was heard "
    "after a hint that it would give too, and one of `bad-focus-lost`'s `before` and `button` on which "
    "only the button's tooltip and then the hint for a button were heard, and after the row's own words, "
    "late or not, a hint that names a role the row does not have is wrong"
)

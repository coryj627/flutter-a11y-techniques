"""Evidence tool registration for C10 Bottom sheet.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C10"
TITLE = "C10 Bottom sheet"
ANDROID_TEST = "C10BottomSheetTest"
IOS_TEST = "C10BottomSheetUITests"
WEB_VO_SPEC = "c10_bottom_sheet_vo.spec.js"

_ALL = ("good-material", "good-cupertino", "bad-unnamed", "bad-not-dismissible", "bad-persistent")
_HANDLED = ("good-material", "bad-unnamed", "bad-not-dismissible", "bad-persistent")
_TITLE = "Sort trails"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row but `back` is a whole-utterance form ("== A / B"
# in tool/talkback.py's said()): the row's utterances exactly, in order,
# with TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: the title is both the sheet's name and its heading, so
# "Sort trails" found anywhere proves nothing about which of the two was
# spoken.
TALKBACK_EXPECT = {
    # The button that opens the sheet.
    **{f"c10-{slug}-open": (["== Change order / Button"], []) for slug in _ALL},
    # What TalkBack says as the sheet opens: first the pane title of the
    # app's root view, which is the route's name: the title, said alone,
    # with no "Heading", in the named examples; "Dialog", the Material
    # sheet's own name, in bad-unnamed. Then where TalkBack went by itself.
    # bad-persistent pushes no route: no pane title, and TalkBack stays.
    "c10-good-material-opened": ([f"== {_TITLE} / Dismiss / Button"], ["Filter"]),
    "c10-good-cupertino-opened": ([f"== {_TITLE} / By distance / Button"], ["Filter"]),
    "c10-bad-not-dismissible-opened": ([f"== {_TITLE} / Dismiss / Button"], ["Filter"]),
    "c10-bad-unnamed-opened": (["== Dialog / Dismiss / Button"], ["Filter"]),
    "c10-bad-persistent-opened": (["(must be silent)"], []),
    # The sheet's parts, the same in every example: the title a heading.
    **{f"c10-{slug}-distance": (["== By distance / Button"], []) for slug in _ALL},
    **{f"c10-{slug}-length": (["== By length / Button"], []) for slug in _ALL},
    **{f"c10-{slug}-handle": (["== Dismiss / Button"], []) for slug in _HANDLED},
    **{f"c10-{slug}-title": ([f"== {_TITLE} / Heading"], []) for slug in _ALL},
    # TalkBack's Back gesture closes the sheet, and TalkBack's focus goes
    # back to Change order, which it reads; in bad-persistent, which gives
    # no focus back, to the screen's first element, its Back button.
    **{f"c10-{slug}-back": (["Change order", "Button"], ["By length", "By distance"])
       for slug in _ALL if slug != "bad-persistent"},
    "c10-bad-persistent-back": (["Back", "Button"], ["By length", "By distance", "Change order"]),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on Change order, and the button is activated with the click action, "
    "as a double tap does; what TalkBack says next is the `opened` row. Then TalkBack's focus is "
    "put on the sheet's By length, By distance, drag handle (in the Material sheets) and title in "
    "turn (in that order because TalkBack goes into the sheet by itself as it opens, to the drag "
    "handle or to By distance, and a node that has its focus says nothing when focus is put on it "
    "again); a marker is logged before each, and what TalkBack says next is credited to it. Then "
    "TalkBack's Back gesture is made, through `performGlobalAction(GLOBAL_ACTION_BACK)`, the call "
    "the gesture makes (`back`). The test also reads where TalkBack's focus is "
    "(`isAccessibilityFocused`) and fails unless it is on Change order for the last two seconds of "
    "an eight-second window after the sheet closes; in bad-persistent, which gives no focus back, "
    "unless it is on the screen's Back button. Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Change order and `doubleTap()` activates it; "
    "VoiceOver's current speech is read three seconds later; then `moveForward()` from where "
    "VoiceOver went by itself, until a repeat, at most eight moves. VoiceOver's escape gesture "
    "(a two-finger scrub) cannot be made from XCUITest, so it is not in this transcript",
    "Spoken: on the button / after the sheet opens / moves forward",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Change order by giving the element focus, and the button is "
    "activated with VoiceOver's own command (VO-Space); VoiceOver's last phrase is read over "
    "AppleScript every 50 ms for six seconds after. Then eight moves with VO-Right, each followed "
    "for a second and a half; after the opening and each move, the item VoiceOver's cursor is on "
    "(its item text) is recorded beside the speech, as \"cursor\", and never judged, except in "
    "bad-unnamed's trap below; where VoiceOver says it is on a group whose items VO-Right passes over whole, the "
    "walk interacts with it once (VO-Shift-Down), as VoiceOver's hint tells its user to. Escape is "
    "pressed through the system keyboard, as a VoiceOver user presses it: after the moves in "
    "good-material, good-cupertino and bad-unnamed, and as soon as the sheet is open in "
    "bad-not-dismissible and bad-persistent, whose defect is Escape; the phrases after it are "
    "read, with whether the sheet closed. The announcement is judged from the phrases said as the "
    "sheet opened, before any move, each phrase alone and with the title's reading as a heading "
    "taken out: a dialog named by its title in good-material, good-cupertino and "
    "bad-not-dismissible (the title right before \"dialog\", the form VoiceOver gave C08's named "
    "dialog, \"Share Ridge loop dialog with 4 items\"), with at least one phrase from inside the "
    "sheet; no dialog announced, named or not, in bad-unnamed, where VoiceOver may say nothing "
    "since the browser's focus is not moved into the sheet, and in bad-persistent. VoiceOver's own "
    "hints (\"You are currently on ...\", \"To ... press Control-Option-...\") are left out. Over "
    "the opening and the moves, the moves must say something and every part of the sheet must be "
    "read: the title as a heading, By distance and By length, and the drag handle \"Dismiss\" in "
    "bad-unnamed and bad-persistent; in good-material and bad-not-dismissible the handle, outside "
    "the modal dialog, must not be read (FL-740); in the modal sheets nothing of the screen behind (its Back button, its "
    "title, the good or bad line, the defect, the Example heading, Ridge camp trails, the order "
    "line, Change order, Filter, the count and the pressed line) may be read, and in "
    "bad-persistent the screen behind must be, its defect. In bad-unnamed VoiceOver trapped on "
    "the scrim is right too (FL-743): every move says the sheet's summary, \"Dismiss and 2 more "
    "items and 1 more item group\", the cursor's item is \"Scrim group\" after every move, and "
    "nothing of the screen behind is read. Every attempt is kept and labelled, and a complete "
    "capture judged wrong fails the run, whatever a later attempt gives"
)

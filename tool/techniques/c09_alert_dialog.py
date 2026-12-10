"""Evidence tool registration for C09 Alert and confirmation dialog.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C09"
TITLE = "C09 Alert and confirmation dialog"
ANDROID_TEST = "C09AlertDialogTest"
IOS_TEST = "C09AlertDialogUITests"
WEB_VO_SPEC = "c09_alert_dialog_vo.spec.js"

_ALL = ("good-material", "bad-unnamed", "bad-focus-on-delete", "bad-dialog-role", "bad-cupertino")
_NAMED = ("good-material", "bad-focus-on-delete", "bad-dialog-role")
_TITLE = "Delete 3 photos?"
_MESSAGE = "They will be removed from Ridge loop and cannot be restored."

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row but `back` is a whole-utterance form ("== A / B"
# in tool/talkback.py's said()): the row's utterances exactly, in order,
# with TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: the title is both the alert's name and its heading,
# and "Delete" is in the title and in Delete photos.
TALKBACK_EXPECT = {
    # The button that opens the alert.
    **{f"c09-{slug}-open": (["== Delete photos / Button"], []) for slug in _ALL},
    # What TalkBack says as the alert opens. First the pane title of the
    # app's root view, which is the route's name: the title, said alone,
    # with no "Heading", where the alert is named by it, and "Alert" where
    # it is not (AlertDialog's and CupertinoAlertDialog's own name, FL-700).
    # Then where TalkBack went by itself: the message in the named
    # examples, and the title, read as the heading it is, in the others.
    # Keyboard focus on Cancel (or Delete) is not TalkBack's: neither
    # button is read.
    **{f"c09-{slug}-opened": ([f"== {_TITLE} / {_MESSAGE}"], ["Cancel"]) for slug in _NAMED},
    "c09-bad-unnamed-opened": ([f"== Alert / {_TITLE} / Heading"], ["Cancel"]),
    "c09-bad-cupertino-opened": ([f"== Alert / {_TITLE} / Heading"], ["Cancel"]),
    # The alert's parts, the same in every example: the title a heading.
    **{f"c09-{slug}-title": ([f"== {_TITLE} / Heading"], []) for slug in _ALL},
    **{f"c09-{slug}-message": ([f"== {_MESSAGE}"], []) for slug in _ALL},
    **{f"c09-{slug}-cancel": (["== Cancel / Button"], []) for slug in _ALL},
    **{f"c09-{slug}-delete": (["== Delete / Button"], []) for slug in _ALL},
    # TalkBack's Back gesture closes every alert, as Cancel, and TalkBack's
    # focus goes back to Delete photos, which it reads after the screen's
    # title. good-material's title has the word "Cancel" in it, so the
    # alert's button is forbidden as its two utterances, "Cancel | Button".
    **{
        f"c09-{slug}-back": (["Delete photos", "Button"], ["Cancel | Button", _TITLE])
        for slug in _ALL
    },
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on Delete photos, and the button is activated with the click action, "
    "as a double tap does; what TalkBack says next is the `opened` row. Then TalkBack's focus is "
    "put on the alert's Cancel, Delete, title and message in turn (the buttons first: TalkBack "
    "goes to the title or the message by itself as the alert opens, and a node that has its focus "
    "says nothing when focus is put on it again); a marker is logged before each, and what "
    "TalkBack says next is credited to it. Then TalkBack's Back gesture is made, through "
    "`performGlobalAction(GLOBAL_ACTION_BACK)`, the call the gesture makes (`back`). The test "
    "also reads where TalkBack's focus is (`isAccessibilityFocused`) and fails unless it is on "
    "Delete photos for the last two seconds of an eight-second window after the alert closes. "
    "Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Delete photos and `doubleTap()` activates it; "
    "VoiceOver's current speech is read three seconds later; then `moveForward()` from where "
    "VoiceOver went by itself, until a repeat, at most eight moves. VoiceOver's escape gesture "
    "(a two-finger scrub) cannot be made from XCUITest, so it is not in this transcript",
    "Spoken: on the button / after the alert opens / moves forward",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Delete photos by giving the element focus, and the button is "
    "activated with VoiceOver's own command (VO-Space); VoiceOver's last phrases are read over "
    "AppleScript for six seconds after. Then moves with VO-Left back to the title (two, three "
    "in bad-focus-on-delete, whose focus starts on Delete) and six with VO-Right, each "
    "followed for a second and a half. Escape is pressed through the system keyboard, as a "
    "VoiceOver user presses it: after the moves in the four Material alerts, and as soon as the "
    "alert is open in bad-cupertino, whose defect is the keyboard; the phrases after it are read, "
    "with whether the alert closed. The opening is judged from the phrases said as it opened, "
    "before any move, each phrase alone, with the title's reading as a heading and a button read "
    "at its start taken out. In good-material and bad-focus-on-delete it must be the measured "
    "opening and nothing else, \"Delete 3 photos? alert dialog Cancel button Delete 3 photos? "
    "group\" (\"Delete button\" in bad-focus-on-delete): the alert, which has no accessible "
    "name, named by VoiceOver from its content, then AlertDialog's own node read as a group "
    "(FL-721). In the others: the role, an alert dialog in every example but bad-dialog-role, "
    "which must be announced as a dialog and not an alert dialog (how VoiceOver says the alert "
    "dialog role in Chromium is taken as \"alert dialog\", \"web alert dialog\" or \"alert\" "
    "until a recording says which); the name, the title in bad-dialog-role, none in "
    "bad-unnamed, and not the title in bad-cupertino; and the "
    "button keyboard focus is put on, read with its role, Cancel and not Delete, or Delete and "
    "not Cancel in bad-focus-on-delete, and neither in bad-cupertino. At least one phrase must "
    "come from inside the alert, except in bad-cupertino, where focus is on no element of the "
    "alert and \"empty group\" alone, the element with DOM focus, is taken as the measured "
    "defect; and VoiceOver's own hints (\"You are currently on ...\", \"To ... press Control-Option-...\") "
    "are left out. Over the opening and the moves, the moves must say something, the title as a "
    "heading, the message, Cancel and Delete must all be read, and nothing of the screen behind "
    "(its Back button, its title, the good or bad line, the defect, the Example heading, Ridge "
    "loop photos, 3 photos selected, Delete photos and the two counts) in any example"
)

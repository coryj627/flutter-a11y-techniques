"""Evidence tool registration for C08 Modal dialog.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C08"
TITLE = "C08 Modal dialog"
ANDROID_TEST = "C08ModalDialogTest"
IOS_TEST = "C08ModalDialogUITests"
WEB_VO_SPEC = "c08_modal_dialog_vo.spec.js"

_ALL = ("good-material", "bad-unnamed", "bad-focus-left-behind", "bad-overlay")
_ROUTES = ("good-material", "bad-unnamed", "bad-focus-left-behind")
_TITLE = "Share Ridge loop"
_MESSAGE = "Anyone with the link can see the route and the campsites."

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row but `back` is a whole-utterance form ("== A / B"
# in tool/talkback.py's said()): the row's utterances exactly, in order,
# with TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: the title is both the dialog's name and its heading,
# so "Share Ridge loop" found anywhere proves nothing about which of the
# two was spoken.
TALKBACK_EXPECT = {
    # The button that opens the dialog.
    **{f"c08-{slug}-open": (["== Share trip / Button"], []) for slug in _ALL},
    # What TalkBack says as the dialog opens. First the pane title of the
    # app's root view, which is the route's name: the title, said alone,
    # with no "Heading", where the dialog names its route; an utterance of
    # one space in bad-unnamed, whose route has no name; and none in
    # bad-overlay, which is no route and leaves the screen's pane title as
    # it was. Then where TalkBack went by itself: the message in the named
    # examples, and the title, read as the heading it is, in the others.
    "c08-good-material-opened": ([f"== {_TITLE} / {_MESSAGE}"], ["Edit trip"]),
    "c08-bad-focus-left-behind-opened": ([f"== {_TITLE} / {_MESSAGE}"], ["Edit trip"]),
    "c08-bad-unnamed-opened": ([f"==  / {_TITLE} / Heading"], ["Edit trip"]),
    "c08-bad-overlay-opened": ([f"== {_TITLE} / Heading"], ["Edit trip"]),
    # The dialog's parts, the same in every example: the title a heading.
    **{f"c08-{slug}-title": ([f"== {_TITLE} / Heading"], []) for slug in _ALL},
    **{f"c08-{slug}-message": ([f"== {_MESSAGE}"], []) for slug in _ALL},
    **{f"c08-{slug}-cancel": (["== Cancel / Button"], []) for slug in _ALL},
    **{f"c08-{slug}-copy": (["== Copy link / Button"], []) for slug in _ALL},
    # TalkBack's Back gesture closes a route's dialog, and TalkBack's focus
    # goes back to Share trip, which it reads.
    **{f"c08-{slug}-back": (["Share trip", "Button"], ["Copy link", "Cancel"]) for slug in _ROUTES},
    # bad-overlay is closed with its Cancel button (Back would leave the
    # screen). The defect: nothing sends TalkBack back to Share trip; it
    # went to the app bar's Back.
    "c08-bad-overlay-closed": (["== Back / Button"], ["Share trip", "Copy link"]),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on Share trip, and the button is activated with the click action, "
    "as a double tap does; what TalkBack says next is the `opened` row. Then TalkBack's focus is "
    "put on the dialog's Cancel, Copy link, title and message in turn (the buttons first: TalkBack "
    "goes to the title or the message by itself as the dialog opens, and a node that has its focus "
    "says nothing when focus is put on it again); a marker is logged before "
    "each, and what TalkBack says next is credited to it. Then, for the three dialogs that are "
    "routes, TalkBack's Back gesture is made, through `performGlobalAction(GLOBAL_ACTION_BACK)`, "
    "the call the gesture makes (`back`); bad-overlay is closed with the click action on its "
    "Cancel button (`closed`). The test also reads where TalkBack's focus is "
    "(`isAccessibilityFocused`) and fails unless it is on Share trip for the last two seconds of "
    "an eight-second window after the dialog closes; in bad-overlay, unless it is steady somewhere "
    "else, the defect: nothing sends it back. Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Share trip and `doubleTap()` activates it; "
    "VoiceOver's current speech is read three seconds later; then `moveForward()` from where "
    "VoiceOver went by itself, until a repeat, at most eight moves. VoiceOver's escape gesture "
    "(a two-finger scrub) cannot be made from XCUITest, so it is not in this transcript",
    "Spoken: on the button / after the dialog opens / moves forward",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Share trip by giving the element focus, and the button is "
    "activated with VoiceOver's own command (VO-Space); VoiceOver's last phrases are read over "
    "AppleScript for six seconds after. In bad-overlay, which has no dialog role and which "
    "VoiceOver offers as a group that VO-Right passes over whole, the walk first interacts with "
    "the group (VO-Shift-Down), as VoiceOver's hint tells its user to. Whether the interact "
    "took is read from VoiceOver's cursor, never from the speech: its bounds, read over "
    "AppleScript before and after, must move to a smaller rectangle inside the group's. One that "
    "did not take is tried again, at most three times in all, each try shown in the moves row "
    "with the cursor's bounds and what it heard; only the speech of the try that entered is "
    "judged as a move. A walk that never enters the group ends incomplete, judged "
    "neither right nor wrong, and the attempt fails and is retried. Then six moves with "
    "VO-Right, each followed for a second "
    "and a half. Escape is pressed through the system keyboard, as a VoiceOver user presses it: "
    "after the moves in good-material and bad-unnamed, and as soon as the dialog is open in the "
    "two examples whose defect is Escape; the phrases after it are read, with whether the "
    "dialog closed. The dialog's name is judged from the phrases said as it opened, before any "
    "move, each phrase alone and with the title's reading as a heading taken out: named by its "
    "title in good-material and bad-focus-left-behind (the title right before \"dialog\", as in "
    "\"Share Ridge loop dialog with 4 items\"); announced but not named in bad-unnamed (VoiceOver's "
    "summary of a dialog with no name, \"Share Ridge loop and 3 more items dialog\", whose first "
    "item is the title's text); and no dialog announced in bad-overlay. At least one of those "
    "phrases must come from inside the dialog: a part of it, its name, or its texts alone, as "
    "VoiceOver reads bad-overlay's group (\"Share Ridge loop Cancel Copy link\"). VoiceOver's "
    "own hints (\"You are currently on ...\", \"To ... press Control-Option-...\") are left out "
    "of the name judgement and never count as coming from inside the dialog. Over the "
    "opening and the moves, the moves must say something, the title as a heading, the message, "
    "Cancel and Copy link must all be read, and nothing of the screen behind (its Back button, "
    "its title, the good or bad line, the defect, the Example heading, Ridge loop, 12 km, Share "
    "trip, Edit trip, the count and the pressed line) in any example: it is out of the page's "
    "tree while the dialog is open, in "
    "bad-focus-left-behind too, whose defect is Flutter's keyboard focus, not VoiceOver's cursor"
)

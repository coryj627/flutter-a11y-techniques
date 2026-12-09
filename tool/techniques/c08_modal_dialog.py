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
# must not be). "Button" and "Heading" are matched as whole sentences, so a
# name cannot supply them.
TALKBACK_EXPECT = {
    # The button that opens the dialog.
    **{f"c08-{slug}-open": (["Share trip", "Button"], []) for slug in _ALL},
    # What TalkBack says as the dialog opens: the dialog's name, its pane
    # title, where the dialog names its route; nothing of the screen behind.
    # Where nothing names it, TalkBack goes to the title and reads it as
    # the heading it is, not as the dialog's name (the pane title is blank
    # in bad-unnamed, and the screen's own in bad-overlay).
    "c08-good-material-opened": ([_TITLE], ["Edit trip"]),
    "c08-bad-focus-left-behind-opened": ([_TITLE], ["Edit trip"]),
    "c08-bad-unnamed-opened": ([_TITLE, "Heading"], ["Edit trip"]),
    "c08-bad-overlay-opened": ([_TITLE, "Heading"], ["Edit trip"]),
    # The dialog's parts, the same in every example: the title a heading.
    **{f"c08-{slug}-title": ([_TITLE, "Heading"], []) for slug in _ALL},
    **{f"c08-{slug}-message": ([_MESSAGE], ["Heading"]) for slug in _ALL},
    **{f"c08-{slug}-cancel": (["Cancel", "Button"], []) for slug in _ALL},
    **{f"c08-{slug}-copy": (["Copy link", "Button"], []) for slug in _ALL},
    # TalkBack's Back gesture closes a route's dialog, and TalkBack's focus
    # goes back to Share trip, which it reads.
    **{f"c08-{slug}-back": (["Share trip", "Button"], ["Copy link", "Cancel"]) for slug in _ROUTES},
    # bad-overlay is closed with its Cancel button (Back would leave the
    # screen). The defect: nothing sends TalkBack back to Share trip; it
    # went to the app bar's Back.
    "c08-bad-overlay-closed": (["Back", "Button"], ["Share trip", "Copy link"]),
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
    "AppleScript for six seconds after. Then six moves with VO-Right, each followed for a second "
    "and a half. Escape is pressed through the system keyboard, as a VoiceOver user presses it: "
    "after the moves in good-material and bad-unnamed, and as soon as the dialog is open in the "
    "two examples whose defect is Escape; the phrases after it are read, with whether the "
    "dialog closed. The dialog's name is judged from the phrases said as it opened, before any "
    "move, each phrase alone and with the title's reading as a heading taken out: named by its "
    "title in good-material and bad-focus-left-behind, and not named in bad-unnamed or bad-overlay"
)

"""Evidence tool registration for V04 Inverted colours.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V04"
TITLE = "V04 Inverted colours"
ANDROID_TEST = "V04InvertedColoursTest"
IOS_TEST = "V04InvertedColoursUITests"
WEB_VO_SPEC = "v04_inverted_colours_vo.spec.js"


def _static(*utterances):
    """Exactly these utterances, in this order ("== A / B", said() in
    tool/talkback.py). That form lets TalkBack's usage hint come after them,
    and nothing of V04 can be acted on, so the hint is forbidden."""
    return ([f"== {' / '.join(utterances)}"], ["Double-tap to activate"])


_PHOTO = _static("Sunrise over two hills", "Image")
# ImageIcon gives a name and not that it is an image.
_ICON = _static("Uploaded")
_SETTING = _static("Inverted colours: off")

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V04InvertedColoursTest.talkBackWalk) opens each
# example with colour inversion off and moves TalkBack focus to its picture
# and to the line about the setting. No defect of V04 is heard: the bad
# examples are read as the good ones are. Each walk is judged whole (V04 is in
# tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    f"v04-{slug}-{part}": row
    for slug, picture in [
        ("good-photo", _PHOTO), ("good-background", _PHOTO), ("good-one-colour", _ICON),
        ("bad-background", _PHOTO), ("bad-one-colour", _ICON),
    ]
    for part, row in [("picture", picture), ("setting", _SETTING)]
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack on before the app starts, colour inversion off (read first and put back after); each "
    "example opened and TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to its picture and then "
    "to the line about the setting, five seconds each; speech read from TalkBack's verbose log. "
    "Each walk is judged whole: a wrong reading fails for good, and only a walk shown to be "
    "incomplete is walked again, up to three walks. With colour inversion on the tree is the same "
    "but for that line, which the Android tree test checks; it was not walked"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "each example opened with VoiceOver and Smart Invert off, then VoiceOver turned on and "
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to the line about the setting "
    "(VoiceOverWalk.forward); what is shown is everything after the \"Example\" heading",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, then `voiceOver.next()` once for each row, to the line about the "
    "setting. VoiceOver's last phrase is read over AppleScript all the time beside the walk "
    "(web_tests/vo/listener.js), and after each command the walk waits for VoiceOver's hint or for "
    "a limit (web_tests/vo/speech_end.js). A row is everything said from its move to the next one, "
    "judged whole, macOS notifications and VoiceOver's hints left out, but for a hint that is not "
    "true of the stop, which is wrong (judge, web_tests/vo/v04_vo_walks.js). Chromium only"
)

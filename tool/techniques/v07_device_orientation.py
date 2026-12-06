"""Evidence tool registration for V07 Device orientation.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V07"
TITLE = "V07 Device orientation"
ANDROID_TEST = "V07DeviceOrientationTest"
IOS_TEST = "V07DeviceOrientationUITests"
WEB_VO_SPEC = "v07_device_orientation_vo.spec.js"

# A turn is not spoken: no defect of V07 is heard but bad-portrait-message's
# in landscape, where the message is all there is to read. Every card reads
# the same in portrait (bad-locked-portrait's is good-follows-device's, and
# bad-rotated's, drawn on its side, too: a screen reader reads its nodes,
# not how they are drawn), and good-follows-device the same again in
# landscape, after the turn. Written before the first walk and heard as
# written in it (docs/evidence/V07/talkback-android.md, walk 1).
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): the row's utterances must be exactly these, in this order, and
# nothing else; TalkBack's usage hint "Double-tap to activate" is allowed
# once at the end. The walk is made at 320 by 640 dp (the Android test sets
# the screen and the rotation and puts them back).


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


_MAP = "Map of the route"
_LINE = "Your route has four stops and takes twelve minutes."
_MESSAGE = "Turn your device to portrait to see your route."
_SLUGS = ["good-follows-device", "bad-locked-portrait", "bad-rotated", "bad-portrait-message"]


def _card(slug, suffix=""):
    return {
        f"v07-{slug}-map{suffix}": _whole(_MAP),
        f"v07-{slug}-line{suffix}": _whole(_LINE),
        f"v07-{slug}-count{suffix}": _whole("Stops added: 0"),
        f"v07-{slug}-add{suffix}": _whole("Add a stop", "Button"),
    }


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V07DeviceOrientationTest.talkBackWalk) moves
# TalkBack focus to each part of each example in turn, in portrait, then to
# good-follows-device's parts and bad-portrait-message's message in
# landscape (the identifiers ending "-landscape"). Each walk is judged whole
# (V07 is in tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    **{k: v for slug in _SLUGS for k, v in _card(slug).items()},
    **_card("good-follows-device", "-landscape"),
    "v07-bad-portrait-message-message-landscape": _whole(_MESSAGE),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to each part of each example in turn, "
    "five seconds each, with the screen at 320 by 640 dp (wm size 320x640, wm density 160), "
    "auto-rotate off and the user rotation 0, each read first, set, checked, and put back and "
    "checked; then, turned to the user rotation 1 with the display witnessed at rotation 1 and "
    "640 by 320 pixels, good-follows-device's parts and bad-portrait-message's message. Speech "
    "read from TalkBack's verbose log. Each walk is judged whole: a wrong reading fails for good, "
    "and only a walk shown to be incomplete is walked again, up to three walks. Every row is "
    "judged as whole utterances, exactly those heard and in their order (\"== A / B\"), the usage "
    "hint allowed once at the end. A turn is not spoken: the rows record what each part is to "
    "TalkBack; whether the screen turned is measured by the Android tree test from the display"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "VoiceOver's state read first (`isEnabled`) and put back after, checked, "
    "from a checked off baseline (V07VoiceOverState, a copy of V06's); the "
    "device's orientation read first and put back after, checked; then, in "
    "portrait, `XCUIVoiceOverService.moveForward()` from the top of the screen "
    "to its end (V07Walk, a copy of V06's V06Walk): a stop read twice in a "
    "row in the middle of the walk fails, and the last utterance read again "
    "twice is the end only when one move back then reads the stop before it "
    "and one move forward the last again; the walk must first read this "
    "example's own title, description and, for a bad example, its defect, "
    "then the \"Example\" heading, and after it exactly the expected stops. "
    "A walk that does not reach the end fails. Every expected utterance is "
    "under 64 characters and judged whole. The simulator is an iPhone 17: a "
    "turn is not spoken, and these rows record what each example's parts "
    "say in portrait, not its defect",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver started and stopped inside V07's own fixture (V06's, copied: the Mac's VoiceOver "
    "state read with `pgrep -x VoiceOver` before and after, put back if it differs (`killall "
    "VoiceOver`, its 1 alone read as nothing to quit), and read again and checked whatever the "
    "restart or quit said); the page's viewport 320 by 640 CSS pixels, portrait, set by the "
    "config and read in the page before the walk; focus the Back button and capture VoiceOver's "
    "last phrase and its cursor's position there (the walk's start row), then `voiceOver.next()` "
    "to the end of the screen, capturing both over AppleScript after every move (collectWalk, "
    "web_tests/vo/v07_vo_walks.js, a copy of V06's). A move that changes the position, or that "
    "speaks a non-empty phrase other than the stop before it (or than the start, before the first "
    "stop), is a stop, and the position at each stop is the walk's positions row. A move that "
    "does neither is kept: one followed by a move on is an unresolved read, a gap after the stop "
    "before it, and is listed on the walk's unresolved row; two in a row are the end only when a "
    "move back then reads the stop before the last (or VoiceOver's help about it, naming its "
    "spoken role, at exactly its recorded position), not empty, at another position, and a move "
    "forward the last again at its position, both on the walk's end row; a failed witness is "
    "wrong for good. Every walk is judged whole (judgeWalk): the title, the description, a bad "
    "example's defect, the \"Example\" heading, and the expected list after it, each in its "
    "place; a stop past the last expected one, empty or not, is wrong; a wrong stop always wins, "
    "across a gap the next stop must be the next expected one or the one after it, and a walk "
    "that ran out of moves is wrong. Only a walk with no wrong stop and a gap, or a stop read as "
    "an empty phrase, is walked again, up to three walks, each its own row (`-walk-<n>`, a \"/\" "
    "in a stop written \"\\/\"), and it never passes. VoiceOver's own help message (\"You are "
    "currently on ...\" or \"in ...\") is left out only at the position of the stop before it, "
    "whose reading speaks the role the help names; it stays in the walk's row. One final \"end "
    "of group\" straight after the last expected stop, with an end witness reading that stop "
    "back at exactly its recorded position and \"end of group\" forward, is recorded and not "
    "judged, on the examples whose last element the web tree spec measures inside a "
    "role=\"group\" element; anything else there stays wrong. The web tree spec judges the "
    "transcript again from its rows by the same rules, from the positions row, and requires its "
    "one result line to be a pass of every browser and example. No runner retries. A turn is not "
    "spoken: what is judged is the words and the stops, in portrait"
)

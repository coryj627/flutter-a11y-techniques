"""Evidence tool registration for V05 Text scaling.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V05"
TITLE = "V05 Text scaling"
ANDROID_TEST = "V05TextScalingTest"
IOS_TEST = "V05TextScalingUITests"
WEB_VO_SPEC = "v05_text_scaling_vo.spec.js"

# A text's size is drawn, not spoken, and a text cut short on the screen
# keeps its whole words in the tree: no defect of V05 is heard. The rows
# record what each example's parts say, so that the transcripts show each
# bad example read as its good counterpart: bad-clamped, bad-one-line and
# bad-fixed-height as good-material, bad-fitted as good-rich, bad-tile as
# good-cupertino. The walk is made at the font scale 1.0, set and witnessed
# (V05TextScalingTest.talkBackWalk).
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): the row's utterances must be exactly these, in this order, and
# nothing else; TalkBack's usage hint "Double-tap to activate" is allowed
# once at the end.


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


def _note(slug):
    return {
        f"v05-{slug}-title": _whole("Parcel delivered"),
        f"v05-{slug}-detail": _whole("Left with the neighbour at number 12."),
        f"v05-{slug}-button": _whole("Track parcel", "Button"),
        f"v05-{slug}-count": _whole("Tracked: 0"),
    }


# The tile is one node whose label is its title and subtitle with a line
# break between them. Predicted as two utterances; TalkBack read it as one
# (the first walk, 2026-12-04, kept in docs/evidence/probes/v05/): logcat
# splits the utterance at the line break and the tool joins the lines with
# a space, which is how the row compares it (tool/talkback.py,
# utterance_text).
def _tile(slug):
    return {f"v05-{slug}-tile": _whole("Parcel delivered Left with the neighbour at number 12.")}


def _arrival(slug):
    return {f"v05-{slug}-arrival": _whole("Arrives Tuesday")}


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V05TextScalingTest.talkBackWalk) moves TalkBack
# focus to each part of each example in turn. Each walk is judged whole
# (V05 is in tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    **_note("good-material"),
    **_tile("good-cupertino"),
    **_arrival("good-rich"),
    # Read as good-material's: the clamp is not heard.
    **_note("bad-clamped"),
    # Read as good-material's: the whole line is in the tree.
    **_note("bad-one-line"),
    # Read as good-material's: the clipped line is whole in the tree.
    **_note("bad-fixed-height"),
    # Read as good-rich's: the shrinking is not heard.
    **_arrival("bad-fitted"),
    # Read as good-cupertino's: the whole subtitle is in the tree.
    **_tile("bad-tile"),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to each part of each example in turn, "
    "five seconds each, at the font scale 1.0, set from the test's shell and put back after, "
    "with the screen's own description line as the witness of the scale (its ink between 0.8 "
    "and 1.4 ems of its 16 point font); speech read from TalkBack's verbose log. Each walk is "
    "judged whole: a wrong reading fails for good, and only a walk shown to be incomplete is "
    "walked again, up to three walks. Every row is judged as whole utterances, exactly those "
    "heard and in their order (\"== A / B\"), the usage hint allowed once at the end. A text's "
    "size is not spoken and a text cut short on the screen is whole in the tree: the rows "
    "record what each part is to TalkBack, and the sizes are measured by the Android tree "
    "test's screenshots"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "VoiceOver's state read first (`isEnabled`) and put back after, checked, "
    "from a checked off baseline (V05VoiceOverState, a copy of V12's); the "
    "app started afresh before each example at the text size Large by "
    "UIKit's launch argument (`-UIPreferredContentSizeCategoryName "
    "UICTContentSizeCategoryL`, the app's own; no device setting changed), "
    "witnessed by the screen's own description line before VoiceOver is "
    "turned on; then `XCUIVoiceOverService.moveForward()` from the top of "
    "the screen to its end (V05Walk, a copy of V03's V03Walk, itself S16's "
    "S16Walk): a stop read "
    "twice in a row in the middle of the walk fails, and the last utterance "
    "read again twice is the end only when one move back then reads the "
    "stop before it and one move forward the last again; the walk must first "
    "read this example's own title, description and, for a bad example, its "
    "defect, then the \"Example\" heading, and after it exactly the expected "
    "stops. A walk that does not reach the end fails, and every expected "
    "utterance is under 64 characters (a test refuses a longer one). A "
    "text's size is not spoken: these rows record what each example's parts "
    "say, not its defect",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver started and stopped inside V05's own fixture (V03's, copied: the Mac's VoiceOver "
    "state read with `pgrep -x VoiceOver` before and after, put back if it differs, and checked); "
    "the page's root font size read before the walk and witnessed at 16 px, the default (the "
    "computed size of the <html> element, and the description line's height in the page), and "
    "the same after; focus the Back button and capture VoiceOver's last phrase and its cursor's "
    "position there (the walk's start row), then `voiceOver.next()` to the end of the screen, "
    "capturing both over AppleScript after every move (collectWalk, web_tests/vo/v05_vo_walks.js, "
    "a copy of V03's). A move that changes the position, or that speaks a non-empty phrase other "
    "than the stop before it (or than the start, before the first stop), is a stop, and the "
    "position at each stop is the walk's positions row. A move that does neither is kept: one "
    "followed by a move on is an unresolved read, a gap after the stop before it, and is listed "
    "on the walk's unresolved row; two in a row are the end only when a move back then reads the "
    "stop before the last (or VoiceOver's help about it, naming its spoken role, at exactly its "
    "recorded position), not empty, at another position, and a move forward the last again at "
    "its position, both on the walk's end row; a failed witness is wrong for good. Every walk is "
    "judged whole (judgeWalk): the title, the description, a bad example's defect, the "
    "\"Example\" heading, and the expected list after it, each in its place; a stop past the last "
    "expected one, empty or not, is wrong; a wrong stop always wins, across a gap the next stop "
    "must be the next expected one or the one after it, and a walk that ran out of moves is "
    "wrong. Only a walk with no wrong stop and a gap, or a stop read as an empty phrase, is "
    "walked again, up to three walks, each its own row (`-walk-<n>`, a \"/\" in a stop written "
    "\"\\/\"), and it never passes. VoiceOver's own help message (\"You are currently on ...\" or "
    "\"in ...\") is left out only at the position of the stop before it, whose reading speaks the "
    "role the help names; it stays in the walk's row. One final \"end of group\" straight after "
    "the last expected stop, with an end witness reading that stop back at exactly its recorded "
    "position and \"end of group\" forward, is recorded and not judged, on the examples whose "
    "last element the web tree spec measures inside a role=\"group\" element; anything else "
    "there stays wrong. The web tree spec judges the transcript again from its rows by the same "
    "rules, from the positions row, and requires its one result line to be a pass of every "
    "browser and example. No runner retries. A text's size is not in VoiceOver's last phrase: "
    "what is judged is the words and the stops, not the size"
)

"""Evidence tool registration for V09 Reduced motion and animation control.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V09"
TITLE = "V09 Reduced motion and animation control"
ANDROID_TEST = "V09ReducedMotionTest"
IOS_TEST = "V09ReducedMotionUITests"
WEB_VO_SPEC = "v09_reduced_motion_vo.spec.js"


def _whole(*utterances):
    """A whole-utterance row ("== A / B" in tool/talkback.py's said()):
    exactly these utterances, in this order, TalkBack's usage hint allowed
    once at the end; a duplicated phrase, an extra word, or a sibling's text
    is wrong."""
    return ([f"== {' / '.join(utterances)}"], [])


_VAN = _whole("Delivery van")
_STATUS = _whole("Live: the match has started.")


def _button(name):
    return _whole(name, "Button")


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V09ReducedMotionTest.talkBackWalk) opens each
# example at the baseline's animation scales (1.0) with TalkBack already
# on, and moves TalkBack focus to its moving region and then its button,
# five seconds each. The rows are the utterances heard in the first walk
# (docs/evidence/probes/v09/talkback-first-walk.txt). Each walk is judged
# whole (V09 is in tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    "v09-good-pause-track": _VAN,
    "v09-good-pause-button": _button("Pause animation"),
    "v09-good-blink-status": _STATUS,
    "v09-good-blink-button": _button("Pause blinking"),
    "v09-bad-no-pause-track": _VAN,
    "v09-bad-ignores-setting-track": _VAN,
    "v09-bad-ignores-setting-button": _button("Pause animation"),
    "v09-bad-fast-flash-status": _STATUS,
    "v09-bad-fast-flash-button": _button("Pause blinking"),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack on before the app starts, the three animation scales at 1.0 (read first and put "
    "back after); each example opened and TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to "
    "its moving region and then its button, five seconds each; speech read from TalkBack's "
    "verbose log. Each walk is judged whole: a wrong reading fails for good, and only a walk "
    "shown to be incomplete is walked again, up to three walks. Every row is judged as whole "
    "utterances, exactly those heard and in their order (\"== A / B\"), the usage hint allowed "
    "once at the end"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "Reduce Motion read first and kept off, put back after; VoiceOver's state "
    "read first (`isEnabled`) and put back after, checked, from a checked off "
    "baseline (V09VoiceOverState, a copy of V06's); then "
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its "
    "end (V09Walk, V09's own walk on V06's rules): a stop read twice in a "
    "row in the middle of the walk fails, and the last utterance read again "
    "twice is the end only when one move back then reads the stop before it "
    "and one move forward the last again; the walk must first read this "
    "example's own title, description and, for a bad example, its defect, "
    "then the \"Example\" heading, and after it exactly the expected stops "
    "(the van or the status line, then the button). A walk that does not "
    "reach the end fails. Every expected utterance is under 64 characters "
    "but the screen's description line (64 characters on the good examples' "
    "screens, 68 on the widgets layer's), which alone is judged by its first "
    "64 characters, whether the service returns it whole or cut there (the "
    "first run heard the 68 whole); a test refuses any other long one. "
    "The motion runs during the walk: it is not spoken, and these rows "
    "record what each example's parts say, not its defect",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver started and stopped inside V09's own fixture (V06's, copied: the Mac's VoiceOver "
    "state read with `pgrep -x VoiceOver` before and after, put back if it differs (`killall "
    "VoiceOver`, its 1 alone read as nothing to quit), and read again and checked whatever the "
    "restart or quit said); focus the Back button and capture VoiceOver's last phrase and its "
    "cursor's position there (the walk's start row), then `voiceOver.next()` to the end of the "
    "screen, capturing both over AppleScript after every move (collectWalk, "
    "web_tests/vo/v09_vo_walks.js, a copy of V06's). A move that changes the position, or that "
    "speaks a non-empty phrase other than the stop before it (or than the start, before the "
    "first stop), is a stop, and the position at each stop is the walk's positions row. A move "
    "that does neither is kept: one followed by a move on is an unresolved read, a gap after the "
    "stop before it, and is listed on the walk's unresolved row; two in a row are the end only "
    "when a move back then reads, at exactly the recorded position of the stop before the last "
    "and never the last stop's, that stop or VoiceOver's help about it naming its spoken role, "
    "not empty, and a move forward the last again at its position, both on the walk's end row; "
    "the position is required whatever the words (since Codex's review of 9355dca), and a walk "
    "with any stop's position missing has no witness; a failed witness is wrong for good. Every "
    "walk is judged whole (judgeWalk): the title, the description, a bad example's defect, the \"Example\" heading, and the expected list after it, each in its "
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
    "one result line to be a pass of every browser and example. No runner retries. The motion "
    "runs during the walk and is not spoken: what is judged is the words and the stops"
)

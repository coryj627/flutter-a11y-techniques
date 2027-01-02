"""Evidence tool registration for S18 Pronunciation.

Read by tool/evidence_common.py, which says what each name means."""

ID = "S18"
TITLE = "S18 Pronunciation"
ANDROID_TEST = "S18PronunciationTest"
IOS_TEST = "S18PronunciationUITests"
WEB_VO_SPEC = "s18_pronunciation_vo.spec.js"

# The words are all these rows judge. A marked code and an unmarked one have
# the same words, so good-spelled-code and bad-unmarked have the same row:
# the mark is judged by the Android tree test, and what the speech engine
# made of it was measured in docs/evidence/probes/s18/. S18 is in
# talkback.py's STRICT set: each walk is judged whole, and every row is one
# whole utterance and nothing else, so no role and no usage hint.


def _text(text):
    return ([f"== {text}"], ["Double-tap"])


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be).
TALKBACK_EXPECT = {
    "s18-good-spelled-code-text": _text("Your code is 2525."),
    "s18-good-card-tile-text": _text("Payment card Ending in 2525"),
    "s18-good-pronunciation-text": _text("Bass (pronounced “base”) workshop"),
    "s18-bad-unmarked-text": _text("Your code is 2525."),
    # The respelling in place of "JSON".
    "s18-bad-respelled-text": _text("The file is in Jason format."),
    # No pronunciation.
    "s18-bad-ambiguous-text": _text("Bass workshop"),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "ACTION_ACCESSIBILITY_FOCUS on the one text of each example, five seconds each; speech read from "
    "TalkBack's verbose log, whose words only are kept: whether a part was marked to be spelled out is "
    "not shown here (the Android tree test and docs/evidence/probes/s18/ show it). Each row is one whole "
    "utterance. Each walk is judged whole: a wrong reading fails for good, and only a walk shown to be "
    "incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its end, where moving on gives "
    "the last utterance again, twice (C03's walk); the whole walk is judged, from the screen's title on, "
    "and what is shown is everything after the \"Example\" heading. The service gives words, not how they "
    "were spoken",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, then one `voiceOver.next()` for each row, in the order of the screen, so that "
    "a stop too many before the last row, one missing or one out of place makes a row wrong; the walk ends "
    "on the last row and does not move past it. VoiceOver's last phrase is read over AppleScript every 50 ms "
    "throughout, whatever the walk awaits. A row's phrases are those from its move until 3 seconds after the "
    "move has returned, and must be exactly its one text, once. VoiceOver's own help is left out where it is "
    "true of that stop, or comes before the row's words, where it can be about the stop before. Before each "
    "move, and at the end, the walk waits until VoiceOver has given its help for the stop, or for 3 seconds and 75 ms a "
    "character after that stop's words. What came after a row's 3 seconds and before the next move is marked "
    "`[late]`, and can only make the row worse; `[before]` marks what was read last before the move of a row "
    "with nothing heard. In brackets, the page's title, read after the row. The words "
    "are kept, not how they were spoken"
)

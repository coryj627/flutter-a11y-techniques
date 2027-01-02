"""Evidence tool registration for I06 Action labels.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I06"
TITLE = "I06 Action labels"
ANDROID_TEST = "I06ActionLabelsTest"
IOS_TEST = "I06ActionLabelsUITests"
WEB_VO_SPEC = "i06_action_labels_vo.spec.js"

_HOLD = "Double-tap and hold to"
_ORDER = "== Order 1042 / Button / Double-tap to"


def _message(pinned, hold):
    """The message row: TalkBack says both labels in one utterance."""
    name = "Ana Ruiz Lunch on Friday?" + (" Pinned" if pinned else "")
    return f"== {name} / Button / Double-tap to open message. {_HOLD} {hold}"


# Every row is a whole sequence of utterances (talkback.said, "=="): a label
# that is missing, another one, or anything more is wrong.
TALKBACK_EXPECT = {
    "i06-good-button-order": ([f"{_ORDER} show order details"], []),
    "i06-good-button-count": (["== Actions: 0"], []),
    "i06-good-long-press-message": ([_message(False, "pin message")], []),
    "i06-good-long-press-last": (["== Last action: message pinned"], []),
    "i06-good-long-press-message-again": ([_message(True, "unpin message")], []),
    "i06-good-long-press-count": (["== Actions: 1"], []),
    "i06-good-state-downloads": (["== Downloads Paused / Button / Double-tap to resume downloads"], []),
    "i06-good-state-last": (["== Last action: downloads resumed"], []),
    "i06-good-state-downloads-again": (["== Downloads Running / Button / Double-tap to pause downloads"], []),
    "i06-good-state-count": (["== Actions: 1"], []),
    "i06-good-cupertino-card": (["== Visa ending 4242 / Button / Double-tap to change payment card"], []),
    "i06-good-cupertino-count": (["== Actions: 0"], []),
    # Bad examples: the defect must be audible. The label never reaches the
    # button (FL-040).
    "i06-bad-label-lost-order": ([f"{_ORDER} activate"], []),
    "i06-bad-label-lost-count": (["== Actions: 0"], []),
    # The gesture twice.
    "i06-bad-gesture-in-label-order": ([f"{_ORDER} double-tap to show order details"], []),
    "i06-bad-gesture-in-label-count": (["== Actions: 0"], []),
    # A sentence after "to".
    "i06-bad-sentence-label-order": ([f"{_ORDER} Shows the order details."], []),
    "i06-bad-sentence-label-count": (["== Actions: 0"], []),
    # Downloads are running, and the label still says resume (FL-280).
    "i06-bad-stale-label-state": (["== Paused"], []),
    "i06-bad-stale-label-downloads": (["== Downloads / Button / Double-tap to resume downloads"], []),
    "i06-bad-stale-label-state-again": (["== Running"], []),
    "i06-bad-stale-label-downloads-again": (["== Downloads / Button / Double-tap to resume downloads"], []),
    "i06-bad-stale-label-count": (["== Actions: 1"], []),
    # A long press with no words of its own.
    "i06-bad-long-press-unlabelled-message": ([_message(False, "long press")], []),
    "i06-bad-long-press-unlabelled-count": (["== Actions: 0"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each element in turn with ACTION_ACCESSIBILITY_FOCUS; a marker is "
    "logged before each, and what TalkBack says in the next eight seconds is credited to it. Where "
    "a label changes with the state, the action TalkBack's double tap sends (ACTION_CLICK; "
    "ACTION_LONG_CLICK for its double tap and hold, in good-long-press) is then performed, the "
    "line that says what it did is read, and the control is read again (`-again`). Speech is read "
    "from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to the count of actions, the "
    "last element of every example. What is shown is everything between the \"Example\" heading and "
    "the count",
    "Spoken, in swipe order",
)

VOICEOVER_WEB_METHOD = (
    "the example's first button is given DOM focus, which VoiceOver's cursor follows; then VO-Right "
    "moves to the count of actions. Each command waits for VoiceOver's hint for the stop before, or "
    "a limit. VoiceOver's last phrase is read all through the walk (web_tests/vo/listener.js), and "
    "belongs to the row whose focus or move had begun when the read began; a phrase that came after "
    "a row's closing read is marked '[late]', and can make that row worse and never complete it. "
    "Each row's speech, VoiceOver's own hint taken out, must be one of the whole phrases listed for "
    "it (EXPECTED in web_tests/vo/i06_vo_walks.js), so that a word of a label makes it wrong"
)

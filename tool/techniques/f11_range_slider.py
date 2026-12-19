"""Evidence tool registration for F11 Multi-thumb (range) slider.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F11"
TITLE = "F11 Multi-thumb (range) slider"
ANDROID_TEST = "F11RangeSliderTest"
IOS_TEST = "F11RangeSliderUITests"
WEB_VO_SPEC = "f11_range_slider_vo.spec.js"

_ADJUST = '"Swipe up" or "Swipe down" to adjust'


def _thumb(value):
    """A thumb as TalkBack reads it: its value, twice, then "Slider" and the
    slider's usage hint, and no name (FL-620), as the F11 probe measured
    (docs/evidence/probes/f11/android-talkback.md)."""
    return f"== {value} / {value} / Slider / {_ADJUST}"


# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): a word match would let a name pass inside
# another utterance.
TALKBACK_EXPECT = {
    # The label's node, the Semantics container round the thumbs.
    "f11-good-material-range": (["== Price"], []),
    "f11-bad-percent-value-range": (["== Price"], []),
    # Each thumb: its value and "Slider", with no name. good-material's in
    # dollars; bad-percent-value's in percentages, its defect.
    "f11-good-material-thumb0": ([_thumb("$200")], []),
    "f11-good-material-thumb1": ([_thumb("$600")], []),
    "f11-bad-percent-value-thumb0": ([_thumb("20%")], []),
    "f11-bad-percent-value-thumb1": ([_thumb("60%")], []),
    # After one increase of each, the thumb focused again says its new
    # value.
    "f11-good-material-thumb0-changed": ([_thumb("$250")], []),
    "f11-good-material-thumb1-changed": ([_thumb("$650")], []),
    "f11-bad-percent-value-thumb0-changed": ([_thumb("25%")], []),
    "f11-bad-percent-value-thumb1-changed": ([_thumb("65%")], []),
    # The change count, focused before each increase. The increase runs
    # while it has focus, and the count, a live region, then says its new
    # value: the change is announced.
    **{f"f11-{slug}-count{i}": ([f"== Changes: {i} / Changes: {i + 1}"], [])
       for slug in ("good-material", "bad-percent-value") for i in (0, 1)},
    "f11-bad-merged-count0": (["== Changes: 0 / Changes: 1"], []),
    # bad-merged's defect: one slider, the label and the start thumb's
    # value; after an increase, the start thumb's new value.
    "f11-bad-merged-range": (["== $200, / $200, /   / Price / Slider / " + _ADJUST], []),
    "f11-bad-merged-range-changed": (["== $250, / $250, /   / Price / Slider / " + _ADJUST], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on the label's node and on each thumb in turn; then, for each thumb, "
    "on the change count, where the thumb is increased with its scroll forward action (what "
    "TalkBack's swipe up sends), and back on the thumb. A marker is logged before each focus, and "
    "what TalkBack says until the next marker, six seconds or more, is credited to it: the "
    "count's row has the count's own speech and what it says when the thumb changes. Speech is "
    "read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to the change count, which "
    "is the last element of every example. What is shown is everything between the \"Example\" "
    "heading and the count. Then, for each thumb of good-material, the example opened again: "
    "VoiceOver's cursor moved forward to the thumb, and a one-finger swipe up and then down, "
    "VoiceOver's adjust gesture, sent by XCUITest while VoiceOver is on; the test asserts that "
    "the thumb moved a step up and back and the other did not. The `-adjust` rows show what "
    "VoiceOver said on the thumb, and its last utterance after each swipe",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "Chromium only. The \"Example\" heading is clicked with the mouse at its position (a "
    "RangeSlider puts an empty element over the page, FL-029); VoiceOver's cursor is put on the "
    "start thumb by giving its input focus; VO-Right until the change count is read, at most five "
    "moves; then the start thumb is given focus again, its speech not captured or judged (the "
    "same focus was judged on the start thumb), and Tab is pressed. VoiceOver's last phrase "
    "is read every 50 ms; the start thumb's, each move's and Tab's capture are each judged. Each phrase, VoiceOver's own hint sentences taken out, must be one whole "
    "announcement the place permits (web_tests/vo/f11_vo_walks.js): a thumb as its value and "
    "\"slider\", \"dimmed\" allowed before \"slider\" for Flutter's thumbs (FL-127), each also with "
    "the group entered after it (\"Price group\"); the group alone; \"end of Price group\"; and the "
    "count. A capture that heard only VoiceOver's hint (such as \"You are currently on a "
    "selectable text\") or a notification, no page speech, is incomplete, never right or silent; "
    "such a move leaves VoiceOver's place open and the walk at best incomplete, while any later phrase that no place "
    "it could be at permits is still wrong. Each capture's verdict so far is held on every new "
    "phrase and after every capture, so an attempt stopped by a failed read keeps a wrong phrase "
    "it heard. The `plain-` rows are a control: plain HTML in the shape Flutter gives the thumbs, "
    "unnamed, and with the names APG's example gives them"
)

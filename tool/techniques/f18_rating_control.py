"""Evidence tool registration for F18 Rating control.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F18"
TITLE = "F18 Rating control"
ANDROID_TEST = "F18RatingControlTest"
IOS_TEST = "F18RatingControlUITests"
WEB_VO_SPEC = "f18_rating_control_vo.spec.js"

_ADJUST = '"Swipe up" or "Swipe down" to adjust'


def _slider(value, name):
    """A Material slider as TalkBack reads it on arriving: its value twice,
    with a comma and then a blank utterance where it has a name, the name,
    its role, and its hint, which TalkBack said on some sliders and not on
    others in the F18 probe (`docs/evidence/probes/f18/android-talkback.md`,
    r01 without, r02 with): both forms are whole rows."""
    if name:
        head = f"{value}, / {value}, /  / {name} / Slider"
    else:
        head = f"{value} / {value} / Slider"
    return f"== {head} || == {head} / {_ADJUST}"


# Every row is a whole sequence of utterances (talkback.said, "=="):
# anything more, less or in another order is wrong.
TALKBACK_EXPECT = {
    # The sliders: on arriving, and after the adjust action TalkBack's swipe
    # sends (scroll forward), with TalkBack's focus taken off and put back.
    "f18-good-slider-rating": ([_slider("3 of 5 stars", "Rating")], []),
    "f18-good-slider-rating-changed": ([_slider("4 of 5 stars", "Rating")], []),
    # bad-percent's defect: the value is a percentage.
    "f18-bad-percent-rating": ([_slider("60%", "Rating")], []),
    "f18-bad-percent-rating-changed": ([_slider("80%", "Rating")], []),
    # The change count, focused before each change: plain text.
    **{f"f18-{slug}-count": (["== Changes: 0"], [])
       for slug in ("good-slider", "bad-percent", "good-radio", "bad-no-value")},
    # bad-unlabelled's defect: the slider has no name; the text is apart.
    "f18-bad-unlabelled-text": (["== Rating"], []),
    "f18-bad-unlabelled-rating": ([_slider("3 of 5 stars", None)], []),
    # The radio group: the checked option, an unchecked one, and the one
    # clicked (ACTION_CLICK, what TalkBack's double-tap sends) read again.
    "f18-good-radio-3": (["== checked. / 3 stars / Radio button / Double-tap to toggle"], []),
    "f18-good-radio-4": (["== 4 stars / Radio button / Double-tap to toggle"], []),
    "f18-good-radio-4-changed": (["== checked. / 4 stars / Radio button / Double-tap to toggle"], []),
    # bad-no-value's defect: each star is a button with its name and no
    # state, chosen or not, before and after a click.
    "f18-bad-no-value-3": (["== 3 stars. Button"], []),
    "f18-bad-no-value-4": (["== 4 stars. Button"], []),
    "f18-bad-no-value-4-changed": (["== 4 stars. Button"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each element in turn with ACTION_ACCESSIBILITY_FOCUS; a marker is "
    "logged before each, and what TalkBack says in the next six seconds is credited to it. A "
    "`-changed` row is read after a change made with TalkBack's focus on the change count, "
    "which is a row of its own (`-count`): the adjust action TalkBack's swipe sends (ACTION_SCROLL_FORWARD) on a slider, "
    "ACTION_CLICK (what its double-tap sends) on a radio button or a star; then the element is "
    "focused again. Speech is read from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` on the rating's control, at the centre of its own frame, moves "
    "VoiceOver's cursor there; on a slider `swipeUp()`, which VoiceOver takes as its adjust "
    "gesture with its cursor on an adjustable element, then `moveBackward()` and `moveForward()` "
    "to read it again; on a radio button or a star `moveForward()` to the option one star up and `doubleTap()` at the centre of its own frame, "
    "then a move away and back",
    "Spoken: on the control / after the change / read again",
)

VOICEOVER_WEB_METHOD = (
    "the rating's control is given DOM focus, which VoiceOver's cursor follows (the slider, the "
    "checked radio button \"3 stars\", or bad-no-value's \"4 stars\" button); one key with focus "
    "there (the Right arrow, or Enter on the star), focus first given again if it has left the "
    "control, as a slider's input loses it when VoiceOver's pointer events disable it (FL-127), "
    "which the change's record says; the change count is read; one move back with VO-Left, and "
    "then VO-Right moves, each with the phrase Guidepup logged for it taken as heard first. Every phrase of every capture is judged whole against the "
    "forms F18's web recording heard at that place (FORMS in web_tests/vo/f18_vo_walks.js), "
    "nothing taken out first. The move back is also the change's liveness: it must read the page "
    "as measured, not only a hint or a notification, or the change is incomplete"
)

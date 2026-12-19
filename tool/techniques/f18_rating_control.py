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
    r01 without, r02 with): both forms are whole rows. With no value
    (bad-no-value), its name twice in the value's place, and its role
    (F18 recording, 2026-12-19)."""
    if not value:
        head = f"{name} / {name} / Slider"
    elif name:
        head = f"{value}, / {value}, /  / {name} / Slider"
    else:
        head = f"{value} / {value} / Slider"
    return f"== {head} || == {head} / {_ADJUST}"


def _changed(value, name):
    """What TalkBack said, with its focus kept on the slider, after the
    adjust action changed it (F18 recording, 2026-12-19): the new value
    once, then the name and role, no hint. With no value, the name and
    role alone."""
    if not value:
        return f"== {name} / Slider"
    if name:
        return f"== {value}, /  / {name} / Slider"
    return f"== {value} / Slider"


# slug -> (name, value at 3 stars, at 4): the four sliders.
_SLIDERS = {
    "good-slider": ("Rating", "3 of 5 stars", "4 of 5 stars"),
    "bad-percent": ("Rating", "60%", "80%"),
    "bad-unlabelled": (None, "3 of 5 stars", "4 of 5 stars"),
    "bad-no-value": ("Rating", "", ""),
}

# Every row is a whole sequence of utterances (talkback.said, "=="):
# anything more, less or in another order is wrong.
TALKBACK_EXPECT = {
    # The sliders on arriving; then, with TalkBack's focus kept on the
    # slider, after the adjust action TalkBack's swipe sends, up a star
    # (scroll forward) and back (scroll backward): what TalkBack says of
    # the focused control's change.
    **{f"f18-{slug}-rating": ([_slider(start, name)], []) for slug, (name, start, _) in _SLIDERS.items()},
    **{f"f18-{slug}-rating-up": ([_changed(up, name)], []) for slug, (name, _, up) in _SLIDERS.items()},
    **{f"f18-{slug}-rating-down": ([_changed(start, name)], []) for slug, (name, start, _) in _SLIDERS.items()},
    # The change count after the changes: plain text, the liveness control.
    **{f"f18-{slug}-count": (["== Changes: 2"], []) for slug in _SLIDERS},
    "f18-good-radio-count": (["== Changes: 1"], []),
    # bad-unlabelled's defect: the slider has no name; the text is apart.
    "f18-bad-unlabelled-text": (["== Rating"], []),
    # The radio group: the checked option, an unchecked one, and, with
    # TalkBack's focus kept on it, the click its double-tap sends.
    "f18-good-radio-3": (["== checked. / 3 stars / Radio button / Double-tap to toggle"], []),
    "f18-good-radio-4": (["== 4 stars / Radio button / Double-tap to toggle"], []),
    "f18-good-radio-4-activated": (["== checked"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each element in turn with ACTION_ACCESSIBILITY_FOCUS; a marker is "
    "logged before each, and what TalkBack says in the next six seconds is credited to it. A "
    "change is made with TalkBack's focus kept on the control: the marker is logged and the "
    "action is performed on the focused node, the adjust action TalkBack's swipe sends "
    "(ACTION_SCROLL_FORWARD for `-up`, ACTION_SCROLL_BACKWARD for `-down`) on a slider, "
    "ACTION_CLICK (what its double-tap sends) on a radio button (`-activated`); TalkBack's focus "
    "is checked to be still there after it. The change count is then focused (`-count`). Speech "
    "is read from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` on the rating's control, at the centre of its own frame, moves "
    "VoiceOver's cursor there; on a slider `swipeUp()` and then `swipeDown()`, which VoiceOver "
    "takes as its adjust gestures with its cursor on an adjustable element, each followed by "
    "what VoiceOver says with its cursor kept there; on a radio button `moveForward()` to the "
    "option one star up and `doubleTap()` at the centre of its own frame; then `moveBackward()` "
    "and `moveForward()` to read it again",
    "Spoken: on the control / after each change / read again",
)

VOICEOVER_WEB_METHOD = (
    "the rating's control is given DOM focus, which VoiceOver's cursor follows (the slider, or "
    "the checked radio button \"3 stars\"); where DOM focus is, read in one browser call (on a "
    "slider it may have left, as the input loses it when VoiceOver's pointer events disable it, "
    "FL-127: the change's record says so and focus is given again; on the radio group it must "
    "not have moved); the Right arrow; the change count and the control's value read in one "
    "browser call; one move back with VO-Left; on good-radio, VO-Space on \"3 stars\", "
    "VoiceOver's own activation, and the state read again; then VO-Right moves. Each VO "
    "command's phrase Guidepup logged is taken as heard first. Every phrase of every capture is "
    "judged whole against the forms F18's web recording heard at that place (FORMS in "
    "web_tests/vo/f18_vo_walks.js), nothing taken out first, and every reading against STATE "
    "there. The capture after a change is its liveness: it must read the page as measured, not "
    "only a hint or a notification, or the change is incomplete"
)

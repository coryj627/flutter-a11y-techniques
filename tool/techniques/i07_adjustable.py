"""Evidence tool registration for I07 Adjustable.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I07"
TITLE = "I07 Adjustable (increase / decrease)"
ANDROID_TEST = "I07AdjustableTest"
IOS_TEST = "I07AdjustableUITests"
WEB_VO_SPEC = "i07_adjustable_vo.spec.js"

_ADJUST = '"Swipe up" or "Swipe down" to adjust'


def _arrived(value):
    """A slider as TalkBack reads it on arriving: its value twice, a blank
    utterance, the name, the role, and the hint, which F18's recordings
    heard on some sliders and not on others: both forms are whole rows."""
    head = f"{value}, / {value}, /  / Text size / Slider"
    return f"== {head} || == {head} / {_ADJUST}"


def _stepped(value):
    """What TalkBack says after a step, with its focus kept on the slider
    (docs/evidence/probes/i07/android-talkback.md): the value once, the name
    and the role."""
    return f"== {value}, /  / Text size / Slider"


# slug -> what TalkBack says after a step up from Medium, and after the step
# back down.
_STEPS = {
    "good-material": ("Large", "Medium"),
    "good-cupertino": ("Large", "Medium"),
    # The defect: the size never changes, so the same value is said again.
    "bad-stuck-step": ("Medium", "Medium"),
    # The defect: a percentage, while the screen says "Large" and "Medium".
    "bad-next-value": ("67%", "33%"),
}

_CUPERTINO = ("good-cupertino", "bad-next-value", "bad-no-adjust")

# Every row is a whole sequence of utterances (talkback.said, "=="):
# anything more, less or in another order is wrong.
TALKBACK_EXPECT = {
    **{f"i07-{slug}-size": ([_arrived("Medium")], []) for slug in _STEPS},
    **{f"i07-{slug}-size-up": ([_stepped(up)], []) for slug, (up, _) in _STEPS.items()},
    **{f"i07-{slug}-size-down": ([_stepped(down)], []) for slug, (_, down) in _STEPS.items()},
    # The defect: text, with no role and no hint.
    "i07-bad-no-adjust-size": (["== Medium, /  / Text size"], []),
    # The adjust actions, both in one row: refused, and nothing is said
    # (talkback.SILENT). The next row is its liveness control.
    "i07-bad-no-adjust-size-adjust": (["(must be silent)"], []),
    **{f"i07-{slug}-larger": (["== Larger / Button"], []) for slug in _CUPERTINO},
    # The click Larger's double-tap sends: TalkBack says nothing of the
    # change. The size is then read again.
    **{f"i07-{slug}-larger-pressed": (["(must be silent)"], []) for slug in _CUPERTINO},
    "i07-good-cupertino-size-again": ([_arrived("Large")], []),
    "i07-bad-next-value-size-again": ([_arrived("Large")], []),
    "i07-bad-no-adjust-size-again": (["== Large, /  / Text size"], []),
    # The change count: plain text, the liveness control.
    "i07-good-material-count": (["== Changes: 2"], []),
    "i07-bad-stuck-step-count": (["== Changes: 0"], []),
    "i07-good-cupertino-count": (["== Changes: 3"], []),
    "i07-bad-next-value-count": (["== Changes: 3"], []),
    "i07-bad-no-adjust-count": (["== Changes: 1"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each element in turn with ACTION_ACCESSIBILITY_FOCUS; a marker is "
    "logged before each, and what TalkBack says in the next six seconds is credited to it. A "
    "step is made with TalkBack's focus kept on the slider: the marker is logged and the action "
    "TalkBack's swipe sends is performed on the focused node (ACTION_SCROLL_FORWARD for `-up`, "
    "ACTION_SCROLL_BACKWARD for `-down`, both in one row for bad-no-adjust, `-adjust`, whose node "
    "refuses them); TalkBack's focus is checked to be still there after it. Larger is pressed with "
    "ACTION_CLICK, what its double-tap sends (`-larger-pressed`), and the size read again "
    "(`-size-again`). Speech is read from TalkBack's verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `moveForward()` until its cursor is on the control; `swipeUp()` and "
    "then `swipeDown()`, which VoiceOver takes as its adjust gestures with its cursor on an adjustable element, each followed by what VoiceOver says with its cursor "
    "kept there; then `moveBackward()` and `moveForward()` to read the control again; on the good "
    "examples, then, three swipes up and four down, one step past each end; before a swipe to be "
    "answered with the word that was said last, the control is read again in the same way, so that a "
    "swipe that was lost cannot pass",
    "Spoken: on the control / after each swipe / read again / to the ends",
)

VOICEOVER_WEB_METHOD = (
    "the setting is given DOM focus, which VoiceOver's cursor follows (the slider's input; in "
    "bad-no-adjust, which has nothing to focus, the button after it); on a slider, where DOM focus "
    "is, read in one browser call (the input loses it when VoiceOver's pointer events disable it, "
    "FL-127: the change's record says so and focus is given again), the Right arrow, and the change "
    "count, the slider's aria-valuetext and whether the key arrived at the slider read in one "
    "browser call (a key that did not arrive makes the change incomplete); a reading of the "
    "slider's old value for giving focus again is marked '[focus given again]' and is never the "
    "change's speech, and bad-stuck-step's change is then judged by its state alone; one move back with "
    "VO-Left; then VO-Right moves to the change count. VoiceOver's last phrase is read from the "
    "moment each focus, key or move is sent, beside the call that sends it, and for a time counted "
    "from that call's end. A hint of the row before heard first is marked '[row before]' and not "
    "judged. A phrase that came after a row's capture had ended is marked '[late]' and judged with that "
    "row, which it can make worse and never complete. Every phrase of every capture is judged whole against the forms of its place "
    "(FORMS in web_tests/vo/i07_vo_walks.js), nothing taken out first, and every reading against "
    "STATE there. The move back is the change's liveness: it must read the page as measured, not "
    "only a hint or a notification, or the change is incomplete. Every attempt of a retried walk "
    "is kept, in the Retried section, each classed by the status its record carries in a field of "
    "its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification "
    "read together with page speech is spoiled, and counts as incomplete, as does an attempt that "
    "stopped before its walk was done (aborted). The run fails if any attempt is a complete "
    "capture judged wrong, even when a retry then passes; only an incomplete attempt may be "
    "rescued by a retry"
)

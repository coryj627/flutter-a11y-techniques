"""Evidence tool registration for F12 Stepper / spinbutton.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F12"
TITLE = "F12 Stepper / spinbutton"
ANDROID_TEST = "F12StepperSpinbuttonTest"
IOS_TEST = "F12StepperSpinbuttonUITests"
WEB_VO_SPEC = "f12_stepper_spinbutton_vo.spec.js"

_FIELDS = ("good-material", "good-cupertino", "bad-unnamed-buttons")
_VALUES = ("good-live-value", "bad-silent-value")

# TalkBack's words for a text field it is put on, after its value: its role
# and its usage hint for an edit box, which comes in the same utterance as
# its actions. The field's label is not said once it has a value (FL-015).
_EDIT_BOX = "Edit box / Double-tap to edit text. Actions available, use Tap with 3 fingers to view"


def _button(slug, name):
    """A step button, as TalkBack reads it, measured in the probe
    (docs/evidence/probes/f12/android-talkback.md): an IconButton's tooltip
    and role in one utterance, "Decrease quantity. Button"; a
    CupertinoButton's label and role apart; bad-unnamed-buttons' role alone
    (its defect)."""
    if slug == "bad-unnamed-buttons":
        return "== Button"
    if slug == "good-cupertino":
        return f"== {name} / Button"
    return f"== {name}. Button"


_NAMES = {
    "good-material": ("Decrease quantity", "Increase quantity"),
    "good-cupertino": ("Decrease quantity", "Increase quantity"),
    "good-live-value": ("Decrease tickets", "Increase tickets"),
    "bad-unnamed-buttons": (None, None),
    "bad-silent-value": ("Decrease tickets", "Increase tickets"),
}

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: "Tickets: 5" is a word of nothing else, but "Button"
# is a word of every step button's reading.
TALKBACK_EXPECT = {
    # The step buttons, each with TalkBack's focus put on it.
    **{f"f12-{slug}-down": ([_button(slug, _NAMES[slug][0])], []) for slug in _NAMES},
    **{f"f12-{slug}-up": ([_button(slug, _NAMES[slug][1])], []) for slug in _NAMES},
    # bad-unnamed-buttons' Increase: its role alone, or with what TalkBack's
    # own text recognition read off the "+" icon, as it read C01's and S22's
    # unlabelled "X" (first recording, 2026-12-18). Either way Flutter gives
    # it no name, the defect. Decrease's "−" was not recognised.
    "f12-bad-unnamed-buttons-up": (['== Button || == Button / Detected: Text, "+".'], []),
    # The field, which starts at 4: its value and role, no name (FL-015).
    **{f"f12-{slug}-field": ([f"== 4 / {_EDIT_BOX}"], []) for slug in _FIELDS},
    # The value text.
    **{f"f12-{slug}-value": (["== Tickets: 4"], []) for slug in _VALUES},
    # The click action on Increase, as a double tap does, with TalkBack's
    # focus left there: the value goes to its maximum, 5. Only
    # good-live-value's live region is spoken; in the others TalkBack says
    # nothing (R4): bad-silent-value's defect, and the fields', which are
    # read only by moving to them. Each silent row's liveness control is the
    # row after it.
    "f12-good-live-value-click": (["== Tickets: 5"], []),
    **{f"f12-{slug}-click": (["(must be silent)"], [])
       for slug in ("good-material", "good-cupertino", "bad-unnamed-buttons", "bad-silent-value")},
    # The field or the value again, at the maximum.
    **{f"f12-{slug}-after": ([f"== 5 / {_EDIT_BOX}"], []) for slug in _FIELDS},
    **{f"f12-{slug}-after": (["== Tickets: 5"], []) for slug in _VALUES},
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given five seconds "
    "after it. TalkBack's focus is put on Decrease (`down`), on the field or the value "
    "(`field`, `value`) and on Increase (`up`); the click action is performed on Increase, as a "
    "double tap does, with TalkBack's focus left there, which takes the value from 4 to its "
    "maximum, 5 (`click`); then TalkBack's focus is put on the field or the value again "
    "(`after`). The test also checks that TalkBack's focus stayed on Increase after the click. "
    "Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Decrease, which it reads (`down`), and "
    "`moveForward()` twice reads the field or the value and Increase; `doubleTap()` on "
    "Increase takes the value from 4 to its maximum, 5, and what VoiceOver says by itself "
    "over five seconds is read (`after the double tap`); then `tap()` puts the cursor on the "
    "field or the value again (`again`)",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Decrease, then on Increase, by giving each DOM focus "
    "(`down`, `up`); then Increase is activated with VoiceOver's own command (VO-Space), which "
    "takes the value from 4 to its maximum, 5, and VoiceOver's phrases over the next five "
    "seconds are read, with where DOM focus went and then the value, a field's read by giving "
    "it DOM focus, since its `<input>` is empty until then (FL-632) (`step`). Every speech capture "
    "reads VoiceOver's last phrase every 50 ms"
)

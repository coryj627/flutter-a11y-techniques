"""Evidence tool registration for F17 Segmented control.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F17"
TITLE = "F17 Segmented control"
ANDROID_TEST = "F17SegmentedControlTest"
IOS_TEST = "F17SegmentedControlUITests"
WEB_VO_SPEC = "f17_segmented_control_vo.spec.js"

_VIEWS = (("day", "Day"), ("week", "Week"), ("month", "Month"), ("year", "Year"))
_STYLES = (("bold", "Bold"), ("italic", "Italic"), ("underline", "Underline"))

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint ("Double-tap to activate") allowed once at the end.
# F17 is in talkback.py's STRICT set. The forms are those F17's first
# TalkBack run measured.
_TOGGLE_HINT = "Double-tap to toggle"
_SLUGS = ("good-material", "good-multi", "good-cupertino", "bad-icons-unnamed", "bad-group-unnamed",
          "bad-toggle-buttons")
_LABEL = {slug: "Text style" if slug in ("good-multi", "bad-icons-unnamed") else "Calendar view"
          for slug in _SLUGS}
# What bad-icons-unnamed's icons were read as by TalkBack's own text
# detection, which may or may not run: it guesses at the drawing, and no
# name of the app's is in it.
_DETECTED = {"bold": "B", "italic": "I", "underline": "IC"}


def _view(slug, value, name):
    """A one-choice segment with a text label: its name and role as two
    utterances, "selected." first on the chosen one (FL-680); Year, in a
    SegmentedButton, "Year / Button. disabled"; in good-cupertino as the
    others (FL-682)."""
    if value == "year" and slug != "good-cupertino":
        return "== Year / Button. disabled"
    return f"== {'selected. / ' if value == 'week' else ''}{name} / Button"


def _style(value, name):
    """good-multi's segment, named by its tooltip: one utterance."""
    return f"== {'selected. ' if value == 'italic' else ''}{name}. Button"


def _unnamed(value):
    """bad-icons-unnamed's segment: its role alone, never a name; TalkBack's
    text detection may add its guess. Its state is not read on Italic: the
    first run said only "Button" there too."""
    return f'== Button || == Button / Detected: Text, "{_DETECTED[value]}".'


def _checkbox(value, name):
    """bad-toggle-buttons' segment: a check box, the role of a choice of
    several."""
    return f"== {'checked. / ' if value == 'week' else ''}{name} / Check box / {_TOGGLE_HINT}"


TALKBACK_EXPECT = {
    # The group: its visible label alone, with no role. In bad-group-unnamed
    # this is the label's text node, which TalkBack reads the same: on
    # Android that defect is in the tree, not in the speech.
    **{f"f17-{slug}-group": ([f"== {_LABEL[slug]}"], []) for slug in _SLUGS},
    **{f"f17-{slug}-{value}": ([_view(slug, value, name)], [])
       for slug in ("good-material", "good-cupertino", "bad-group-unnamed") for value, name in _VIEWS},
    **{f"f17-good-multi-{value}": ([_style(value, name)], []) for value, name in _STYLES},
    **{f"f17-bad-icons-unnamed-{value}": ([_unnamed(value)], []) for value, _ in _STYLES},
    **{f"f17-bad-toggle-buttons-{value}": ([_checkbox(value, name)], []) for value, name in _VIEWS[:3]},
    # The first segment again, before the change.
    **{f"f17-{slug}-refocus": ([_view(slug, "day", "Day")], [])
       for slug in ("good-material", "good-cupertino", "bad-group-unnamed")},
    "f17-good-multi-refocus": ([_style("bold", "Bold")], []),
    "f17-bad-icons-unnamed-refocus": ([_unnamed("bold")], []),
    "f17-bad-toggle-buttons-refocus": ([_checkbox("day", "Day")], []),
    # The first segment chosen with TalkBack's focus on it: TalkBack says
    # "selected" for a SegmentedButton's segment (after its name, for a
    # text segment), only the name for good-cupertino's, and "checked" for
    # bad-toggle-buttons' check box.
    "f17-good-material-change": (["== Day / selected"], []),
    "f17-bad-group-unnamed-change": (["== Day / selected"], []),
    "f17-good-multi-change": (["== selected"], []),
    "f17-bad-icons-unnamed-change": (["== selected"], []),
    "f17-good-cupertino-change": (["== Day"], []),
    "f17-bad-toggle-buttons-change": (["== checked"], []),
}

TALKBACK_METHOD = (
    "In each example TalkBack's focus is put on the group (on bad-group-unnamed's label), then on "
    "each segment in turn, then on the first segment again (refocus); a marker is logged before "
    "each, and what TalkBack says in the next four seconds is credited to it. Then, with TalkBack's "
    "focus left on the first segment, which is not chosen, it is clicked (change): what TalkBack "
    "says then is what the change gives without focus moving. Speech is read from TalkBack's "
    "verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to the first segment, which it reads; "
    "`moveBackward()` once, to what comes before the segments; then `moveForward()` to each "
    "segment in turn, the first included. Then `tap()` on the first segment again, and XCUITest's "
    "`doubleTap()` on it, which chooses it: what VoiceOver says in the next three seconds is "
    "recorded (XCUITest's double tap is a tap at the element, not VoiceOver's own gesture)",
    "Spoken: first / back / forward / again / after the double tap, then the Chosen line",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "the first segment is given DOM focus, which VoiceOver's cursor follows (start); VO-Left once "
    "(back); from there VO-Right to each segment in turn, the first included (moves); then the "
    "first segment is given focus again (what VoiceOver says there is not captured) and chosen "
    "with VO-Space (change), the line \"Chosen:\" is read, and one VO-Left after that capture, "
    "judged to read the group as the move back did, shows the capture was live. VoiceOver's last "
    "phrase is read every 50 ms, and each phrase is judged whole against the forms measured in "
    "F17's recordings (web_tests/vo/f17_vo_walks.js)"
)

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
# TalkBack's usage hint allowed once at the end. F17 is in talkback.py's
# STRICT set, so any other speech under a marker fails the row.
TALKBACK_EXPECT = {
    # Placeholder forms, replaced by what the first run measured.
    **{f"f17-{slug}-group": ([f"== {label}"], [])
       for slug, label in (("good-material", "Calendar view"), ("good-multi", "Text style"),
                           ("good-cupertino", "Calendar view"), ("bad-icons-unnamed", "Text style"),
                           ("bad-group-unnamed", "Calendar view"),
                           ("bad-toggle-buttons", "Calendar view"))},
    **{f"f17-{slug}-{value}": ([f"== {name} / Button"], [])
       for slug in ("good-material", "good-cupertino", "bad-group-unnamed") for value, name in _VIEWS},
    **{f"f17-{slug}-{value}": ([f"== {name} / Button"], [])
       for slug in ("good-multi",) for value, name in _STYLES},
    **{f"f17-bad-icons-unnamed-{value}": (["== Button"], []) for value, _ in _STYLES},
    **{f"f17-bad-toggle-buttons-{value}": ([f"== {name} / Check box"], []) for value, name in _VIEWS[:3]},
    **{f"f17-{slug}-refocus": (["== ?"], []) for slug in (
        "good-material", "good-multi", "good-cupertino", "bad-icons-unnamed", "bad-group-unnamed",
        "bad-toggle-buttons")},
    **{f"f17-{slug}-change": (["== ?"], []) for slug in (
        "good-material", "good-multi", "good-cupertino", "bad-icons-unnamed", "bad-group-unnamed",
        "bad-toggle-buttons")},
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
    "first segment is given focus again and chosen with VO-Space (change), and one VO-Left after "
    "that capture shows the capture was live. VoiceOver's last phrase is read every 50 ms, and "
    "each phrase is judged whole against the forms measured in the first recording "
    "(web_tests/vo/f17_vo_walks.js)"
)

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

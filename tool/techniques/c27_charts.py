"""Evidence tool registration for C27 Charts.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C27"
TITLE = "C27 Charts"
ANDROID_TEST = "C27ChartsTest"
IOS_TEST = "C27ChartsUITests"
WEB_VO_SPEC = "c27_charts_vo.spec.js"

_LEGEND = "The dashed line is the target, 40 orders. Red, hatched bars are below it."
# Without the target's number, in bad-colour-in-alternative alone.
_LEGEND_WITHOUT_NUMBER = "The dashed line is the target. Red, hatched bars are below it."
_POINTS_2025 = ["Q1, 20 orders, below target", "Q2, 35 orders, below target", "Q3, 50 orders", "Q4, 80 orders"]
_POINTS_2024 = ["Q1, 45 orders", "Q2, 15 orders, below target", "Q3, 60 orders", "Q4, 30 orders, below target"]


def _points(slug, texts, after=""):
    """One row for each point of `slug`: exactly its text and nothing else,
    so not TalkBack's usage hint either, which a "==" row allows by itself."""
    return {f"c27-{slug}-{after}q{i}": ([f"== {text}"], ["Double-tap"]) for i, text in enumerate(texts, 1)}


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). C27 is in talkback.py's STRICT set: each walk is judged
# whole. Every row is "== A / B": the row's utterances exactly, in order,
# with TalkBack's closing usage hint allowed once at the end, but not on a
# point (_points): a point is one utterance, with no role and no hint.
TALKBACK_EXPECT = {
    "c27-good-data-points-title": (["== Orders in 2025"], []),
    **_points("good-data-points", _POINTS_2025),
    "c27-good-data-points-legend": ([f"== {_LEGEND}"], []),
    "c27-good-data-points-switch": (["== Show the other year / Button"], []),
    # After the click action on the button.
    "c27-good-data-points-after-title": (["== Orders in 2024"], []),
    **_points("good-data-points", _POINTS_2024, "after-"),
    "c27-good-series-shapes-title": (["== Orders, this year and last year"], []),
    **_points("good-series-shapes", [
        "Q1, this year 20, last year 45 orders", "Q2, this year 35, last year 15 orders",
        "Q3, this year 50, last year 60 orders", "Q4, this year 80, last year 30 orders"]),
    # Bad examples: the defect must be audible. The chart has no node, which
    # the tree test shows; what is read is the texts round it.
    "c27-bad-nothing-exposed-title": (["== Orders in 2025"], []),
    "c27-bad-nothing-exposed-legend": ([f"== {_LEGEND}"], []),
    # Four numbers, and no quarter.
    **_points("bad-bare-values", [p.split(", ", 1)[1] for p in _POINTS_2025]),
    # The legend says red bars are below the target; no point says it is one.
    **_points("bad-colour-in-alternative", ["Q1, 20 orders", "Q2, 35 orders", "Q3, 50 orders", "Q4, 80 orders"]),
    "c27-bad-colour-in-alternative-legend": ([f"== {_LEGEND_WITHOUT_NUMBER}"], []),
    **_points("bad-stale-points", _POINTS_2025),
    "c27-bad-stale-points-switch": (["== Show the other year / Button"], []),
    # After the click action the title is 2024's and the points are 2025's.
    "c27-bad-stale-points-after-title": (["== Orders in 2024"], []),
    **_points("bad-stale-points", _POINTS_2025, "after-"),
}

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its "
    "end, where moving on gives the last utterance again, twice (C03's walk); "
    "the whole walk is judged, from the screen's title on, and what is shown is "
    "everything after the \"Example\" heading. A row ending `-after` was walked "
    "once the button had been tapped, with VoiceOver off, and the chart's title "
    "said 2024",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, then one `voiceOver.next()` for each row, in the order of the "
    "screen, so that a stop too many before the last row, one missing or one out of place makes "
    "a row wrong; the walk ends on the last row and does not move past it. VoiceOver's last phrase "
    "is read over AppleScript every 50 ms throughout, whatever the walk awaits. A row's phrases are "
    "those from its move until 3 seconds after it, and must be exactly its one text, VoiceOver's own "
    "help left out where it names the role of that stop or none (help that names another role makes the "
    "row wrong), and so is its help for the stop before, when that is heard first. Before each move, and "
    "at the end, the walk waits until VoiceOver has given its help for the stop, or for 3 seconds and 75 ms a character after that stop's words. What came more than 3 "
    "seconds after a row's move and before the next move is marked `[late]`, and "
    "can only make the row worse. In brackets, the chart's title in the page, read after the row. A "
    "walk ending `-after` starts once the button has been clicked and the title says 2024"
)

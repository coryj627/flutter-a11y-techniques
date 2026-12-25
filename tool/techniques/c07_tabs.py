"""Evidence tool registration for C07 Tabs.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C07"
TITLE = "C07 Tabs"
ANDROID_TEST = "C07TabsTest"
IOS_TEST = "C07TabsUITests"
WEB_VO_SPEC = "c07_tabs_vo.spec.js"

_TEXT = (("overview", "Overview"), ("activity", "Activity"), ("files", "Files"))
_ICONS = (("overview", "Overview"), ("messages", "Messages, 3 new"), ("activity", "Activity"))
_BARS = ("good-material", "good-scrollable-icons", "bad-panel-merged")
_NO_STATE = "bad-no-selected-state"
_CUPERTINO = "bad-cupertino-tab-bar"


def _tabs(slug):
    """The first three tabs, which the walk reads, and how many there are."""
    return (_ICONS, 5) if slug == "good-scrollable-icons" else (_TEXT, 3)


def _tab(slug, i, is_open):
    """A tab: "selected." first on the open one, its name and its place, and
    no role (FL-850, FL-854). In a CupertinoTabBar the place is the hint,
    an utterance of its own after an empty one. A text button has its role
    and no state."""
    tabs, count = _tabs(slug)
    name = tabs[i][1]
    if slug == _NO_STATE:
        return f"== {name} / Button"
    place = f"Tab {i + 1} of {count}"
    body = f"{name}, /  / {place}" if slug == _CUPERTINO else f"{name} {place}"
    return f"== {'selected. / ' if is_open else ''}{body}"


# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint ("Double-tap to activate") allowed once at the end.
# C07 is in talkback.py's STRICT set. The tabs' forms are those C07's probe
# measured (docs/evidence/probes/c07/android-talkback.md).
TALKBACK_EXPECT = {
    # The group: its visible label alone, with no role.
    **{f"c07-{slug}-group": (["== Project Fern"], []) for slug in _BARS + (_NO_STATE,)},
    **{f"c07-{slug}-{ident}": ([_tab(slug, i, i == 0)], [])
       for slug in _BARS + (_NO_STATE, _CUPERTINO) for i, (ident, _) in enumerate(_tabs(slug)[0])},
    # The panel: its name, then its heading and a text, each its own. In
    # bad-panel-merged one heading holds them all.
    **{f"c07-{slug}-{part}": ([row], [])
       for slug in ("good-material", "good-scrollable-icons", _NO_STATE, _CUPERTINO)
       for part, row in (("panel", "== Overview"), ("heading", "== About Fern / Heading"),
                         ("first", "== A shared garden diary."))},
    "c07-bad-panel-merged-panel":
        (["== About Fern A shared garden diary. Next meeting: 14 May. / Heading"], []),
    # The second tab, not open, then opened with TalkBack's focus on it: a
    # TabBar's says "selected"; a text button's says nothing, as it would if
    # the click had done nothing: the row after it, the screen's line, says
    # what opened, and is its liveness control; a CupertinoTabBar's is
    # replaced, so TalkBack's focus falls back to the screen's Back (FL-854).
    **{f"c07-{slug}-refocus": ([_tab(slug, 1, False)], []) for slug in _BARS + (_NO_STATE, _CUPERTINO)},
    **{f"c07-{slug}-change": ([_tab(slug, 1, False) + " / selected"], []) for slug in _BARS},
    f"c07-{_NO_STATE}-change": (["(must be silent)"], []),
    f"c07-{_CUPERTINO}-change": (["== Back / Button"], []),
    # The line after the change, in every example: the second tab opened.
    **{f"c07-{slug}-showing": ([f"== Showing: {_tabs(slug)[0][1][1].split(',')[0]}"], [])
       for slug in _BARS + (_NO_STATE, _CUPERTINO)},
    # The first tab, no longer open.
    **{f"c07-{slug}-after": ([_tab(slug, 0, False)], []) for slug in _BARS + (_NO_STATE, _CUPERTINO)},
}

TALKBACK_METHOD = (
    "In each example TalkBack's focus is put on the group, on each of the first three tabs, on "
    "the panel, its heading and its first text (in bad-panel-merged on the panel alone), then on "
    "the second tab, which is not open (refocus); a marker is logged before each, and what "
    "TalkBack says in the next four seconds (nine for bad-panel-merged's panel) is credited to "
    "it. Then, with TalkBack's focus left on the second tab, it is clicked (change): what "
    "TalkBack says then is what the change gives without the walk moving focus. The walk then "
    "waits for the screen's line to name the second tab, and stops if it does not; focus is put "
    "on that line (showing), so that a silent change is known to have opened the tab. Last, "
    "focus is put on the first tab, no longer open (after). Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to the open tab, which it reads; `moveBackward()` "
    "once, to what comes before the tabs (twice in good-scrollable-icons, whose bar is a stop with "
    "no speech, passed again on the way forward); then `moveForward()` to each tab in turn, the "
    "first included, and on through the panel (in bad-cupertino-tab-bar the panel is before the "
    "tabs). A move at which VoiceOver said nothing is shown as \"(no speech)\" only when one move "
    "back read the element before it and the move made again was silent too, which shows the "
    "cursor was on an element of its own. "
    "Then `tap()` on the second tab, and XCUITest's `doubleTap()` on it, which opens it: what "
    "VoiceOver says in the next three seconds is recorded (XCUITest's double tap is a tap at the "
    "element, not VoiceOver's own gesture). The last phrase is read there however old it is, so "
    "one `moveForward()` and one `moveBackward()` then show that the cursor was still on the "
    "second tab; not in bad-cupertino-tab-bar, where \"Back Button\", new speech, shows where it "
    "went. From the second tab `moveForward()` goes on past the last tab through the panel it "
    "opened; then the last tab is opened in the same way, and `moveForward()` goes straight into "
    "its panel. Nothing is read from XCUITest's tree between a double tap and the moves after it",
    "Spoken: first / back / forward / second / after the double tap / then one move forward and "
    "one back / on into the opened panel / last tab opened, and into its panel, then the Showing "
    "line",
)
VOICEOVER_WEB_METHOD = (
    "the open tab is given DOM focus, which VoiceOver's cursor follows (start; in "
    "bad-cupertino-tab-bar, whose tabs take none, the panel's button before them); VO-Left once "
    "(back); from there VO-Right to each tab in turn (tabs), and a wait for VoiceOver's own hint on "
    "the last; VO-Space on it, the line \"Showing:\" is read, and one VO-Left, judged, shows the "
    "capture was live (change); then VO-Right to the last tab, now open, out of the tabs' group, "
    "to the panel and its parts (panel). VoiceOver is listened to all through the walk "
    "(web_tests/vo/listener.js), and each phrase is judged whole, with the row whose command came "
    "before it; one heard after that row's closing read (later:) can make the row worse, and never "
    "supplies what it missed. In bad-cupertino-tab-bar what is said at the change and on the "
    "move after it is recorded, not judged (web_tests/vo/c07_vo_walks.js)"
)

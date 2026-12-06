"""Evidence tool registration for V06 Reflow and adaptive layout.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V06"
TITLE = "V06 Reflow and adaptive layout"
ANDROID_TEST = "V06ReflowAdaptiveLayoutTest"
IOS_TEST = "V06ReflowAdaptiveLayoutUITests"
WEB_VO_SPEC = "v06_reflow_adaptive_layout_vo.spec.js"

# A layout is drawn, not spoken: no defect of V06 is heard. A tag past the
# edge, a line cut off, a page squeezed beside a wide rail, or a paragraph
# whose box cuts its last line are each read whole by a screen reader,
# which reads the node's text and not what is drawn. The rows record that:
# each bad example reads as its good counterpart, bad-scroll-row as
# good-wrap, bad-fixed-width as good-expanded, bad-fixed-height as
# good-text-spacing; and bad-extended-rail as good-navigation-by-width
# (its destinations before its page, as the rail is beside the page and the
# bar below it) but for its destinations' role: the rail's say none, the
# bar's "Button" (FL-563), heard in the first walk
# (docs/evidence/probes/v06/talkback-android_first_walk.md).
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): the row's utterances must be exactly these, in this order, and
# nothing else; TalkBack's usage hint "Double-tap to activate" is allowed
# once at the end. The walk is made at 320 by 640 dp (the Android test sets
# the screen and puts it back).


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


_TAGS = ["Vegan", "No nuts", "Organic", "Low salt", "Low fat"]
_LINE = "Your order ships on Monday and arrives in three days."
_HOME = "Home: your recent orders and the items you saved."
_PARAGRAPH = "Delivery is free on orders over 20 pounds. Orders placed by noon ship today."
_TABLE = {
    "h1": "Item", "h2": "Qty", "h3": "Price", "h4": "Total",
    "r1c1": "Apples", "r1c2": "3", "r1c3": "0.50", "r1c4": "1.50",
    "r2c1": "Pears", "r2c2": "2", "r2c3": "0.75", "r2c4": "1.50",
}
_DESTINATIONS = ["Home", "Search", "Profile"]


def _tags(slug):
    return {f"v06-{slug}-tag-{i + 1}": _whole(t) for i, t in enumerate(_TAGS)}


def _destinations(slug, button):
    # As TalkBack read them in the walk (docs/evidence/V06/
    # talkback-android.md): the destination's name, its label and its place,
    # "Home\nTab 1 of 3"; the selected one says "selected." first. The
    # bar's destinations are buttons; the extended rail's say no role
    # (FL-563: NavigationRail's destinations have no button flag).
    rows = {}
    for i, label in enumerate(_DESTINATIONS):
        heard = [f"{label} Tab {i + 1} of 3"] + (["Button"] if button else [])
        if i == 0:
            heard = ["selected."] + heard
        rows[f"v06-{slug}-destination-{i + 1}"] = _whole(*heard)
    return rows


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V06ReflowAdaptiveLayoutTest.talkBackWalk) moves
# TalkBack focus to each part of each example in turn. Each walk is judged
# whole (V06 is in tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    **_tags("good-wrap"),
    "v06-good-expanded-line": _whole(_LINE),
    **{f"v06-good-scrolling-table-{k}": _whole(v) for k, v in _TABLE.items()},
    "v06-good-navigation-by-width-page": _whole(_HOME),
    **_destinations("good-navigation-by-width", button=True),
    "v06-good-text-spacing-paragraph": _whole(_PARAGRAPH),
    # Read as good-wrap's: the sideways scroll is not heard.
    **_tags("bad-scroll-row"),
    # Read as good-expanded's: the cut is not heard.
    "v06-bad-fixed-width-line": _whole(_LINE),
    # Read as good-navigation-by-width's but for the destinations' role
    # (FL-563): the squeezed page is not heard.
    **_destinations("bad-extended-rail", button=False),
    "v06-bad-extended-rail-page": _whole(_HOME),
    # Read as good-text-spacing's (no Android setting changes the spacing).
    "v06-bad-fixed-height-paragraph": _whole(_PARAGRAPH),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to each text, tag, table cell and "
    "destination of each example in turn, five seconds each, with the screen at 320 by 640 dp "
    "(wm size 320x640, wm density 160), read first, set, checked, and put back and checked; "
    "speech read from TalkBack's verbose log. Each walk is judged whole: a wrong reading fails "
    "for good, and only a walk shown to be incomplete is walked again, up to three walks. Every "
    "row is judged as whole utterances, exactly those heard and in their order (\"== A / B\"), "
    "the usage hint allowed once at the end. A layout is not spoken: the rows record what each "
    "part is to TalkBack; what is cut off or scrolls sideways is measured by the Android tree "
    "test from the layout and the screen"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "VoiceOver's state read first (`isEnabled`) and put back after, checked, "
    "from a checked off baseline (V06VoiceOverState, a copy of V03's); then "
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its "
    "end (V06Walk, a copy of V03's V03Walk): a stop read twice in a row in "
    "the middle of the walk fails, and the last utterance read again twice is "
    "the end only when one move back then reads the stop before it and one "
    "move forward the last again; the walk must first read this example's "
    "own title, description and, for a bad example, its defect, then the "
    "\"Example\" heading, and after it exactly the expected stops. A walk "
    "that does not reach the end fails. Every expected utterance is under "
    "64 characters but the paragraph (76); it alone, and only at its one "
    "stop in good-text-spacing and bad-fixed-height, is judged by its first "
    "64 characters, whether the service returns it whole or cut there; "
    "every other stop is judged whole (a test refuses any other long one, "
    "and a mutation shows the same 64 characters elsewhere fail). The "
    "simulator is an iPhone 17, its window read as 402 points wide: a layout is "
    "not spoken, and these rows record what each example's parts say, not "
    "its defect",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver started and stopped inside V06's own fixture (V03's, copied, with V02's quit: the "
    "Mac's VoiceOver state read with `pgrep -x VoiceOver` before and after, put back if it "
    "differs (`killall VoiceOver`, its 1 alone read as nothing to quit), and read again and "
    "checked whatever the restart or quit said); "
    "the page's viewport 320 by 640 CSS pixels, set by the config and read in the page before "
    "the walk; focus the Back button and capture VoiceOver's last phrase and its cursor's "
    "position there (the walk's start row), then `voiceOver.next()` to the end of the screen, "
    "capturing both over AppleScript after every move (collectWalk, web_tests/vo/v06_vo_walks.js, "
    "a copy of V03's). A move that changes the position, or that speaks a non-empty phrase other "
    "than the stop before it (or than the start, before the first stop), is a stop, and the "
    "position at each stop is the walk's positions row. A move that does neither is kept: one "
    "followed by a move on is an unresolved read, a gap after the stop before it, and is listed "
    "on the walk's unresolved row; two in a row are the end only when a move back then reads the "
    "stop before the last (or VoiceOver's help about it, naming its spoken role, at exactly its "
    "recorded position), not empty, at another position, and a move forward the last again at "
    "its position, both on the walk's end row; a failed witness is wrong for good. Every walk is "
    "judged whole (judgeWalk): the title, the description, a bad example's defect, the "
    "\"Example\" heading, and the expected list after it, each in its place; a stop past the last "
    "expected one, empty or not, is wrong; a wrong stop always wins, across a gap the next stop "
    "must be the next expected one or the one after it, and a walk that ran out of moves is "
    "wrong. Only a walk with no wrong stop and a gap, or a stop read as an empty phrase, is "
    "walked again, up to three walks, each its own row (`-walk-<n>`, a \"/\" in a stop written "
    "\"\\/\"), and it never passes. VoiceOver's own help message (\"You are currently on ...\" or "
    "\"in ...\") is left out only at the position of the stop before it, whose reading speaks the "
    "role the help names; it stays in the walk's row. One final \"end of group\" straight after "
    "the last expected stop, with an end witness reading that stop back at exactly its recorded "
    "position and \"end of group\" forward, is recorded and not judged, on the examples whose "
    "last element the web tree spec measures inside a role=\"group\" element; anything else there "
    "stays wrong. The web tree spec judges the transcript again from its rows by the same rules, "
    "from the positions row, and requires its one result line to be a pass of every browser and "
    "example. No runner retries. A layout is not spoken: what is judged is the words and the "
    "stops"
)

"""Evidence tool registration for I15 Navigation structure.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I15"
TITLE = "I15 Navigation structure"
ANDROID_TEST = "I15NavigationStructureTest"
IOS_TEST = "I15NavigationStructureUITests"
WEB_VO_SPEC = "i15_navigation_structure_vo.spec.js"

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). In each example's app, on its Home screen: "-title" is
# TalkBack focus on the page's title, "-home", "-account" and "-orders" on
# each destination; "-orders-opened" everything said for six seconds after
# Orders was pressed with the click action (the marker logged before the
# press); "-orders-title" focus on the title of the screen that opened.
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): exactly these utterances, in this order, TalkBack's usage hint
# "Double-tap to activate" allowed once at the end. So a "selected" said in
# bad-no-current, or a "Heading" in bad-no-bypass, is a wrong reading, and
# so is a destination said as a tab in a list (limitation FL-850: written to
# fail when Flutter gives Android that).
_NAMES = ["Home", "Orders", "Account"]


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


def _bar(name, order=_NAMES, current="Home"):
    selected = ["selected."] if name == current else []
    return _whole(*selected, f"{name} Tab {order.index(name) + 1} of 3", "Button")


def _rows(slug, destination, opened, heading=True):
    title = ["Heading"] if heading else []
    return {
        f"i15-{slug}-title": _whole("Home", *title),
        **{f"i15-{slug}-{n.lower()}": destination(n) for n in ["Home", "Account", "Orders"]},
        f"i15-{slug}-orders-opened": opened,
        f"i15-{slug}-orders-title": _whole("Orders", *title),
    }


_SELECTED = _whole("Orders Tab 2 of 3", "selected")
# The row after it is the control that the capture was live.
_SILENT = (["(must be silent)"], [])

TALKBACK_EXPECT = {
    **_rows("good-navigation-bar", _bar, _SELECTED),
    # The defect: Orders was second, and once it is open its place holds
    # Home, where TalkBack's focus still is (asserted by the walk). TalkBack
    # does not say so. This row was expected to be "Home Tab 2 of 3"; the
    # first run heard nothing in three walks out of three
    # (docs/evidence/probes/i15/talkback_first_run.md).
    **_rows("bad-order-changes", _bar, _SILENT),
    # The defect: no destination says it is selected, before it is opened or
    # after. Opening one is silent.
    **_rows("bad-no-current", lambda n: _whole(n, "Button"), _SILENT),
    # The defect: neither title is a heading. (TalkBack has no landmarks.)
    **_rows("bad-no-bypass", _bar, _SELECTED, heading=False),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "In each example's app, TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to the Home page's "
    "title (`-title`) and to each destination (`-home`, `-account`, `-orders`), five seconds each; "
    "the marker `-orders-opened` logged, Orders pressed with ACTION_CLICK, and everything TalkBack "
    "said for six seconds; then focus on the title of the Orders page (`-orders-title`). Speech read "
    "from TalkBack's verbose log. Every row is judged as whole utterances, exactly those heard and in "
    "their order (\"== A / B\"), the usage hint allowed once at the end; a silent row needs its "
    "marker, nothing spoken, and the row after it right. Each walk is judged whole: a wrong reading "
    "fails for good, and only a walk shown to be incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "In each example's app: `<example>-screen` is `XCUIVoiceOverService.moveForward()` from the top of "
    "the Home screen to its end, where moving on gives the last utterance again; `-opened`: the cursor "
    "moved back to Orders, Orders pressed with `doubleTap()` at its place, and `currentSpeech()` read "
    "every 0.15 s for six seconds, every read judged; `-after`: one move forward and one back, which "
    "show where the cursor is; `-pass1`: the cursor moved back as far as it goes, and forward to the "
    "end of the Orders screen: the whole page, or the one other form recorded, and the row says which. "
    "In that form the new title is passed over, as plain UIKit can too with its bar below the page, or "
    "in `bad-no-bypass` the old title is met first and then the whole page (the spec, section 7); "
    "`-orders`: the same walk again, always the whole page. Every utterance is judged whole",
    "Spoken",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "In each example's app, DOM focus on Back, then `voiceOver.next()` from stop to stop to the last "
    "one; then Orders given DOM focus (`-focused`), `voiceOver.act()` there (`-opened`), one "
    "`voiceOver.next()` (`-after`) and one `voiceOver.previous()` (`-back`). VoiceOver's last phrase is "
    "read over AppleScript every 50 ms from before the app is opened to the end of the walk, also while the "
    "page is read. Each command waits for VoiceOver's hint on the stop before, or for a limit made from the "
    "length of what it said (`web_tests/vo/speech_end.js`). Each row is a stop, listened to for three "
    "seconds after its command, or five on `-focused` and `-opened`; every phrase in it is judged "
    "whole, those said after that too (\"[late]\"), with what the page then shows (its text, the document's "
    "title, the element with DOM focus). Nothing new is right only on `bad-no-current-opened`, and there only "
    "if the last read before the command gave nothing, or gave VoiceOver's hint and less than 1.5 s at a time "
    "went unread from then on; the row's reason gives the longest such time and what the read gave. `-back` then requires the whole "
    "phrase of the destination that is there, its state included. Where the navigation landmark is a stop of its own, Home is one move further (`-entered`); "
    "where a notification or a hint stood for Home's words, the attempt stops. A "
    "hint after a row's own words that names another role is wrong. A wrong phrase or reading fails for good; "
    "only an attempt cut short, or one that heard only a hint, with nothing wrong so far is made again. No "
    "runner retries"
)

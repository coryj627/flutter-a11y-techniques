"""Evidence tool registration for C14 Menu and menu button.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C14"
TITLE = "C14 Menu and menu button"
ANDROID_TEST = "C14MenuButtonTest"
IOS_TEST = "C14MenuButtonUITests"
WEB_VO_SPEC = "c14_menu_button_vo.spec.js"

_ALL = ("good-anchor", "good-popup", "good-cupertino", "bad-no-autofocus", "bad-popup-child")
# The examples whose menu is a PopupMenuButton's route.
_POPUPS = ("good-popup", "bad-popup-child")
# The examples whose menu is an anchor's overlay, which leaves Sort in the
# tree and which Back goes past (FL-481).
_ANCHORS = tuple(s for s in _ALL if s not in _POPUPS)

# TalkBack's words for a CupertinoMenuItem, whose dismiss action TalkBack
# offers after its usage hint, in the same utterance.
_CUPERTINO_HINT = "Double-tap to activate. Actions available, use Tap with 3 fingers to view"


def _item(slug, name):
    """An item, as TalkBack reads it: its name, and no role on any widget
    (FL-776), as measured in docs/evidence/probes/c14/android-talkback.md."""
    if slug == "good-cupertino":
        return f"== {name} / {_CUPERTINO_HINT}"
    return f"== {name}"


# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: "Name" is both an item and a word of the status line.
TALKBACK_EXPECT = {
    # Sort, closed: its name and role, with nothing that says it opens a
    # menu (FL-775); an anchor's with no state (FL-776), a
    # PopupMenuButton's collapsed; bad-popup-child's with no role, and its
    # tooltip "Show menu" (FL-401).
    **{f"c14-{slug}-closed": (["== Sort / Button"], []) for slug in _ANCHORS},
    "c14-good-popup-closed": (["== collapsed. Sort. Button"], []),
    "c14-bad-popup-child-closed": (["== collapsed. / Sort / Show menu"], []),
    # Sort activated. MenuAnchor's first item takes keyboard focus, and
    # TalkBack follows it to Name; a PopupMenuButton's menu is a route,
    # which TalkBack announces, then its first item. A CupertinoMenuAnchor
    # with focus on its first item says only a pane title of one space, and
    # TalkBack stays on Sort (FL-783); bad-no-autofocus's keyboard focus
    # stays on Sort, and TalkBack says nothing (FL-778).
    "c14-good-anchor-opened": (["== Name"], []),
    **{f"c14-{slug}-opened": (["== Popup menu / Name"], []) for slug in _POPUPS},
    "c14-good-cupertino-opened": (["== "], []),
    "c14-bad-no-autofocus-opened": (["(must be silent)"], []),
    # The items, each on its own.
    **{f"c14-{slug}-date": ([_item(slug, "Date")], []) for slug in _ALL},
    **{f"c14-{slug}-size": ([_item(slug, "Size")], []) for slug in _ALL},
    # An anchor's Sort with its menu open: no expanded state (FL-776).
    **{f"c14-{slug}-open": (["== Sort / Button"], []) for slug in _ANCHORS},
    # Size again, the place the Back gesture is made from.
    **{f"c14-{slug}-again": ([_item(slug, "Size")], []) for slug in _ANCHORS},
    # TalkBack's Back gesture. A PopupMenuButton's menu closes, TalkBack
    # says "collapsed" and the screen's title, then where its focus
    # settles. In good-popup that varied between walks (FL-777), so its row
    # is either of the two whole sequences measured ("||", tool/talkback.py):
    # focus on the app bar's Back, after a stray "Name", or back on Sort.
    # bad-popup-child's ended on Sort in every walk. The Android test
    # asserts where focus settled. An anchor's screen is left for the
    # technique's, whose title TalkBack says (FL-481).
    "c14-good-popup-back": (
        ["== Name / collapsed / PopupMenuButton with an icon / Back / Button"
         " || == collapsed / PopupMenuButton with an icon / collapsed. Sort. Button"
         " / collapsed. Sort. Button"], []),
    "c14-bad-popup-child-back": (
        ["== collapsed / PopupMenuButton with a child / collapsed. / Sort / Show menu"
         " / collapsed. / Sort / Show menu"], []),
    **{f"c14-{slug}-back": (["== Menu and menu button / Back / Button"], []) for slug in _ANCHORS},
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds after "
    "it, so that a usage hint is spoken in the row of the element it is for. TalkBack's focus is "
    "put on Sort (`closed`); the button is activated with the click action, as a double tap does "
    "(`opened`); TalkBack's focus is put on the items Date and Size (`date`, `size`), and, where "
    "the menu leaves it in the tree (an anchor's), on Sort with the menu open (`open`) and on "
    "Size again (`again`); then TalkBack's Back gesture is made, through "
    "`performGlobalAction(GLOBAL_ACTION_BACK)`, the call the gesture makes (`back`). The test "
    "also reads where TalkBack's focus is once the menu opens, and after Back whether the "
    "menu closed on the example's screen (a PopupMenuButton's) or the screen was left (an "
    "anchor's). Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Sort, which it reads (`button`), and "
    "`doubleTap()` activates it; what VoiceOver reads by itself next is `opened`, and then "
    "`moveForward()` three times (`then`)",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Sort by giving the element focus, and the button is "
    "activated with VoiceOver's own command (VO-Space); VoiceOver's last phrases are read "
    "over AppleScript for a few seconds after, with where DOM focus went. Then two moves: "
    "VoiceOver's own (VO-Right) in an anchor's menu, Tab in a PopupMenuButton's, whose arrow "
    "keys do nothing; in a PopupMenuButton's menu, Chromium's accessibility tree is read before "
    "the moves and after them, and an item's place, where VoiceOver says one, must be the one "
    "that tree gives, since how many items the menu owns depends on frame timing (FL-776); the "
    "places and the menu's aria-owns are recorded with the moves, and a tree that changed during "
    "the walk makes it wrong. Then Escape is pressed through the system keyboard, as a VoiceOver "
    "user presses it, and the phrases after it are read, with whether the menu closed. Every "
    "speech capture reads VoiceOver's last phrase every 50 ms"
)

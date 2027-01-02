"""Evidence tool registration for C15 Menubar.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C15"
TITLE = "C15 Menubar"
ANDROID_TEST = "C15MenubarTest"
IOS_TEST = "C15MenubarUITests"
WEB_VO_SPEC = "c15_menubar_vo.spec.js"

_GOOD = ("good-shortcut", "good-accelerators")
_BAD = ("bad-no-shortcut", "bad-accelerators-only")


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): exactly these utterances, in this order, with
# TalkBack's usage hint allowed once at the end. Written from the probe
# (docs/evidence/probes/c15/android-talkback.md). So a role said of File or
# of an item (FL-023: written to fail when Flutter gives Android one) is a
# wrong reading, and so is anything that says File opens a menu (FL-775).
# The bad examples' defect is of the keyboard and is not heard: their rows
# are the good examples' own.
def _bar(slug):
    return {
        f"c15-{slug}-bar": _whole("Plan menus"),
        f"c15-{slug}-file": _whole("collapsed. ", "File"),
        # Export's state, which comes with the menu, then File's own. The probe
        # had them the other way round (android-talkback.md); the examples, in
        # every walk, had them so.
        f"c15-{slug}-file-opened": _whole("collapsed", "fully expanded"),
    }


TALKBACK_EXPECT = {
    key: value
    for slug in _GOOD
    for key, value in {
        f"c15-{slug}-hint": _whole("Press F10 to open the menus."),
        **_bar(slug),
        f"c15-{slug}-new": _whole("New"),
        f"c15-{slug}-export": _whole("collapsed. ", "Export"),
        f"c15-{slug}-print": _whole("Print"),
        f"c15-{slug}-close": _whole("Close", "disabled"),
        f"c15-{slug}-view": _whole("collapsed. ", "View"),
        # File's state, whose menu closes, then View's own.
        f"c15-{slug}-view-opened": _whole("collapsed", "fully expanded"),
        f"c15-{slug}-grid": _whole("Grid", "Check box", "Double-tap to toggle"),
        f"c15-{slug}-small": _whole("checked. ", "Small", "Radio button", "Double-tap to toggle"),
        f"c15-{slug}-large": _whole("Large", "Radio button", "Double-tap to toggle"),
    }.items()
} | {key: value for slug in _BAD for key, value in _bar(slug).items()}

TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to the line that names the key (`-hint`), the bar "
    "(`-bar`), its buttons (`-file`, `-view`) and the items of each menu once it is open, five seconds each. "
    "File and View are activated with the click action, as a double tap does (`-opened`), after which the test "
    "reads that TalkBack's focus is still on the button. Speech read from TalkBack's verbose log. Every row is "
    "judged as whole utterances, exactly those heard and in their order, the usage hint allowed once at the end"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column). Not yet run.
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to File (`file`), `doubleTap()` activates it (`opened`), and "
    "then `moveForward()` goes to the items of the menu, in order (`items`)",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured. Not yet run.
VOICEOVER_WEB_METHOD = (
    "In Chromium, DOM focus on Share, then F10, and in the good examples the Down arrow twice and Escape; then "
    "DOM focus on File and VoiceOver's own command (VO-Space), which opens it. One action a row; VoiceOver's "
    "last phrase is read over AppleScript every 50 ms from before the first action to the end of the walk. "
    "Every phrase is judged whole, its hints taken out, with the control that has DOM focus and the menus "
    "that are open after the row. A hint after a stop's words must be true of a button. What is said after a row "
    "closed is its own too, marked [late], and a silent row shows what was read last before its action, marked [before]"
)

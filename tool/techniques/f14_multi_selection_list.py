"""Evidence tool registration for F14 Multi-selection list.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F14"
TITLE = "F14 Multi-selection list"
ANDROID_TEST = "F14MultiSelectionListTest"
IOS_TEST = "F14MultiSelectionListUITests"
WEB_VO_SPEC = "f14_multi_selection_list_vo.spec.js"

_LIST = "Toppings, choose any"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row but one silent one is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: "Olives" is both an item and a word of the status line.
_ALL = ("good-checkbox-list", "bad-selected-tiles", "bad-check-mark-only")

TALKBACK_EXPECT = {
    # The list: its name and its role, with no number of items (FL-311) and
    # nothing that says several can be chosen (FL-650). The first item says
    # "In list" with the list's name; the status line, before the list, and
    # Order, after it, "Out of list".
    **{f"f14-{slug}-list": ([f"== {_LIST} / List"], []) for slug in _ALL},
    **{f"f14-{slug}-status": ([f"== Chosen: Cheese, Olives / Out of list {_LIST}"], []) for slug in _ALL},
    **{f"f14-{slug}-out": ([f"== Order / Button. Out of list {_LIST}"], []) for slug in _ALL},
    # good-checkbox-list: checkboxes, "checked" before a checked one's name
    # and no state for one that is not (FL-045). TalkBack's hint for a
    # checkbox, "Double-tap to toggle", is not the usage hint said() allows,
    # so it is written out. After the click, "checked", the hint after it
    # heard in the probe (p13, the same widget) and not in the first walk.
    "f14-good-checkbox-list-cheese": (
        [f"== checked. / Cheese / Check box. In list {_LIST} / Double-tap to toggle"], []),
    "f14-good-checkbox-list-olives": (["== Olives / Check box / Double-tap to toggle"], []),
    "f14-good-checkbox-list-toggled": (["== checked || == checked / Double-tap to toggle"], []),
    "f14-good-checkbox-list-again": (
        [f"== checked. / Olives / Check box. In list {_LIST} / Double-tap to toggle"], []),
    # bad-selected-tiles: buttons, "selected", or "Not selected" from the
    # value; the defect, aria-current, is on the web. After the click,
    # the name and "selected".
    "f14-bad-selected-tiles-cheese": ([f"== selected. / Cheese / Button. In list {_LIST}"], []),
    "f14-bad-selected-tiles-olives": (["== Not selected, /  / Olives / Button"], []),
    "f14-bad-selected-tiles-toggled": (["== Olives / selected"], []),
    "f14-bad-selected-tiles-again": ([f"== selected. / Olives / Button. In list {_LIST}"], []),
    # bad-check-mark-only: buttons that say nothing of the choice, before or
    # after it. After the click nothing at all is said (talkback.SILENT);
    # the status line after it is the row's liveness control.
    "f14-bad-check-mark-only-cheese": ([f"== Cheese / Button. In list {_LIST}"], []),
    "f14-bad-check-mark-only-olives": (["== Olives / Button"], []),
    "f14-bad-check-mark-only-toggled": (["(must be silent)"], []),
    "f14-bad-check-mark-only-again": ([f"== Olives / Button. In list {_LIST}"], []),
}

TALKBACK_METHOD = (
    "For each example TalkBack's focus is put on the list (`list`), on Cheese (`cheese`) and on "
    "Olives (`olives`); with its focus left on Olives, Olives is activated with the click action, "
    "as a double tap does (`toggled`); TalkBack's focus is put on the status line (`status`), back "
    "on Olives (`again`), and on Order, after the list (`out`). Each row is given six seconds. "
    "Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, a tap at the centre of Cheese's frame moves its cursor there (`cheese`); "
    "`moveForward()` to Olives (`olives`); `doubleTap()` on Olives, and what VoiceOver says then "
    "(`toggled`); `moveBackward()` and `moveForward()`, the second read (`again`). Each is "
    "compared whole",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "DOM focus is put on the app bar's Back, then Tab, Tab, Space, Shift+Tab and Tab are passed to "
    "the page (`first`: to Cheese, into the list; `next`: to Olives; `toggled`: Olives chosen; "
    "`back`: to Cheese; `again`: to Olives, read with its new state), and VoiceOver's cursor "
    "follows DOM focus. Each row is judged by whole utterances, VoiceOver's hints taken out, and "
    "by the page read after it, one reading at a time (the status line, the items' role and "
    "state, and what has DOM focus), each compared with what the row must leave; a row is right "
    "only when its speech and every reading are. A row whose recorded speech is silence is right "
    "only once the next row is heard right. The row's verdict so far is held on every new phrase "
    "and after every reading. Every speech capture reads VoiceOver's last phrase every 50 ms"
)

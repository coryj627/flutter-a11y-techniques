"""Evidence tool registration for C19 Data table.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C19"
TITLE = "C19 Data table"
ANDROID_TEST = "C19DataTableTest"
IOS_TEST = "C19DataTableUITests"
WEB_VO_SPEC = "c19_data_table_vo.spec.js"

_PRICES = {"Apples": "$2.00", "Plums": "$10.00", "Pears": "$0.75"}
_LEFT = {"Apples": "12", "Plums": "40", "Pears": "3"}


def _text(words):
    """A text: one utterance, with no role and no usage hint, which a "=="
    row allows by itself."""
    return ([f"== {words}"], ["Double-tap"])


def _control(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


def _table(slug, title, headings, third=None, words=True):
    """Every stop of a table that is not sorted: its title, its headings (one
    utterance each) and its cells. `third(fruit)` is the row of the last cell."""
    def value(column, fruit, shown):
        return _text(f"{column}, {fruit}, {shown}" if words else shown)
    third = third or (lambda fruit: value("Left", fruit, _LEFT[fruit]))
    rows = {f"c19-{slug}-title": _text(title)}
    rows.update({f"c19-{slug}-heading-{i}": _text(h) for i, h in enumerate(headings, 1)})
    for fruit, price in _PRICES.items():
        rows[f"c19-{slug}-{fruit.lower()}-1"] = _text(fruit)
        rows[f"c19-{slug}-{fruit.lower()}-2"] = value("Price", fruit, price)
        rows[f"c19-{slug}-{fruit.lower()}-3"] = third(fruit)
    return rows


def _sort(slug, fruit, price, fruit_after, price_after):
    """The two headings as the table opens, sorted by name, and again once
    Price has been pressed."""
    return {
        f"c19-{slug}-title": _text("Fruit prices"),
        f"c19-{slug}-heading-1": _control(*fruit),
        f"c19-{slug}-heading-2": _control(*price),
        f"c19-{slug}-after-heading-1": _control(*fruit_after),
        f"c19-{slug}-after-heading-2": _control(*price_after),
    }


_STOCK = ("Fruit in stock", ["Fruit", "Price", "Left"])
_BUY = ("Fruit to buy", ["Fruit", "Price", "Buy"])

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). "-title" is TalkBack focus on the group's name, "-heading-N"
# on the heading of column N, "-<fruit>-N" on the cell of that row in column
# N, and "-after-heading-N" on it after a click action on the Price heading.
# Fruit comes first then: a node that already has TalkBack's focus, as Price
# has, says nothing when focus is put on it.
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()). So a "table", a row or a column number or "Heading" said anywhere
# is a wrong reading: written to fail when Flutter gives Android a table
# (limitation FL-024).
#
# The rows were written before the first run, from C19's probe
# (docs/evidence/probes/c19/android-talkback.md: cells, headings, buttons and
# onSort headings) and F07's transcript (checkboxes: nothing is said of one that
# is not checked).
TALKBACK_EXPECT = {
    **_table("good-data-table", *_STOCK),
    **_table("good-table", *_STOCK),
    **_sort("good-sort-buttons", ["Fruit sorted ascending", "Button"], ["Price", "Button"],
            ["Fruit", "Button"], ["Price sorted ascending", "Button"]),
    **_table("good-checkboxes", *_BUY, lambda fruit: _control(f"Buy {fruit}", "Check box", "Double-tap to toggle")),
    # The defect: the values alone.
    **_table("bad-values-alone", *_STOCK, words=False),
    # The defect is the web's: here it is read as good-table is, since
    # Android gets no headings from either (FL-024).
    **_table("bad-no-headings", *_STOCK),
    # The defect: the sort is not said, before or after.
    **_sort("bad-sort-arrow-only", ["Fruit", "Button"], ["Price", "Button"], ["Fruit", "Button"], ["Price", "Button"]),
    # The defect: no "Button". The usage hint is all that says it can be
    # pressed.
    **_sort("bad-sort-not-a-button", ["Fruit sorted ascending"], ["Price"], ["Fruit"], ["Price sorted ascending"]),
    # The defect: no name.
    **_table("bad-checkboxes-no-name", *_BUY, lambda fruit: _control("Check box", "Double-tap to toggle")),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS, in the order of the tree, to the group's name "
    "(`-title`), each heading (`-heading-N`) and each cell (`-<fruit>-N`, the column's number last); in the "
    "tables that sort, to the name and the two headings, and then to both again after a click action on the "
    "Price heading (`-after-heading-N`). Five seconds each. Speech read from TalkBack's verbose log. Every row "
    "is judged as whole utterances, exactly those heard and in their order (\"== A / B\"), the usage hint "
    "allowed once at the end, but not on a text. Each walk is judged whole: a wrong reading fails for good, and "
    "only a walk shown to be incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "The cursor moved back to Back, the first element, then `XCUIVoiceOverService.moveForward()` to the end of "
    "the screen, where moving on gives the last utterance again. Every utterance is judged whole, in order, from "
    "the screen's title on",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "DOM focus on Back, then `voiceOver.next({ capture: false })` from stop to stop, one move a row, from the "
    "screen's title over every heading and cell to the end of the named group round the table (`-rNcN` is the "
    "cell in that row and column, the headings being row 1). VoiceOver's last phrase is read over AppleScript "
    "every 50 ms from the start to the end of the walk, whatever else the walk is doing. Each command waits for "
    "VoiceOver's hint on the stop before, or for a limit. A row closes three seconds after its move; what is said "
    "after that is still the row's (\"[late]\"). Every phrase is judged whole, and with it the order of the "
    "table's rows in the page once the row has closed. A wrong phrase or reading fails for good; only an attempt "
    "cut short, or one that heard only a hint, or nothing new after a hint that its own stop gives too, with "
    "nothing wrong so far is made again"
)

"""C07's TalkBack rows (tool/techniques/c07_tabs.py) through
tool/talkback.py's judge: a click that opened nothing is not right, also in
bad-no-selected-state, where the change says nothing whether the tab opened
or not. The row after the change, "<slug>-showing", is the screen's own
line, which names the open section."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import talkback as tb  # noqa: E402

ALL = ("good-material", "good-scrollable-icons", "bad-no-selected-state", "bad-panel-merged",
       "bad-cupertino-tab-bar")
SECOND = {"good-scrollable-icons": "Messages"}


def rows():
    return [k for k in tb.EXPECT if k.startswith("c07-")]


def a_right_walk():
    """The speech each row allows, first form, in the order of the walk."""
    order = ("group", "overview", "activity", "messages", "files", "panel", "heading", "first",
             "refocus", "change", "showing", "after")
    spoken = {}
    for slug in ALL:
        for part in order:
            ident = f"c07-{slug}-{part}"
            if ident in tb.EXPECT:
                want = tb.EXPECT[ident][0][0]
                spoken[ident] = [] if want == tb.SILENT else [p.strip() for p in want[2:].split("/")]
    return spoken


def judge(spoken):
    return tb.judge_walk(spoken, rows(), {}, set(spoken))


class TheTabThatWasClickedOpened(unittest.TestCase):
    def test_a_right_walk_is_right_and_holds_every_row(self):
        spoken = a_right_walk()
        self.assertEqual(sorted(spoken), sorted(rows()))
        self.assertEqual(judge(spoken), ("right", []))

    def test_every_example_reads_the_line_after_the_change(self):
        for slug in ALL:
            self.assertEqual(tb.EXPECT[f"c07-{slug}-showing"],
                             ([f"== Showing: {SECOND.get(slug, 'Activity')}"], []), slug)

    def test_a_click_that_left_overview_open_is_wrong(self):
        for slug in ALL:
            with self.subTest(slug):
                spoken = {**a_right_walk(), f"c07-{slug}-showing": ["Showing: Overview"]}
                verdict, reasons = judge(spoken)
                self.assertEqual(verdict, "wrong", reasons)
                self.assertTrue(any(f"c07-{slug}-showing" in r for r in reasons), reasons)

    def test_a_walk_without_the_line_is_not_right(self):
        for slug in ALL:
            with self.subTest(slug):
                spoken = a_right_walk()
                del spoken[f"c07-{slug}-showing"]
                self.assertNotEqual(judge(spoken)[0], "right")

    def test_the_silent_change_needs_the_line_as_its_control(self):
        spoken = {**a_right_walk(), "c07-bad-no-selected-state-showing": []}
        self.assertEqual(judge(spoken)[0], "incomplete")


if __name__ == "__main__":
    unittest.main()

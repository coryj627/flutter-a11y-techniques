"""C27's TalkBack rows through tool/talkback.py's judge: a point is one
utterance, its text, and TalkBack's usage hint after it is wrong."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import talkback  # noqa: E402
from techniques.c27_charts import TALKBACK_EXPECT as EXPECT  # noqa: E402

HINT = "Double-tap to activate"
POINTS = [i for i in EXPECT if i[:-1].endswith("q")]


def spoken(**extra):
    """Every row as it should be spoken, with `extra` said after a row."""
    walk = {i: [p.strip() for p in must[0][2:].split(" / ")] for i, (must, _) in EXPECT.items()}
    for ident, text in extra.items():
        walk[ident] = [*walk[ident], text]
    return walk


class APointIsOneUtterance(unittest.TestCase):
    def verdict(self, walk):
        return talkback.judge_walk(walk, EXPECT)[0]

    def test_the_walk_as_expected_is_right(self):
        self.assertEqual(self.verdict(spoken()), "right")
        # On a control the hint is TalkBack's own.
        self.assertEqual(self.verdict(spoken(**{"c27-good-data-points-switch": HINT})), "right")

    def test_a_hint_or_a_role_after_a_point_is_wrong(self):
        self.assertEqual(len(POINTS), 28)
        for ident in POINTS:
            for text in (HINT, "Button"):
                with self.subTest(point=ident, said=text):
                    self.assertEqual(self.verdict(spoken(**{ident: text})), "wrong")


if __name__ == "__main__":
    unittest.main()

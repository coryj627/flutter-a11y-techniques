"""V04's TalkBack rows (tool/techniques/v04_inverted_colours.py) through
tool/talkback.py's judge. Nothing of V04 can be acted on, so TalkBack's usage
hint after any row, which the "==" form lets through, makes the walk wrong:
the picture or the line about the setting had become a control."""
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import talkback as tb  # noqa: E402
import test_talkback as shared  # noqa: E402

TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V04", "talkback-android.md")
HINT = "Double-tap to activate"
ROWS = [ident for ident in tb.EXPECT if ident.startswith("v04-")]


def recorded():
    """What the committed transcript has of each row, as it was spoken."""
    with open(TRANSCRIPT) as f:
        return {m[1]: m[2].split(" / ") for m in re.finditer(r"^\| `(v04-[a-z-]+)` \| (.*?) \|$", f.read(), re.M)}


class V04Rows(unittest.TestCase):
    walker = shared.StrictWalks.walker
    OK = shared.StrictWalks.OK

    def verdicts(self, *speeches):
        """The verdict on each walk made, where these are what the walks would hear."""
        return [t.verdict for t in tb.walk_strictly("v04-", self.walker([shared.log_for(s) for s in speeches]))]

    def test_every_row_is_a_whole_static_one_and_what_was_recorded_is_right(self):
        self.assertIn("V04", tb.STRICT)
        self.assertEqual(len(ROWS), 10)
        for ident in ROWS:
            must, must_not = tb.EXPECT[ident]
            self.assertTrue(len(must) == 1 and must[0].startswith("== "), ident)
            self.assertEqual(must_not, [HINT], ident)
        self.assertEqual(sorted(recorded()), sorted(ROWS))
        self.assertEqual(self.verdicts(recorded()), ["right"])

    def test_the_usage_hint_on_any_row_is_wrong_and_no_right_walk_after_it_mends_it(self):
        right = recorded()
        for ident in ROWS:
            for added in ([HINT], ["Button", HINT], ["Button"]):
                with self.subTest(ident=ident, added=added):
                    self.assertEqual(self.verdicts({**right, ident: right[ident] + added}, right), ["wrong"])
                    self.assertEqual(self.walks, 1)

    def test_the_hint_is_wrong_after_a_walk_that_was_cut_short_too(self):
        right = recorded()
        first, *rest = ROWS
        self.assertEqual(self.verdicts({i: right[i] for i in rest}, {**right, first: right[first] + [HINT]}, right),
                         ["incomplete", "wrong"])

    def test_the_rows_are_not_each_others(self):
        right = recorded()
        photo, icon, setting = (right[f"v04-{r}"] for r in ("good-photo-picture", "good-one-colour-picture", "good-photo-setting"))
        for ident in ROWS:
            for other in (photo, icon, setting):
                if other != right[ident]:
                    self.assertEqual(self.verdicts({**right, ident: other}, right), ["wrong"], ident)


if __name__ == "__main__":
    unittest.main()

"""I05's web VoiceOver walk, run with node under a stand-in clock, with every
attempt kept and read by tool/voiceover_web.py.

The real walk (`walk` in web_tests/vo/i05_vo_walks.js) runs with VoiceOver
and the page as calls that take time, may be slow and may fail. The two
runners are I13's (tool/test_voiceover_web_i13.py), whose walk this one is
made from, and say what a scenario is. What was once observed to be wrong
must fail the run, whatever fails or is said after it; a walk with nothing
wrong that is stopped is incomplete, and the retry rescues it. No phrase
here was heard from VoiceOver in I05: its first recording is still to be
made."""
import json
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_voiceover_web_i13 import DROPS, NOTIFICATION, RUNNER, SPEECH_END, node, verdicts  # noqa: E402

WALKS = os.path.join(VO, "i05_vo_walks.js")
STRAY = "Back button"
_BUTTON_HINT = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."
_TEXT_HINT = "You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow."
_DETAILS = "Not walked, not saved"
_TRAILS = ["Lake loop", "Mill path", "Fern walk"]
_NOTHING = "Nothing changed yet"
_PRESSED = ["Mark Lake loop as walked button", _BUTTON_HINT]

# A right reading of every row of every example. In a walk one phrase is
# said after each move.
RIGHT = {
    **{slug: {"button": _PRESSED, "step": ["Lake loop is now walked"]}
       for slug in ("good-material", "good-cupertino", "bad-unnamed-stop")},
    "bad-swipe-only": {"walk": ["heading level 1 Dismissible as it comes", "heading level 2 Example", *_TRAILS, _NOTHING]},
    "bad-actions-only": {"walk": [
        "heading level 1 Named actions with no visible control", "heading level 2 Example",
        *[f"{t} {_DETAILS}" for t in _TRAILS], _NOTHING]},
}
WALKED = ("bad-swipe-only", "bad-actions-only")
ROWS = [(slug, key) for slug, rows in RIGHT.items() for key in rows]
with open(WALKS) as _walks:
    _source = _walks.read()
TIME_LIMIT = int(re.search(r"^export const TIME_LIMIT = (\d+) \* 60 \* 1000;$", _source, re.M)[1]) * 60_000
MOST_MOVES = int(re.search(r"^const MOVES = \{ most: (\d+),", _source, re.M)[1])


def _filled(script):
    return (script.replace("__WALKS__", json.dumps(WALKS)).replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__SPEECH_END__", json.dumps(SPEECH_END)).replace("__TEXT_HINT__", json.dumps(_TEXT_HINT))
            .replace("__STAND_IN__", STAND_IN))


def walk(slug, **scenario):
    return node(_filled(RUNNER).replace("__SCENARIO__", json.dumps({"slug": slug, "right": RIGHT[slug], **scenario})))


def drops(slug, *scenarios, right=None):
    return node(_filled(DROPS).replace("__SCENARIOS__", json.dumps([{"slug": slug, "right": right or RIGHT[slug], **s} for s in scenarios])))


def longest():
    """Every phrase that the two walked pages can say, from HEADS, which the web spec holds to the pages."""
    heads = node(f"import {{ HEADS }} from {json.dumps(WALKS)}; console.log(JSON.stringify(HEADS));")
    return {slug: [f"heading level 1 {h['title']}", f"Bad example for Custom accessibility actions. {h['variant']}.", f"Defect: {h['defect']}",
                   "heading level 2 Example", h["instruction"], *h["trails"], _NOTHING] for slug, h in heads.items()}


@unittest.skipUnless(NODE, "needs node")
class I05Waits(unittest.TestCase):
    """The wait before each command but the click (web_tests/vo/speech_end.js)."""

    def test_every_command_is_sent_after_its_wait_and_no_words_are_lost(self):
        for slug, rows in RIGHT.items():
            with self.subTest(slug=slug):
                got, without = drops(slug, {}, {"skip": "all"})
                names = (["focus back"] + ["next"] * len(rows["walk"])) if "walk" in rows else ["focus button", "activate"]
                self.assertEqual([s["id"] for s in got["sent"]], ["click", *names])
                self.assertEqual([s["waited"] > 0 for s in got["sent"]], [False] + [True] * len(names))
                self.assertEqual({s["noted"] for s in got["sent"]}, {True})
                self.assertEqual(got["early"], [])
                self.assertEqual(set(got["verdicts"].values()), {"right"}, got["lines"])
                self.assertNotEqual(without["early"], [])
                self.assertNotEqual(set(without["verdicts"].values()), {"right"}, without["lines"])

    def test_a_walk_ends_in_time_with_every_phrase_and_no_hint(self):
        for slug, texts in longest().items():
            with self.subTest(slug=slug):
                [got] = drops(slug, {"hints": False}, right={"walk": texts})
                self.assertEqual(got["verdicts"], {"walk": "right"}, got["lines"])
                self.assertLess(got["end"], TIME_LIMIT - 60_000)

    def test_a_walk_ends_after_three_moves_in_a_row_with_nothing_heard(self):
        for slug, texts in longest().items():
            for at in range(-1, len(texts) - 1):
                with self.subTest(slug=slug, after=at):
                    two, three = drops(slug, {"silent": {at: 2}}, {"silent": {at: 99}}, right={"walk": texts})
                    self.assertEqual(two["verdicts"], {"walk": "right"}, two["lines"])
                    self.assertEqual(three["verdicts"], {"walk": "incomplete"}, three["lines"])
                    self.assertEqual([s["id"] for s in three["sent"]].count("next"), at + 1 + 3)

    def test_the_time_limit_covers_the_longest_walk(self):
        # As I13's: every text with no hint, and the silent moves that cost
        # most; the rows' own listening, what the walk listens on, the click
        # and Back, and a minute for VoiceOver's start.
        for slug, walked in longest().items():
            self.assertLess(len(walked), MOST_MOVES)
            by_length = sorted(walked[:-1], key=len, reverse=True)
            spread = [text for text in by_length for _ in range(2)][:MOST_MOVES - len(walked)]
            for silent in (3 * by_length[:1], spread):
                texts = ["heading level 2 Example", "Back button", *walked, *silent]
                [waits] = node(f"import * as s from {json.dumps(SPEECH_END)};\nconsole.log(JSON.stringify([s.longestWait({json.dumps(texts)})]));")
                with self.subTest(slug=slug, silent=len(silent)):
                    self.assertLess(waits + 1200 * (len(texts) - 1) + 10_000 + 25_000 + 60_000, TIME_LIMIT)


@unittest.skipUnless(NODE, "needs node")
class I05Walk(unittest.TestCase):
    def fails(self, slug, lines, good):
        text, status = generate("I05", lines + good, returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return text

    def is_rescued(self, slug, lines, good):
        text, status = generate("I05", lines + good, returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def test_the_table_has_every_row(self):
        got = node(f"import {{ ROWS }} from {json.dumps(WALKS)};"
                   "process.stdout.write(JSON.stringify(Object.entries(ROWS).flatMap(([s, r]) => Object.keys(r).map((k) => [s, k]))));")
        self.assertEqual(sorted(map(tuple, got)), sorted(ROWS))

    def test_right_however_late_the_speech_and_the_hints(self):
        for slug, rows in RIGHT.items():
            for after, gap in ((0, 60), (150, 900), (700, 200), (1100, 1100)):
                with self.subTest(slug=slug, after=after, gap=gap):
                    got = walk(slug, after=after, gap=gap)
                    self.assertIsNone(got["error"], got["whole"])
                    self.assertEqual(verdicts(got["whole"]), {key: "right" for key in rows})
                    self.assertEqual(got["calls"].count("next"), len(rows.get("walk", [])))

    def test_each_await_fails_in_a_walk_with_nothing_wrong(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                got = walk(slug, mode="sweep")
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.is_rescued(slug, got["stopped"], got["good"])

    def test_each_await_fails_after_a_wrong_phrase(self):
        for slug, key in ROWS:
            with self.subTest(row=f"{slug}-{key}"):
                got = walk(slug, mode="sweep", says={key: [STRAY, *RIGHT[slug][key]]}, phrase=STRAY)
                self.assertEqual(verdicts(got["whole"])[key], "wrong")
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["seenIn"], 10)
                self.assertIn(f"### `{slug}-{key}` (chromium)", retried(self.fails(slug, got["stopped"], got["good"])))

    def test_each_await_fails_after_the_page_was_seen_to_be_wrong(self):
        for state in ({"focus": "outside"}, {"status": "Lake loop is now saved"}, {"row": f"Lake loop {_DETAILS}"}):
            with self.subTest(state=state):
                got = walk("good-material", mode="sweep", state=state)
                self.assertEqual(verdicts(got["whole"]), {"button": "right", "step": "wrong"})
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.fails("good-material", got["stopped"], got["good"])

    def test_a_wrong_phrase_at_every_moment(self):
        for slug in ("good-material", *WALKED):
            with self.subTest(slug=slug):
                got = walk(slug, mode="moments", phrase="ZEBRA button", every=230, gap=1500)
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertEqual(sorted(got["rows"]), sorted(RIGHT[slug]))

    def test_a_trail_passed_over_is_wrong_and_a_control_read_in_a_walk_too(self):
        for slug in WALKED:
            right = RIGHT[slug]["walk"]
            for said in ([p for p in right if not p.startswith("Mill path")], [*right[:4], "Remove Mill path button", *right[4:]]):
                with self.subTest(slug=slug, said=said):
                    got = walk(slug, says={"walk": said})
                    self.assertEqual(verdicts(got["whole"])["walk"], "wrong", got["whole"])
                    self.fails(slug, got["whole"], got["good"])

    def test_a_silent_row_is_wrong_whatever_is_heard_later(self):
        for late in (None, NOTIFICATION, _PRESSED[0]):
            with self.subTest(late=late):
                got = walk("good-material", says={"button": []}, late={} if late is None else {"button": late})
                self.assertEqual(verdicts(got["whole"])["button"], "wrong", got["whole"])
                self.assertNotIn("ZEBRA", "\n".join(got["whole"]))
                self.fails("good-material", got["whole"], got["good"])

    def test_a_row_with_only_a_hint_is_incomplete(self):
        got = walk("good-material", says={"button": [_BUTTON_HINT]})
        self.assertEqual(verdicts(got["whole"])["button"], "incomplete", got["whole"])
        self.is_rescued("good-material", got["whole"], got["good"])

    def test_a_command_that_fails_with_nothing_heard_is_no_silence(self):
        for slug, key in ROWS:
            with self.subTest(row=f"{slug}-{key}"):
                got = walk(slug, says={key: []}, failsAfter=key)
                self.assertEqual(verdicts(got["whole"])[key], "incomplete")
                self.assertIn("[aborted]", got["whole"][-1])
                self.is_rescued(slug, got["whole"], got["good"])


if __name__ == "__main__":
    unittest.main()

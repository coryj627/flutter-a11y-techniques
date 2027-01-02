"""S18's web VoiceOver walk through tool/voiceover_web.py, and its judge.

S18's walk is C27's with other words (web_tests/vo/s18_vo_walks.js), so this
runs it with C27's own stand-ins: a second copy of test_voiceover_web_c27.py,
loaded as a module and pointed at S18's file. What is tested here is that
S18's copy still does what C27's promises: wrong words, silence, a stop too
few and a wrong page are final, whichever call then fails, and a right walk
passes. No VoiceOver, no browser; no process is started for the tool."""
import importlib.util
import os
import pathlib
import re
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

spec = importlib.util.spec_from_file_location("c27_stand_ins", os.path.join(HERE, "test_voiceover_web_c27.py"))
c27 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(c27)
c27.WALKS = os.path.join(c27.VO, "s18_vo_walks.js")

from test_voiceover_web_attempt_records import NODE, generate, result  # noqa: E402

HELP = {"title": c27.TITLE_HELP, "example": c27.HEADING_HELP}


def run_result(lines, walk):
    text, status = generate("S18", lines, returncode=0, failed=[walk])
    return result(text).split(" ")[1].rstrip(".,:"), status


@unittest.skipUnless(NODE, "needs node")
class S18Walk(unittest.TestCase):
    def records(self, scenarios):
        return list(zip(scenarios, c27.once(scenarios)))

    def test_the_expected_words_are_the_pages(self):
        """Every phrase is in the registration, or in the example's code."""
        folder = pathlib.Path(HERE, "..", "lib", "techniques", "s18_pronunciation")
        code = "".join(f.read_text(encoding="utf-8") for f in sorted(folder.glob("*.dart")))
        # Dart's split string literals and escapes, undone.
        flat = re.sub(r"'\s*\n\s*'", "", code).replace("\\'", "'")
        for walk, rows in c27.expected().items():
            self.assertIn(f"slug: '{walk}'", flat)
            self.assertIn(f"title: '{rows['title'].removeprefix('heading level 1 ')}'", flat)
            if walk.startswith("bad"):
                self.assertIn(f"'{rows['defect'].removeprefix('Defect: ')}'", flat)
            self.assertEqual("defect" in rows, walk.startswith("bad"))
        self.assertEqual(flat.count("slug: '"), len(c27.expected()))

    def test_a_right_walk_passes_with_and_without_help(self):
        cases = []
        for walk, rows in c27.expected().items():
            cases.append({"walk": walk})
            cases.append({"walk": walk, "phrases": {r: [own, HELP.get(r, c27.TEXT_HELP)] for r, own in rows.items()}})
        for case, lines in self.records(cases):
            with self.subTest(case=case):
                verdicts = {c27.verdict_of(lines, case["walk"], r) for r in c27.expected()[case["walk"]]}
                self.assertEqual(verdicts, {"right"})
                self.assertEqual(run_result(lines, case["walk"]), ("PASS", 0))

    def test_anything_else_at_any_row_fails_for_good(self):
        cases = []
        for walk, rows in c27.expected().items():
            for r, own in rows.items():
                others = [["Wrong words"], [own, "Wrong words"], ["Wrong words", own], [own, c27.BUTTON_HELP], []]
                cases += [{"walk": walk, "phrases": {r: p}, "row": r} for p in others]
                cases.append({"walk": walk, "late": {r: "Wrong words"}, "row": r})
                cases.append({"walk": walk, "seen": {r: "Flutter A11Y Techniques"}, "row": r})
        for case, lines in self.records(cases):
            with self.subTest(case=case):
                self.assertEqual(c27.verdict_of(lines, case["walk"], case["row"]), "wrong")
                self.assertEqual(run_result(lines, case["walk"]), ("FAIL", 1))

    def test_each_bad_examples_text_is_wrong_in_the_good_one_it_is_set_against(self):
        text = {walk: rows["text"] for walk, rows in c27.expected().items()}
        cases = [("good-pronunciation", "bad-ambiguous"), ("bad-ambiguous", "good-pronunciation")]
        for case, lines in self.records([{"walk": a, "phrases": {"text": [text[b]]}} for a, b in cases]):
            with self.subTest(case=case):
                self.assertEqual(c27.verdict_of(lines, case["walk"], "text"), "wrong")
        [lines] = c27.once([{"walk": "bad-respelled", "phrases": {"text": ["The file is in JSON format."]}}])
        self.assertEqual(c27.verdict_of(lines, "bad-respelled", "text"), "wrong", "the defect gone")
        # What words cannot tell: the mark (FL-020).
        self.assertEqual(text["good-spelled-code"], text["bad-unmarked"])

    def test_each_call_failing_in_turn_after_a_wrong_phrase(self):
        for walk, rows in c27.expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    got = c27.sweep({"walk": walk, "phrases": {r: ["Wrong words"]},
                                     "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}})
                    self.assertGreater(got["seen"], 0)
                    self.assertEqual(got["firstWrong"], got["seen"], "held at once")
                    self.assertEqual((got["missing"], got["early"]), ([], []))
                    self.assertEqual(run_result(got["lines"], walk), ("FAIL", 1))


if __name__ == "__main__":
    unittest.main()

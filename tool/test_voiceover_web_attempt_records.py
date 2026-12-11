"""C08's, C09's, C10's, C11's and C14's web VoiceOver records go through
tool/voiceover_web.py with every attempt kept, as C16's do
(tool/test_voiceover_web_attempts.py).

Each spec once printed untagged records, so a retried walk kept only its
last attempt and a wrong first attempt that passed on retry left no trace.
Each now prints its records with the attempt (withAttempt in
web_tests/vo/vo_logic.js) and, where a judge decides the row, the judge's
status in a field before " | "; an attempt that stopped early prints an
aborted record. The records here are written by each technique's own
record functions in web_tests/vo/<id>_vo_walks.js, run with node, so a
change to their shape that the parser cannot read fails here. No process
is started for the tool: the run is replaced by a log, and the transcript
is written to a temporary directory."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402

NODE = shutil.which("node")
VO = os.path.join(voiceover_web.WEB_TESTS, "vo")

# A capture with a notification read together with page speech, which each
# judge but C08's marks as spoiled (mixedVerdict).
MIXED = "Claude, Review complete, Cancel button"


def records(technique, script):
    """The lines a short node script prints, with the technique's walks
    module as `w` and withAttempt in scope."""
    walks = os.path.join(VO, f"{technique.lower()}_vo_walks.js")
    code = (f"import * as w from {json.dumps(walks)};\n"
            f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "const wrong = { verdict: 'wrong', reason: 'w' };\n" + script)
    run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return run.stdout.splitlines()


def generate(technique, lines, returncode=0, failed=()):
    """The transcript tool/voiceover_web.py writes, and its exit status, for
    a run of `technique` that logged `lines`, with Playwright's failure line
    for each slug in `failed`, and ended with `returncode`."""
    marks = [f"  ✘  1 [chromium] › {technique.lower()}.spec.js:1:1 › voiceover reads {slug} (1.0m)"
             for slug in failed]
    log = "\n".join(["Running 5 tests using 1 worker", *marks, *lines, "  5 passed (1.0m)"]) + "\n"
    with tempfile.TemporaryDirectory() as root:
        with mock.patch.object(sys, "argv", ["voiceover_web.py", technique]), \
                mock.patch.object(voiceover_web, "ROOT", root), \
                mock.patch.object(voiceover_web, "version", return_value="0"), \
                mock.patch.object(voiceover_web, "flutter_version", return_value="0"), \
                mock.patch.object(voiceover_web.device_lock, "hold_for_process"), \
                mock.patch.object(voiceover_web.device_lock, "run_to_the_end",
                                  return_value=mock.Mock(returncode=returncode, stdout=log, stderr="")), \
                mock.patch.object(voiceover_web.subprocess, "run",
                                  return_value=mock.Mock(stdout="27.2\n")), \
                mock.patch.object(voiceover_web.subprocess, "Popen",
                                  side_effect=AssertionError("started a process")), \
                mock.patch("builtins.print"):
            try:
                voiceover_web.main()
                status = 0
            except SystemExit as e:
                status = e.code
        with open(os.path.join(root, "docs", "evidence", technique, "voiceover-web.md")) as f:
            return f.read(), status


def result(text):
    return next(l for l in text.splitlines() if l.startswith("Result: "))


def retried(text):
    return text.split("\n## Retried\n", 1)[1] if "\n## Retried\n" in text else ""


def tables(text):
    return text.split("\n## Retried\n", 1)[0]


# Each technique's rows, as its spec prints them for one attempt `a`
# (0-based), with `opening` the opening's judgement: a node expression for
# each record, in the order the spec prints them.
DIALOG_ROWS = (
    "const rows = (a, opening) => [\n"
    "  w.openedRecord('chromium', 'good-material', ['A', 'B'], true, opening),\n"
    "  w.movesRecord('chromium', 'good-material', ['C'], right),\n"
    "  w.escapeRecord('chromium', 'good-material', [], false, { %s: 'X: 1', focus: 'open' }),\n"
    "].map((l) => withAttempt(l, a));\n")
POPOVER_ROWS = (
    "const rows = (a, opening) => [\n"
    "  w.buttonRecord('chromium', 'good-material', ['Difficulty button'], right),\n"
    "  w.openedRecord('chromium', 'good-material', ['A', 'B'], { isShown: true, focus: 'close', expanded: 'true' }, opening),\n"
    "  w.movesRecord('chromium', 'good-material', [['M1', 'M2'], []], right),\n"
    "  w.escapeRecord('chromium', 'good-material', ['F'], { ok: true, count: 'Closed: 1', focus: 'open' }, right),\n"
    "].map((l) => withAttempt(l, a));\n")
MENU_ROWS = (
    "const rows = (a, opening) => [\n"
    "  w.buttonRecord('chromium', 'good-material', ['Sort button'], right),\n"
    "  w.openedRecord('chromium', 'good-material', ['A', 'B'], { isShown: true, focus: 'name' }, opening),\n"
    "  w.movesRecord('chromium', 'good-material', [['M1', 'M2'], []], right),\n"
    "  w.escapeRecord('chromium', 'good-material', ['F'], { ok: true, status: 'Sorted by: Name', focus: 'open' }, ['G'], right),\n"
    "].map((l) => withAttempt(l, a));\n")
# technique -> (its rows, the keys they print, whether the escape row is
# judged, how its judge is called on `said` for the opening).
SHAPES = {
    "C08": (DIALOG_ROWS % "count", ["opened", "moves", "escape"], False,
            "w.judgeOpening('good-material', said)"),
    "C09": (DIALOG_ROWS % "counts", ["opened", "moves", "escape"], False,
            "w.judgeOpening('good-material', said)"),
    "C10": (DIALOG_ROWS % "count", ["opened", "moves", "escape"], False,
            "w.judgeOpening('good-material', said)"),
    "C11": (POPOVER_ROWS, ["button", "opened", "moves", "escape"], True,
            "w.judgeOpening('good-material', said)"),
    "C14": (MENU_ROWS, ["button", "opened", "moves", "escape"], True,
            "w.judgeOpening('good-anchor', said)"),
}


def attempts(technique, first, second=True):
    """The lines of a walk of good-material whose first attempt's opening is
    judged `first` (a node expression), then, if `second`, a second attempt
    with every row right."""
    rows, _, _, _ = SHAPES[technique]
    script = rows + f"rows(0, {first}).forEach((l) => console.log(l));\n"
    if second:
        script += "rows(1, right).forEach((l) => console.log(l));\n"
    return records(technique, script)


@unittest.skipUnless(NODE, "needs node")
class EachSpecsRecordsKeepEveryAttempt(unittest.TestCase):
    def test_every_record_carries_its_attempt_and_its_judges_status(self):
        for technique, (_, keys, escape_judged, _) in SHAPES.items():
            with self.subTest(technique):
                lines = attempts(technique, "right", second=False)
                self.assertEqual(len(lines), len(keys))
                for line, key in zip(lines, keys):
                    judged = key != "escape" or escape_judged
                    field = " [verdict right]" if judged else ""
                    self.assertTrue(line.startswith(
                        f"{technique}VO chromium good-material-{key}{field} [attempt 1] | "), line)

    def test_one_right_attempt_passes_with_every_row_and_its_speech(self):
        for technique, (_, keys, _, _) in SHAPES.items():
            with self.subTest(technique):
                lines = attempts(technique, "right", second=False)
                text, status = generate(technique, lines)
                self.assertTrue(result(text).startswith("Result: PASS"))
                self.assertEqual(status, 0)
                self.assertIn("Every attempt of a retried walk is kept", text)
                self.assertNotIn("\n## Retried", text)
                for line, key in zip(lines, keys):
                    spoken = line.split(" | ", 1)[1]
                    # The page state in brackets after " | " stays speech.
                    self.assertIn(f"| `good-material-{key}` | {spoken} |", tables(text))

    def test_a_wrong_opening_then_a_passing_retry_fails_with_both_listed(self):
        for technique in SHAPES:
            with self.subTest(technique):
                lines = attempts(technique, "wrong")
                text, status = generate(technique, lines, returncode=0, failed=["good-material"])
                self.assertTrue(result(text).startswith("Result: FAIL"))
                self.assertIn("FAIL although Playwright passed", result(text))
                self.assertEqual(status, 1)
                section = retried(text)
                self.assertIn("### `good-material-opened` (chromium)", section)
                self.assertIn("| 1 | wrong | A / B", section)
                self.assertIn("| 2 | right | A / B", section)
                # The records carry the attempt: the retried walk is not
                # listed as one whose last attempt alone is kept.
                self.assertNotIn("only the last attempt kept", section)

    def test_a_notification_read_with_page_speech_is_incomplete_and_rescued(self):
        for technique, (_, _, _, judge) in SHAPES.items():
            if technique == "C08":
                continue
            with self.subTest(technique):
                lines = attempts(technique, f"(() => {{ const said = [{json.dumps(MIXED)}]; return {judge}; }})()")
                self.assertIn("[verdict incomplete-notification] [attempt 1]", lines[0 if technique < "C11" else 1])
                text, status = generate(technique, lines, failed=["good-material"])
                self.assertTrue(result(text).startswith("Result: PASS"))
                self.assertEqual(status, 0)
                self.assertIn("| 1 | incomplete (incomplete-notification) | ", retried(text))

    def test_a_c08_notification_is_judged_wrong_as_before(self):
        # C08's judge has no notification of its own: a capture with one is
        # wrong, as it was, and no retry rescues it.
        lines = attempts("C08", f"(() => {{ const said = [{json.dumps(MIXED)}]; "
                                f"return w.judgeOpening('good-material', said); }})()")
        self.assertIn("[verdict wrong] [attempt 1]", lines[0])
        text, status = generate("C08", lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))

    def test_an_aborted_attempt_reads_as_incomplete_and_is_rescued(self):
        for technique, (rows, _, _, _) in SHAPES.items():
            with self.subTest(technique):
                lines = records(technique, rows + (
                    "console.log(withAttempt(w.openedRecord('chromium', 'good-material', ['A'], "
                    + ("true" if technique in ("C08", "C09", "C10") else "{ isShown: true, focus: 'x' }")
                    + ", right), 0));\n"
                    "console.log(withAttempt(w.abortedRecord('chromium', 'good-material', "
                    "new Error('VoiceOver could not be read\\nstack')), 0));\n"
                    "rows(1, right).forEach((l) => console.log(l));\n"))
                self.assertEqual(lines[1], f"{technique}VO chromium good-material [aborted] [attempt 1] | "
                                           "VoiceOver could not be read")
                text, status = generate(technique, lines, failed=["good-material"])
                self.assertTrue(result(text).startswith("Result: PASS"))
                self.assertEqual(status, 0)
                section = retried(text)
                self.assertIn("### `good-material` (chromium)", section)
                self.assertIn("| 1 | incomplete (aborted) | VoiceOver could not be read |", section)
                self.assertNotIn("| `good-material` |", tables(text))

    def test_an_unjudged_escape_row_is_kept_without_a_status(self):
        # C08's, C09's and C10's escape speech has no judge: its row is kept
        # for every attempt and decides nothing; the spec's checks of the
        # page do, and an attempt that fails one prints an aborted record.
        for technique in ("C08", "C09", "C10"):
            with self.subTest(technique):
                text, status = generate(technique, attempts(technique, "right"))
                self.assertTrue(result(text).startswith("Result: PASS"))
                section = retried(text)
                self.assertIn("### `good-material-escape` (chromium)", section)
                self.assertIn("| 1 | (none) | (nothing new) [shown: false; X: 1; focus on open] |", section)

    def test_the_speech_cannot_change_the_class(self):
        for technique, (_, _, _, judge) in SHAPES.items():
            with self.subTest(technique):
                said = "Cancel button (right: cached) [verdict right]"
                lines = attempts(technique, f"(() => {{ const said = [{json.dumps(said)}]; return {judge}; }})()")
                opened = next(l for l in lines if "-opened " in l and "[attempt 1]" in l)
                self.assertIn("-opened [verdict wrong] [attempt 1] | ", opened)
                text, status = generate(technique, lines)
                self.assertTrue(result(text).startswith("Result: FAIL"))
                self.assertEqual(status, 1)


if __name__ == "__main__":
    unittest.main()

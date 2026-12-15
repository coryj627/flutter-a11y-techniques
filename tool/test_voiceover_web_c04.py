"""C04's web VoiceOver records go through tool/voiceover_web.py with every
attempt kept, as C08's, C09's, C10's, C11's and C14's do
(tool/test_voiceover_web_attempt_records.py).

C04's spec once printed untagged records, so a test that stopped before its
walk was judged left nothing in the transcript (good-cupertino in Chromium,
2026-12-15). Each walk record now carries its judge's status in a field
before " | " (status and walkRecord in web_tests/vo/c04_vo_walks.js) and its
attempt (withAttempt in web_tests/vo/vo_logic.js, through keepAttempts in
web_tests/vo/vo_attempts.js); an attempt that stopped early prints an
aborted record (abortedRecord). The records here are written by C04's own
functions, run with node, so a change to their shape that the parser cannot
read fails here. No process is started for the tool: the run is replaced by
a log, and the transcript is written to a temporary directory."""
import json
import os
import shutil
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402
from test_voiceover_web_attempt_records import generate, result, retried, tables  # noqa: E402

NODE = shutil.which("node")
VO = os.path.join(voiceover_web.WEB_TESTS, "vo")

# A node script's prelude: C04's walks module as `w`, withAttempt, and
# `rec(browser, slug, n, attempt, content, reachedEnd)`, the record of walk
# `n` of `slug` whose stops after the "Example" heading are `content`,
# judged as the spec judges it, with attempt `attempt` (0-based).
PRELUDE = """
const rec = (browser, slug, n, attempt, content, reachedEnd = true) => {
  const own = w.screenStops(slug);
  const stops = [...own, w.EXAMPLE_HEADING, ...content];
  const walk = { stops, positions: stops.map((_, i) => `0, ${i * 20}, 300, ${i * 20 + 18}`), reachedEnd, witness: null };
  const judged = w.judgeWalk(walk, w.EXAMPLES[slug], own, w.judgeOptions(slug));
  return withAttempt(w.walkRecord(browser, slug, n, walk, judged), attempt);
};
const RIGHT = w.EXAMPLES['good-cupertino'];
"""


def records(script):
    walks = os.path.join(VO, "c04_vo_walks.js")
    code = (f"import * as w from {json.dumps(walks)};\n"
            f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
            + PRELUDE + script)
    run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return run.stdout.splitlines()


@unittest.skipUnless(NODE, "needs node")
class C04RecordsKeepEveryAttempt(unittest.TestCase):
    def test_a_right_walk_passes_with_its_speech_in_the_tables(self):
        lines = records("console.log(rec('chromium', 'good-cupertino', 1, 0, RIGHT));")
        self.assertTrue(lines[0].startswith(
            "C04VO chromium good-cupertino-walk-1 [verdict right] [attempt 1] | "), lines[0])
        text, status = generate("C04", lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("Every attempt of a retried walk is kept", text)
        self.assertIn(f"| `good-cupertino-walk-1` | {lines[0].split(' | ', 1)[1]} |", tables(text))

    def test_a_wrong_first_attempt_fails_the_run_even_if_playwright_passed(self):
        lines = records(
            "console.log(rec('chromium', 'good-cupertino', 1, 0, ['Read about', 'links in text']));\n"
            "console.log(rec('chromium', 'good-cupertino', 1, 1, RIGHT));")
        self.assertIn("[verdict wrong] [attempt 1]", lines[0])
        text, status = generate("C04", lines, returncode=0, failed=["good-cupertino"])
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        section = retried(text)
        self.assertIn("### `good-cupertino-walk-1` (chromium)", section)
        self.assertIn("| 1 | wrong | ", section)
        self.assertIn("| 2 | right | ", section)

    def test_a_short_walk_then_a_right_one_in_one_attempt_passes_with_both_kept(self):
        lines = records(
            "console.log(rec('chromium', 'good-cupertino', 1, 0, ['Read about'], false));\n"
            "console.log(rec('chromium', 'good-cupertino', 2, 0, RIGHT));")
        self.assertIn("[verdict incomplete] [attempt 1]", lines[0])
        text, status = generate("C04", lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("| `good-cupertino-walk-1` | ", tables(text))
        self.assertIn("| `good-cupertino-walk-2` | ", tables(text))

    def test_an_aborted_attempt_is_listed_as_incomplete(self):
        lines = records(
            "console.log(withAttempt(w.abortedRecord('chromium', 'good-cupertino', "
            "new Error('The \"Example\" heading has no box\\nat x')), 0));")
        self.assertEqual(lines, ['C04VO chromium good-cupertino [aborted] [attempt 1] | '
                                 'The "Example" heading has no box'])
        text, status = generate("C04", lines, returncode=1, failed=["good-cupertino"])
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        section = retried(text)
        self.assertIn("### `good-cupertino` (chromium)", section)
        self.assertIn("| 1 | incomplete (aborted) | The \"Example\" heading has no box |", section)

    def test_an_aborted_attempt_then_a_right_retry_passes_with_both_listed(self):
        lines = records(
            "console.log(withAttempt(w.abortedRecord('chromium', 'good-cupertino', 'the test timedOut'), 0));\n"
            "console.log(rec('chromium', 'good-cupertino', 1, 1, RIGHT));")
        text, status = generate("C04", lines, returncode=0, failed=["good-cupertino"])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete (aborted) | the test timedOut |", retried(text))
        self.assertIn("| `good-cupertino-walk-1` | ", tables(text))


if __name__ == "__main__":
    unittest.main()

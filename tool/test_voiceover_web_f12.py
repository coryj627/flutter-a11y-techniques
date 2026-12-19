"""F12's web VoiceOver step row through tool/voiceover_web.py, with every
attempt kept (Codex, F12 round 1, finding 1).

The spec judges what VoiceOver says after its activation of Increase from
the speech alone and holds that verdict (recordStep in
web_tests/vo/f12_vo_walks.js) before it reads the value and DOM focus from
the page. These tests inject a failed page read after a capture, run with
node through F12's own recordStep and keepAttempts
(web_tests/vo/vo_attempts.js) under a stand-in for Playwright's `test`,
then a passing retry, and feed the lines to the tool: a wrong capture must
still fail the run; a right one stopped by the read is incomplete and is
rescued by the retry. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-material", "good-cupertino", "good-live-value", "bad-unnamed-buttons", "bad-silent-value"]


def run(first_attempt):
    """The lines of a first attempt on good-live-value, run by the script
    `first_attempt` with `log` from keepAttempts and stopped with a failed
    read, then a second attempt with every row of every example right, each
    printed through F12's record functions."""
    walks = os.path.join(VO, "f12_vo_walks.js")
    code = (f"import * as w from {json.dumps(walks)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "const fails = async () => { throw new Error('the page could not be read'); };\n"
            "let log = begin('chromium', 'good-live-value');\n"
            "log.print(w.buttonRecord('chromium', 'good-live-value', 'down', ['Decrease tickets button'], right));\n"
            "log.print(w.buttonRecord('chromium', 'good-live-value', 'up', ['Increase tickets button'], right));\n"
            + first_attempt +
            "await hook({}, { status: 'failed', error: { message: 'the page could not be read' } });\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  log = begin('chromium', slug);\n"
            "  log.print(w.buttonRecord('chromium', slug, 'down', ['x button'], right));\n"
            "  log.print(w.buttonRecord('chromium', slug, 'up', ['x button'], right));\n"
            "  log.print(w.stepRecord('chromium', slug, ['x button'], { value: '5', focus: 'down' }, right), 'step');\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def step(phrases):
    """A first-attempt step capture of `phrases` whose page read then fails."""
    return ("try {\n"
            f"  await w.recordStep({{ browser: 'chromium', slug: 'good-live-value', phrases: {json.dumps(phrases)}, "
            "readState: fails, log });\n"
            "} catch (e) {}\n")


@unittest.skipUnless(NODE, "needs node")
class AWrongStepCaptureSurvivesAFailedRead(unittest.TestCase):
    def test_the_held_record_is_printed_wrong_before_the_aborted_one(self):
        lines = run(step(["Tickets: 5", "Increase tickets"]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertEqual(len(first), 4, first)
        self.assertTrue(first[2].startswith(
            "F12VO chromium good-live-value-step [verdict wrong] [attempt 1] | Tickets: 5 / Increase tickets "
            "[value not read; focus on not read]"), first[2])
        self.assertTrue(first[3].startswith("F12VO chromium good-live-value [aborted] [attempt 1] | "))

    def test_a_wrong_capture_then_a_failed_read_then_a_passing_retry_fails(self):
        text, status = generate("F12", run(step(["Tickets: 5", "Increase tickets"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-live-value-step` (chromium)", retried(text))
        self.assertIn("| 1 | wrong | Tickets: 5 / Increase tickets", retried(text))

    def test_a_missing_live_value_then_a_failed_read_then_a_passing_retry_fails(self):
        # good-live-value's defect would be its value not said: wrong from
        # the speech alone, whatever the page then says.
        text, status = generate("F12", run(step(["Decrease tickets button"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_right_capture_then_a_failed_read_is_incomplete_and_rescued(self):
        text, status = generate("F12", run(step(["Tickets: 5", "Decrease tickets"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | Tickets: 5 / Decrease tickets", retried(text))


if __name__ == "__main__":
    unittest.main()

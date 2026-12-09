"""tool/voiceover_web.py keeps every attempt of a retried walk, and fails a
run in which any attempt was a complete capture judged wrong.

Playwright retries a VoiceOver walk twice (web_tests/vo/playwright.config.js).
The tool once kept only the last record per key, so a capture judged wrong
and then passed on a retry came out as PASS, the wrong attempt gone (Codex,
round 2 of C16). Records tagged with their attempt (withAttempt in
web_tests/vo/vo_logic.js) are now all kept and judged; a record in the older
format, with no tag, is read as before. No process is started here: the run
is replaced by a log, and the transcript is written to a temporary
directory, as in test_voiceover_web_c08.py."""
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402

MIXED = ("Claude, Review complete, Copy button group To open the notifications menu, "
         "press Control-Option-N. Copy, button (wrong: a notification was read together with "
         "page speech, record again: \"x\")")


def line(key, spoken, attempt=None, browser="chromium"):
    tag = "" if attempt is None else f" [attempt {attempt}]"
    return f"C16VO {browser} {key}{tag} | {spoken}"


def generate(lines, returncode=0):
    """The transcript tool/voiceover_web.py writes, and its exit status, for
    a run that logged `lines` and ended with `returncode`."""
    log = "\n".join(["Running 4 tests using 1 worker", *lines, "  4 passed (1.0m)"]) + "\n"
    with tempfile.TemporaryDirectory() as root:
        with mock.patch.object(sys, "argv", ["voiceover_web.py", "C16"]), \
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
        with open(os.path.join(root, "docs", "evidence", "C16", "voiceover-web.md")) as f:
            return f.read(), status


def result(text):
    return next(l for l in text.splitlines() if l.startswith("Result: "))


def retried(text):
    return text.split("\n## Retried\n", 1)[1] if "\n## Retried\n" in text else ""


class EveryAttemptIsKept(unittest.TestCase):
    def test_one_attempt_right_passes(self):
        text, status = generate([line("good-material-start", "Copy, button (right: Copy)", 1)])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("| `good-material-start` | Copy, button (right: Copy) |", text)
        self.assertNotIn("\n## Retried", text)
        self.assertIn("Every attempt of a retried walk is kept", text)

    def test_incomplete_then_right_passes_with_both_listed(self):
        first = "(nothing new) (incomplete: VoiceOver said nothing)"
        second = "Copy, button (right: Copy)"
        text, status = generate([line("good-material-start", first, 1),
                                 line("good-material-start", second, 2)])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| `good-material-start` | {second} |", text)
        section = retried(text)
        self.assertIn(f"| 1 | incomplete | {first} |", section)
        self.assertIn(f"| 2 | right | {second} |", section)

    def test_wrong_then_right_fails_with_both_listed(self):
        first = "Copy. Back, button (wrong: something other than Copy was read)"
        second = "Copy, button (right: Copy)"
        # Playwright passed: the retry hid the failure from its exit status.
        text, status = generate([line("good-material-start", first, 1),
                                 line("good-material-start", second, 2)], returncode=0)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertIn("FAIL although Playwright passed", result(text))
        self.assertEqual(status, 1)
        section = retried(text)
        self.assertIn(f"| 1 | wrong | {first} |", section)
        self.assertIn(f"| 2 | right | {second} |", section)

    def test_a_notification_mixed_in_then_right_passes(self):
        second = "Copy, button (right: Copy)"
        text, status = generate([line("good-material-start", MIXED, 1),
                                 line("good-material-start", second, 2)])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| 1 | incomplete | {MIXED} |", retried(text))

    def test_attempts_are_ordered_by_their_number(self):
        text, _ = generate([line("good-material-start", "B (right: b)", 2),
                            line("good-material-start", "A (incomplete: a)", 1)])
        self.assertIn("| `good-material-start` | B (right: b) |", text)
        section = retried(text)
        self.assertLess(section.index("| 1 | incomplete"), section.index("| 2 | right"))

    def test_a_record_with_no_attempt_still_parses_as_before(self):
        # The older format: the last record per key is kept, no attempt is
        # listed, and its verdict does not decide the result.
        text, status = generate([
            line("good-material-start", "Copy. Back, button (wrong: x)"),
            line("good-material-start", "Copy, button (right: Copy)"),
        ])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("| `good-material-start` | Copy, button (right: Copy) |", text)
        self.assertNotIn("Back, button", text)
        self.assertNotIn("\n## Retried", text)
        self.assertNotIn("Every attempt of a retried walk is kept", text)

    def test_two_browsers_are_kept_apart(self):
        text, status = generate([
            line("good-material-start", "Copy, button (right: Copy)", 1, "chromium"),
            line("good-material-start", "Copy, button (wrong: w)", 1, "webkit"),
            line("good-material-start", "Copy, button (right: Copy)", 2, "webkit"),
        ])
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        self.assertIn("## chromium", text)
        self.assertIn("## webkit", text)
        section = retried(text)
        self.assertIn("### `good-material-start` (webkit)", section)
        self.assertNotIn("(chromium)", section)

    def test_playwright_failing_still_fails(self):
        text, status = generate([line("good-material-start", "Copy, button (right: Copy)", 1)], returncode=1)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)


if __name__ == "__main__":
    unittest.main()

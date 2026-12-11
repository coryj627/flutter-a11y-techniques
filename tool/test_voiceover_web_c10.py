"""C10's web VoiceOver records go through tool/voiceover_web.py's parser
with what was heard intact.

The generator keeps the last record per browser and key, so C10's spec
logs a key per transcript row (records() in web_tests/vo/c10_vo_walks.js,
whose own tests in web_tests/c10_bottom_sheet.spec.js check the same
lines), as C08's does (tool/test_voiceover_web_c08.py). The records here
are in the older format, untagged, which the parser still reads: each
key's last record is kept. C10's spec now tags each record with its
attempt and its judge's status, so that every attempt is kept; that path
is tested in tool/test_voiceover_web_attempt_records.py. No process is
started here: the run is replaced by a log, and the transcript is written
to a temporary directory."""
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402

# A record from a walk that was retried: the later attempt's record, with
# the same key, replaces it, as for every technique.
RETRIED = "C10VO chromium good-material-opened | Change order Button [shown: true] (wrong: the screen behind)"
# As records() wrote them before they carried an attempt, for two examples.
RECORDS = [
    "C10VO chromium good-material-opened | Sort trails dialog with 4 items heading level 2 Sort trails "
    "[shown: true] (right: the dialog was named: \"Sort trails dialog with 4 items heading level 2 Sort trails\")",
    "C10VO chromium good-material-moves | Dismiss button / By distance button / By length button (right: every "
    "part of the sheet was read (title, distance, length, handle), and nothing behind it)",
    "C10VO chromium good-material-escape | (nothing new) [shown: false; Closed: 1; focus on "
    "c10-good-material-open]",
    "C10VO chromium bad-unnamed-opened | (nothing new) [shown: true] (right: no phrase announced a dialog: "
    "(nothing))",
    "C10VO chromium bad-unnamed-moves | By distance button (wrong: never read: title, length, handle)",
    "C10VO chromium bad-unnamed-escape | (nothing new) [shown: false; Closed: 1; focus on "
    "c10-bad-unnamed-open]",
]


def generate(lines):
    """The transcript tool/voiceover_web.py writes for a run that logged
    `lines`."""
    log = "\n".join(["Running 5 tests using 1 worker", *lines, "  1 failed (1.0m)"]) + "\n"
    with tempfile.TemporaryDirectory() as root:
        with mock.patch.object(sys, "argv", ["voiceover_web.py", "C10"]), \
                mock.patch.object(voiceover_web, "ROOT", root), \
                mock.patch.object(voiceover_web, "version", return_value="0"), \
                mock.patch.object(voiceover_web, "flutter_version", return_value="0"), \
                mock.patch.object(voiceover_web.device_lock, "hold_for_process"), \
                mock.patch.object(voiceover_web.device_lock, "run_to_the_end",
                                  return_value=mock.Mock(returncode=1, stdout=log, stderr="")), \
                mock.patch.object(voiceover_web.subprocess, "run",
                                  return_value=mock.Mock(stdout="27.2\n")), \
                mock.patch.object(voiceover_web.subprocess, "Popen",
                                  side_effect=AssertionError("started a process")), \
                mock.patch("builtins.print"):
            try:
                voiceover_web.main()
            except SystemExit:
                pass
        with open(os.path.join(root, "docs", "evidence", "C10", "voiceover-web.md")) as f:
            return f.read()


class C10RecordsSurviveTheGenerator(unittest.TestCase):
    def test_every_record_is_a_row_with_its_speech(self):
        text = generate([RETRIED, *RECORDS])
        for record in RECORDS:
            key, spoken = record[len("C10VO chromium "):].split(" | ", 1)
            self.assertIn(f"| `{key}` | {spoken} |", text, key)
        self.assertNotIn("Change order Button", text)

    def test_the_speech_and_its_verdict_are_one_row(self):
        rows = [line for line in generate(RECORDS).splitlines() if line.startswith("| `bad-unnamed-moves`")]
        self.assertEqual(rows, ["| `bad-unnamed-moves` | By distance button (wrong: never read: title, length, handle) |"])


if __name__ == "__main__":
    unittest.main()

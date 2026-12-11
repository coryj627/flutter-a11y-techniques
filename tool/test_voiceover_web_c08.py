"""C08's web VoiceOver records go through tool/voiceover_web.py's parser
with what was heard intact.

The generator keeps the last record per browser and key. C08's spec once
logged the speech and then the verdicts under the same key, and the
verdicts replaced the speech (Codex, review round 4 of C08). Its records
now have a key per transcript row (records() in
web_tests/vo/c08_vo_walks.js, whose own tests in
web_tests/c08_modal_dialog.spec.js check the same lines). The records
here are in the older format, untagged, which the parser still reads:
each key's last record is kept. C08's spec now tags each record with its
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
RETRIED = "C08VO chromium good-material-opened | Share trip Button [shown: true] (wrong: the screen behind)"
# As records() wrote them before they carried an attempt, for two examples.
RECORDS = [
    "C08VO chromium good-material-opened | Share Ridge loop dialog with 4 items heading level 2 "
    "Share Ridge loop [shown: true] (right: the dialog was named)",
    "C08VO chromium good-material-moves | Anyone with the link can see the route and the campsites. / "
    "Cancel, button / Copy link, button (right: the title as a heading, the message, Cancel and "
    "Copy link were read)",
    "C08VO chromium good-material-escape | (nothing new) [shown: false; Closed: 1; focus on "
    "c08-good-material-open]",
    "C08VO chromium bad-unnamed-opened | Share Ridge loop and 3 more items dialog heading level 2 "
    "Share Ridge loop [shown: true] (right: a dialog with no name was announced)",
    "C08VO chromium bad-unnamed-moves | Cancel, button (wrong: never read: copy)",
    "C08VO chromium bad-unnamed-escape | (nothing new) [shown: false; Closed: 1; focus on "
    "c08-bad-unnamed-open]",
]


def generate(lines):
    """The transcript tool/voiceover_web.py writes for a run that logged
    `lines`."""
    log = "\n".join(["Running 4 tests using 1 worker", *lines, "  1 failed (1.0m)"]) + "\n"
    with tempfile.TemporaryDirectory() as root:
        with mock.patch.object(sys, "argv", ["voiceover_web.py", "C08"]), \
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
        with open(os.path.join(root, "docs", "evidence", "C08", "voiceover-web.md")) as f:
            return f.read()


class C08RecordsSurviveTheGenerator(unittest.TestCase):
    def test_every_record_is_a_row_with_its_speech(self):
        text = generate([RETRIED, *RECORDS])
        for record in RECORDS:
            key, spoken = record[len("C08VO chromium "):].split(" | ", 1)
            self.assertIn(f"| `{key}` | {spoken} |", text, key)
        self.assertNotIn("Share trip Button", text)

    def test_the_speech_and_its_verdict_are_one_row(self):
        rows = [line for line in generate(RECORDS).splitlines() if line.startswith("| `bad-unnamed-moves`")]
        self.assertEqual(rows, ["| `bad-unnamed-moves` | Cancel, button (wrong: never read: copy) |"])

    def test_a_verdict_under_the_speech_key_would_replace_the_speech(self):
        # Why each row has a key of its own: the old way, a second record
        # under the slug's key, kept only the verdict.
        text = generate([
            "C08VO chromium good-material | opened: Share Ridge loop dialog with 4 items",
            "C08VO chromium good-material | opening: right, the dialog was named",
        ])
        rows = [line for line in text.splitlines() if line.startswith("| `good-material`")]
        self.assertEqual(rows, ["| `good-material` | opening: right, the dialog was named |"])


if __name__ == "__main__":
    unittest.main()

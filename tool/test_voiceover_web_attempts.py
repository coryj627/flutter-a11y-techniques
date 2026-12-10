"""tool/voiceover_web.py keeps every attempt of a retried walk, and fails a
run in which any attempt was a complete capture judged wrong.

Playwright retries a VoiceOver walk twice (web_tests/vo/playwright.config.js).
The tool once kept only the last record per key, so a capture judged wrong
and then passed on a retry came out as PASS, the wrong attempt gone (Codex,
round 2 of C16). Records tagged with their attempt (withAttempt in
web_tests/vo/vo_logic.js) are now all kept and judged by the status field
each carries before " | " (Codex, round 3 of C16: a status read from the
text after it could be faked by the speech); an attempt that stopped early
prints an aborted record. A record in the older format, with no fields, is
read as before. No process is started for the tool: the run is replaced by
a log, and the transcript is written to a temporary directory, as in
test_voiceover_web_c08.py. The last class runs C16's own judge and record
formatter with node, where node is installed."""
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

# A capture spoiled by a notification, as C16's record writes it: its
# status field says so; its speech and reason do not decide.
MIXED = ("Claude, Review complete, Copy button group To open the notifications menu, "
         "press Control-Option-N. Copy button (wrong: a notification was read together with "
         "page speech, record again: \"x\")")
RIGHT = "Copy button (right: Copy)"


def line(key, spoken, attempt=None, verdict=None, browser="chromium"):
    """A record as C16's spec prints it: the status field, then the attempt
    (withAttempt puts it last, before " | ")."""
    field = "" if verdict is None else f" [verdict {verdict}]"
    tag = "" if attempt is None else f" [attempt {attempt}]"
    return f"C16VO {browser} {key}{field}{tag} | {spoken}"


def aborted(slug, why, attempt, browser="chromium"):
    return f"C16VO {browser} {slug} [aborted] [attempt {attempt}] | {why}"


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


def tables(text):
    return text.split("\n## Retried\n", 1)[0]


class EveryAttemptIsKept(unittest.TestCase):
    def test_one_attempt_right_passes(self):
        text, status = generate([line("good-material-start", RIGHT, 1, "right")])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| `good-material-start` | {RIGHT} |", text)
        self.assertNotIn("\n## Retried", text)
        self.assertIn("Every attempt of a retried walk is kept", text)

    def test_incomplete_then_right_passes_with_both_listed(self):
        first = "(nothing new) (incomplete: VoiceOver said nothing)"
        text, status = generate([line("good-material-start", first, 1, "incomplete"),
                                 line("good-material-start", RIGHT, 2, "right")])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| `good-material-start` | {RIGHT} |", tables(text))
        section = retried(text)
        self.assertIn(f"| 1 | incomplete | {first} |", section)
        self.assertIn(f"| 2 | right | {RIGHT} |", section)

    def test_wrong_then_right_fails_with_both_listed(self):
        first = "Copy. Back button (wrong: something other than Copy was read)"
        # Playwright passed: the retry hid the failure from its exit status.
        text, status = generate([line("good-material-start", first, 1, "wrong"),
                                 line("good-material-start", RIGHT, 2, "right")], returncode=0)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertIn("FAIL although Playwright passed", result(text))
        self.assertEqual(status, 1)
        section = retried(text)
        self.assertIn(f"| 1 | wrong | {first} |", section)
        self.assertIn(f"| 2 | right | {RIGHT} |", section)

    def test_a_notification_mixed_in_then_right_passes(self):
        text, status = generate([line("good-material-start", MIXED, 1, "incomplete-notification"),
                                 line("good-material-start", RIGHT, 2, "right")])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| 1 | incomplete (incomplete-notification) | {MIXED} |", retried(text))

    def test_attempts_are_ordered_by_their_number(self):
        text, _ = generate([line("good-material-start", "B (right: b)", 2, "right"),
                            line("good-material-start", "A (incomplete: a)", 1, "incomplete")])
        self.assertIn("| `good-material-start` | B (right: b) |", tables(text))
        section = retried(text)
        self.assertLess(section.index("| 1 | incomplete"), section.index("| 2 | right"))

    def test_a_record_with_no_attempt_still_parses_as_before(self):
        # The older format: the last record per key is kept, no attempt is
        # listed, and its text does not decide the result.
        text, status = generate([
            line("good-material-start", "Copy. Back button (wrong: x)"),
            line("good-material-start", RIGHT),
        ])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn(f"| `good-material-start` | {RIGHT} |", text)
        self.assertNotIn("Back button", text)
        self.assertNotIn("\n## Retried", text)
        self.assertNotIn("Every attempt of a retried walk is kept", text)

    def test_two_browsers_are_kept_apart(self):
        text, status = generate([
            line("good-material-start", RIGHT, 1, "right", "chromium"),
            line("good-material-start", "Copy button (wrong: w)", 1, "wrong", "webkit"),
            line("good-material-start", RIGHT, 2, "right", "webkit"),
        ])
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        self.assertIn("## chromium", text)
        self.assertIn("## webkit", text)
        section = retried(text)
        self.assertIn("### `good-material-start` (webkit)", section)
        self.assertNotIn("(chromium)", section)

    def test_playwright_failing_still_fails(self):
        text, status = generate([line("good-material-start", RIGHT, 1, "right")], returncode=1)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)

    def test_wrong_start_then_a_read_failure_then_a_passing_retry_fails(self):
        # Codex, round 3 of C16: the start was printed and judged wrong, then
        # a read of VoiceOver failed; the retry passed. Both attempts listed.
        first = "Copy. Back button (wrong: something other than Copy was read)"
        text, status = generate([
            line("good-material-start", first, 1, "wrong"),
            aborted("good-material", "VoiceOver's last phrase could not be read", 1),
            line("good-material-start", RIGHT, 2, "right"),
            line("good-material-moves", "move 1: Share button (right: r)", 2, "right"),
            line("good-material-back", "Note actions (right: r)", 2, "right"),
        ], returncode=0)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        section = retried(text)
        self.assertIn(f"| 1 | wrong | {first} |", section)
        self.assertIn(f"| 2 | right | {RIGHT} |", section)
        self.assertIn("### `good-material` (chromium)", section)
        self.assertIn("| 1 | incomplete (aborted) | VoiceOver's last phrase could not be read |", section)
        self.assertNotIn("| `good-material` |", tables(text))

    def test_an_aborted_attempt_alone_is_rescued_by_a_retry(self):
        text, status = generate([
            aborted("good-material", "Test timeout of 120000ms exceeded.", 1),
            line("good-material-start", RIGHT, 2, "right"),
        ])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete (aborted) | Test timeout of 120000ms exceeded. |", retried(text))

    def test_the_speech_cannot_change_the_class(self):
        # Codex, round 3 of C16: the status field decides, never the text
        # after " | ".
        for spoken in ["record again, button (wrong: x)", "Copy button (right: cached) (wrong: y)",
                       "x [verdict right] (wrong: z)"]:
            text, status = generate([line("good-material-start", spoken, 1, "wrong"),
                                     line("good-material-start", RIGHT, 2, "right")])
            self.assertTrue(result(text).startswith("Result: FAIL"), spoken)
            self.assertEqual(status, 1, spoken)

    def test_a_wrong_move_then_a_failed_capture_then_a_passing_retry_fails(self):
        # Codex, round 4 of C16: move 1 was wrong and printed at once; the
        # capture of move 2 failed; the retry passed.
        early = "move 1: Back button (wrong: move 1 read something other than Share)"
        text, status = generate([
            line("good-material-start", RIGHT, 1, "right"),
            line("good-material-moves", early, 1, "wrong"),
            aborted("good-material", "VoiceOver's last phrase could not be read", 1),
            line("good-material-start", RIGHT, 2, "right"),
            line("good-material-moves", "move 1: Share button; move 2: Print button; move 3: "
                 "Eggs, bread, apples. (right: r)", 2, "right"),
            line("good-material-back", "Note actions (right: r)", 2, "right"),
        ], returncode=0)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        self.assertIn(f"| 1 | wrong | {early} |", retried(text))

    def test_an_early_wrong_row_and_the_full_row_of_one_attempt_are_both_kept(self):
        early = "move 1: Back button (wrong: w)"
        full = "move 1: Back button; move 2: Print button; move 3: x (wrong: w)"
        text, status = generate([line("good-material-moves", early, 1, "wrong"),
                                 line("good-material-moves", full, 1, "wrong")], returncode=1)
        self.assertIn(f"| `good-material-moves` | {full} |", tables(text))
        section = retried(text)
        self.assertLess(section.index(early), section.index(full))

    def test_an_unknown_status_is_classed_wrong(self):
        text, _ = generate([line("good-material-start", "x", 1, "maybe"),
                            line("good-material-start", RIGHT, 2, "right")])
        self.assertTrue(result(text).startswith("Result: FAIL"))


NODE = shutil.which("node")
VO = os.path.join(voiceover_web.WEB_TESTS, "vo")


def c16_records(script):
    """The records C16's own judge and record formatter write, from a short
    script run with node over web_tests/vo/c16_vo_walks.js and vo_logic.js."""
    code = (f"import * as w from {json.dumps(os.path.join(VO, 'c16_vo_walks.js'))};\n"
            f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n" + script)
    run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return run.stdout.splitlines()


def start_then_right(said):
    """A first attempt that heard `said` on Copy, and a second that heard
    Copy right, through C16's judge and records."""
    return c16_records(
        f"const said = {json.dumps(said)};\n"
        "console.log(withAttempt(w.startRecord('chromium', 'good-material', said, "
        "w.judgeStart('good-material', said)), 0));\n"
        "const ok = ['Copy button'];\n"
        "console.log(withAttempt(w.startRecord('chromium', 'good-material', ok, "
        "w.judgeStart('good-material', ok)), 1));\n")


@unittest.skipUnless(NODE, "needs node")
class C16RecordsThroughTheTool(unittest.TestCase):
    """Codex's round 3 reproductions, through C16's real judge and record
    formatter, then the tool."""

    def test_speech_that_says_record_again_is_still_wrong(self):
        lines = start_then_right(["record again, button"])
        self.assertIn("[verdict wrong]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | record again, button", retried(text))

    def test_speech_with_a_verdict_of_its_own_is_still_wrong(self):
        lines = start_then_right(["Copy button (right: cached)"])
        self.assertIn("[verdict wrong]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)

    def test_a_notification_mixed_in_is_incomplete(self):
        lines = start_then_right(["Copy. Claude, Review complete, Fix the button group To open the "
                                  "notifications menu, press Control-Option-N."])
        self.assertIn("[verdict incomplete-notification]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)

    def test_a_wrong_move_beside_a_spoiled_one_makes_the_walk_wrong(self):
        # Codex, round 4 of C16: wrong move 1, a notification in move 2, a
        # right move 3, then a passing retry.
        note = ("Share. Claude, Review complete, Share button group To open the notifications "
                "menu, press Control-Option-N.")
        lines = c16_records(
            f"const bad = [['Back button'], [{json.dumps(note)}], ['Eggs, bread, apples.']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', bad, "
            "w.judgeWalk('good-material', bad)), 0));\n"
            "const ok = [['Share button'], ['Print button'], ['Eggs, bread, apples.']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', ok, "
            "w.judgeWalk('good-material', ok)), 1));\n")
        self.assertIn("[verdict wrong]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)

    def test_a_spoiled_move_then_print_then_copy_is_wrong(self):
        # Codex, round 5 of C16: in bad-no-keyboard, a clean Print fixes the
        # place, so Copy after it is wrong, whatever the spoiled move was,
        # and the run fails though the retry passes.
        note = ("Print. Claude, Review complete, Print button group To open the notifications "
                "menu, press Control-Option-N.")
        lines = c16_records(
            f"const bad = [[{json.dumps(note)}], ['Print button'], ['Copy button']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'bad-no-keyboard', bad, "
            "w.judgeWalk('bad-no-keyboard', bad)), 0));\n"
            f"const ok = [[{json.dumps(note)}], ['Print button'], ['Share button']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'bad-no-keyboard', ok, "
            "w.judgeWalk('bad-no-keyboard', ok)), 1));\n"
            "const good = [['Pressed: none'], ['Print button'], ['Share button'], ['Copy button']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'bad-no-keyboard', good, "
            "w.judgeWalk('bad-no-keyboard', good)), 2));\n")
        self.assertIn("[verdict wrong]", lines[0])
        self.assertIn("[verdict incomplete-notification]", lines[1])
        self.assertIn("[verdict right]", lines[2])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)
        # Without the wrong attempt, the spoiled one is rescued.
        text, status = generate(lines[1:])
        self.assertTrue(result(text).startswith("Result: PASS"))

    def test_a_spoiled_move_that_did_not_move_voiceover_is_rescued(self):
        # Codex, round 6 of C16: a spoiled move after Print, and one after
        # Share, that left VoiceOver where it was; each is incomplete, and a
        # passing retry rescues it.
        note = ("Claude, Review complete, Share button group To open the notifications menu, "
                "press Control-Option-N. Share button")
        for spoiled in ("[['Print button'], [N], ['Share button'], ['Copy button']]",
                        "[['Print button'], ['Share button'], [N], ['Copy button']]"):
            lines = c16_records(
                f"const N = {json.dumps(note)};\n"
                f"const first = {spoiled};\n"
                "console.log(withAttempt(w.movesRecord('chromium', 'bad-no-keyboard', first, "
                "w.judgeWalk('bad-no-keyboard', first)), 0));\n"
                "const ok = [['Print button'], ['Share button'], ['Copy button']];\n"
                "console.log(withAttempt(w.movesRecord('chromium', 'bad-no-keyboard', ok, "
                "w.judgeWalk('bad-no-keyboard', ok)), 1));\n")
            self.assertIn("[verdict incomplete-notification]", lines[0], spoiled)
            self.assertIn("[verdict right]", lines[1], spoiled)
            text, status = generate(lines)
            self.assertTrue(result(text).startswith("Result: PASS"), spoiled)
            self.assertEqual(status, 0, spoiled)

    def test_the_walk_back_stops_only_on_a_clean_copy(self):
        # Codex, round 7 of C16: Print, Share, a spoiled capture whose
        # notification mentions Copy, then the next captures, decided as
        # the spec decides them (backWalkStep, isBackFromCopy), judged and
        # printed as it prints them; then a passing retry. Whether the
        # spoiled move stayed on Share or reached Copy, the run is no FAIL.
        note = ("Copy. Claude, Project architecture and open issues, Should C16's web status be a "
                "limitation? Copy button group To open the notifications menu, press Control-Option-N.")
        runner = (
            "function run(captures, attempt) {\n"
            "  const slug = 'bad-no-keyboard'; const moves = []; let back = null; let i = 0;\n"
            "  while (i < captures.length - 1 && w.backWalkStep(slug, moves) !== 'done') {\n"
            "    const phrases = captures[i++];\n"
            "    if (w.isBackFromCopy(slug, moves, phrases)) { back = phrases; break; }\n"
            "    const j = w.judgeMove(slug, moves.length, phrases, moves); moves.push(phrases);\n"
            "    if (j.verdict === 'wrong' && !j.notification)\n"
            "      console.log(withAttempt(w.movesRecord('chromium', slug, moves, j), attempt));\n"
            "  }\n"
            "  console.log(withAttempt(w.movesRecord('chromium', slug, moves, w.judgeWalk(slug, moves)), attempt));\n"
            "  back ??= captures[i];\n"
            "  console.log(withAttempt(w.backRecord('chromium', slug, back, w.judgeBack(slug, back)), attempt));\n"
            "}\n")
        for stayed in (True, False):
            first = ([["Print button"], ["Share button"], [note], ["Copy button"], ["Shopping list"]]
                     if stayed else
                     [["Print button"], ["Share button"], [note], ["Shopping list"]])
            ok = [["Print button"], ["Share button"], ["Copy button"], ["Shopping list"]]
            lines = c16_records(runner + f"run({json.dumps(first)}, 0);\nrun({json.dumps(ok)}, 1);\n")
            self.assertIn("bad-no-keyboard-moves [verdict incomplete-notification] [attempt 1]", lines[0], stayed)
            self.assertIn("bad-no-keyboard-back [verdict right] [attempt 1]", lines[1], stayed)
            self.assertIn("bad-no-keyboard-moves [verdict right] [attempt 2]", lines[2], stayed)
            self.assertNotIn("[verdict wrong]", "\n".join(lines), stayed)
            text, status = generate(lines)
            self.assertTrue(result(text).startswith("Result: PASS"), stayed)
            self.assertEqual(status, 0, stayed)

    NOTE = ("Claude, Project architecture and open issues, Should C16's web status be a "
            "limitation? group To open the notifications menu, press Control-Option-N.")

    def moves_then_right(self, first):
        """A first attempt whose moves were `first`, judged and printed as the
        spec prints them, then a passing retry, through C16's judge."""
        return c16_records(
            f"const first = {json.dumps(first)};\n"
            "first.forEach((m, i) => { const j = w.judgeMove('good-material', i, m, first.slice(0, i));\n"
            "  if (j.verdict === 'wrong' && !j.notification)\n"
            "    console.log(withAttempt(w.movesRecord('chromium', 'good-material', first.slice(0, i + 1), j), 0)); });\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', first, "
            "w.judgeWalk('good-material', first)), 0));\n"
            "const ok = [['Share button'], ['Print button'], ['Eggs, bread, apples.']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', ok, "
            "w.judgeWalk('good-material', ok)), 1));\n")

    def test_a_move_that_heard_only_a_notification_is_retried(self):
        # After round 7 of C16: a whole notification alone spoils the move,
        # as a mixed one does, and a passing retry rescues the run.
        lines = self.moves_then_right([["Share button"], [self.NOTE], ["Eggs, bread, apples."]])
        self.assertEqual(len(lines), 2)
        self.assertIn("good-material-moves [verdict incomplete-notification] [attempt 1]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)

    def test_a_walk_back_that_never_settles_is_retried(self):
        # Codex, round 8 of C16: the note's two texts, Print, four
        # notifications, then Share fill the move limit with no Copy; the
        # runner, as the spec, takes no move back, and the retry passes.
        runner = (
            "function run(captures, attempt) {\n"
            "  const slug = 'bad-no-keyboard'; const moves = []; let back = null; let i = 0;\n"
            "  for (let k = 0; k < 8 && w.backWalkStep(slug, moves) !== 'done'; k++) {\n"
            "    const phrases = captures[i++];\n"
            "    if (w.isBackFromCopy(slug, moves, phrases)) { back = phrases; break; }\n"
            "    const j = w.judgeMove(slug, moves.length, phrases, moves); moves.push(phrases);\n"
            "    if (j.verdict === 'wrong' && !j.notification)\n"
            "      console.log(withAttempt(w.movesRecord('chromium', slug, moves, j), attempt));\n"
            "  }\n"
            "  const settled = w.walkSettled(slug, moves, back);\n"
            "  console.log(withAttempt(w.movesRecord('chromium', slug, moves, w.judgeWalkAtLimit(slug, moves, back)), attempt));\n"
            "  if (settled) back ??= captures[i];\n"
            "  const onBack = settled ? w.judgeBack(slug, back) : w.unsettledBack();\n"
            "  console.log(withAttempt(w.backRecord('chromium', slug, back ?? [], onBack), attempt));\n"
            "}\n")
        n = [self.NOTE]
        first = [["Pressed: none"], ["Eggs, bread, apples."], ["Print button"], n, n, n, n,
                 ["Share button"], ["Copy button"]]
        ok = [["Pressed: none"], ["Eggs, bread, apples."], ["Print button"], ["Share button"],
              ["Copy button"], ["Shopping list"]]
        lines = c16_records(runner + f"run({json.dumps(first)}, 0);\nrun({json.dumps(ok)}, 1);\n")
        self.assertEqual(len(lines), 4)
        self.assertIn("bad-no-keyboard-moves [verdict incomplete-notification] [attempt 1]", lines[0])
        self.assertIn("bad-no-keyboard-back [verdict incomplete-notification] [attempt 1]", lines[1])
        self.assertIn("bad-no-keyboard-moves [verdict right] [attempt 2]", lines[2])
        self.assertIn("bad-no-keyboard-back [verdict right] [attempt 2]", lines[3])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)

    def test_a_notification_beside_a_hint_is_retried(self):
        hint = "You are currently on a button, inside of web content."
        lines = self.moves_then_right([["Share button"], [self.NOTE, hint], ["Eggs, bread, apples."]])
        self.assertEqual(len(lines), 2)
        self.assertIn("good-material-moves [verdict incomplete-notification] [attempt 1]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)

    def test_an_empty_move_is_still_wrong(self):
        lines = self.moves_then_right([["Share button"], [], ["Eggs, bread, apples."]])
        self.assertIn("good-material-moves [verdict wrong] [attempt 1]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertNotEqual(status, 0)

    def test_a_wrong_move_is_printed_before_the_next_capture(self):
        # The spec's order, through C16's judgeMove: the early row for a
        # wrong move 1, then the next capture fails (aborted), then a retry.
        lines = c16_records(
            "const moves = [['Back button']];\n"
            "const j = w.judgeMove('good-material', 0, moves[0], []);\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', moves, j), 0));\n"
            "console.log(withAttempt(w.abortedRecord('chromium', 'good-material', "
            "new Error('no phrase')), 0));\n"
            "const ok = [['Share button'], ['Print button'], ['Eggs, bread, apples.']];\n"
            "console.log(withAttempt(w.movesRecord('chromium', 'good-material', ok, "
            "w.judgeWalk('good-material', ok)), 1));\n")
        self.assertIn("[verdict wrong]", lines[0])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertEqual(status, 1)

    def test_an_aborted_record_reads_as_aborted(self):
        lines = c16_records(
            "console.log(withAttempt(w.abortedRecord('chromium', 'good-material', "
            "new Error('no phrase\\nstack')), 0));\n")
        self.assertEqual(lines, ["C16VO chromium good-material [aborted] [attempt 1] | no phrase"])


if __name__ == "__main__":
    unittest.main()


# C16's first web VoiceOver recording (2026-12-09, Chromium), every attempt
# of every example, as its records showed the captures: replayed through
# C16's judge, the spec's own decisions and records, and the tool.
H1 = "You are currently on a button. To click this button, press Control-Option-Space."
H2 = ("You are currently on a button, inside of web content. To click this button, press "
      "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
HS = ("You are currently on a selectable text, inside of web content. To exit this web area, "
      "press Control-Option-Shift-Up Arrow.")
HS2 = "You are currently on a selectable text."
SHARE, EGGS = ["Share button", "Share"], ["Eggs, bread, apples."]
MATERIAL = {"start": ["Copy button", "Copy", H1],
            "moves": [SHARE, ["Print button", "Print"], EGGS], "back": ["Note actions"]}
WIDGETS = {"start": ["Copy button Note actions group", "Copy"],
           "moves": [SHARE, ["Print button", "Print"], ["end of Note actions group", "Copy"]],
           "back": ["Note actions group"]}
FIRST_RECORDING = {
    "good-material": [MATERIAL, MATERIAL, MATERIAL],
    "good-widgets": [WIDGETS, WIDGETS, WIDGETS],
    "bad-unnamed": [
        {"start": ["Copy button", "Copy", H2], "moves": [SHARE, ["button", H2], EGGS], "back": ["Note actions"]},
        {"start": ["Copy button", "Copy", H1], "moves": [SHARE, ["button", H1], EGGS], "back": ["Note actions"]},
        {"start": [H2, "Copy"], "moves": [SHARE, ["button", H2], EGGS], "back": ["Note actions", HS]},
    ],
    # bad-no-keyboard: every capture of the walk back from Save, in order;
    # the replayed runner decides which are moves and which is the back.
    "bad-no-keyboard": [
        {"start": ["Save button", H1], "captures": [["Pressed: none"], EGGS, ["Print button"],
                                                    ["Share button", H1], ["Copy button"], ["Shopping list"]]},
        {"start": ["Save button", H2], "captures": [["Pressed: none"], EGGS, ["Print button", H2],
                                                    ["Share button", H2], ["Copy button"], ["Shopping list"]]},
        {"start": ["Save button", H1], "captures": [["Pressed: none"], EGGS, ["Print button"], ["Share button"],
                                                    ["Copy button", H1], ["Shopping list", HS2]]},
    ],
}

REPLAY = (
    "function replay(slug, a, attempt) {\n"
    "  const out = (l) => console.log(withAttempt(l, attempt));\n"
    "  out(w.startRecord('chromium', slug, a.start, w.judgeStart(slug, a.start)));\n"
    "  const moves = []; let back = null;\n"
    "  const take = (phrases) => { const j = w.judgeMove(slug, moves.length, phrases, moves); moves.push(phrases);\n"
    "    if (j.verdict === 'wrong' && !j.notification) out(w.movesRecord('chromium', slug, moves, j)); };\n"
    "  if (a.moves) { a.moves.forEach(take); back = a.back; }\n"
    "  else { let i = 0;\n"
    "    for (let k = 0; k < 8 && w.backWalkStep(slug, moves) !== 'done'; k++) {\n"
    "      const phrases = a.captures[i++];\n"
    "      if (w.isBackFromCopy(slug, moves, phrases)) { back = phrases; break; }\n"
    "      take(phrases); }\n"
    "    if (back === null && w.walkSettled(slug, moves, null)) back = a.captures[i]; }\n"
    "  const settled = w.walkSettled(slug, moves, back);\n"
    "  out(w.movesRecord('chromium', slug, moves, w.judgeWalkAtLimit(slug, moves, back)));\n"
    "  out(w.backRecord('chromium', slug, back ?? [], settled ? w.judgeBack(slug, back) : w.unsettledBack()));\n"
    "}\n")


@unittest.skipUnless(NODE, "needs node")
class C16FirstRecordingReplayed(unittest.TestCase):
    """The first recording failed 4 of 4 on the judge's comma forms. With
    the measured forms, every row comes out right but one: bad-unnamed's
    third start, [hint, "Copy"], Copy's text with no announcement before
    it, which the judge refuses as it refuses any text with no role."""

    def replay(self, attempts=(0, 1, 2)):
        script = REPLAY + "".join(
            f"replay({json.dumps(slug)}, {json.dumps(runs[a])}, {a});\n"
            for slug, runs in FIRST_RECORDING.items() for a in attempts)
        return c16_records(script)

    def test_every_row_is_right_but_one(self):
        lines = self.replay()
        self.assertEqual(len(lines), 4 * 3 * 3)
        wrong = [l for l in lines if "[verdict right]" not in l]
        self.assertEqual(len(wrong), 1, "\n".join(wrong))
        self.assertIn("bad-unnamed-start [verdict wrong] [attempt 3]", wrong[0])
        # bad-no-keyboard's third walk now stops on Copy, and its back is
        # the note's title, its selectable-text hint taken out.
        self.assertIn("bad-no-keyboard-back [verdict right] [attempt 3] | Shopping list / " + HS2, "\n".join(lines))
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertNotEqual(status, 0)

    def test_recording_1s_third_bad_unnamed_start_stays_wrong(self):
        # It kept no before-phrase, so nothing shows the capture dropped
        # Copy's announcement.
        lines = self.replay()
        third = next(l for l in lines if "bad-unnamed-start" in l and "[attempt 3]" in l)
        self.assertIn("[verdict wrong]", third)
        self.assertNotIn("before:", third)

    def test_a_dropped_announcement_is_retried(self):
        # The same start, with the phrase said before focus kept: Copy's
        # announcement. The start is incomplete, and a passing retry rescues it.
        lines = c16_records(
            f"const said = {json.dumps([H2, 'Copy'])};\n"
            "console.log(withAttempt(w.startRecord('chromium', 'bad-unnamed', said, "
            "w.judgeStart('bad-unnamed', said, 'Copy button'), 'Copy button'), 0));\n"
            "const ok = ['Copy button', 'Copy'];\n"
            "console.log(withAttempt(w.startRecord('chromium', 'bad-unnamed', ok, "
            "w.judgeStart('bad-unnamed', ok, 'heading level 2 Example'), 'heading level 2 Example'), 1));\n")
        self.assertIn("bad-unnamed-start [verdict incomplete] [attempt 1]", lines[0])
        self.assertIn("/ Copy; before: Copy button (incomplete: VoiceOver was already on Copy", lines[0])
        self.assertIn("bad-unnamed-start [verdict right] [attempt 2]", lines[1])
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)
        self.assertIn("before: Copy button", retried(text))

    def test_a_before_phrase_the_dedup_would_keep_is_no_rescue(self):
        # Codex, round 10 of C16: a before-phrase with a hint in it, or other
        # punctuation, is not the phrase the capture's dedup drops; the start
        # is wrong, and a passing retry cannot rescue it.
        for before in ("Copy button You are currently on a button, inside of web content.", "Copy button."):
            lines = c16_records(
                f"const said = {json.dumps([H2, 'Copy'])}; const before = {json.dumps(before)};\n"
                "console.log(withAttempt(w.startRecord('chromium', 'bad-unnamed', said, "
                "w.judgeStart('bad-unnamed', said, before), before), 0));\n"
                "const ok = ['Copy button', 'Copy'];\n"
                "console.log(withAttempt(w.startRecord('chromium', 'bad-unnamed', ok, "
                "w.judgeStart('bad-unnamed', ok, ''), ''), 1));\n")
            self.assertIn("bad-unnamed-start [verdict wrong] [attempt 1]", lines[0], before)
            self.assertIn("bad-unnamed-start [verdict right] [attempt 2]", lines[1], before)
            text, status = generate(lines)
            self.assertTrue(result(text).startswith("Result: FAIL"), before)
            self.assertNotEqual(status, 0, before)

    def test_the_first_attempts_pass(self):
        lines = self.replay(attempts=(0,))
        self.assertTrue(all("[verdict right]" in l for l in lines), "\n".join(lines))
        text, status = generate(lines)
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertEqual(status, 0)

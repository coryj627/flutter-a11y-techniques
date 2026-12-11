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


def kept(script):
    """The lines keepAttempts (web_tests/vo/vo_attempts.js) prints, run with
    node under a stand-in for Playwright's `test`: `begin` and `after(info)`,
    which runs the afterEach hook with `info` over C11's abortedRecord, are
    in scope, as are C11's walks module `w` and `right`/`wrong`."""
    code = (f"import * as w from {json.dumps(os.path.join(VO, 'c11_vo_walks.js'))};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const after = (info) => hook({}, { project: { name: 'chromium' }, "
            "title: 'voiceover reads good-material', retry, ...info });\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "const wrong = { verdict: 'wrong', reason: 'w' };\n" + script)
    run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return run.stdout.splitlines()


FAILED = "{ status: 'failed', error: { message: 'VoiceOver could not be read\\nstack' } }"


@unittest.skipUnless(NODE, "needs node")
class AnAttemptThatStopsKeepsWhatItJudged(unittest.TestCase):
    """Codex, round 1 of the attempt records: a row judged before a later
    step failed was lost, so a passing retry rescued a wrong capture; and an
    attempt whose fixture failed before the test began printed nothing."""

    def test_a_fixture_failure_before_the_test_began_prints_an_aborted_record(self):
        lines = kept("retry = 0;\nafter(" + FAILED + ");\n")
        self.assertEqual(lines, ["C11VO chromium good-material [aborted] [attempt 1] | "
                                 "VoiceOver could not be read"])

    def test_a_skipped_or_ended_attempt_prints_nothing_more(self):
        lines = kept("after({ status: 'skipped' });\n"
                     "const log = begin('chromium', 'good-material');\n"
                     "log.print(w.buttonRecord('chromium', 'good-material', ['x'], right));\n"
                     "log.done();\nafter({ status: 'passed' });\n")
        self.assertEqual(len(lines), 1)
        self.assertTrue(lines[0].startswith("C11VO chromium good-material-button [verdict right] [attempt 1] | "))

    def test_a_held_record_is_printed_only_if_the_attempt_stops(self):
        lines = kept("retry = 1;\n"
                     "const log = begin('chromium', 'good-material');\n"
                     "log.hold('opened', w.openedRecord('chromium', 'good-material', ['A'], "
                     "{ isShown: 'not read', focus: 'not read', expanded: 'not read' }, wrong));\n"
                     "log.hold('escape', w.escapeRecord('chromium', 'good-material', ['B'], null, right));\n"
                     "log.print(w.escapeRecord('chromium', 'good-material', ['B'], "
                     "{ ok: true, count: 'Closed: 1', focus: 'open' }, right), 'escape');\n"
                     "after(" + FAILED + ");\n")
        self.assertEqual(len(lines), 3, lines)
        self.assertTrue(lines[0].startswith("C11VO chromium good-material-escape [verdict right] [attempt 2] | B [closed"))
        self.assertTrue(lines[1].startswith(
            "C11VO chromium good-material-opened [verdict wrong] [attempt 2] | A [shown: not read"))
        self.assertEqual(lines[2], "C11VO chromium good-material [aborted] [attempt 2] | VoiceOver could not be read")

    def replay(self, technique, script):
        """A first attempt run by `script` with `log` from keepAttempts and
        then stopped by a failed read, and a second attempt with every row
        right, through the tool."""
        rows, _, _, _ = SHAPES[technique]
        code = (f"import * as w from {json.dumps(os.path.join(VO, technique.lower() + '_vo_walks.js'))};\n"
                f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
                f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
                "let hook = null; let retry = 0;\n"
                "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
                "const begin = keepAttempts(test, w.abortedRecord);\n"
                "const right = { verdict: 'right', reason: 'r' };\n"
                "const log = begin('chromium', 'good-material');\n" + script
                + "hook({}, { status: 'failed', error: { message: 'VoiceOver could not be read' } });\n"
                + rows + "rows(1, right).forEach((l) => console.log(l));\n")
        run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True,
                             text=True, check=True)
        return generate(technique, run.stdout.splitlines(), returncode=0, failed=["good-material"])

    # How each spec calls walkSoFar after a move, `moves` as it collects
    # them: C11's and C14's one array a move, the others' phrases flat.
    SO_FAR = {"C08": "w.walkSoFar([], moves)", "C09": "w.walkSoFar([], moves)",
              "C10": "w.walkSoFar('good-material', [], moves)",
              "C11": "w.walkSoFar('good-material', [], moves)", "C14": "w.walkSoFar('good-anchor', moves)"}

    def walk(self, technique, captures):
        """A first attempt that held walkSoFar's verdict after each of
        `captures`, as the spec does, then stopped; then a passing retry."""
        nested = technique in ("C11", "C14")
        script = "const moves = [];\n"
        for capture in captures:
            push = f"moves.push({json.dumps(capture)});\n" if nested else f"moves.push(...{json.dumps(capture)});\n"
            script += push + (f"{{ const early = {self.SO_FAR[technique]};\n"
                              "  if (early) log.hold('moves', w.movesRecord('chromium', 'good-material', moves, early)); }\n")
        return self.replay(technique, script)

    def test_a_wrong_move_then_a_failed_read_then_a_passing_retry_fails(self):
        # Move 1 read the screen behind; the read of move 2 failed. The spec
        # held the walk walkSoFar found wrong.
        for technique, behind in (("C08", "Share trip, button"), ("C09", "Back, button"),
                                  ("C10", "Back, button"), ("C11", "Back button"), ("C14", "Back button")):
            with self.subTest(technique):
                text, status = self.walk(technique, [[behind]])
                self.assertTrue(result(text).startswith("Result: FAIL"), technique)
                self.assertEqual(status, 1)
                self.assertIn("### `good-material-moves` (chromium)", retried(text))
                self.assertIn(f"| 1 | wrong | {'move 1: ' if technique in ('C11', 'C14') else ''}{behind}",
                              retried(text))

    def test_a_wrong_move_then_a_notification_then_a_failed_read_is_rescued(self):
        # Codex, round 2: a wrong move, then a move with a notification read
        # with page speech, then a failed read. judgeWalk calls that walk
        # spoiled, whatever else it holds, and so does the held record.
        for technique in ("C09", "C10", "C11", "C14"):
            with self.subTest(technique):
                text, status = self.walk(technique, [["Back, button"], [MIXED]])
                self.assertTrue(result(text).startswith("Result: PASS"), technique)
                self.assertEqual(status, 0)
                self.assertIn("| 1 | incomplete (incomplete-notification) | ", retried(text))

    def test_c10s_handle_read_then_a_failed_read_then_a_passing_retry_fails(self):
        # Codex, round 3: the drag handle, outside good-material's modal
        # dialog, read on a move, then a failed read; a notification after
        # it still spoils the walk.
        text, status = self.walk("C10", [["Dismiss button"]])
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertIn("| 1 | wrong | Dismiss button", retried(text))
        text, status = self.walk("C10", [["Dismiss button"], [MIXED]])
        self.assertTrue(result(text).startswith("Result: PASS"))
        lines = records("C10", "console.log(w.walkSoFar('bad-unnamed', [], ['Dismiss button']));\n")
        self.assertEqual(lines[0], "null")
        lines = records("C10", (
            "const m = ['Dismiss button', 'By distance button'];\n"
            "console.log(w.walkSoFar('good-material', [], m).verdict, w.judgeWalk('good-material', [], m).verdict);\n"))
        self.assertEqual(lines[0], "wrong wrong")

    def test_a_clean_wrong_move_after_a_right_one_still_fails(self):
        for technique, first in (("C11", "heading level 3 Moderate"), ("C14", "Date button")):
            with self.subTest(technique):
                text, status = self.walk(technique, [[first], ["Back button"]])
                self.assertTrue(result(text).startswith("Result: FAIL"), technique)

    def test_the_opening_judged_then_a_failed_page_read_is_kept(self):
        for technique in SHAPES:
            with self.subTest(technique):
                state = "'not read'" if technique in ("C08", "C09", "C10") else \
                    "{ isShown: 'not read', focus: 'not read', expanded: 'not read' }"
                text, status = self.replay(technique, (
                    "log.hold('opened', w.openedRecord('chromium', 'good-material', ['Back button'], "
                    f"{state}, {{ verdict: 'wrong', reason: 'w' }}));\n"))
                self.assertTrue(result(text).startswith("Result: FAIL"), technique)
                self.assertIn("| 1 | wrong | Back button [shown: not read", retried(text))


@unittest.skipUnless(NODE, "needs node")
class TheEarlyJudgesAgreeWithTheWalkJudges(unittest.TestCase):
    """judgeMove (C11, C14) and wrongSoFar (C08, C09, C10) are what
    judgeWalk itself applies: a move or a prefix they find wrong leaves the
    whole walk wrong, whatever comes after."""

    def test_a_wrong_move_makes_the_walk_wrong(self):
        lines = records("C11", (
            "const m = [['Back button'], ['heading level 3 Moderate']];\n"
            "console.log(w.judgeMove('good-material', 0, m[0]).verdict, w.judgeWalk('good-material', [], m).verdict);\n"
            "console.log(w.judgeMove('good-material', 1, ['x']) === null ? 'null' : 'judged');\n"))
        self.assertEqual(lines[0], "wrong wrong")
        lines = records("C14", (
            "const m = [['Back button'], ['Size button']];\n"
            "console.log(w.judgeMove('good-anchor', 0, m[0]).verdict, w.judgeWalk('good-anchor', m).verdict);\n"))
        self.assertEqual(lines[0], "wrong wrong")

    def test_the_screen_behind_makes_the_walk_wrong(self):
        for technique, args, walk in (("C08", "[], m", "[], m"), ("C09", "[], m", "[], m"),
                                      ("C10", "'good-material', [], m", "'good-material', [], m")):
            with self.subTest(technique):
                lines = records(technique, (
                    "const m = ['Back, button'];\n"
                    f"console.log(w.wrongSoFar({args}).verdict, w.judgeWalk({walk}).verdict);\n"))
                self.assertEqual(lines[0], "wrong wrong")
        # bad-persistent reads the screen behind on purpose.
        lines = records("C10", "console.log(w.wrongSoFar('bad-persistent', [], ['Back, button']));\n")
        self.assertEqual(lines[0], "null")


@unittest.skipUnless(NODE, "needs node")
class AGroupVoiceOverNeverEntersIsIncomplete(unittest.TestCase):
    """The coordinator, after C08's and C10's recordings of 2026-12-11: an
    interact (VO-Shift-Down) that did not take left the walk outside the
    group, and the attempt was judged wrong. Whether it took is read from
    VoiceOver's cursor bounds, never from the speech; it is tried again, at
    most three times; a walk that never enters ends incomplete, and the
    attempt fails, so a run whose every attempt ends so fails."""

    def test_the_cursor_must_move_to_a_smaller_rectangle_inside_the_old(self):
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                lines = records(technique, (
                    "const g = '100, 100, 500, 400';\n"
                    "for (const after of ['120, 110, 300, 140', '100, 100, 500, 400', '90, 110, 300, 140', "
                    "'0, 0, 800, 600', 'not a rectangle', '', '120, 110, 120, 110']) "
                    "console.log(w.enteredGroup(g, after));\n"
                    "console.log(w.enteredGroup('', '1, 1, 2, 2'));\n"))
                self.assertEqual(lines, ["true", "false", "false", "false", "false", "false", "true", "false"])

    def entry(self, technique, bounds, heard):
        """enterGroup with `bounds`, the cursor's bounds read in turn, and
        `heard`, what each interact heard: what it resolves to, and how
        many interacts were made."""
        return json.loads(records(technique, (
            f"const bounds = {json.dumps(bounds)}; const heard = {json.dumps(heard)};\n"
            "let b = 0; let i = 0;\n"
            "const entry = await w.enterGroup({ bounds: async () => bounds[b++], interact: async () => heard[i++] });\n"
            "console.log(JSON.stringify({ entered: entry.entered, interacts: i, tries: entry.tries.length }));\n"))[0])

    def test_an_interact_that_did_not_take_is_tried_again_at_most_three_times(self):
        g, item = "100, 100, 500, 400", "120, 110, 300, 140"
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                self.assertEqual(self.entry(technique, [g] * 6, [[]] * 3),
                                 {"entered": False, "interacts": 3, "tries": 3})
                self.assertEqual(self.entry(technique, [g, g, g, item], [[], ["Cancel button"]]),
                                 {"entered": True, "interacts": 2, "tries": 2})

    def test_the_speech_does_not_decide_whether_it_took(self):
        g, item = "100, 100, 500, 400", "120, 110, 300, 140"
        summary = "Share Ridge loop and 3 more items group"
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                # The group's summary heard, but the cursor went inside: took.
                self.assertTrue(self.entry(technique, [g, item], [[summary]])["entered"])
                # An item's speech heard, but the cursor stayed: did not take.
                self.assertFalse(self.entry(technique, [g] * 6, [["heading level 2 Share Ridge loop"]] * 3)["entered"])

    def test_a_walk_that_never_entered_is_incomplete_with_every_try_shown(self):
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                line = records(technique, (
                    "const tries = [1, 2, 3].map(() => ({ heard: ['x group'], before: '1, 1, 9, 9', after: '1, 1, 9, 9', entered: false }));\n"
                    "console.log(w.movesRecord('chromium', 'bad-overlay', ['x group'], w.groupNotEntered(), tries));\n"))[0]
                self.assertTrue(line.startswith(f"{technique}VO chromium bad-overlay-moves [verdict incomplete] | x group; "
                                                "interact 1: not entered (cursor 1, 1, 9, 9 then 1, 1, 9, 9): x group; "
                                                "interact 2: not entered"), line)
                self.assertIn("interact 3: not entered", line)
                self.assertIn("(incomplete: VoiceOver did not enter the group", line)

    def test_a_run_whose_every_attempt_never_entered_fails(self):
        # Each attempt ends incomplete and fails its test (the spec throws
        # after printing the record), so Playwright, its retries spent,
        # exits 1, and the run fails though no attempt was judged wrong.
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                lines = records(technique, (
                    "const t = [{ heard: [], before: '1, 1, 9, 9', after: '1, 1, 9, 9', entered: false }];\n"
                    "for (const a of [0, 1, 2]) console.log(withAttempt(w.movesRecord('chromium', 'bad-overlay', "
                    "[], w.groupNotEntered(), t), a));\n"))
                text, status = generate(technique, lines, returncode=1, failed=["bad-overlay"])
                self.assertTrue(result(text).startswith("Result: FAIL"))
                self.assertEqual(status, 1)
                self.assertNotIn("| wrong |", retried(text))
                self.assertIn("| 3 | incomplete |", retried(text))

    def test_each_spec_walks_through_groupwalk_with_the_cursor_bounds(self):
        # Every interact goes through groupWalk's enter, whose tries are
        # read from cursorBounds.
        for name in ("c08_modal_dialog_vo.spec.js", "c10_bottom_sheet_vo.spec.js"):
            with self.subTest(name):
                with open(os.path.join(VO, name)) as f:
                    src = f.read()
                self.assertIn("bounds: cursorBounds", src)
                self.assertIn("groupWalk({", src)
                self.assertEqual(src.count("voiceOver.interact()"), src.count("enter(() => voiceOver.interact())"))

    def run_walk(self, technique, script, slug="bad-overlay"):
        """A first attempt run by `script` with groupWalk's `walk` over the
        technique's own walkSoFar and movesRecord, and the stand-in fakes
        `bounds` (an array read in turn; an Error entry is thrown) and
        `heard` (what each command hears in turn), then afterEach as
        Playwright runs it after a failure, then a second attempt with
        every row right; through the tool. Returns the tool's text and
        status, and the first attempt's lines."""
        rows, _, _, _ = SHAPES[technique]
        so_far = "w.walkSoFar('{0}', [], m)".format(slug) if technique == "C10" else "w.walkSoFar([], m)"
        code = (f"import * as w from {json.dumps(os.path.join(VO, technique.lower() + '_vo_walks.js'))};\n"
                f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
                f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
                "let hook = null;\n"
                "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry: 0 }) };\n"
                "const begin = keepAttempts(test, w.abortedRecord);\n"
                "const right = { verdict: 'right', reason: 'r' };\n"
                "const log = begin('chromium', 'good-material');\n"
                "let b = 0; let h = 0;\n"
                "const next = (list, i) => { const v = list[i]; if (v instanceof Error) throw v; return v; };\n"
                + script +
                "const walk = w.groupWalk({ hear: async () => next(heard, h++), bounds: async () => next(bounds, b++),\n"
                f"  soFar: (m) => {so_far}, record: (m, v, t) => w.movesRecord('chromium', 'good-material', m, v, t), log }});\n"
                "let error = null;\n"
                "try { await steps(walk); } catch (e) { error = e; }\n"
                "console.log('---');\n"
                "hook({}, { status: 'failed', error: { message: error?.message ?? 'x' }, project: { name: 'chromium' }, title: 'voiceover reads good-material', retry: 0 });\n"
                + rows + "rows(1, right).forEach((l) => console.log(l));\n")
        run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
        out = run.stdout.splitlines()
        first = [l for l in out if "[attempt 1]" in l]
        lines = [l for l in out if l != "---"]
        text, status = generate(technique, lines, returncode=0, failed=["good-material"])
        return text, status, first

    G, ITEM = "100, 100, 500, 400", "120, 110, 300, 140"

    def test_a_failed_read_while_entering_leaves_the_attempt_incomplete(self):
        # Codex, on the group retry: an interact heard 'Back button', the
        # cursor did not move, and the read of the bounds before the second
        # try failed. Nothing heard while entering is judged: the attempt is
        # incomplete, and a passing retry passes.
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                text, status, first = self.run_walk(technique, (
                    f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, new Error('VoiceOver could not be read')];\n"
                    "const heard = [['Back button']];\n"
                    "const steps = (walk) => walk.enter(() => 'interact');\n"))
                self.assertTrue(result(text).startswith("Result: PASS"), "\n".join(first))
                self.assertEqual(status, 0)
                self.assertNotIn("| wrong |", retried(text))
                self.assertIn("| 1 | incomplete | (nothing new); interact 1: not entered (cursor "
                              f"{self.G} then {self.G}): Back button", retried(text))
                self.assertIn("the attempt stopped while entering the group", retried(text))

    def test_a_walk_that_never_enters_prints_incomplete_and_throws(self):
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                text, status, first = self.run_walk(technique, (
                    f"const bounds = Array(6).fill({json.dumps(self.G)});\n"
                    "const heard = [['Back button'], [], ['Share Ridge loop and 3 more items group']];\n"
                    "const steps = (walk) => walk.enter(() => 'interact');\n"))
                self.assertEqual(len(first), 1, first)
                self.assertIn("-moves [verdict incomplete] [attempt 1] | ", first[0])
                self.assertIn("interact 3: not entered", first[0])
                self.assertIn("VoiceOver did not enter the group", first[0])
                self.assertTrue(result(text).startswith("Result: PASS"))

    def test_once_inside_the_moves_are_judged_as_before(self):
        # Entered on the second try; a move then reads the screen behind:
        # wrong, held, and kept when the next read fails.
        for technique, behind in (("C08", "Share trip, button"), ("C10", "Back, button")):
            with self.subTest(technique):
                text, status, first = self.run_walk(technique, (
                    f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.ITEM)}];\n"
                    f"const heard = [[], ['heading level 2 x'], [{json.dumps(behind)}], new Error('VoiceOver could not be read')];\n"
                    "const steps = async (walk) => { await walk.enter(() => 'interact'); await walk.move(() => 'next'); await walk.move(() => 'next'); };\n"))
                self.assertTrue(result(text).startswith("Result: FAIL"), "\n".join(first))
                self.assertIn(f"| 1 | wrong | heading level 2 x / {behind}; interact 1: not entered", retried(text))

    def test_what_a_try_that_did_not_take_heard_is_never_judged(self):
        # Codex, on the group retry: the first try heard something, the
        # cursor stayed; the second entered. What the first heard is shown
        # in its try, and neither a wrong reading nor the parts the judge
        # wants, heard there, decide the walk.
        for technique, behind in (("C08", "Share trip, button"), ("C10", "Back, button")):
            with self.subTest(technique):
                text, status, first = self.run_walk(technique, (
                    f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.ITEM)}];\n"
                    f"const heard = [[{json.dumps(behind)}], ['heading level 2 x'], new Error('VoiceOver could not be read')];\n"
                    "const steps = async (walk) => { await walk.enter(() => 'interact'); await walk.move(() => 'next'); };\n"))
                self.assertTrue(result(text).startswith("Result: PASS"), "\n".join(first))
                self.assertNotIn("| wrong |", retried(text))
        parts = ["heading level 2 Share Ridge loop", "Anyone with the link can see the route and the campsites.",
                 "Cancel button", "Copy link button"]
        lines = records("C08", (
            "const log = { hold() {}, drop() {}, print() {}, done() {} };\n"
            f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.ITEM)}];\n"
            f"const heard = [{json.dumps(parts)}, ['x'], [], [], [], [], [], []];\n"
            "let b = 0; let h = 0;\n"
            "const walk = w.groupWalk({ hear: async () => heard[h++], bounds: async () => bounds[b++],\n"
            "  soFar: (m) => w.walkSoFar([], m), record: () => '', log });\n"
            "await walk.enter(() => 'interact');\n"
            "for (let i = 0; i < 6; i++) await walk.move(() => 'next');\n"
            "console.log(JSON.stringify(walk.moves), w.judgeWalk([], walk.moves).verdict);\n"))
        self.assertEqual(lines[0], '["x"] wrong')

    def test_a_failed_move_after_entering_keeps_the_tries(self):
        # Codex, on the group retry: a move failing after the group was
        # entered must not lose the tries and their bounds.
        for technique in ("C08", "C10"):
            with self.subTest(technique):
                text, status, first = self.run_walk(technique, (
                    f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.G)}, {json.dumps(self.ITEM)}];\n"
                    "const heard = [['zz'], ['yy'], new Error('VoiceOver could not be read')];\n"
                    "const steps = async (walk) => { await walk.enter(() => 'interact'); await walk.move(() => 'next'); };\n"))
                shown = retried(text)
                self.assertIn("interact 1: not entered", shown, "\n".join(first))
                self.assertIn("interact 2: entered", shown)
                self.assertIn("after VoiceOver entered the group, before the walk ended", shown)
                self.assertNotIn("| wrong |", shown)

    def test_moves_already_wrong_before_the_group_stay_wrong(self):
        # C10: a move read the screen behind before the group was offered;
        # the walk then never entered. Wrong whatever came after, it stands.
        text, status, first = self.run_walk("C10", (
            f"const bounds = Array(6).fill({json.dumps(self.G)});\n"
            "const heard = [['Back, button'], [], [], []];\n"
            "const steps = async (walk) => { await walk.move(() => 'next'); await walk.enter(() => 'interact'); };\n"),
            slug="bad-unnamed")
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertIn("-moves [verdict wrong] [attempt 1] | Back, button; interact 1", first[0])

    def test_moves_already_wrong_keep_the_tries_when_a_read_fails(self):
        # Codex, on the group retry: wrong before the group, one interact
        # that did not take, then the cursor read failed. The wrong record
        # held shows that try too.
        text, status, first = self.run_walk("C10", (
            f"const bounds = [{json.dumps(self.G)}, {json.dumps(self.G)}, new Error('no cursor')];\n"
            "const heard = [['Back, button'], ['zz']];\n"
            "const steps = async (walk) => { await walk.move(() => 'next'); await walk.enter(() => 'interact'); };\n"),
            slug="bad-unnamed")
        self.assertTrue(result(text).startswith("Result: FAIL"))
        self.assertIn("-moves [verdict wrong] [attempt 1] | Back, button; interact 1: not entered", first[0])
        self.assertIn(": zz", first[0])


if __name__ == "__main__":
    unittest.main()

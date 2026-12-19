"""F11's web VoiceOver moves through tool/voiceover_web.py, with every
attempt kept (Codex, F11 round 1, findings 1 and 2).

The spec judges the moves from the start thumb after each capture and holds
that verdict (holdMoves in web_tests/vo/f11_vo_walks.js) before it awaits the
next move, so that an attempt stopped by a failed capture still prints what
it heard. These tests run F11's own record functions and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`: a first attempt on good-material, then a retry in which every row
of every walk is right, and feed the lines to the tool. A wrong move must
fail the run whatever follows it, a failed capture, a move that heard only
VoiceOver's hint, or a notification; an attempt that is only incomplete is
rescued by the retry. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

# The walks file under test; F11_WALKS names another copy, for a mutation
# check (the default is the spec's own).
WALKS = os.environ.get("F11_WALKS") or os.path.join(VO, "f11_vo_walks.js")

SLUGS = ["good-material", "bad-merged", "bad-percent-value", "plain-flutter-shape",
         "plain-labelled-thumbs"]
TEXT_HINT = ("You are currently on a selectable text, inside of web content. To exit this web "
             "area, press Control-Option-Shift-Up Arrow.")


def run(first_attempt):
    """The lines of a first attempt on good-material, its start thumb read
    right, then the script `first_attempt`, with `w` (f11_vo_walks.js) and
    `log` from keepAttempts, then the attempt's end as a failed test; then a
    second attempt in which every row of every walk is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "let log = begin('chromium', 'good-material');\n"
            "log.print(w.record('chromium', 'good-material-start', ['$200 slider Price group'], right));\n"
            + first_attempt +
            "await hook({}, { status: 'failed', error: { message: 'the capture failed' } });\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  log = begin('chromium', slug);\n"
            "  log.print(w.record('chromium', `${slug}-start`, ['x slider'], right));\n"
            "  log.print(w.record('chromium', `${slug}-moves`, ['Changes: 0'], right), 'moves');\n"
            "  log.print(w.record('chromium', `${slug}-tab`, ['x slider'], right));\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def moves_then_failed_capture(moves):
    """The moves `moves`, each held as the spec holds it after its capture
    (holdMoves), then a capture that throws."""
    return ("const moves = [];\n"
            f"for (const m of {json.dumps(moves)}) {{\n"
            "  moves.push(m);\n"
            "  w.holdMoves({ browser: 'chromium', slug: 'good-material', moves, log });\n"
            "}\n")


def complete_walk(moves):
    """The moves `moves`, held after each capture, then the whole walk
    judged and printed in place of the held record, and the attempt ended,
    as the spec does before its assertions fail the test."""
    return (moves_then_failed_capture(moves)
            + "log.print(w.record('chromium', 'good-material-moves', moves.map((m) => m.join(' + ') || '(nothing)'), "
              "w.judgeMoves('good-material', moves)), 'moves');\n"
            + "log.done();\n")


def polling_fails_after(phrases, hold):
    """A capture through F11's capture (f11_vo_walks.js) that reads
    `phrases` one a poll, each held by the JavaScript `hold` (a function of
    the capture so far) as the spec holds it, and whose polling wait throws
    after the last of them: the capture never returns."""
    return ("let polls = 0;\n"
            f"const said = ['', ...{json.dumps(phrases)}];\n"
            "const readPhrase = async () => said[Math.min(polls, said.length - 1)];\n"
            "const wait = async () => { polls += 1; if (polls >= said.length) throw new Error('page.waitForTimeout: the page closed'); };\n"
            "try {\n"
            f"  await w.capture({{ readPhrase, wait, action: async () => {{}}, ms: 60000, onPhrase: {hold} }});\n"
            "} catch (e) {}\n")


def run_tool(script):
    return generate("F11", run(script), returncode=0, failed=["good-material"])


@unittest.skipUnless(NODE, "needs node")
class AWrongMoveSurvivesAFailedCapture(unittest.TestCase):
    def test_the_held_moves_are_printed_wrong_before_the_aborted_record(self):
        lines = run(moves_then_failed_capture([["Back button"]]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertEqual(len(first), 3, first)
        self.assertTrue(first[1].startswith(
            "F11VO chromium good-material-moves [verdict wrong] [attempt 1] | Back button"), first[1])
        self.assertTrue(first[2].startswith("F11VO chromium good-material [aborted] [attempt 1] | "))

    def test_a_wrong_move_then_a_failed_capture_then_a_passing_retry_fails(self):
        text, status = run_tool(moves_then_failed_capture([["Back button"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-material-moves` (chromium)", retried(text))
        self.assertIn("| 1 | wrong | Back button", retried(text))

    def test_a_wrong_move_after_a_right_one_then_a_failed_capture_fails(self):
        text, status = run_tool(moves_then_failed_capture([["$600 slider"], ["Back button"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_right_moves_then_a_failed_capture_are_incomplete_and_rescued(self):
        text, status = run_tool(moves_then_failed_capture([["$600 slider"], ["end of Price group"]]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | $600 slider / end of Price group", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongMoveSurvivesAnUnknownMove(unittest.TestCase):
    def test_a_hint_only_move_then_a_wrong_move_then_a_passing_retry_fails(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], [TEXT_HINT], ["Back button"], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_a_notification_spoiled_move_then_a_wrong_move_then_a_passing_retry_fails(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], ["Claude, Done end of Price group"], ["Back button"], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_hint_only_move_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], ["end of Price group"], [TEXT_HINT], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongPhraseSurvivesAPollingFailure(unittest.TestCase):
    """Codex, F11 round 2: a forbidden phrase is held as soon as it is
    captured, before the polling, which then throws."""

    MOVE = "(sofar) => w.holdMoves({ browser: 'chromium', slug: 'good-material', moves: [...moves, sofar], log })"

    def moves_capture(self, prior, phrases):
        return ("const moves = [];\n"
                f"for (const m of {json.dumps(prior)}) {{ moves.push(m); "
                "w.holdMoves({ browser: 'chromium', slug: 'good-material', moves, log }); }\n"
                + polling_fails_after(phrases, self.MOVE))

    def test_a_forbidden_phrase_then_a_polling_failure_then_a_passing_retry_fails(self):
        text, status = run_tool(self.moves_capture([["$600 slider"]], ["Back button"]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | $600 slider / Back button", retried(text))

    def test_the_held_record_names_the_phrase_before_the_aborted_record(self):
        lines = run(self.moves_capture([], ["Back button"]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertTrue(first[1].startswith(
            "F11VO chromium good-material-moves [verdict wrong] [attempt 1] | Back button"), first)
        self.assertTrue(first[2].startswith("F11VO chromium good-material [aborted] [attempt 1] | "))

    def test_a_right_phrase_then_a_polling_failure_is_incomplete_and_rescued(self):
        text, status = run_tool(self.moves_capture([], ["$600 slider"]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | $600 slider", retried(text))

    def test_a_forbidden_phrase_on_tab_then_a_polling_failure_fails(self):
        hold = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
        text, status = run_tool(polling_fails_after(["$600 slider", "Back button"], hold))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-material-tab` (chromium)", retried(text))

    def test_a_missing_thumb_is_not_judged_before_the_capture_ends(self):
        # "Price group" alone is allowed so far: the thumb's reading may
        # still come, so the stopped capture is incomplete, not wrong.
        hold = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
        text, status = run_tool(polling_fails_after(["Price group"], hold))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


def capture_script(baseline, phrases, hold, fail):
    """F11's capture with VoiceOver's phrase `baseline` before the action,
    then `phrases`, one a poll, each new one held by `hold`; with `fail`,
    the polling wait throws after the last, and otherwise the capture ends
    there (its clock runs out) and `result` is what it returned."""
    return ("let polls = 0; let result = null;\n"
            f"const said = [{json.dumps(baseline)}, ...{json.dumps(phrases)}];\n"
            "const readPhrase = async () => said[Math.min(polls, said.length - 1)];\n"
            "const wait = async () => { polls += 1; "
            + ("if (polls >= said.length) throw new Error('page.waitForTimeout: the page closed'); };\n" if fail
               else "};\n")
            # The clock is the number of polls: the first poll reads the
            # baseline again, then one phrase a poll.
            + "const now = () => polls;\n"
            "try {\n"
            f"  result = await w.capture({{ readPhrase, wait, action: async () => {{}}, ms: said.length, now, onPhrase: {hold} }});\n"
            "} catch (e) {}\n")


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    return subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                          check=True).stdout


@unittest.skipUnless(NODE, "needs node")
class AReturnToTheBaselineIsCaptured(unittest.TestCase):
    """Codex, F11 round 2: the phrase from before the action is left out
    only while it is unchanged; VoiceOver coming back to it later, the
    start thumb read again after Tab, is a phrase of the capture."""

    TAB = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
    SEQUENCE = ("$200 slider", ["$600 slider", "$200 slider"])

    def test_the_capture_keeps_the_return_and_tab_is_judged_wrong(self):
        out = node("const log = { hold() {} };\n"
                   + capture_script(self.SEQUENCE[0], self.SEQUENCE[1], self.TAB, fail=False)
                   + "console.log(JSON.stringify(result.phrases));\n"
                   "console.log(w.judgeTab('good-material', result.phrases).verdict);\n")
        phrases, verdict = out.strip().splitlines()
        self.assertEqual(json.loads(phrases), ["$600 slider", "$200 slider"])
        self.assertEqual(verdict, "wrong")

    def test_the_unchanged_baseline_alone_is_left_out(self):
        out = node("const log = { hold() {} };\n"
                   + capture_script("$200 slider", ["$200 slider", "$600 slider", "$600 slider"], self.TAB,
                                    fail=False)
                   + "console.log(JSON.stringify(result.phrases));\n")
        self.assertEqual(json.loads(out), ["$600 slider"])

    def test_the_return_then_a_polling_failure_then_a_passing_retry_fails(self):
        text, status = run_tool(capture_script(self.SEQUENCE[0], self.SEQUENCE[1], self.TAB, fail=True))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | $600 slider / $200 slider", retried(text))

    def test_a_move_back_to_the_start_thumb_then_a_polling_failure_fails(self):
        move = ("(sofar) => w.holdMoves({ browser: 'chromium', slug: 'good-material', "
                "moves: [sofar], log })")
        text, status = run_tool(capture_script("$200 slider Price group", ["$600 slider", "$200 slider Price group"],
                                               move, fail=True))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)


if __name__ == "__main__":
    unittest.main()

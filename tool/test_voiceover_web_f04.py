"""F04's web VoiceOver walks through tool/voiceover_web.py, with every
attempt kept and failures injected (the principal's note from Codex's
review of F11, F12 and F17).

The spec holds a walk that is already wrong as soon as the phrase that makes
it wrong arrives (holdWalk in web_tests/vo/f04_vo_walks.js, through
keepAttempts' log.hold), before it awaits the next read or move, so an
attempt stopped by a later failure still prints what it heard. These tests
run F04's own walkToEnd, holdWalk, judgeWalk and records and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, as the spec runs them: a first attempt on good-address whose moves
come from a script and may throw, then a retry in which every walk is
right, and feed the lines to the tool. Wrong speech must fail the run
whatever follows it (a move that throws before it says anything, a read
that throws after the phrase, a later notification or a later stop that
caught only help); an attempt that was only right so far, or only
incomplete, is rescued by the retry. No process is started for the tool,
as in tool/test_voiceover_web_attempt_records.py, whose helpers are used.

The F04 spec has no liveness capture: the only other read before the walk
is the wait for VoiceOver to go quiet on Back, before anything is held."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-address", "good-new-account", "good-one-time-code", "good-cupertino",
         "bad-autofill-off", "bad-wrong-hint", "bad-no-group"]
FIELD_HELP = ("You are currently on a text field, inside of web content. To enter text in this "
              "field, type. To exit this web area, press Control-Option-Shift-Up Arrow.")
TEXT_HELP = ("You are currently on a selectable text, inside of web content. To exit this web area, "
             "press Control-Option-Shift-Up Arrow.")
NOTE = "Claude, Build finished group, To open the notifications menu, press Control-Option-N."
# The walk of good-address up to its first field, as VoiceOver reads it.
OPENING = [["heading level 1 Address fields with their purposes, in one autofill group"],
           ["Good example for Autofill and input purpose. Material."],
           ["heading level 2 Example"]]
RIGHT = OPENING + [["Full name edit text", FIELD_HELP], ["Street address edit text"], ["City edit text"],
                   ["State or region edit text"], ["Postal code edit text"], ["Changes: 0"]]


def run(moves, fail=None):
    """The lines of a first attempt on good-address whose moves are `moves`
    (each a list of phrases, said one at a time, the cursor moving one place
    a move), walked as the spec walks, then, if `fail` is "next-move", a move
    that throws before it says anything, or if "after-phrase", the last move
    throws after its last phrase, before its read of the cursor; without
    `fail` the walk ends (two moves that neither move nor speak) and is
    judged and printed as the spec does. An attempt that threw ends as a
    failed test. Then a second attempt in which every walk is right."""
    walks = os.path.join(VO, "f04_vo_walks.js")
    code = (f"import * as w from {json.dumps(walks)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            f"const moves = {json.dumps(moves)};\n"
            f"const fail = {json.dumps(fail)};\n"
            "let n = 0;\n"
            "const move = async (onPhrase) => {\n"
            "  if (n >= moves.length) {\n"
            "    if (fail === 'next-move') throw new Error('voiceOver.next: VoiceOver stopped');\n"
            "    n += 1; return { phrases: [], position: moves.length };\n"
            "  }\n"
            "  const phrases = moves[n];\n"
            "  for (let k = 1; k <= phrases.length; k++) onPhrase(phrases.slice(0, k));\n"
            "  n += 1;\n"
            "  if (fail === 'after-phrase' && n === moves.length) throw new Error('page.waitForTimeout: the page closed');\n"
            "  return { phrases, position: n };\n"
            "};\n"
            "let log = begin('chromium', 'good-address');\n"
            "try {\n"
            "  const walk = await w.walkToEnd({ move, start: 0,\n"
            "    onStops: (stops) => w.holdWalk({ browser: 'chromium', slug: 'good-address', stops, log }) });\n"
            "  const judged = w.judgeWalk('good-address', walk.stops, walk.reachedEnd);\n"
            "  log.print(w.record('chromium', 'good-address', walk.stops, judged), 'walk');\n"
            "  log.done();\n"
            "  await hook({}, { status: judged.verdict === 'right' ? 'passed' : 'failed' });\n"
            "} catch (e) {\n"
            "  await hook({}, { status: 'failed', error: { message: e.message } });\n"
            "}\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  log = begin('chromium', slug);\n"
            "  const stops = [['heading level 2 Example'], ...w.EXPECTED[slug].map((p) => [p])];\n"
            "  log.print(w.record('chromium', slug, stops, w.judgeWalk(slug, stops, true)), 'walk');\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def run_tool(moves, fail=None):
    return generate("F04", run(moves, fail), returncode=0, failed=["good-address"])


def first(lines):
    return [l for l in lines if "[attempt 1]" in l]


@unittest.skipUnless(NODE, "needs node")
class TheRetryOfARightWalkPasses(unittest.TestCase):
    """The positive control, through the same path: every attempt right."""

    def test_a_right_first_attempt_passes(self):
        text, status = run_tool(RIGHT)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | right |", retried(text))
        self.assertNotIn("| 1 | wrong", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongStopSurvivesAFailure(unittest.TestCase):
    WRONG = OPENING + [["Full name edit text"], ["Street address"]]

    def test_wrong_speech_then_a_failed_move_then_a_passing_retry_fails(self):
        text, status = run_tool(self.WRONG, "next-move")
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_wrong_speech_then_a_failed_read_in_the_same_move_then_a_passing_retry_fails(self):
        text, status = run_tool(self.WRONG, "after-phrase")
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_a_wrong_phrase_after_a_right_one_in_the_same_move_is_held(self):
        moves = OPENING + [["Full name edit text", "Street address edit text"]]
        text, status = run_tool(moves, "after-phrase")
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_the_held_record_comes_before_the_aborted_record(self):
        lines = first(run(self.WRONG, "after-phrase"))
        self.assertEqual(len(lines), 2, lines)
        self.assertTrue(lines[0].startswith("F04VO chromium good-address [verdict wrong] [attempt 1] | "), lines[0])
        self.assertTrue(lines[0].endswith("/ Street address"), lines[0])
        self.assertTrue(lines[1].startswith("F04VO chromium good-address [aborted] [attempt 1] | "), lines[1])


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    def test_right_speech_then_a_failed_move_is_incomplete_and_rescued(self):
        text, status = run_tool(OPENING + [["Full name edit text", FIELD_HELP]], "next-move")
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete", retried(text))

    def test_right_speech_then_a_failed_read_is_incomplete_and_rescued(self):
        text, status = run_tool(OPENING + [["Full name edit text"]], "after-phrase")
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def test_missing_stops_are_not_judged_before_the_walk_ends(self):
        # Only the first field heard, then the walk stops: the rest may
        # still have come, so the attempt is incomplete, not wrong.
        lines = first(run(OPENING + [["Full name edit text"]], "next-move"))
        self.assertEqual(len(lines), 1, lines)
        self.assertIn("[aborted]", lines[0])


@unittest.skipUnless(NODE, "needs node")
class AWrongWalkStaysWrong(unittest.TestCase):
    def test_wrong_speech_then_a_notification_then_a_passing_retry_fails(self):
        moves = RIGHT[:4] + [["Street address"], [NOTE]] + RIGHT[5:]
        text, status = run_tool(moves)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_wrong_speech_then_a_stop_that_caught_only_help_then_a_passing_retry_fails(self):
        moves = RIGHT[:4] + [["Street address"]] + RIGHT[5:-1] + [[TEXT_HELP], ["Changes: 0"]]
        text, status = run_tool(moves)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_stop_that_caught_only_help_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        moves = RIGHT[:-1] + [[TEXT_HELP], ["Changes: 0"]]
        text, status = run_tool(moves)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete", retried(text))

    def test_a_notification_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        moves = RIGHT[:4] + [["Street address edit text", NOTE]] + RIGHT[5:]
        text, status = run_tool(moves)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete", retried(text))


if __name__ == "__main__":
    unittest.main()

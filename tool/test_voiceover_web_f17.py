"""F17's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept (Codex, F17 round 1, finding 1).

The walk (`walk` in web_tests/vo/f17_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives and holds
what is already wrong (keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js)
before anything else is awaited: the next move, the polling inside a
capture, the read of the "Chosen:" line, the capture after the change that
shows capture was live. These tests run that same walk with node, on
good-material, with a stand-in for VoiceOver and the page that says chosen
phrases and throws at a chosen step, under a stand-in for Playwright's
`test`; then a retry in which every row of every example is right; and feed
the lines to the tool. Wrong speech followed by any failure must fail the
run although the retry passes; right speech followed by a failure is
incomplete, and the retry rescues it. No process is started for the tool,
as in tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-material", "good-multi", "good-cupertino", "bad-icons-unnamed",
         "bad-group-unnamed", "bad-toggle-buttons"]
HINT = "You are currently on a button. To click this button, press Control-Option-Space."
WALKS = os.path.join(VO, "f17_vo_walks.js")

# good-material's walk, every step right, as F17's recordings heard it: what
# VoiceOver says after each action of the walk, in order: the first segment
# given focus, the move back, four moves, the first segment given focus
# again, the change (silent, FL-680), the move after it that shows capture
# was live.
RIGHT = [
    ["Day button Calendar view group", HINT],
    ["Calendar view group"],
    ["Day button", HINT],
    ["Week current item button"],
    ["Month button"],
    ["Year dimmed button", "You are currently on a button. This item is dimmed."],
    ["Day button Calendar view group"],
    [],
    ["Calendar view group"],
]
NAMES = ["START", "BACK", "MOVE1", "MOVE2", "MOVE3", "MOVE4", "REFOCUS", "CHANGE", "LIVE"]
START, BACK, MOVE1, MOVE2, MOVE3, MOVE4, REFOCUS, CHANGE, LIVE = range(9)


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def run(steps, fail, chosen="Chosen: Day"):
    """The lines of a first attempt on good-material in which VoiceOver says
    `steps[i]` after the walk's action i, one phrase a poll, and which fails
    at `fail`: ("action", i), the action i throws; ("poll", i), the polling
    throws once step i's phrases have all been read; ("chosen",), the read
    of the "Chosen:" line throws; ("none",), nothing throws. Then the
    attempt's end as a failed test, and a second attempt in which every row
    of every example is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"const steps = {json.dumps(steps)};\n"
            f"const fail = {json.dumps(list(fail))};\n"
            "let step = -1; let poll = 0; let clock = 0; let last = '';\n"
            "const act = async () => {\n"
            "  step += 1; poll = 0;\n"
            "  if (fail[0] === 'action' && fail[1] === step) throw new Error(`action ${step} failed`);\n"
            "};\n"
            "const readPhrase = async () => {\n"
            "  const said = steps[step] ?? [];\n"
            "  if (step >= 0 && said.length > 0) last = said[Math.min(poll, said.length - 1)];\n"
            "  return last;\n"
            "};\n"
            "const wait = async () => {\n"
            "  poll += 1; clock += 50;\n"
            "  if (fail[0] === 'poll' && fail[1] === step && poll >= (steps[step] ?? []).length) {\n"
            "    throw new Error('page.waitForTimeout: the page closed');\n"
            "  }\n"
            "};\n"
            "const log = begin('chromium', 'good-material');\n"
            "try {\n"
            "  await w.walk({ browser: 'chromium', slug: 'good-material', log, readPhrase, wait,\n"
            "    now: () => clock, quiet: async () => {},\n"
            "    focusFirst: act, previous: act, next: act, act,\n"
            "    readChosen: async () => {\n"
            "      if (fail[0] === 'chosen') throw new Error('locator.textContent: the page closed');\n"
            f"      return {json.dumps(chosen)};\n"
            "    } });\n"
            "  await hook({}, { status: 'failed', error: { message: 'an expectation failed' } });\n"
            "} catch (e) {\n"
            "  await hook({}, { status: 'failed', error: { message: e.message } });\n"
            "}\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  const l = begin('chromium', slug);\n"
            "  for (const key of ['start', 'back', 'moves', 'change']) {\n"
            "    l.print(w.record('chromium', `${slug}-${key}`, ['x'], right), key);\n"
            "  }\n"
            "  l.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    return node(code)


def with_steps(**changes):
    """RIGHT with the steps named in `changes` (START, MOVE2, ...) replaced."""
    steps = [list(s) for s in RIGHT]
    for name, said in changes.items():
        steps[NAMES.index(name)] = said
    return steps


def run_tool(steps, fail, **kw):
    return generate("F17", run(steps, fail, **kw), returncode=0, failed=["good-material"])


def first_attempt(lines):
    return [l for l in lines if "[attempt 1]" in l]


def verdicts(lines):
    return [l.split(" [verdict ")[1].split("]")[0] for l in first_attempt(lines) if " [verdict " in l]


def section(text, key):
    """The Retried table of `key` (e.g. good-material-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    if head not in body:
        return ""
    return body.split(head, 1)[1].split("\n### ", 1)[0]


@unittest.skipUnless(NODE, "needs node")
class TheWalkItselfIsRight(unittest.TestCase):
    def test_a_walk_with_every_step_right_ends_and_prints_four_right_records(self):
        lines = run(RIGHT, ("none",))
        self.assertEqual(verdicts(lines), ["right", "right", "right", "right"], lines)
        self.assertFalse(any("[aborted]" in l for l in first_attempt(lines)), lines)


@unittest.skipUnless(NODE, "needs node")
class WrongSpeechThenAFailureFailsTheRun(unittest.TestCase):
    """Wrong speech, then a failure before the row is printed whole, then a
    retry that passes: Result FAIL, with the wrong attempt in Retried."""

    def assert_fails(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, key), retried(text))

    def test_a_wrong_move_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE1=["Back button"]), ("action", MOVE2))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_move_after_right_ones_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE2=["Week button"]), ("action", MOVE3))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_move_that_said_nothing_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE2=[]), ("action", MOVE3))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_phrase_in_a_move_then_the_polling_fails(self):
        text, status = run_tool(with_steps(MOVE2=["Week current item button", "Back button"]),
                                ("poll", MOVE2))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_first_segment_then_the_polling_fails(self):
        text, status = run_tool(with_steps(START=["Day radio button Calendar view group"]),
                                ("poll", START))
        self.assert_fails(text, status, "good-material-start")

    def test_a_wrong_move_back_then_the_polling_fails(self):
        text, status = run_tool(with_steps(BACK=["Example heading level 2"]), ("poll", BACK))
        self.assert_fails(text, status, "good-material-back")

    def test_an_announced_change_then_the_polling_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("poll", CHANGE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_read_of_the_chosen_line_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("chosen",))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_liveness_capture_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("action", LIVE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_liveness_polling_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("poll", LIVE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_of_a_segment_not_chosen_stays_wrong(self):
        # A wrong verdict is final: the "Chosen:" line read afterwards does
        # not turn it into incomplete.
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("none",),
                                chosen="Chosen: Week")
        self.assert_fails(text, status, "good-material-change")

    def test_the_held_record_comes_before_the_aborted_record(self):
        lines = first_attempt(run(with_steps(MOVE1=["Back button"]), ("action", MOVE2)))
        self.assertTrue(lines[-2].startswith(
            "F17VO chromium good-material-moves [verdict wrong] [attempt 1] | move 1: Back button"), lines)
        self.assertTrue(lines[-1].startswith("F17VO chromium good-material [aborted] [attempt 1] | "), lines)


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    """Right speech, then a failure: incomplete, and the passing retry
    rescues the run."""

    def assert_rescued(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", section(text, key), retried(text))
        self.assertNotIn("| wrong |", retried(text))

    def test_right_moves_then_the_next_move_fails(self):
        text, status = run_tool(RIGHT, ("action", MOVE3))
        self.assert_rescued(text, status, "good-material-moves")

    def test_a_right_phrase_in_a_move_then_the_polling_fails(self):
        text, status = run_tool(RIGHT, ("poll", MOVE2))
        self.assert_rescued(text, status, "good-material-moves")

    def test_only_a_hint_in_a_move_then_the_polling_fails(self):
        # Missing speech is judged only once the capture has ended.
        text, status = run_tool(with_steps(MOVE3=[HINT]), ("poll", MOVE3))
        self.assert_rescued(text, status, "good-material-moves")

    def test_a_right_first_segment_then_the_polling_fails(self):
        text, status = run_tool(RIGHT, ("poll", START))
        self.assert_rescued(text, status, "good-material-start")

    def test_a_silent_change_then_the_read_of_the_chosen_line_fails(self):
        text, status = run_tool(RIGHT, ("chosen",))
        self.assert_rescued(text, status, "good-material-change")

    def test_a_silent_change_then_the_liveness_capture_fails(self):
        text, status = run_tool(RIGHT, ("action", LIVE))
        self.assert_rescued(text, status, "good-material-change")


@unittest.skipUnless(NODE, "needs node")
class TheChosenLineIsHeldOnceRead(unittest.TestCase):
    """The walk's one observation that is not speech: the "Chosen:" line,
    read after the change. A line that does not read the first segment
    chosen is incomplete in judgeChange, never wrong (VoiceOver's press may
    not have reached the page), so it cannot fail the run; it is held as
    soon as it is read, so that an attempt stopped by the liveness capture
    shows it, and judged the same as on a walk that ends."""

    def test_a_line_not_chosen_then_the_liveness_capture_fails_is_held_with_it(self):
        lines = first_attempt(run(RIGHT, ("action", LIVE), chosen="Chosen: Week"))
        held = next(l for l in lines if "good-material-change" in l)
        self.assertIn("[verdict incomplete]", held)
        self.assertIn("; then Chosen: Week (incomplete:", held)
        self.assertIn('the segment was not chosen: "Chosen: Week"', held)

    def test_a_line_not_chosen_on_a_walk_that_ends_is_judged_the_same(self):
        lines = first_attempt(run(RIGHT, ("none",), chosen="Chosen: Week"))
        row = next(l for l in lines if "good-material-change" in l)
        self.assertIn("[verdict incomplete]", row)
        self.assertIn('the segment was not chosen: "Chosen: Week"', row)

    def test_a_chosen_line_then_the_liveness_capture_fails_is_incomplete_and_rescued(self):
        text, status = run_tool(RIGHT, ("poll", LIVE))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("then Chosen: Day", section(text, "good-material-change"))


@unittest.skipUnless(NODE, "needs node")
class SpeechThatReturnsToTheBaselineIsKept(unittest.TestCase):
    """Codex, F11 round 2, as an addendum to F17's round 1: only the
    unchanged phrase from before the action is left out; speech that moves
    on and then comes back to it is a new phrase, judged and held."""

    def test_capture_keeps_a_return_to_the_phrase_from_before(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const said = ['A', 'A', 'B', 'B', 'A', ''];\n"
                "let i = 0; let clock = 0;\n"
                "const out = await w.capture({ readPhrase: async () => said[Math.min(i, said.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; }, action: async () => { i = 1; },\n"
                "  ms: 300, now: () => clock });\n"
                "console.log(JSON.stringify(out));\n")
        self.assertEqual(json.loads(node(code)[0]), {"before": "A", "phrases": ["B", "A"]})

    # Move 1 ends on "Day button", the phrase from before move 2; move 2
    # reads Week, then Day again: the cursor went back.
    BACK_TO_DAY = {"MOVE1": ["Day button"], "MOVE2": ["Week current item button", "Day button"]}

    def test_a_move_that_returns_to_the_phrase_from_before_is_wrong(self):
        lines = run(with_steps(**self.BACK_TO_DAY), ("none",))
        moves = next(l for l in first_attempt(lines) if "good-material-moves" in l)
        self.assertIn("[verdict wrong]", moves)
        self.assertIn("move 2: Week current item button / Day button", moves)

    def test_a_return_to_the_phrase_from_before_then_the_polling_fails_fails_the_run(self):
        text, status = run_tool(with_steps(**self.BACK_TO_DAY), ("poll", MOVE2))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, "good-material-moves"), retried(text))


if __name__ == "__main__":
    unittest.main()

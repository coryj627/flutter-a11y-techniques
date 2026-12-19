"""F18's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept.

The walk (`walk` in web_tests/vo/f18_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives and holds
what is already wrong (keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js)
before anything else is awaited: the polling inside a capture, the next
action, the read of the "Changes:" line. These tests run that same walk with
node, with a stand-in for VoiceOver and the page that says chosen phrases and
throws at a chosen step, under a stand-in for Playwright's `test`; then a
retry in which every row of every example is right; and feed the lines to
the tool. For each kind of observation, wrong speech followed by any failure
must fail the run although the retry passes; right speech followed by a
failure is incomplete, and the retry rescues it.

The phrases each step says are read from the walks file's own FORMS, so the
tests follow the forms as recordings fix them. No process is started for the
tool, as in tool/test_voiceover_web_attempt_records.py, whose helpers are
used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-slider", "good-radio", "bad-percent", "bad-unlabelled", "bad-no-value"]
WALKS = os.environ.get("F18_WALKS", os.path.join(VO, "f18_vo_walks.js"))
NOTIFICATION = ("Claude, Review complete, Your changes are ready group, "
                "To open the notifications menu, press Control-Option-N")
WRONG = "Back button"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def forms(slug):
    """FORMS[slug] from the walks file, and MOVES[slug]."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"console.log(JSON.stringify({{ f: w.FORMS[{json.dumps(slug)}], n: w.MOVES[{json.dumps(slug)}] }}));\n")
    return json.loads(node(code)[0])


def right_steps(slug):
    """What VoiceOver says after each action of a right walk of `slug`, in
    order: the start, the change, the move back, each move."""
    f = forms(slug)["f"]
    say = lambda row: [] if row.get("silent") else [row["needs"]]
    return [say(f["start"]), say(f["change"]), say(f["back"]), *[say(m) for m in f["moves"]]]


def names(slug):
    n = forms(slug)["n"]
    return ["START", "CHANGE", "BACK", *[f"MOVE{i + 1}" for i in range(n)]]


def run(slug, steps, fail, count="Changes: 1", heard=None):
    """The lines of a first attempt on `slug` in which VoiceOver says
    `steps[i]` after the walk's action i, one phrase a poll, and which fails
    at `fail`: ("action", i), the action i throws; ("poll", i), the polling
    throws once step i's phrases have all been read; ("count",), the read
    of the "Changes:" line throws; ("none",), nothing throws. Then the
    attempt's end as a failed test, and a second attempt in which every row
    of every example is right. `heard`, by step, is what the action
    returns as heard while it ran (Guidepup's logged phrase of a VO move)."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"const steps = {json.dumps(steps)};\n"
            f"const fail = {json.dumps(list(fail))};\n"
            f"const heard = {json.dumps({str(k): v for k, v in (heard or {}).items()})};\n"
            "let step = -1; let poll = 0; let clock = 0; let last = 'Example heading level 2';\n"
            "const act = async () => {\n"
            "  step += 1; poll = 0;\n"
            "  if (fail[0] === 'action' && fail[1] === step) throw new Error(`action ${step} failed`);\n"
            "  if (!heard[step]) return undefined;\n"
            "  last = heard[step][heard[step].length - 1];\n"
            "  return { heard: heard[step] };\n"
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
            f"const log = begin('chromium', {json.dumps(slug)});\n"
            "try {\n"
            f"  await w.walk({{ browser: 'chromium', slug: {json.dumps(slug)}, log, readPhrase, wait,\n"
            "    now: () => clock, quiet: async () => {},\n"
            "    focusControl: act, press: act, previous: act, next: act,\n"
            "    readCount: async () => {\n"
            "      if (fail[0] === 'count') throw new Error('locator.textContent: the page closed');\n"
            f"      return {json.dumps(count)};\n"
            "    } });\n"
            "  await hook({}, { status: 'failed', error: { message: 'an expectation failed' } });\n"
            "} catch (e) {\n"
            "  await hook({}, { status: 'failed', error: { message: e.message } });\n"
            "}\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  const l = begin('chromium', slug);\n"
            "  for (const key of ['start', 'change', 'back', 'moves']) {\n"
            "    l.print(w.record('chromium', `${slug}-${key}`, ['x'], right), key);\n"
            "  }\n"
            "  l.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    return node(code)


def with_steps(slug, **changes):
    """The right steps of `slug` with the steps named in `changes` (START,
    MOVE2, ...) replaced."""
    steps = right_steps(slug)
    order = names(slug)
    for name, said in changes.items():
        steps[order.index(name)] = said
    return steps


def at(slug, name):
    return names(slug).index(name)


def run_tool(slug, steps, fail, **kw):
    return generate("F18", run(slug, steps, fail, **kw), returncode=0, failed=[slug])


def first_attempt(lines):
    return [l for l in lines if "[attempt 1]" in l]


def verdicts(lines):
    return [l.split(" [verdict ")[1].split("]")[0] for l in first_attempt(lines) if " [verdict " in l]


def row(lines, key):
    return [l for l in first_attempt(lines) if f" {key} [" in l]


def section(text, key):
    """The Retried table of `key` (e.g. good-slider-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    if head not in body:
        return ""
    return body.split(head, 1)[1].split("\n### ", 1)[0]


@unittest.skipUnless(NODE, "needs node")
class TheWalkItselfIsRight(unittest.TestCase):
    def test_a_right_walk_of_every_example_prints_four_right_records(self):
        for slug in SLUGS:
            with self.subTest(slug):
                lines = run(slug, right_steps(slug), ("none",))
                self.assertEqual(verdicts(lines), ["right"] * 4, lines)
                self.assertFalse(any("[aborted]" in l for l in first_attempt(lines)), lines)

    def test_every_capture_is_judged_wrong_speech_anywhere_is_a_wrong_record(self):
        # Codex, F17 round 2 (a): no capture is only recorded. A phrase that
        # is none of the forms, at any step of the walk, makes a row wrong.
        for slug in ("good-slider", "good-radio", "bad-no-value"):
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    lines = run(slug, with_steps(slug, **{name: [WRONG]}), ("none",))
                    self.assertIn("wrong", verdicts(lines), lines)


@unittest.skipUnless(NODE, "needs node")
class WrongSpeechThenAFailureFailsTheRun(unittest.TestCase):
    """Wrong speech, then a failure before the row is printed whole, then a
    retry that passes: Result FAIL, with the wrong attempt in Retried."""

    def assert_fails(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, key), retried(text))

    def test_a_wrong_start_then_the_polling_fails(self):
        text, status = run_tool("good-slider", with_steps("good-slider", START=[WRONG]), ("poll", 0))
        self.assert_fails(text, status, "good-slider-start")

    def test_a_wrong_change_then_the_polling_fails(self):
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("poll", at(s, "CHANGE")))
        self.assert_fails(text, status, "good-slider-change")

    def test_a_wrong_change_then_the_read_of_the_count_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("count",))
        self.assert_fails(text, status, "good-radio-change")

    def test_a_wrong_change_then_the_move_back_fails(self):
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("action", at(s, "BACK")))
        self.assert_fails(text, status, "good-slider-change")

    def test_an_announced_change_where_none_is_measured_then_the_move_back_fails(self):
        # bad-no-value's change is silent: any page speech there is wrong.
        s = "bad-no-value"
        text, status = run_tool(s, with_steps(s, CHANGE=["4 stars selected button"]), ("action", at(s, "BACK")))
        self.assert_fails(text, status, "bad-no-value-change")

    def test_a_wrong_change_stays_wrong_when_the_count_did_not_change(self):
        # Wrong is final: a count that shows the key did not arrive does
        # not turn it into incomplete.
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("none",), count="Changes: 0")
        self.assert_fails(text, status, "good-slider-change")

    def test_a_wrong_move_back_then_the_polling_fails(self):
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, BACK=[WRONG]), ("poll", at(s, "BACK")))
        self.assert_fails(text, status, "good-slider-back")

    def test_a_wrong_move_then_the_next_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, MOVE1=[WRONG]), ("action", at(s, "MOVE2")))
        self.assert_fails(text, status, "good-radio-moves")

    def test_a_move_that_said_nothing_then_the_next_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, MOVE1=[]), ("action", at(s, "MOVE2")))
        self.assert_fails(text, status, "good-radio-moves")

    def test_a_wrong_phrase_in_a_move_then_the_polling_fails(self):
        s = "bad-no-value"
        right = right_steps(s)[at(s, "MOVE2")]
        text, status = run_tool(s, with_steps(s, MOVE2=right + [WRONG]), ("poll", at(s, "MOVE2")))
        self.assert_fails(text, status, "bad-no-value-moves")

    def test_a_hint_heard_where_no_recording_heard_one_is_wrong(self):
        # Hints are accepted only in the row where a recording heard them.
        s = "good-slider"
        hint = ("You are currently on a slider. To start interacting with the slider, "
                "press Control-Option-Shift-Down Arrow.")
        text, status = run_tool(s, with_steps(s, MOVE2=right_steps(s)[at(s, "MOVE2")] + [hint]),
                                ("action", at(s, "MOVE3")))
        self.assert_fails(text, status, "good-slider-moves")


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    """Right speech, then a failure: incomplete, and the passing retry
    rescues the run."""

    def assert_rescued(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", section(text, key), retried(text))
        self.assertNotIn("| wrong |", retried(text))

    def test_a_right_start_then_the_polling_fails(self):
        text, status = run_tool("good-slider", right_steps("good-slider"), ("poll", 0))
        self.assert_rescued(text, status, "good-slider-start")

    def test_a_right_change_then_the_read_of_the_count_fails(self):
        text, status = run_tool("good-slider", right_steps("good-slider"), ("count",))
        self.assert_rescued(text, status, "good-slider-change")

    def test_a_silent_change_then_the_move_back_fails(self):
        s = "bad-no-value"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "BACK")))
        self.assert_rescued(text, status, "bad-no-value-change")

    def test_right_moves_then_the_next_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "MOVE3")))
        self.assert_rescued(text, status, "good-radio-moves")

    def test_a_right_phrase_in_a_move_then_the_polling_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("poll", at(s, "MOVE2")))
        self.assert_rescued(text, status, "good-radio-moves")


@unittest.skipUnless(NODE, "needs node")
class TheCountIsHeldOnceRead(unittest.TestCase):
    """The walk's one observation that is not speech: the "Changes:" line.
    A line that does not show the change is incomplete, never wrong (the key
    may not have reached the page); it is held as soon as it is read."""

    def test_a_count_not_changed_then_the_move_back_fails_is_held_with_it(self):
        s = "good-slider"
        lines = run(s, right_steps(s), ("action", at(s, "BACK")), count="Changes: 0")
        held = row(lines, "good-slider-change")[0]
        self.assertIn("[verdict incomplete]", held)
        self.assertIn("; then Changes: 0 (incomplete:", held)

    def test_a_silent_change_is_held_before_the_count_is_read(self):
        # bad-no-value's change says nothing, so no phrase held it; the
        # walk holds it before it reads the line.
        s = "bad-no-value"
        lines = run(s, right_steps(s), ("count",))
        held = row(lines, "bad-no-value-change")
        self.assertEqual(len(held), 1, lines)
        self.assertIn("[verdict incomplete]", held[0])

    def test_a_count_not_changed_on_a_walk_that_ends_is_incomplete(self):
        s = "good-radio"
        lines = run(s, right_steps(s), ("none",), count="Changes: 0")
        self.assertIn("[verdict incomplete]", row(lines, "good-radio-change")[0])


@unittest.skipUnless(NODE, "needs node")
class LivenessMustBeThePagesOwnSpeech(unittest.TestCase):
    """Codex, F17 round 2 (b): the move back shows that the capture of the
    change was live only if it read the page's own speech as measured. A
    move back that heard only a notification, only VoiceOver's hint, or
    nothing leaves the change incomplete, never right."""

    def change_verdict(self, slug, back):
        lines = run(slug, with_steps(slug, BACK=back), ("none",))
        return row(lines, f"{slug}-change")[-1].split(" [verdict ")[1].split("]")[0]

    def test_a_silent_change_with_a_notification_only_move_back_is_incomplete(self):
        self.assertEqual(self.change_verdict("bad-no-value", [NOTIFICATION]), "incomplete")

    def test_a_silent_change_with_a_move_back_that_heard_nothing_is_incomplete(self):
        self.assertEqual(self.change_verdict("bad-no-value", []), "incomplete")

    def test_a_silent_change_with_a_wrong_move_back_is_not_right(self):
        self.assertEqual(self.change_verdict("bad-no-value", [WRONG]), "incomplete")

    def test_a_hint_only_move_back_leaves_the_move_back_and_the_change_incomplete(self):
        # good-radio's move back, where the recording heard VoiceOver's hint.
        s = "good-radio"
        hints = forms(s)["f"]["back"]["hints"]
        self.assertTrue(hints)
        for hint in hints:
            lines = run(s, with_steps(s, BACK=[hint]), ("none",))
            self.assertIn("[verdict incomplete]", row(lines, f"{s}-back")[-1])
            self.assertIn("[verdict incomplete]", row(lines, f"{s}-change")[-1])

    def test_a_silent_change_with_a_right_move_back_is_right(self):
        self.assertEqual(self.change_verdict("bad-no-value", right_steps("bad-no-value")[2]), "right")


@unittest.skipUnless(NODE, "needs node")
class PhrasesLoggedForAMoveAreJudged(unittest.TestCase):
    """A VO move resolves once VoiceOver has spoken, so the walk takes the
    phrase Guidepup logged for it as heard during the move, judged as any
    other."""

    def test_the_logged_announcement_with_the_hint_after_it_is_right(self):
        s = "good-radio"
        back = forms(s)["f"]["back"]
        lines = run(s, with_steps(s, BACK=back["hints"]), ("none",),
                    heard={at(s, "BACK"): [back["needs"]]})
        self.assertIn("[verdict right]", row(lines, f"{s}-back")[-1])
        self.assertIn("[verdict right]", row(lines, f"{s}-change")[-1])

    def test_a_wrong_logged_phrase_is_wrong(self):
        s = "good-radio"
        lines = run(s, right_steps(s), ("none",), heard={at(s, "MOVE1"): [WRONG]})
        self.assertIn("[verdict wrong]", row(lines, f"{s}-moves")[-1])

    def test_a_wrong_logged_phrase_then_the_polling_fails_fails_the_run(self):
        s = "good-slider"
        text, status = generate("F18", run(s, right_steps(s), ("poll", at(s, "BACK")),
                                           heard={at(s, "BACK"): [WRONG]}),
                                returncode=0, failed=[s])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("| 1 | wrong |", section(text, f"{s}-back"))

    def test_a_wrong_logged_phrase_alone_is_held_before_the_first_poll(self):
        # Nothing more is read after the move, and the first wait fails:
        # the wrong logged phrase must already be held.
        s = "good-radio"
        text, status = generate("F18", run(s, with_steps(s, MOVE1=[]), ("poll", at(s, "MOVE1")),
                                           heard={at(s, "MOVE1"): [WRONG]}),
                                returncode=0, failed=[s])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("| 1 | wrong |", section(text, f"{s}-moves"))

    def test_capture_takes_a_heard_phrase_once(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "let clock = 0; let reads = 0;\n"
                "const out = await w.capture({ readPhrase: async () => (reads++ === 0 ? 'A' : 'B'),\n"
                "  wait: async () => { clock += 50; }, action: async () => ({ heard: ['B'], note: 'n' }),\n"
                "  ms: 200, now: () => clock });\n"
                "console.log(JSON.stringify(out));\n")
        out = json.loads(node(code)[0])
        self.assertEqual(out["phrases"], ["B"])
        self.assertEqual(out["note"], "n")


@unittest.skipUnless(NODE, "needs node")
class SpeechThatReturnsToTheBaselineIsKept(unittest.TestCase):
    """Only the unchanged phrase from before the action is left out; speech
    that moves on and then comes back to it is a new phrase, judged."""

    def test_capture_keeps_a_return_to_the_phrase_from_before(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const said = ['A', 'A', 'B', 'B', 'A', ''];\n"
                "let i = 0; let clock = 0;\n"
                "const out = await w.capture({ readPhrase: async () => said[Math.min(i, said.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; }, action: async () => { i = 1; },\n"
                "  ms: 300, now: () => clock });\n"
                "console.log(JSON.stringify(out));\n")
        self.assertEqual(json.loads(node(code)[0]), {"before": "A", "phrases": ["B", "A"], "note": ""})

    def test_a_move_that_returns_to_the_phrase_from_before_is_wrong(self):
        s = "good-radio"
        steps = right_steps(s)
        move1, move2 = steps[at(s, "MOVE1")], steps[at(s, "MOVE2")]
        lines = run(s, with_steps(s, MOVE2=move2 + move1), ("none",))
        self.assertIn("[verdict wrong]", row(lines, "good-radio-moves")[-1])


if __name__ == "__main__":
    unittest.main()

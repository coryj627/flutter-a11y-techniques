"""F18's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept.

The walk (`walk` in web_tests/vo/f18_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives, and
each reading of the page (where DOM focus is, the "Changes:" line and the
control's value) as it returns, and holds what is already wrong
(keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js) before anything
else is awaited. These tests run that same walk with node, with a stand-in
for VoiceOver and the page that says chosen phrases, reads chosen values and
throws at a chosen step, under a stand-in for Playwright's `test`; then a
retry in which every row of every example is right; and feed the lines to
the tool. For each kind of observation, a wrong one followed by any failure
must fail the run although the retry passes; a right one followed by a
failure is incomplete, and the retry rescues it.

The phrases each step says and the state each reading returns are read
from the walks file's own FORMS and STATE, so the tests follow them as
recordings fix them. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-slider", "good-radio", "bad-percent", "bad-unlabelled", "bad-no-value"]
SLIDERS = ["good-slider", "bad-percent", "bad-unlabelled", "bad-no-value"]
WALKS = os.environ.get("F18_WALKS", os.path.join(VO, "f18_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
NOTIFICATION = ("Claude, Review complete, Your changes are ready group, "
                "To open the notifications menu, press Control-Option-N")
WRONG = "Back button"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


_TABLES = {}


def tables(slug):
    """FORMS[slug], MOVES[slug] and STATE[slug] from the walks file."""
    if slug not in _TABLES:
        s = json.dumps(slug)
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"console.log(JSON.stringify({{ f: w.FORMS[{s}], n: w.MOVES[{s}], s: w.STATE[{s}],"
                f" a: w.activates({s}) }}));\n")
        _TABLES[slug] = json.loads(node(code)[0])
    return _TABLES[slug]


def forms(slug):
    return tables(slug)["f"]


def names(slug):
    t = tables(slug)
    return ["START", "CHANGE", "BACK", *(["ACTIVATE"] if t["a"] else []),
            *[f"MOVE{i + 1}" for i in range(t["n"])]]


def rows_of(slug):
    """The row of each step of `slug`, in the order of names()."""
    f = forms(slug)
    return [f["start"], f["change"], f["back"], *([f["activate"]] if tables(slug)["a"] else []), *f["moves"]]


def right_steps(slug):
    """What VoiceOver says after each action of a right walk of `slug`."""
    return [[] if r.get("silent") else [r["needs"]] for r in rows_of(slug)]


def right_states(slug):
    s = tables(slug)["s"]
    return [s["change"], *([s["activate"]] if "activate" in s else [])]


def run(slug, steps, fail=("none",), states=None, focus=None, heard=None, calls=False):
    """The lines of a first attempt on `slug` in which VoiceOver says
    `steps[i]` after the walk's action i, one phrase a poll; each
    readState() returns the next of `states` (by default STATE's), and
    each readFocus() the next of `focus` (by default true: on the
    control). It fails at `fail`: ("action", i), action i throws (the
    change's action is its key); ("poll", i), the polling throws once step
    i's phrases have all been read; ("state", k), the k-th readState()
    throws; ("focus", k), the k-th readFocus() throws; ("refocus",);
    ("none",), nothing throws. Then the attempt's end as a failed test,
    and a second attempt in which every row of every example is right.
    `heard`, by step, is what the action returns as heard while it ran
    (Guidepup's logged phrase of a VO command). With `calls`, the stand-in
    calls made are printed last, as JSON."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(ATTEMPTS)};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"const steps = {json.dumps(steps)};\n"
            f"const fail = {json.dumps(list(fail))};\n"
            f"const states = {json.dumps(states if states is not None else right_states(slug))};\n"
            f"const focus = {json.dumps(focus if focus is not None else [True])};\n"
            f"const heard = {json.dumps({str(k): v for k, v in (heard or {}).items()})};\n"
            "const made = [];\n"
            "let step = -1; let poll = 0; let clock = 0; let last = 'Example heading level 2';\n"
            "let nState = 0; let nFocus = 0;\n"
            "const act = (name) => async () => {\n"
            "  made.push(name); step += 1; poll = 0;\n"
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
            "const readState = async () => {\n"
            "  made.push('readState'); const k = nState++;\n"
            "  if (fail[0] === 'state' && fail[1] === k) throw new Error('page.evaluate: the page closed');\n"
            "  return states[Math.min(k, states.length - 1)];\n"
            "};\n"
            "const readFocus = async () => {\n"
            "  made.push('readFocus'); const k = nFocus++;\n"
            "  if (fail[0] === 'focus' && fail[1] === k) throw new Error('locator.evaluate: the page closed');\n"
            "  return focus[Math.min(k, focus.length - 1)];\n"
            "};\n"
            "const refocus = async () => {\n"
            "  made.push('refocus');\n"
            "  if (fail[0] === 'refocus') throw new Error('locator.focus: the page closed');\n"
            "};\n"
            f"const log = begin('chromium', {json.dumps(slug)});\n"
            "try {\n"
            f"  await w.walk({{ browser: 'chromium', slug: {json.dumps(slug)}, log, readPhrase, wait,\n"
            "    now: () => clock, quiet: async () => {},\n"
            "    focusControl: act('focus'), pressKey: act('key'), previous: act('previous'),\n"
            "    activate: act('activate'), next: act('next'), readFocus, refocus, readState });\n"
            "  await hook({}, { status: 'failed', error: { message: 'an expectation failed' } });\n"
            "} catch (e) {\n"
            "  await hook({}, { status: 'failed', error: { message: e.message } });\n"
            "}\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  const l = begin('chromium', slug);\n"
            "  const keys = ['start', 'change', 'back', ...(w.activates(slug) ? ['activate'] : []), 'moves'];\n"
            "  for (const key of keys) l.print(w.record('chromium', `${slug}-${key}`, ['x'], right), key);\n"
            "  l.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n"
            "if (" + ("true" if calls else "false") + ") console.log(JSON.stringify(made));\n")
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


def run_tool(slug, steps, fail=("none",), **kw):
    return generate("F18", run(slug, steps, fail, **kw), returncode=0, failed=[slug])


def first_attempt(lines):
    return [l for l in lines if "[attempt 1]" in l]


def verdict_of(line):
    return line.split(" [verdict ")[1].split("]")[0]


def verdicts(lines):
    return [verdict_of(l) for l in first_attempt(lines) if " [verdict " in l]


def row(lines, key):
    return [l for l in first_attempt(lines) if f" {key} [" in l]


def last_verdict(lines, key):
    found = row(lines, key)
    return verdict_of(found[-1]) if found else None


def section(text, key):
    """The Retried table of `key` (e.g. good-slider-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    if head not in body:
        return ""
    return body.split(head, 1)[1].split("\n### ", 1)[0]


def rows_printed(slug):
    return 5 if tables(slug)["a"] else 4


@unittest.skipUnless(NODE, "needs node")
class TheWalkItselfIsRight(unittest.TestCase):
    def test_a_right_walk_of_every_example_prints_every_record_right(self):
        for slug in SLUGS:
            with self.subTest(slug):
                lines = run(slug, right_steps(slug))
                self.assertEqual(verdicts(lines), ["right"] * rows_printed(slug), lines)
                self.assertFalse(any("[aborted]" in l for l in first_attempt(lines)), lines)

    def test_every_capture_is_judged_wrong_speech_anywhere_is_a_wrong_record(self):
        # Codex, F17 round 2 (a): no capture is only recorded. A phrase that
        # is none of the forms, at any step of the walk, makes a row wrong.
        for slug in ("good-slider", "good-radio", "bad-no-value"):
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    lines = run(slug, with_steps(slug, **{name: [WRONG]}))
                    self.assertIn("wrong", verdicts(lines), lines)


@unittest.skipUnless(NODE, "needs node")
class ARequiredAnnouncementHeardOnlyAsItsHintIsNeverRight(unittest.TestCase):
    """Codex, F18 round 1, finding 1: each required announcement of every
    example, in turn, replaced with only the hints a recording heard in
    its row (nothing, where it has none). The row is not right, nor the
    walk: a move that heard only its hint leaves the moves incomplete even
    when every move was made."""

    def test_each_required_announcement_replaced_with_its_hints_alone(self):
        for slug in SLUGS:
            for name, r in zip(names(slug), rows_of(slug)):
                if not r.get("needs"):
                    continue
                with self.subTest(slug=slug, step=name):
                    lines = run(slug, with_steps(slug, **{name: list(r.get("hints", []))}))
                    key = {"START": "start", "CHANGE": "change", "BACK": "back",
                           "ACTIVATE": "activate"}.get(name, "moves")
                    got = last_verdict(lines, f"{slug}-{key}")
                    self.assertIn(got, ("incomplete", "wrong"), lines)
                    if r.get("hints"):
                        self.assertEqual(got, "incomplete", lines)
                    self.assertNotEqual(verdicts(lines), ["right"] * rows_printed(slug), lines)

    def test_judge_moves_returns_a_hint_only_move_as_incomplete(self):
        s = "good-radio"
        moves = right_steps(s)[at(s, "MOVE1"):]
        moves[0] = forms(s)["moves"][0]["hints"]
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"console.log(JSON.stringify(w.judgeMoves({json.dumps(s)}, {json.dumps(moves)})));\n")
        self.assertEqual(json.loads(node(code)[0])["verdict"], "incomplete")

    def test_a_wrong_move_beats_a_hint_only_move(self):
        s = "good-radio"
        moves = right_steps(s)[at(s, "MOVE1"):]
        moves[0] = forms(s)["moves"][0]["hints"]
        moves[2] = [WRONG]
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"console.log(JSON.stringify(w.judgeMoves({json.dumps(s)}, {json.dumps(moves)})));\n")
        self.assertEqual(json.loads(node(code)[0])["verdict"], "wrong")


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

    def test_a_wrong_change_then_the_read_of_the_state_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("state", 0))
        self.assert_fails(text, status, "good-radio-change")

    def test_a_wrong_change_then_the_move_back_fails(self):
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), ("action", at(s, "BACK")))
        self.assert_fails(text, status, "good-slider-change")

    def test_a_wrong_change_stays_wrong_when_the_key_was_pressed_off_the_control(self):
        # Wrong is final: a state that shows the key did not arrive does
        # not turn it into incomplete.
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, CHANGE=[WRONG]), focus=[False, False],
                                states=[{"count": "Changes: 0", "value": "3 of 5 stars"}])
        self.assert_fails(text, status, "good-slider-change")

    def test_a_wrong_move_back_then_the_polling_fails(self):
        s = "good-slider"
        text, status = run_tool(s, with_steps(s, BACK=[WRONG]), ("poll", at(s, "BACK")))
        self.assert_fails(text, status, "good-slider-back")

    def test_a_wrong_activation_then_the_read_of_the_state_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, ACTIVATE=[WRONG]), ("state", 1))
        self.assert_fails(text, status, "good-radio-activate")

    def test_a_silent_activation_then_the_first_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, with_steps(s, ACTIVATE=[], MOVE1=[]), ("poll", at(s, "MOVE1")))
        # Silence is judged only once a live capture follows: held
        # incomplete here, never right.
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("| 1 | incomplete |", section(text, "good-radio-activate"), retried(text))

    def test_a_silent_activation_with_a_live_move_after_it_is_wrong(self):
        s = "good-radio"
        lines = run(s, with_steps(s, ACTIVATE=[]))
        self.assertEqual(last_verdict(lines, "good-radio-activate"), "wrong")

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
        s = "good-radio"
        hint = ("You are currently on a slider. To start interacting with the slider, "
                "press Control-Option-Shift-Down Arrow.")
        text, status = run_tool(s, with_steps(s, MOVE3=right_steps(s)[at(s, "MOVE3")] + [hint]),
                                ("action", at(s, "MOVE4")))
        self.assert_fails(text, status, "good-radio-moves")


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

    def test_a_right_change_then_the_read_of_the_state_fails(self):
        text, status = run_tool("good-slider", right_steps("good-slider"), ("state", 0))
        self.assert_rescued(text, status, "good-slider-change")

    def test_a_right_change_then_the_move_back_fails(self):
        s = "bad-no-value"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "BACK")))
        self.assert_rescued(text, status, "bad-no-value-change")

    def test_a_right_activation_then_the_first_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "MOVE1")))
        self.assert_rescued(text, status, "good-radio-activate")

    def test_right_moves_then_the_next_move_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "MOVE3")))
        self.assert_rescued(text, status, "good-radio-moves")

    def test_a_right_phrase_in_a_move_then_the_polling_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("poll", at(s, "MOVE2")))
        self.assert_rescued(text, status, "good-radio-moves")


@unittest.skipUnless(NODE, "needs node")
class TheStateIsJudgedAndHeldOnceRead(unittest.TestCase):
    """Codex, F18 round 1, finding 3: the "Changes:" line and the control's
    value, read in one call after each change. More changes than one, or a
    value other than STATE's, is wrong, held before the next await. No
    change is wrong where the key was pressed with DOM focus on the
    control; it is incomplete only where the key was pressed elsewhere (a
    slider whose focus could not be given again, FL-127)."""

    def assert_fails(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, key), retried(text))

    def test_two_changes_then_the_move_back_fails_then_a_passing_retry_fails_the_run(self):
        for s in ("good-slider", "good-radio"):
            with self.subTest(s):
                value = tables(s)["s"]["change"]["value"]
                text, status = run_tool(s, right_steps(s), ("action", at(s, "BACK")),
                                        states=[{"count": "Changes: 2", "value": value}, *right_states(s)[1:]])
                self.assert_fails(text, status, f"{s}-change")

    def test_a_wrong_value_then_the_move_back_fails(self):
        for s, value in (("good-slider", "5 of 5 stars"), ("bad-no-value", "1"), ("good-radio", "4,5")):
            with self.subTest(s):
                text, status = run_tool(s, right_steps(s), ("action", at(s, "BACK")),
                                        states=[{"count": "Changes: 1", "value": value}, *right_states(s)[1:]])
                self.assert_fails(text, status, f"{s}-change")

    def test_no_change_with_the_key_pressed_on_the_control_is_wrong(self):
        for s, value in (("good-slider", "3 of 5 stars"), ("good-radio", "3")):
            with self.subTest(s):
                text, status = run_tool(s, right_steps(s), ("action", at(s, "BACK")),
                                        states=[{"count": "Changes: 0", "value": value}, *right_states(s)[1:]])
                self.assert_fails(text, status, f"{s}-change")

    def test_no_change_with_a_slider_focus_not_given_back_is_incomplete(self):
        s = "good-slider"
        lines = run(s, right_steps(s), focus=[False, False],
                    states=[{"count": "Changes: 0", "value": "3 of 5 stars"}])
        held = row(lines, "good-slider-change")[-1]
        self.assertEqual(verdict_of(held), "incomplete", held)
        self.assertIn("not on the control at the key", held)

    def test_an_activation_that_changed_nothing_or_too_much_is_wrong(self):
        s = "good-radio"
        for state in ({"count": "Changes: 1", "value": "4"}, {"count": "Changes: 3", "value": "3"},
                      {"count": "Changes: 2", "value": "4"}):
            with self.subTest(state):
                text, status = run_tool(s, right_steps(s), ("action", at(s, "MOVE1")),
                                        states=[right_states(s)[0], state])
                self.assert_fails(text, status, "good-radio-activate")

    def test_a_wrong_state_is_wrong_even_with_a_notification_in_the_speech(self):
        # Wrong is final: a notification read with the change does not
        # make two changes "record again".
        s = "good-slider"
        lines = run(s, with_steps(s, CHANGE=[*right_steps(s)[at(s, "CHANGE")], NOTIFICATION]),
                    states=[{"count": "Changes: 2", "value": "4 of 5 stars"}])
        self.assertEqual(last_verdict(lines, f"{s}-change"), "wrong")

    def test_the_change_is_held_before_the_state_is_read(self):
        s = "good-radio"
        lines = run(s, right_steps(s), ("state", 0))
        held = row(lines, "good-radio-change")
        self.assertEqual(len(held), 1, lines)
        self.assertIn("[verdict incomplete]", held[0])


@unittest.skipUnless(NODE, "needs node")
class FocusIsReadBeforeTheKey(unittest.TestCase):
    """Codex, F18 round 1, finding 4: DOM focus is read before the key, in
    one call, and held before the next await. On good-radio it must still be
    on "3 stars": lost, the change is wrong at once and focus is not given
    again. Only a slider's is given again, which is FL-127 and said in the
    record, never hidden."""

    def assert_fails(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, key), retried(text))

    def test_focus_lost_from_the_radio_group_then_the_key_fails(self):
        s = "good-radio"
        text, status = run_tool(s, right_steps(s), ("action", at(s, "CHANGE")), focus=[False])
        self.assert_fails(text, status, "good-radio-change")

    def test_focus_lost_from_the_radio_group_is_wrong_even_when_all_else_is_right(self):
        s = "good-radio"
        lines = run(s, right_steps(s), focus=[False], calls=True)
        self.assertEqual(last_verdict(lines, "good-radio-change"), "wrong")
        self.assertNotIn("refocus", json.loads(lines[-1]))

    def test_a_slider_whose_focus_had_left_is_given_it_again_and_says_so(self):
        for s in SLIDERS:
            with self.subTest(s):
                lines = run(s, right_steps(s), focus=[False, True], calls=True)
                printed = row(lines, f"{s}-change")[-1]
                self.assertEqual(verdict_of(printed), "right", printed)
                self.assertIn("DOM focus had left the slider (FL-127)", printed)
                self.assertIn("given again: on the control at the key", printed)
                made = json.loads(lines[-1])
                self.assertLess(made.index("refocus"), made.index("key"))

    def test_a_slider_that_kept_focus_is_not_given_it_again(self):
        s = "good-slider"
        lines = run(s, right_steps(s), focus=[True], calls=True)
        self.assertIn("DOM focus was on the control", row(lines, f"{s}-change")[-1])
        self.assertNotIn("refocus", json.loads(lines[-1]))

    def test_the_focus_reading_is_held_before_the_refocus(self):
        # A slider: focus lost, then the refocus fails. The record held
        # must already say focus had left (FL-127).
        s = "bad-no-value"
        lines = run(s, right_steps(s), ("refocus",), focus=[False])
        held = row(lines, f"{s}-change")
        self.assertEqual(len(held), 1, lines)
        self.assertIn("DOM focus had left the slider (FL-127)", held[0])
        self.assertIn("[verdict incomplete]", held[0])


@unittest.skipUnless(NODE, "needs node")
class LivenessMustBeThePagesOwnSpeech(unittest.TestCase):
    """Codex, F17 round 2 (b): the capture after a change shows that the
    change's capture was live only if it read the page's own speech as
    measured. One that heard only a notification, only VoiceOver's hint,
    or nothing leaves the change incomplete, never right."""

    def change_verdict(self, slug, back):
        lines = run(slug, with_steps(slug, BACK=back))
        return last_verdict(lines, f"{slug}-change")

    def test_a_notification_only_move_back_leaves_the_change_incomplete(self):
        self.assertEqual(self.change_verdict("good-slider", [NOTIFICATION]), "incomplete")

    def test_a_move_back_that_heard_nothing_leaves_the_change_incomplete(self):
        self.assertEqual(self.change_verdict("good-slider", []), "incomplete")

    def test_a_wrong_move_back_leaves_the_change_not_right(self):
        self.assertEqual(self.change_verdict("good-slider", [WRONG]), "incomplete")

    def test_a_hint_only_move_back_leaves_the_move_back_and_the_change_incomplete(self):
        s = "good-radio"
        hints = forms(s)["back"]["hints"]
        self.assertTrue(hints)
        for hint in hints:
            lines = run(s, with_steps(s, BACK=[hint]))
            self.assertEqual(last_verdict(lines, f"{s}-back"), "incomplete")
            self.assertEqual(last_verdict(lines, f"{s}-change"), "incomplete")

    def test_a_hint_only_first_move_leaves_the_activation_incomplete(self):
        s = "good-radio"
        lines = run(s, with_steps(s, MOVE1=forms(s)["moves"][0]["hints"]))
        self.assertEqual(last_verdict(lines, f"{s}-activate"), "incomplete")
        self.assertEqual(last_verdict(lines, f"{s}-moves"), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class PhrasesLoggedForACommandAreJudged(unittest.TestCase):
    """A VO command resolves once VoiceOver has spoken, so the walk takes
    the phrase Guidepup logged for it as heard during it, judged as any
    other."""

    def test_the_logged_announcement_with_the_hint_after_it_is_right(self):
        s = "good-radio"
        back = forms(s)["back"]
        lines = run(s, with_steps(s, BACK=back["hints"]), heard={at(s, "BACK"): [back["needs"]]})
        self.assertEqual(last_verdict(lines, f"{s}-back"), "right")
        self.assertEqual(last_verdict(lines, f"{s}-change"), "right")

    def test_a_wrong_logged_phrase_is_wrong(self):
        s = "good-radio"
        for name in ("ACTIVATE", "MOVE1"):
            with self.subTest(name):
                lines = run(s, right_steps(s), heard={at(s, name): [WRONG]})
                self.assertIn("wrong", verdicts(lines))

    def test_a_wrong_logged_phrase_alone_is_held_before_the_first_poll(self):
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
        lines = run(s, with_steps(s, MOVE2=move2 + move1))
        self.assertEqual(last_verdict(lines, "good-radio-moves"), "wrong")


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    """An attempt that stops is recorded with one of two fixed reasons,
    never the error's text, which can quote what VoiceOver said."""

    def test_the_reason_is_fixed(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "console.log(w.abortedRecord('chromium', 'good-radio', new Error('expected \"4 stars\" got \"Back button\"')));\n"
                "console.log(w.abortedRecord('chromium', 'good-radio', new Error('Timeout 30000ms exceeded')));\n")
        failed, timed = node(code)
        self.assertEqual(failed, "F18VO chromium good-radio [aborted] | a step failed before the walk ended")
        self.assertEqual(timed, "F18VO chromium good-radio [aborted] | a step timed out before the walk ended")


SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const names = ['START', 'CHANGE', 'BACK', ...(w.activates(slug) ? ['ACTIVATE'] : []),
  ...Array.from({ length: w.MOVES[slug] }, (_, i) => `MOVE${i + 1}`)];
const rows = [w.FORMS[slug].start, w.FORMS[slug].change, w.FORMS[slug].back,
  ...(w.activates(slug) ? [w.FORMS[slug].activate] : []), ...w.FORMS[slug].moves];
const said = (i) => sc.phrases?.[names[i]] ?? (rows[i].silent ? [] : [rows[i].needs]);
const stateOf = (k) => sc.states?.[k] ?? (k === 0 ? w.STATE[slug].change : w.STATE[slug].activate);
const focusOf = (k) => sc.focus?.[k] ?? true;
function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', slug);
  let wrongHeld = false;
  const realHold = log.hold; const realPrint = log.print;
  log.hold = (k, l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realHold(k, l); };
  log.print = (l, k) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realPrint(l, k); };
  const calls = []; let firstWrong = null; let seen = null;
  let clock = 0; let step = -1; let reads = 0; let nState = 0; let nFocus = 0; let last = 'before';
  const call = (name, fn) => async (...args) => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return fn(...args);
  };
  const isBad = (kind, what) => sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  const act = (name) => call(name, () => { step += 1; reads = 0; });
  const api = {
    focusControl: act('focus'), pressKey: act('key'), previous: act('previous'),
    activate: act('activate'), next: act('next'),
    readPhrase: call('read', () => {
      // A silent step leaves the last phrase as it was.
      const s = step < 0 ? [] : said(step);
      if (s.length === 0) return last;
      last = s[Math.min(reads, s.length - 1)];
      if (seen === null && isBad('phrase', `${names[step]}:${last}`)) seen = calls.length - 1;
      return last;
    }),
    wait: call('wait', () => { reads += 1; clock += 50; }),
    readState: call('readState', () => {
      const k = nState++;
      if (seen === null && isBad('state', k)) seen = calls.length - 1;
      return stateOf(k);
    }),
    readFocus: call('readFocus', () => {
      const k = nFocus++;
      if (seen === null && isBad('focus', k)) seen = calls.length - 1;
      return focusOf(k);
    }),
    refocus: call('refocus', () => {}),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      await w.walk({ browser: 'chromium', slug, log, now: () => clock, quiet: async () => {}, ...api });
    } catch (e) { error = e.message; }
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    await hook({}, { status: 'failed', error: { message: error } });
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      const keys = ['start', 'change', 'back', ...(w.activates(s) ? ['activate'] : []), 'moves'];
      for (const k of keys) l.print(w.record('chromium', `${s}-${k}`, ['x'], { verdict: 'right', reason: 'r' }), k);
      l.done();
      await hook({}, { status: 'passed' });
    }
    console.log = log0;
    return { lines, calls, firstWrong, seen };
  })();
}
const full = await run(-1);
let seen = full.seen;
if (sc.observe.kind === 'silence') {
  // A silent row is wrong once the capture after it has read the page:
  // the last wait of that capture.
  let s = -1; let last = null;
  const after = names.indexOf(sc.observe.what) + 1;
  full.calls.forEach((c, i) => {
    if (['focus', 'key', 'previous', 'activate', 'next'].includes(c)) s += 1;
    if (s === after && c === 'wait') last = i;
  });
  seen = last;
}
const missing = []; const early = []; let failRight = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await run(i);
  const first = got.lines.filter((l) => l.includes('[attempt 1]'));
  const wrong = first.some((l) => l.includes('[verdict wrong]'));
  if (seen !== null && i > seen && !wrong) missing.push([i, full.calls[i]]);
  if ((seen === null || i <= seen) && wrong) early.push([i, full.calls[i]]);
  if (i === (seen ?? 0) + 1) failRight = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong,
  nextCall: full.calls[seen + 1] ?? null, missing, early, lines: failRight ?? full.lines }));
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    return json.loads(node(code)[-1])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """As F13's, F11's and F17's: the real walk is run with each awaited call
    failing in turn. For each wrong observation (a wrong phrase in each row,
    a silent row, a wrong state, focus lost from the radio group), a
    failure at any later call still prints it wrong, a failure at or before
    it prints nothing wrong, and a failure right after it followed by a
    passing retry gives Result FAIL."""

    def check(self, scenario, next_call=None):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"], got)
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        if next_call is not None:
            self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("F18", got["lines"], returncode=0, failed=[scenario["slug"]])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return got

    def test_a_wrong_phrase_in_every_row(self):
        for slug in ("good-slider", "good-radio", "bad-no-value"):
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check({"slug": slug, "phrases": {name: [WRONG]},
                                "observe": {"kind": "phrase", "what": f"{name}:{WRONG}"}}, "wait")

    def test_a_silent_change_and_a_silent_activation(self):
        self.check({"slug": "good-slider", "phrases": {"CHANGE": []},
                    "observe": {"kind": "silence", "what": "CHANGE"}})
        self.check({"slug": "good-radio", "phrases": {"ACTIVATE": []},
                    "observe": {"kind": "silence", "what": "ACTIVATE"}})

    def test_each_wrong_state(self):
        cases = [
            ("good-slider", 0, {"count": "Changes: 2", "value": "4 of 5 stars"}, "read"),
            ("good-slider", 0, {"count": "Changes: 1", "value": "3 of 5 stars"}, "read"),
            ("good-slider", 0, {"count": "Changes: 0", "value": "3 of 5 stars"}, "read"),
            ("bad-no-value", 0, {"count": "Changes: 1", "value": "1"}, "read"),
            ("good-radio", 0, {"count": "Changes: 2", "value": "4"}, "read"),
            ("good-radio", 1, {"count": "Changes: 1", "value": "4"}, "read"),
            ("good-radio", 1, {"count": "Changes: 3", "value": "3"}, "read"),
        ]
        for slug, k, state, nxt in cases:
            with self.subTest(slug=slug, k=k, state=state):
                self.check({"slug": slug, "states": {str(k): state}, "observe": {"kind": "state", "what": k}}, nxt)

    def test_focus_lost_from_the_radio_group(self):
        self.check({"slug": "good-radio", "focus": {"0": False}, "observe": {"kind": "focus", "what": 0}}, "key")

    def test_a_right_walk_is_never_wrong(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = sweep({"slug": slug, "observe": {"kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                text, status = generate("F18", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))

    def test_a_slider_whose_focus_had_left_is_never_wrong(self):
        got = sweep({"slug": "bad-percent", "focus": {"0": False}, "observe": {"kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        self.assertEqual(got["early"], [])


if __name__ == "__main__":
    unittest.main()

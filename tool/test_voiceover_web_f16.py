"""F16's web VoiceOver rows through tool/voiceover_web.py, with every attempt
kept: wrong is final (Codex, F16 round 2).

The spec (web_tests/vo/f16_date_time_pickers_vo.spec.js) runs every row
through walkRow (web_tests/vo/f16_vo_walks.js): the row's verdict so far is
held on every new phrase, before the next read, wait or move; its whole
verdict is held as soon as its last capture ends, before the page is read;
each observation of the page after it (shown, closed, focus) is checked as
it is read, a wrong one printed as the row's wrong record at once, before
anything else is awaited. These tests run walkRow and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by functions that read made-up
phrases and can be made to throw at each step: the polling wait, a read of
VoiceOver, the next move, and each read of the page. A first attempt on one
example, then a retry in which every row of every example is right, are fed
to the tool. Wrong speech or a wrong observation, then any failure, must fail
the run; right speech then a failure is incomplete and rescued by the retry.
As F13's tool/test_voiceover_web_f13.py. No process is started for the tool:
the helpers of tool/test_voiceover_web_attempt_records.py are used.

F16_VO_WALKS, when set, names the walks file to test in place of the
spec's: how the tests were mutation-checked, on a copy in the worktree."""
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("F16_VO_WALKS") or os.path.join(VO, "f16_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
HINT = "You are currently on a button. To click this button, press Control-Option-Space."
OPENED = "Select departure date dialog with 5 items Switch to input button Select departure date Fri, Jan 15 group"

# The phrases of right rows, as recorded (docs/evidence/F16/voiceover-web.md).
RIGHT = {
    "good-date-open": ["Departure date: Friday, January 15, 2027 button"],
    "good-date-opened": [OPENED, "Switch to input Switch to input", HINT],
    "good-date-moves": ["end of Select departure date Fri, Jan 15 group", "Previous month Previous month",
                        "Next month Next month", "1, Friday, January 1, 2027 button"],
    "good-date-escape": ["Departure date: Friday, January 15, 2027 button"],
    "good-time-opened": ["Dismiss", "You are currently on a group, inside of web content."],
}


def row(key, moves, fail=None, checks=None, slug="good-date"):
    """A node statement running walkRow on row `key` of `slug`. `moves` is
    a list, one per move, of the phrases each move's capture reads, one a
    poll after the phrase from before the move. `fail` throws: 'wait' (the
    polling, after the move's last phrase), 'read' (VoiceOver's next read,
    after the last phrase), 'move' (the second move's action), or
    'check:<name>' (that read of the page); in the last move unless 'move'.
    `checks` maps each observation's name to (the value read, the value
    wanted)."""
    checks = checks or {}
    return (
        "await (async () => {\n"
        f"  const moves = {json.dumps(moves)};\n"
        f"  const fail = {json.dumps(fail)};\n"
        f"  const checks = {json.dumps(checks)};\n"
        "  let said = ['before']; let polls = 0; let clock = 0; let m = -1;\n"
        "  const last = () => m === moves.length - 1;\n"
        "  const readPhrase = async () => {\n"
        "    if (fail === 'read' && last() && polls > said.length - 1) throw new Error('VoiceOver could not be read');\n"
        "    return said[Math.min(polls, said.length - 1)];\n"
        "  };\n"
        "  const wait = async () => {\n"
        "    polls += 1; clock += 50;\n"
        "    if (fail === 'wait' && last() && polls >= said.length) throw new Error('page.waitForTimeout: the page closed');\n"
        "  };\n"
        "  const actions = moves.map((phrases, i) => async () => {\n"
        "    if (fail === 'move' && i === 1) throw new Error('voiceOver.next: VoiceOver stopped');\n"
        "    m = i; said = [said[said.length - 1], ...phrases]; polls = 1;\n"
        "  });\n"
        "  await w.walkRow({ browser: 'chromium', key: " + json.dumps(key) + ", log, readPhrase, wait, actions,\n"
        "    ms: 50 * (Math.max(...moves.map((p) => p.length)) + 3), now: () => clock,\n"
        "    checks: Object.entries(checks).map(([name, [value, want]]) => ({ name, want,\n"
        "      read: async () => { if (fail === `check:${name}`) throw new Error(`${name}: the page closed`); return value; } })),\n"
        "  });\n"
        "})();\n")


def run(first_attempt, slug="good-date"):
    """The lines of a first attempt on `slug` running the node script
    `first_attempt`, which throws or not, ended as a failed test; then a
    second attempt in which every row of every example is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(ATTEMPTS)};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"let log = begin('chromium', {json.dumps(slug)});\n"
            "let error = 'the test failed';\n"
            "try {\n" + first_attempt + "} catch (e) { error = e.message; }\n"
            "await hook({}, { status: 'failed', error: { message: error } });\n"
            "retry = 1;\n"
            "for (const [slug, keys] of Object.entries(w.ROWS)) {\n"
            "  log = begin('chromium', slug);\n"
            "  for (const k of keys) log.print(w.judgedRecord('chromium', k, ['x'], '', right), k);\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.splitlines()


def run_tool(script, slug="good-date"):
    return generate("F16", run(script, slug), returncode=0, failed=[slug])


def node(expression):
    code = f"import * as w from {json.dumps(WALKS)};\nconsole.log(JSON.stringify({expression}));\n"
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


@unittest.skipUnless(NODE, "needs node")
class WrongThenAFailureFails(unittest.TestCase):
    """Wrong speech or a wrong observation, then each kind of failure, then
    a passing retry: FAIL, the wrong attempt kept."""

    def assert_fails(self, script, key, spoken, slug="good-date"):
        text, status = run_tool(script, slug)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn(f"| 1 | wrong | {spoken}", retried(text))

    # Speech read where the cursor is put.
    def test_a_wrong_first_phrase_then_the_polling_fails(self):
        self.assert_fails(row("good-date-open", [["Back button"]], fail="wait"), "good-date-open", "Back button")

    def test_a_wrong_first_phrase_then_a_read_of_voiceover_fails(self):
        self.assert_fails(row("good-date-open", [["Back button"]], fail="read"), "good-date-open", "Back button")

    def test_a_right_phrase_then_a_hint_then_a_wrong_escape_reading_is_held(self):
        # The first page phrase decides; a hint before it is left out.
        self.assert_fails(row("good-date-escape", [[HINT, "Back button"]], fail="wait",
                              checks={"closed": [True, True]}), "good-date-escape", f"{HINT} / Back button")

    # Speech as a picker opens.
    def test_wrong_dialog_speech_then_the_shown_read_fails(self):
        self.assert_fails(row("good-date-opened", [["Select date dialog with 8 items"]], fail="check:shown",
                              checks={"shown": [True, True]}), "good-date-opened", "Select date dialog with 8 items")

    def test_background_speech_then_a_read_of_voiceover_fails(self):
        # The screen behind read as the picker opens: wrong at once, before
        # the dialog's own speech could come.
        self.assert_fails(row("good-date-opened", [["Ferry to Brier Island"]], fail="read",
                              checks={"shown": [True, True]}), "good-date-opened", "Ferry to Brier Island")

    def test_an_announced_time_picker_then_the_polling_fails(self):
        self.assert_fails(row("good-time-opened", [["Select departure time dialog"]], fail="wait",
                              checks={"shown": [True, True]}, slug="good-time"),
                          "good-time-opened", "Select departure time dialog", slug="good-time")

    def test_missing_speech_in_a_finished_capture_then_the_shown_read_fails(self):
        # The capture ended with the dialog never named: wrong, judged once
        # the capture is over, and held before the page is read.
        self.assert_fails(row("good-date-opened", [["Switch to input Switch to input"]], fail="check:shown",
                              checks={"shown": [True, True]}), "good-date-opened", "Switch to input Switch to input")

    # Speech of a walk of moves.
    def test_a_walk_that_reaches_the_year_then_the_next_move_fails(self):
        moves = [["end of Select departure date Fri, Jan 15 group", "Select year January 2027 button"], ["Next month"]]
        self.assert_fails(row("good-date-moves", moves, fail="move"), "good-date-moves",
                          "end of Select departure date Fri, Jan 15 group / Select year January 2027 button")

    def test_a_walk_that_reads_the_screen_behind_then_the_polling_fails(self):
        self.assert_fails(row("good-date-back", [["Back button"]], fail="wait"), "good-date-back", "Back button")

    # Observations of the page.
    def test_the_picker_not_shown_is_wrong(self):
        self.assert_fails(row("good-date-opened", [RIGHT["good-date-opened"]], checks={"shown": [False, True]}),
                          "good-date-opened", " / ".join(RIGHT["good-date-opened"]))

    def test_the_picker_not_closed_then_the_focus_read_fails(self):
        self.assert_fails(row("good-date-escape", [RIGHT["good-date-escape"]], fail="check:focus",
                              checks={"closed": [False, True], "focus": ["f16-good-date-open", "f16-good-date-open"]}),
                          "good-date-escape", RIGHT["good-date-escape"][0])

    def test_focus_not_back_on_the_button_is_wrong(self):
        # Finding 2 of the round: "(none)" from the focus read must not pass.
        for focus in ("(none)", "f16-good-time-open"):
            with self.subTest(focus=focus):
                self.assert_fails(row("good-date-escape", [RIGHT["good-date-escape"]],
                                      checks={"closed": [True, True], "focus": [focus, "f16-good-date-open"]}),
                                  "good-date-escape", RIGHT["good-date-escape"][0])

    def test_a_wrong_row_printed_then_a_later_row_fails(self):
        script = row("good-date-open", [["Back button"]]) + row("good-date-opened", [[OPENED]], fail="wait",
                                                                 checks={"shown": [True, True]})
        self.assert_fails(script, "good-date-open", "Back button")

    def test_the_held_record_comes_before_the_aborted_record(self):
        lines = [l for l in run(row("good-date-open", [["Back button"]], fail="wait")) if "[attempt 1]" in l]
        self.assertEqual(len(lines), 2, lines)
        self.assertTrue(lines[0].startswith("F16VO chromium good-date-open [verdict wrong] [attempt 1] | Back button"),
                        lines[0])
        self.assertTrue(lines[1].startswith("F16VO chromium good-date [aborted] [attempt 1] | "), lines[1])

    def test_a_wrong_observation_is_printed_before_anything_else_is_awaited(self):
        # The row's wrong record is printed at once, not held, and the walk
        # stops: the test fails.
        lines = [l for l in run(row("good-date-opened", [[OPENED]], checks={"shown": [False, True]}))
                 if "[attempt 1]" in l]
        self.assertTrue(lines[0].startswith("F16VO chromium good-date-opened [verdict wrong] [attempt 1] | "), lines)
        self.assertIn("shown: false", lines[0])
        self.assertTrue(lines[-1].startswith("F16VO chromium good-date [aborted] [attempt 1] | shown was false"), lines)


@unittest.skipUnless(NODE, "needs node")
class RightThenAFailureIsRescued(unittest.TestCase):
    """Right speech, or speech not yet complete, then a failure: incomplete,
    and the passing retry rescues it."""

    def assert_rescued(self, script, key, slug="good-date"):
        text, status = run_tool(script, slug)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn("| 1 | incomplete |", retried(text))
        self.assertNotIn("| 1 | wrong |", retried(text))

    def test_a_right_phrase_then_the_polling_fails(self):
        self.assert_rescued(row("good-date-open", [RIGHT["good-date-open"]], fail="wait"), "good-date-open")

    def test_a_right_phrase_then_a_read_of_voiceover_fails(self):
        self.assert_rescued(row("good-date-open", [RIGHT["good-date-open"]], fail="read"), "good-date-open")

    def test_a_right_opening_then_the_shown_read_fails(self):
        self.assert_rescued(row("good-date-opened", [RIGHT["good-date-opened"]], fail="check:shown",
                                checks={"shown": [True, True]}), "good-date-opened")

    def test_an_unnamed_opening_is_not_judged_before_the_capture_ends(self):
        # "Switch to input" alone may still be followed by the dialog's name.
        self.assert_rescued(row("good-date-opened", [["Switch to input Switch to input"]], fail="wait",
                                checks={"shown": [True, True]}), "good-date-opened")

    def test_a_walk_not_yet_complete_then_the_next_move_fails(self):
        self.assert_rescued(row("good-date-moves", [["end of Select departure date Fri, Jan 15 group"], ["x"]],
                                fail="move"), "good-date-moves")

    def test_a_silent_capture_then_the_shown_read_fails(self):
        # Nothing heard is not believed wrong while the row is unfinished.
        self.assert_rescued(row("good-date-opened", [[]], fail="check:shown", checks={"shown": [True, True]}),
                            "good-date-opened")

    def test_closed_then_the_focus_read_fails(self):
        self.assert_rescued(row("good-date-escape", [RIGHT["good-date-escape"]], fail="check:focus",
                                checks={"closed": [True, True], "focus": ["f16-good-date-open", "f16-good-date-open"]}),
                            "good-date-escape")

    def test_the_unannounced_time_picker_then_the_shown_read_fails(self):
        self.assert_rescued(row("good-time-opened", [RIGHT["good-time-opened"]], fail="check:shown",
                                checks={"shown": [True, True]}, slug="good-time"), "good-time-opened", "good-time")


NOTIFICATION = "Mail, New message, Hello group To open the notifications menu, press Control-Option-N."


@unittest.skipUnless(NODE, "needs node")
class OnlyPageSpeechIsALiveReading(unittest.TestCase):
    """Codex, F16 round 2 addendum, part b: a capture of VoiceOver's hints
    alone, or holding a macOS notification, is no reading of the page: it is
    incomplete, never right, and the walk is recorded again; wrong speech of
    the page stays wrong whatever is read with it."""

    def assert_incomplete(self, script, key, status="incomplete", slug="good-date"):
        text, code = run_tool(script, slug)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(code, 0)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn(f"| 1 | incomplete{'' if status == 'incomplete' else f' ({status})'} |", retried(text))
        self.assertNotIn("| 1 | right |", retried(text))
        self.assertNotIn("| 1 | wrong |", retried(text))

    def test_hints_alone_are_incomplete(self):
        self.assert_incomplete(row("good-date-open", [[HINT]]), "good-date-open")
        self.assert_incomplete(row("good-time-opened", [[HINT]], checks={"shown": [True, True]}, slug="good-time"),
                               "good-time-opened", slug="good-time")
        self.assert_incomplete(row("good-date-moves", [[HINT], [HINT]]), "good-date-moves")

    def test_a_notification_alone_is_incomplete(self):
        self.assert_incomplete(row("good-date-open", [[NOTIFICATION]]), "good-date-open", "incomplete-notification")
        self.assert_incomplete(row("good-date-opened", [[NOTIFICATION]], checks={"shown": [True, True]}),
                               "good-date-opened", "incomplete-notification")

    def test_right_speech_with_a_notification_is_incomplete(self):
        for phrases in ([NOTIFICATION, *RIGHT["good-date-open"]], [*RIGHT["good-date-open"], NOTIFICATION],
                        ["Claude, " + RIGHT["good-date-open"][0]]):
            with self.subTest(phrases=phrases):
                self.assert_incomplete(row("good-date-open", [phrases]), "good-date-open", "incomplete-notification")

    def test_a_notification_s_own_text_never_makes_a_row_wrong(self):
        # Its text could read as the screen behind, another dialog, or the
        # year button; it is not the page's, so the row is to be recorded
        # again, not failed.
        bad = "Mail, Back to the Example dialog, Select year group To open the notifications menu, press Control-Option-N."
        self.assert_incomplete(row("good-date-opened", [[bad, *RIGHT["good-date-opened"]]],
                                   checks={"shown": [True, True]}), "good-date-opened", "incomplete-notification")
        self.assert_incomplete(row("good-date-moves", [[bad, *RIGHT["good-date-moves"]]]), "good-date-moves",
                               "incomplete-notification")

    def test_wrong_speech_with_a_notification_stays_wrong(self):
        text, code = run_tool(row("good-date-open", [["Back button", NOTIFICATION]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("| 1 | wrong | Back button", retried(text))

    def test_a_hint_is_taken_out_of_a_phrase_and_the_speech_around_it_judged(self):
        self.assertEqual(node(f"w.judge('bad-cupertino-wheel-month', [{json.dumps('January slider ' + HINT)}]).verdict"),
                         "right")
        self.assertEqual(node(f"w.judge('bad-cupertino-wheel-month', [{json.dumps('Back button ' + HINT)}]).verdict"),
                         "wrong")


@unittest.skipUnless(NODE, "needs node")
class PrintedRowsStandAsJudged(unittest.TestCase):
    def test_right_rows_print_right_with_their_observations(self):
        script = (row("good-date-opened", [RIGHT["good-date-opened"]], checks={"shown": [True, True]})
                  + row("good-date-escape", [RIGHT["good-date-escape"]],
                        checks={"closed": [True, True], "focus": ["f16-good-date-open", "f16-good-date-open"]}))
        lines = [l for l in run(script) if "[attempt 1]" in l]
        self.assertTrue(lines[0].startswith("F16VO chromium good-date-opened [verdict right] [attempt 1] | "), lines)
        self.assertIn("[shown: true]", lines[0])
        self.assertTrue(lines[1].startswith("F16VO chromium good-date-escape [verdict right] [attempt 1] | "), lines)
        self.assertIn("[closed: true; focus: f16-good-date-open]", lines[1])

    def test_a_silent_finished_row_prints_incomplete_and_fails_its_test(self):
        # Silence is not shown live: incomplete, never wrong or right, and
        # the test fails so that the walk is recorded again.
        lines = [l for l in run(row("good-date-open", [[]])) if "[attempt 1]" in l]
        self.assertTrue(lines[0].startswith("F16VO chromium good-date-open [verdict incomplete] [attempt 1] | (nothing new)"),
                        lines)
        self.assertTrue(lines[-1].startswith("F16VO chromium good-date [aborted] [attempt 1] | good-date-open: "), lines)

    def test_every_row_of_the_spec_is_judged(self):
        rows = node("w.ROWS")
        self.assertEqual(rows, {
            "good-date": ["good-date-open", "good-date-opened", "good-date-moves", "good-date-year", "good-date-back",
                          "good-date-chosen", "good-date-today", "good-date-escape"],
            "good-time": ["good-time-open", "good-time-opened", "good-time-hour"],
            "bad-read-only-field": ["bad-read-only-field-field", "bad-read-only-field-act"],
            "bad-cupertino-wheel": ["bad-cupertino-wheel-month"],
        })
        self.assertEqual(sorted(node("Object.keys(w.EXPECT)")), sorted(k for ks in rows.values() for k in ks))


@unittest.skipUnless(NODE, "needs node")
class TheSpecRunsEveryRowThroughWalkRow(unittest.TestCase):
    """The spec's source: every row of ROWS is run with row() (walkRow), in
    order, nothing printed or captured outside it but the one positioning
    capture, and the Escape row checks closure and then focus on the
    button."""

    SPEC = os.path.join(VO, "f16_date_time_pickers_vo.spec.js")

    def source(self):
        with open(self.SPEC) as f:
            return f.read()

    def test_every_row_in_order(self):
        keys = re.findall(r"\brow\(\s*'([a-z0-9-]+)'", self.source())
        # The chosen day and today are run in a loop over their keys.
        loop = re.findall(r"\['(good-date-(?:chosen|today))',", self.source())
        at = keys.index("good-date-back") + 1
        keys[at:at] = loop
        self.assertEqual(keys, [k for ks in node("w.ROWS").values() for k in ks])

    def test_nothing_is_printed_or_judged_outside_walk_row(self):
        src = self.source()
        for word in ("log.print", "log.hold", "judgedRecord", "judgeFirst", "judgeWalk", "judgeOpening",
                     "heardAfter", "newPhrases", "expect(shown"):
            self.assertNotIn(word, src, word)
        # No capture outside a row: the cursor is put on Previous month with
        # its speech not captured (Codex, F16 round 2 addendum, part a).
        self.assertIsNone(re.search(r"\bcapture\s*\(", src))
        imported = re.search(r"import \{([^}]*)\} from './f16_vo_walks.js'", src).group(1)
        self.assertNotIn("capture", imported)
        self.assertEqual(src.count("lastPhrase("), 1)
        self.assertIn("readPhrase: () => lastPhrase()", src)

    def test_the_escape_row_checks_closure_then_focus(self):
        src = self.source()
        escape = src[src.index("row('good-date-escape'"):src.index("log.done()", src.index("row('good-date-escape'"))]
        self.assertLess(escape.index("closedCheck(pickerObserver(page))"),
                        escape.index("focusCheck({ snapshot: () => page.evaluate(focusInPage) })"))

    def test_every_observation_is_one_browser_snapshot(self):
        # Codex, F16 round 3: the picker's state and focus each come from one
        # page.evaluate a read, through the helpers the tests above run.
        src = self.source()
        self.assertEqual(src.count("page.evaluate("), 2)
        self.assertIn("snapshot: () => page.evaluate(pickerButtonsInPage)", src)
        self.assertIn("snapshot: () => page.evaluate(focusInPage)", src)
        for gone in ("waitShown", "pickerShown", "name: 'OK'", "name: 'Cancel'", "read:"):
            self.assertNotIn(gone, src, gone)


def observed(key, check, snapshots, ms=1000, slug="good-date", speech=None):
    """A node statement running walkRow on row `key` with its speech right
    and one check of the page made by the spec's own observation helpers
    (pickerCheck, focusCheck), whose one browser call per read is the next
    of `snapshots`: a value, or "throw" (the read fails). Polls come 200 ms
    apart on a clock that the helper's sleep moves; the polling deadline is
    `ms` (Codex, F16 round 3)."""
    speech = speech or RIGHT.get(key, ["x"])
    return (
        "await (async () => {\n"
        f"  const snaps = {json.dumps(snapshots)}; let n = 0; let clock = 0;\n"
        "  let said = ['before']; let polls = 0;\n"
        "  const browser = async () => { const s = snaps[Math.min(n, snaps.length - 1)]; n += 1;\n"
        "    if (n > snaps.length) throw new Error('read past the script: the helper read again after its deadline');\n"
        "    if (s === 'throw') throw new Error('page.evaluate: the page closed'); return s; };\n"
        "  const sleep = async (t) => { clock += t; };\n"
        f"  const check = w.{check}({{ snapshot: browser, sleep, now: () => clock, ms: {ms} }});\n"
        "  await w.walkRow({ browser: 'chromium', key: " + json.dumps(key) + ", log,\n"
        "    readPhrase: async () => said[Math.min(polls, said.length - 1)],\n"
        "    wait: async () => { polls += 1; clock += 50; },\n"
        f"    actions: [async () => {{ said = ['before', ...{json.dumps(speech)}]; polls = 1; }}],\n"
        f"    ms: 50 * ({len(speech)} + 3), now: () => clock, checks: [check] }});\n"
        "})();\n")


BOTH = {"ok": True, "cancel": True}
NONE = {"ok": False, "cancel": False}
CANCEL_ONLY = {"ok": False, "cancel": True}


@unittest.skipUnless(NODE, "needs node")
class TheRealObservationHelpers(unittest.TestCase):
    """The spec's own helpers for what the page shows: each read is one
    browser snapshot; at the polling deadline the last snapshot is the
    observation, never read again; "closed" needs both buttons gone, and
    "shown" both there (Codex, F16 round 3)."""

    def assert_fails(self, script, key, slug="good-date"):
        text, status = run_tool(script, slug)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn("| 1 | wrong |", retried(text))

    def assert_rescued(self, script, key):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("| 1 | incomplete |", retried(text))
        self.assertNotIn("| 1 | wrong |", retried(text))

    def test_still_shown_at_the_deadline_then_a_read_failure_is_wrong(self):
        # Six polls 200 ms apart reach the 1 s deadline with the picker still
        # shown; a seventh read would throw, but none is made.
        self.assert_fails(observed("good-date-escape", "closedCheck", [BOTH] * 6 + ["throw"]), "good-date-escape")

    def test_ok_gone_and_cancel_left_is_not_closed(self):
        self.assert_fails(observed("good-date-escape", "closedCheck", [CANCEL_ONLY] * 6), "good-date-escape")
        self.assert_fails(observed("good-date-escape", "closedCheck", [BOTH, CANCEL_ONLY, CANCEL_ONLY, CANCEL_ONLY,
                                                                        CANCEL_ONLY, CANCEL_ONLY, "throw"]),
                          "good-date-escape")

    def test_one_button_is_not_shown(self):
        self.assert_fails(observed("good-date-opened", "shownCheck", [CANCEL_ONLY] * 6 + ["throw"]), "good-date-opened")

    def test_a_read_failure_before_the_deadline_is_incomplete(self):
        self.assert_rescued(observed("good-date-escape", "closedCheck", [BOTH, "throw"]), "good-date-escape")
        self.assert_rescued(observed("good-date-opened", "shownCheck", ["throw"]), "good-date-opened")

    def test_closed_and_shown_when_the_page_gets_there(self):
        lines = run(observed("good-date-escape", "closedCheck", [BOTH, BOTH, NONE])
                    + observed("good-date-opened", "shownCheck", [NONE, BOTH]))
        lines = [l for l in lines if "[attempt 1]" in l]
        self.assertTrue(lines[0].startswith("F16VO chromium good-date-escape [verdict right] [attempt 1]"), lines)
        self.assertIn("[closed: true]", lines[0])
        self.assertTrue(lines[1].startswith("F16VO chromium good-date-opened [verdict right] [attempt 1]"), lines)
        self.assertIn("[shown: true]", lines[1])

    def test_focus_is_one_read(self):
        self.assert_fails(observed("good-date-escape", "focusCheck", ["(none)", "throw"]), "good-date-escape")
        self.assert_fails(observed("good-date-escape", "focusCheck", ["f16-good-time-open", "throw"]),
                          "good-date-escape")
        lines = [l for l in run(observed("good-date-escape", "focusCheck", ["f16-good-date-open", "throw"]))
                 if "[attempt 1]" in l]
        self.assertIn("[focus: f16-good-date-open]", lines[0])
        self.assertIn("[verdict right]", lines[0])

    def test_the_page_snapshot_reads_both_buttons_at_once(self):
        # pickerButtonsInPage runs in the page (page.evaluate); here under a
        # stand-in document: a button's name is its aria-label, else its text.
        def snap(buttons):
            return node(
                "(() => { globalThis.document = { querySelectorAll: () => " + json.dumps(buttons)
                + ".map(([label, text]) => ({ getAttribute: (a) => a === 'aria-label' ? label : null, textContent: text })) };"
                " return w.pickerButtonsInPage(); })()")
        self.assertEqual(snap([[None, "OK"], [None, " Cancel "]]), BOTH)
        self.assertEqual(snap([["Cancel", ""], [None, "Switch to input"]]), CANCEL_ONLY)
        self.assertEqual(snap([[None, "OK button"], [None, "Cancelled"]]), NONE)
        self.assertEqual(snap([]), NONE)


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def so_far(self, key, phrases):
        return node(f"w.judgeSoFar({json.dumps(key)}, {json.dumps(phrases)}).verdict")

    def whole(self, key, phrases):
        return node(f"w.judge({json.dumps(key)}, {json.dumps(phrases)}).verdict")

    def test_a_wrong_reading_stays_wrong_whatever_follows(self):
        cases = {
            "good-date-open": ["Back button"],
            "good-date-opened": ["Ferry to Brier Island"],
            "good-time-opened": ["Select departure time dialog"],
            "good-date-moves": ["Select year January 2027 button"],
            "good-date-escape": ["Back button"],
        }
        for key, wrong in cases.items():
            for tail in ([], [HINT], RIGHT.get(key, [])):
                with self.subTest(key=key, tail=tail):
                    self.assertEqual(self.so_far(key, [*wrong, *tail]), "wrong")
                    self.assertEqual(self.whole(key, [*wrong, *tail]), "wrong")

    def test_the_start_of_a_right_row_is_incomplete_so_far(self):
        self.assertEqual(self.so_far("good-date-opened", ["Switch to input Switch to input"]), "incomplete")
        self.assertEqual(self.whole("good-date-opened", ["Switch to input Switch to input"]), "wrong")
        self.assertEqual(self.so_far("good-date-moves", ["Previous month Previous month"]), "incomplete")
        self.assertEqual(self.so_far("good-date-open", []), "incomplete")
        self.assertEqual(self.whole("good-date-open", []), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class TheBaselineFilter(unittest.TestCase):
    """capture leaves out only the leading phrase unchanged from before the
    action; a later return to it is speech, and kept."""

    def capture(self, before, reads):
        return node(
            "await (async () => { const said = " + json.dumps([before, *reads]) + "; let i = 0; let clock = 0;\n"
            "  return w.capture({ readPhrase: async () => said[Math.min(i, said.length - 1)],\n"
            "    wait: async () => { i += 1; clock += 50; }, action: async () => { i = 1; },\n"
            f"    ms: 50 * {len(reads)}, now: () => clock }});\n"
            "})()")

    def test_the_leading_baseline_is_left_out(self):
        self.assertEqual(self.capture("A", ["A", "A", "B"]), ["B"])

    def test_a_later_return_to_the_baseline_is_kept(self):
        self.assertEqual(self.capture("A", ["A", "B", "A"]), ["B", "A"])
        self.assertEqual(self.capture("A", ["B", "", "A"]), ["B", "A"])

    def test_a_phrase_held_over_polls_is_one_phrase(self):
        self.assertEqual(self.capture("A", ["B", "B", "", "B", "C"]), ["B", "C"])

    def test_on_phrase_sees_every_new_phrase_at_once(self):
        seen = node(
            "await (async () => { const said = ['A', 'B', 'C']; let i = 0; let clock = 0; const seen = [];\n"
            "  await w.capture({ readPhrase: async () => said[Math.min(i, 2)], wait: async () => { i += 1; clock += 50; },\n"
            "    action: async () => { i = 1; }, ms: 150, now: () => clock, onPhrase: (p) => seen.push(p) });\n"
            "  return seen; })()")
        self.assertEqual(seen, [["B"], ["B", "C"]])


if __name__ == "__main__":
    unittest.main()

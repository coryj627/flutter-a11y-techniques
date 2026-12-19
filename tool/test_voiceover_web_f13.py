"""F13's web VoiceOver rows through tool/voiceover_web.py, with every attempt
kept, and F13's judge scoped to the rows it was measured on.

The spec runs each row through walkRow (web_tests/vo/f13_vo_walks.js): the
row's verdict so far is held on every new phrase, before the next read, and
its whole verdict as soon as the capture ends, before the page is read for
the record. These tests run walkRow and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by functions that read made-up
phrases and can be made to throw at each step: the polling wait, a read of
VoiceOver, the read of the page after the capture, and the liveness capture
after a silent row. A first attempt on good-form-field, then a retry in
which every row of every example is right, are fed to the tool. Wrong speech
then any failure must fail the run; right speech then a failure is
incomplete and rescued by the retry (as F11's tool/test_voiceover_web_f11.py,
after Codex's review of F11, F12 and F17). No process is started for the
tool: the helpers of tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f13_vo_walks.js")
HINT = "You are currently on a button. To click this button, press Control-Option-Space."
MENU_HINT = "To close this menu, press Escape."
MIXED = "Claude, Review complete, Cancel button"

# The phrases of a right row, as recorded.
RIGHT = {
    "control": ["Payment type Card collapsed button", HINT],
    "opened": ["Card menu item (2 of 4) menu Popup menu " + MENU_HINT],
    "chosen": ["Dismiss group", "Payment type Transfer collapsed button group"],
}


def row(name, phrases, fail=None, seen=None, slug="good-form-field"):
    """A node statement running walkRow on `slug`'s row `name`, whose
    capture reads `phrases` one a poll after the phrase from before the
    action, and whose page readings are the row's STATE, with `seen` (name
    -> value) in place of any of them. `fail` throws: 'wait' (the polling,
    after the last phrase), 'read' (VoiceOver's next read, after the last
    phrase), 'obs:<name>' (that reading of the page), 'after' (the next
    await after the row, such as the next row's action), or None."""
    return (
        "await (async () => {\n"
        f"  const said = ['before', ...{json.dumps(phrases)}];\n"
        f"  const fail = {json.dumps(fail)};\n"
        f"  const values = {{ ...w.STATE[{json.dumps(slug)}][{json.dumps(name)}], ...{json.dumps(seen or {})} }};\n"
        "  let polls = 0; let clock = 0;\n"
        "  const readPhrase = async () => {\n"
        "    if (fail === 'read' && polls > said.length - 1) throw new Error('VoiceOver could not be read');\n"
        "    return said[Math.min(polls, said.length - 1)];\n"
        "  };\n"
        "  const wait = async () => {\n"
        "    polls += 1; clock += 50;\n"
        "    if (fail === 'wait' && polls >= said.length) throw new Error('page.waitForTimeout: the page closed');\n"
        "  };\n"
        "  const observe = Object.fromEntries(w.OBSERVED.map((k) => [k, async () => {\n"
        "    if (fail === `obs:${k}`) throw new Error(`locator: the page closed while reading ${k}`);\n"
        "    return values[k];\n"
        "  }]));\n"
        f"  await w.walkRow({{ browser: 'chromium', slug: {json.dumps(slug)}, "
        f"row: {json.dumps(name)}, log, readPhrase, wait, action: async () => {{ polls = 1; }},\n"
        "    ms: 50 * (said.length + 2), now: () => clock, observe });\n"
        "  if (fail === 'after') throw new Error('voiceOver.act: VoiceOver stopped');\n"
        "})();\n")


def run(first_attempt):
    """The lines of a first attempt on good-form-field running the node
    script `first_attempt`, which throws or not, ended as a failed test;
    then a second attempt in which every row of every example is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "let log = begin('chromium', 'good-form-field');\n"
            "let error = 'the test failed';\n"
            "try {\n" + first_attempt + "} catch (e) { error = e.message; }\n"
            "await hook({}, { status: 'failed', error: { message: error } });\n"
            "retry = 1;\n"
            "for (const slug of [...w.ALL, ...w.PLAIN]) {\n"
            "  log = begin('chromium', slug);\n"
            "  for (const r of w.rowsOf(slug)) log.print(w.rowRecord('chromium', slug, r, ['x'], 'state', right), r);\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def run_tool(script):
    return generate("F13", run(script), returncode=0, failed=["good-form-field"])


def judge(slug, name, phrases):
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"console.log(JSON.stringify(w.judge({json.dumps(slug)}, {json.dumps(name)}, {json.dumps(phrases)})));\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return json.loads(out.stdout)["verdict"]


def judge_so_far(slug, name, phrases):
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"console.log(w.judgeSoFar({json.dumps(slug)}, {json.dumps(name)}, {json.dumps(phrases)}).verdict);\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.strip()


@unittest.skipUnless(NODE, "needs node")
class WrongSpeechThenAFailureFails(unittest.TestCase):
    """Wrong speech, then each kind of failure, then a passing retry: FAIL."""

    def assert_fails(self, script, spoken):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-form-field-control` (chromium)", retried(text))
        self.assertIn(f"| 1 | wrong | {spoken}", retried(text))

    def test_a_wrong_phrase_then_the_polling_fails(self):
        self.assert_fails(row("control", ["Back button"], fail="wait"), "Back button")

    def test_a_wrong_phrase_then_a_read_of_voiceover_fails(self):
        self.assert_fails(row("control", ["Back button"], fail="read"), "Back button")

    def test_a_wrong_capture_then_the_read_of_the_page_fails(self):
        self.assert_fails(row("control", ["Card collapsed button"], fail="obs:status"), "Card collapsed button")

    def test_a_right_phrase_then_a_wrong_one_then_the_polling_fails(self):
        self.assert_fails(row("control", ["Payment type Card collapsed button", "Back button"], fail="wait"),
                          "Payment type Card collapsed button / Back button")

    def test_a_wrong_phrase_then_a_hint_alone_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", HINT], fail="wait"), f"Back button / {HINT}")

    def test_a_wrong_phrase_then_a_notification_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", MIXED], fail="wait"), f"Back button / {MIXED}")

    def test_a_wrong_phrase_then_a_notification_in_a_complete_capture_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", MIXED], fail="obs:status"), f"Back button / {MIXED}")

    def test_missing_speech_in_a_finished_capture_then_the_read_of_the_page_fails(self):
        # The capture ended with the control never read: wrong, judged once
        # the capture is over, and held before the page is read.
        text, status = run_tool(row("chosen", ["Dismiss group"], fail="obs:status"))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-form-field-chosen` (chromium)", retried(text))
        self.assertIn("| 1 | wrong | Dismiss group", retried(text))

    def test_a_wrong_row_printed_then_a_later_row_fails(self):
        script = row("control", ["Back button"]) + row("opened", RIGHT["opened"], fail="wait")
        self.assert_fails(script, "Back button")

    def test_the_held_record_comes_before_the_aborted_record(self):
        lines = [l for l in run(row("control", ["Back button"], fail="wait")) if "[attempt 1]" in l]
        self.assertEqual(len(lines), 2, lines)
        self.assertTrue(lines[0].startswith(
            "F13VO chromium good-form-field-control [verdict wrong] [attempt 1] | Back button"), lines[0])
        self.assertTrue(lines[1].startswith("F13VO chromium good-form-field [aborted] [attempt 1] | "), lines[1])


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    """Right speech, or speech not yet complete, then a failure: incomplete,
    and the passing retry rescues it."""

    def assert_rescued(self, script, key="good-form-field-control"):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn("| 1 | incomplete |", retried(text))
        self.assertNotIn("| 1 | wrong |", retried(text))

    def test_a_right_phrase_then_the_polling_fails(self):
        self.assert_rescued(row("control", RIGHT["control"], fail="wait"))

    def test_a_right_phrase_then_a_read_of_voiceover_fails(self):
        self.assert_rescued(row("control", RIGHT["control"], fail="read"))

    def test_a_right_capture_then_the_read_of_the_page_fails(self):
        self.assert_rescued(row("control", RIGHT["control"], fail="obs:status"))

    def test_right_readings_then_a_later_reading_fails(self):
        for k, nxt in (("status", "menu"), ("menu", "list"), ("list", "slider"), ("slider", "focus")):
            with self.subTest(after=k):
                self.assert_rescued(row("control", RIGHT["control"], fail=f"obs:{nxt}"))

    def test_missing_speech_is_not_judged_before_the_capture_ends(self):
        # "Dismiss group" alone may still be followed by the control.
        self.assert_rescued(row("chosen", ["Dismiss group"], fail="wait"), "good-form-field-chosen")

    def test_a_right_capture_with_a_notification_is_incomplete(self):
        text, status = run_tool(row("control", [*RIGHT["control"], MIXED]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete (incomplete-notification) |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongReadingThenAFailureFails(unittest.TestCase):
    """A wrong reading of the page, then the next await fails, then a
    passing retry: FAIL, at every boundary between readings."""

    BOUNDARIES = (
        ("status", "(no status)", "obs:menu"),
        ("menu", 1, "obs:list"),
        ("list", 1, "obs:slider"),
        ("slider", 1, "obs:focus"),
        ("focus", "outside", "after"),
    )

    def assert_fails(self, script, key="good-form-field-control"):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn("| 1 | wrong |", retried(text))

    def test_each_wrong_reading_then_the_next_await_fails(self):
        for name, value, fail in self.BOUNDARIES:
            with self.subTest(reading=name):
                self.assert_fails(row("control", RIGHT["control"], fail=fail, seen={name: value}))

    def test_wrong_focus_after_choosing_then_the_next_await_fails(self):
        script = row("chosen", RIGHT["chosen"], fail="after", seen={"focus": "outside"})
        self.assert_fails(script, "good-form-field-chosen")

    def test_a_wrong_chosen_value_then_the_next_await_fails(self):
        script = row("chosen", RIGHT["chosen"], fail="obs:menu", seen={"status": "Paying by: Card"})
        self.assert_fails(script, "good-form-field-chosen")

    def test_a_silent_row_is_wrong_and_fails(self):
        self.assert_fails(row("control", [], fail="after"))


def printed(script):
    """The verdicts of the rows `script` prints in the first attempt."""
    return [l for l in run(script) if "[attempt 1]" in l and "[aborted]" not in l]


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsJudged(unittest.TestCase):
    """With no failure at all, a row whose speech is right and one reading
    wrong prints wrong; with every reading right it prints right."""

    def test_right_rows_print_right(self):
        lines = printed(row("control", RIGHT["control"]) + row("chosen", RIGHT["chosen"]))
        self.assertEqual(sum("[verdict right]" in l for l in lines), 2, lines)

    def test_every_wrong_reading_prints_wrong(self):
        cases = {"status": "Paying by: Transfer", "menu": 1, "list": 1, "slider": 1, "focus": "next"}
        for name, value in cases.items():
            with self.subTest(reading=name):
                lines = printed(row("control", RIGHT["control"], seen={name: value}))
                self.assertEqual(len(lines), 1, lines)
                self.assertIn("[verdict wrong]", lines[0])
                self.assertIn(f"{name}: {json.dumps(value)}", lines[0])

    def test_focus_left_outside_after_a_choice_prints_wrong(self):
        lines = printed(row("chosen", RIGHT["chosen"], seen={"focus": "outside"}))
        self.assertIn("[verdict wrong]", lines[0])

    def test_the_menu_left_open_after_a_choice_prints_wrong(self):
        lines = printed(row("chosen", RIGHT["chosen"], seen={"menu": 1, "list": 1}))
        self.assertIn("[verdict wrong]", lines[0])

    def test_a_silent_row_prints_wrong(self):
        lines = printed(row("control", []))
        self.assertIn("[verdict wrong]", lines[0])
        self.assertIn("nothing was heard", lines[0])

    def test_a_reading_with_no_expected_value_is_wrong(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "console.log(w.judgeState('good-picker', 'opened', { status: 'x' }).verdict);\n")
        out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
        self.assertEqual(out.stdout.strip(), "wrong")

    def test_the_plain_control_keeps_focus_on_its_slider(self):
        lines = printed(row("control", ["Card slider Payment type group"], slug="plain-range"))
        self.assertIn("[verdict right]", lines[0])
        lines = printed(row("control", ["Card slider Payment type group"], slug="plain-range",
                            seen={"focus": "outside"}))
        self.assertIn("[verdict wrong]", lines[0])


@unittest.skipUnless(NODE, "needs node")
class EachAllowanceOnlyWhereItWasMeasured(unittest.TestCase):
    """Every allowance holds on the example and row it was measured on, and
    is refused elsewhere."""

    def test_the_menu_hint_is_taken_out_in_a_dropdown_menu(self):
        self.assertEqual(judge("good-form-field", "opened", RIGHT["opened"]), "right")
        self.assertEqual(judge("bad-no-label", "moved", ["Transfer menu item (3 of 4) " + MENU_HINT]), "right")

    def test_the_menu_hint_is_refused_on_other_rows(self):
        self.assertEqual(judge("good-form-field", "control", ["Payment type Card collapsed button " + MENU_HINT]),
                         "wrong")
        self.assertEqual(judge("bad-select-only-menu", "opened",
                               ["Card button Transfer button Voucher button expanded button, group " + MENU_HINT]),
                         "wrong")
        self.assertEqual(judge("good-form-field", "chosen",
                               ["Dismiss group", "Payment type Transfer collapsed button group " + MENU_HINT]),
                         "wrong")

    def test_a_form_from_no_committed_recording_is_refused(self):
        # "Back" after a choice and the barrier read as "Dismiss" were heard
        # only in a recording that was not committed.
        for slug in ("good-form-field", "bad-no-label"):
            self.assertEqual(judge(slug, "chosen", ["Back"]), "wrong", slug)
        self.assertEqual(judge("good-form-field", "chosen", ["Dismiss", "Payment type Transfer collapsed button group"]),
                         "wrong")
        self.assertEqual(judge("good-popup-picker", "opened", ["Payment type group"]), "wrong")

    def test_the_control_without_group_only_where_it_was_heard(self):
        self.assertEqual(judge("bad-no-label", "chosen", ["Dismiss group", "Transfer collapsed button"]), "right")
        self.assertEqual(judge("good-form-field", "chosen", ["Dismiss group", "Payment type Transfer collapsed button"]),
                         "wrong")

    def test_the_label_alone_only_on_the_popup_opening(self):
        self.assertEqual(judge("good-popup-picker", "opened", ["Payment type"]), "right")
        self.assertEqual(judge("good-popup-picker", "picker", ["Payment type"]), "wrong")
        self.assertEqual(judge("good-picker", "control", ["Payment type"]), "wrong")

    def test_whole_utterances_only(self):
        self.assertEqual(judge("good-form-field", "control", ["Payment type Card collapsed button, dimmed"]), "wrong")
        self.assertEqual(judge("good-form-field", "control", ["Payment type Card collapsed button", "Card"]), "wrong")
        self.assertEqual(judge("good-form-field", "control", []), "wrong")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        for tail in ([], [HINT], [MIXED], ["Payment type Card collapsed button"]):
            self.assertEqual(judge_so_far("good-form-field", "control", ["Back button", *tail]), "wrong", tail)
            self.assertEqual(judge("good-form-field", "control", ["Back button", *tail]), "wrong", tail)

    def test_speech_out_of_order_is_wrong_even_after_a_notification(self):
        phrases = ["Payment type Transfer collapsed button group", "Dismiss group", MIXED]
        self.assertEqual(judge_so_far("good-form-field", "chosen", phrases), "wrong")

    def test_the_start_of_a_right_row_is_incomplete_so_far(self):
        self.assertEqual(judge_so_far("good-form-field", "chosen", ["Dismiss group"]), "incomplete")
        self.assertEqual(judge("good-form-field", "chosen", ["Dismiss group"]), "wrong")


if __name__ == "__main__":
    unittest.main()

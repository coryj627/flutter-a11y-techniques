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


def row(name, phrases, fail=None, prior=()):
    """A node statement running walkRow on good-form-field's row `name`,
    whose capture reads `phrases` one a poll after the phrase from before
    the action, and `fail` throws: 'wait' (the polling, after the last
    phrase), 'read' (VoiceOver's next read, after the last phrase), 'state'
    (the read of the page after the capture), 'live' (the liveness capture
    after a silent row), or None. `prior` rows (name, phrases) run first,
    right and printed."""
    lines = []
    for n, p in prior:
        lines.append(row(n, p))
    lines.append(
        "await (async () => {\n"
        f"  const said = ['before', ...{json.dumps(phrases)}];\n"
        f"  const fail = {json.dumps(fail)};\n"
        "  let polls = 0; let clock = 0;\n"
        "  const readPhrase = async () => {\n"
        "    if (fail === 'read' && polls > said.length - 1) throw new Error('VoiceOver could not be read');\n"
        "    return said[Math.min(polls, said.length - 1)];\n"
        "  };\n"
        "  const wait = async () => {\n"
        "    polls += 1; clock += 50;\n"
        "    if (fail === 'wait' && polls >= said.length) throw new Error('page.waitForTimeout: the page closed');\n"
        "  };\n"
        "  await w.walkRow({ browser: 'chromium', slug: 'good-form-field', "
        f"row: {json.dumps(name)}, log, readPhrase, wait, action: async () => {{ polls = 1; }},\n"
        "    ms: 50 * (said.length + 2), now: () => clock,\n"
        "    readState: async () => { if (fail === 'state') throw new Error('locator.textContent: the page closed'); return 'state'; },\n"
        "    proveLive: async () => { if (fail === 'live') throw new Error('the capture is not live'); return 'Pay button'; },\n"
        "  });\n"
        "})();\n")
    return "".join(lines)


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
            "for (const slug of w.ALL) {\n"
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
        self.assert_fails(row("control", ["Card collapsed button"], fail="state"), "Card collapsed button")

    def test_a_right_phrase_then_a_wrong_one_then_the_polling_fails(self):
        self.assert_fails(row("control", ["Payment type Card collapsed button", "Back button"], fail="wait"),
                          "Payment type Card collapsed button / Back button")

    def test_a_wrong_phrase_then_a_hint_alone_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", HINT], fail="wait"), f"Back button / {HINT}")

    def test_a_wrong_phrase_then_a_notification_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", MIXED], fail="wait"), f"Back button / {MIXED}")

    def test_a_wrong_phrase_then_a_notification_in_a_complete_capture_stays_wrong(self):
        self.assert_fails(row("control", ["Back button", MIXED], fail="state"), f"Back button / {MIXED}")

    def test_missing_speech_in_a_finished_capture_then_the_read_of_the_page_fails(self):
        # The capture ended with the control never read: wrong, judged once
        # the capture is over, and held before the page is read.
        text, status = run_tool(row("chosen", ["Dismiss group"], fail="state"))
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
        self.assert_rescued(row("control", RIGHT["control"], fail="state"))

    def test_missing_speech_is_not_judged_before_the_capture_ends(self):
        # "Dismiss group" alone may still be followed by the control.
        self.assert_rescued(row("chosen", ["Dismiss group"], fail="wait"), "good-form-field-chosen")

    def test_a_silent_row_whose_liveness_check_fails(self):
        # Nothing heard is not believed wrong until VoiceOver is shown heard.
        self.assert_rescued(row("control", [], fail="live"))

    def test_a_right_capture_with_a_notification_is_incomplete(self):
        text, status = run_tool(row("control", [*RIGHT["control"], MIXED]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete (incomplete-notification) |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class APrintedRowStandsAsJudged(unittest.TestCase):
    def test_a_silent_row_shown_live_is_wrong(self):
        lines = run(row("control", []))
        self.assertTrue(any(l.startswith("F13VO chromium good-form-field-control [verdict wrong] [attempt 1]")
                            and 'capture live: "Pay button"' in l for l in lines), lines)

    def test_right_rows_print_right(self):
        lines = run(row("control", RIGHT["control"]) + row("chosen", RIGHT["chosen"]))
        self.assertEqual(sum("[verdict right] [attempt 1]" in l for l in lines), 2, lines)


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

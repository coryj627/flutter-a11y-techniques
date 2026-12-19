"""F12's web VoiceOver step row through tool/voiceover_web.py, with every
attempt kept (Codex, F12 round 1, finding 1).

The spec judges what VoiceOver says after its activation of Increase from
the speech alone and holds that verdict (recordStep in
web_tests/vo/f12_vo_walks.js) before it reads the value and DOM focus from
the page. These tests inject a failed page read after a capture, run with
node through F12's own recordStep and keepAttempts
(web_tests/vo/vo_attempts.js) under a stand-in for Playwright's `test`,
then a passing retry, and feed the lines to the tool: a wrong capture must
still fail the run; a right one stopped by the read is incomplete and is
rescued by the retry. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-material", "good-cupertino", "good-live-value", "bad-unnamed-buttons", "bad-silent-value"]


def run(first_attempt, slug="good-live-value", buttons=True):
    """The lines of a first attempt on `slug`, run by the script
    `first_attempt` with `log` from keepAttempts and stopped with a failed
    read, then a second attempt with every row of every example right, each
    printed through F12's record functions. With `buttons`, the attempt's
    two button rows are printed right first."""
    walks = os.path.join(VO, "f12_vo_walks.js")
    code = (f"import * as w from {json.dumps(walks)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            f"import {{ withAttempt }} from {json.dumps(os.path.join(VO, 'vo_logic.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "const fails = async () => { throw new Error('the page could not be read'); };\n"
            f"let log = begin('chromium', {json.dumps(slug)});\n"
            + (f"log.print(w.buttonRecord('chromium', {json.dumps(slug)}, 'down', ['x button'], right));\n"
               f"log.print(w.buttonRecord('chromium', {json.dumps(slug)}, 'up', ['x button'], right));\n"
               if buttons else "")
            + first_attempt +
            "await hook({}, { status: 'failed', error: { message: 'the page could not be read' } });\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  log = begin('chromium', slug);\n"
            "  log.print(w.buttonRecord('chromium', slug, 'down', ['x button'], right));\n"
            "  log.print(w.buttonRecord('chromium', slug, 'up', ['x button'], right));\n"
            "  log.print(w.stepRecord('chromium', slug, ['x button'], { value: '5', focus: 'down' }, right), 'step');\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def step(phrases):
    """A first-attempt step capture of `phrases` whose page read then fails."""
    return ("try {\n"
            f"  await w.recordStep({{ browser: 'chromium', slug: 'good-live-value', phrases: {json.dumps(phrases)}, "
            "readFocus: fails, readValue: fails, log });\n"
            "} catch (e) {}\n")


@unittest.skipUnless(NODE, "needs node")
class AWrongStepCaptureSurvivesAFailedRead(unittest.TestCase):
    def test_the_held_record_is_printed_wrong_before_the_aborted_one(self):
        lines = run(step(["Tickets: 5", "Increase tickets"]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertEqual(len(first), 4, first)
        self.assertTrue(first[2].startswith(
            "F12VO chromium good-live-value-step [verdict wrong] [attempt 1] | Tickets: 5 / Increase tickets "
            "[value not read; focus on not read]"), first[2])
        self.assertTrue(first[3].startswith("F12VO chromium good-live-value [aborted] [attempt 1] | "))

    def test_a_wrong_capture_then_a_failed_read_then_a_passing_retry_fails(self):
        text, status = generate("F12", run(step(["Tickets: 5", "Increase tickets"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-live-value-step` (chromium)", retried(text))
        self.assertIn("| 1 | wrong | Tickets: 5 / Increase tickets", retried(text))

    def test_a_missing_live_value_then_a_failed_read_then_a_passing_retry_fails(self):
        # good-live-value's defect would be its value not said: wrong from
        # the speech alone, whatever the page then says.
        text, status = generate("F12", run(step(["Decrease tickets button"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_right_capture_then_a_failed_read_is_incomplete_and_rescued(self):
        text, status = generate("F12", run(step(["Tickets: 5", "Decrease tickets"])), returncode=0,
                                failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | Tickets: 5 / Decrease tickets", retried(text))


def polled(slug, key, readings, fail_at, before="Example heading level 2"):
    """A first-attempt capture through F12's own capture loop (captureHeld):
    VoiceOver's last phrase reads `readings` in turn, and the wait between
    reads throws on its `fail_at`-th call, as page.waitForTimeout did in
    Codex's reproduction. Row `key`: 'down', 'up' or 'step'."""
    hold = (f"w.holdStep(log, 'chromium', {json.dumps(slug)})" if key == "step"
            else f"w.holdButton(log, 'chromium', {json.dumps(slug)}, {json.dumps(key)})")
    return ("{\n"
            f"  const readings = {json.dumps(readings)}; let r = 0; let waits = 0;\n"
            "  try {\n"
            f"    await w.captureHeld({{ before: {json.dumps(before)}, act: async () => {{}},\n"
            "      read: async () => readings[Math.min(r++, readings.length - 1)],\n"
            f"      wait: async () => {{ if (++waits === {fail_at}) throw new Error('Target page, context or browser has been closed'); }},\n"
            f"      ms: 60000, every: 50, onPhrases: {hold} }});\n"
            "  } catch (e) {}\n"
            "}\n")


@unittest.skipUnless(NODE, "needs node")
class SpeechHeardBeforeAFailedPollIsHeld(unittest.TestCase):
    """Codex, F12 round 2: speech captured, then the wait between reads of
    VoiceOver threw, before the row was judged. The capture loop now holds
    each row's verdict so far after every observation, before it waits."""

    def test_the_forbidden_value_then_a_failed_poll_then_a_passing_retry_fails(self):
        script = polled("bad-silent-value", "step", ["Decrease tickets button", "Tickets: 5"], fail_at=2)
        text, status = generate("F12", run(script, slug="bad-silent-value"), returncode=0,
                                failed=["bad-silent-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | Decrease tickets button / Tickets: 5", retried(text))

    def test_a_wrong_button_reading_then_a_failed_poll_then_a_passing_retry_fails(self):
        script = polled("good-cupertino", "down", ["Decrease quantity button", "Decrease quantity"], fail_at=2)
        text, status = generate("F12", run(script, slug="good-cupertino", buttons=False), returncode=0,
                                failed=["good-cupertino"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("### `good-cupertino-down` (chromium)", retried(text))

    def test_a_live_value_not_yet_said_then_a_failed_poll_is_incomplete_and_rescued(self):
        # Missing required speech is judged only once the capture is done.
        script = polled("good-live-value", "step", ["Decrease tickets"], fail_at=2)
        text, status = generate("F12", run(script), returncode=0, failed=["good-live-value"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("| 1 | incomplete | Decrease tickets", retried(text))

    def test_right_speech_so_far_then_a_failed_poll_is_incomplete_and_rescued(self):
        script = polled("bad-silent-value", "step", ["Decrease tickets button"], fail_at=3)
        text, status = generate("F12", run(script, slug="bad-silent-value"), returncode=0,
                                failed=["bad-silent-value"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))


    # Codex, F11 round 2, checked on F12: a capture that leaves the phrase
    # heard before the action and comes back to it. Only the unchanged
    # start is left out (newPhrases compares each reading with the one
    # before it, not with the baseline), so the return is judged: here
    # Increase, read again after the step in bad-silent-value, is wrong.
    BACK_TO_BASELINE = ["Increase tickets button", "Decrease tickets button", "Increase tickets button"]

    def test_a_return_to_the_baseline_is_kept_on_a_finished_capture(self):
        lines = records_of(
            "const phrases = await w.captureHeld({ before: 'Increase tickets button', act: async () => {},\n"
            f"  read: (() => {{ const r = {json.dumps(self.BACK_TO_BASELINE)}; let i = 0; return async () => r[Math.min(i++, r.length - 1)]; }})(),\n"
            "  wait: async () => {}, ms: 60000, every: 50, onPhrases: () => {},\n"
            "  now: (() => { let t = 0; return () => (t += 10000); })() });\n"
            "console.log(JSON.stringify(phrases));\n"
            "console.log(w.judgeStepSpeech('bad-silent-value', phrases).verdict);\n")
        self.assertEqual(lines, ['["Decrease tickets button","Increase tickets button"]', "wrong"])

    def test_a_return_to_the_baseline_then_a_failed_poll_then_a_passing_retry_fails(self):
        script = polled("bad-silent-value", "step", self.BACK_TO_BASELINE, fail_at=3,
                        before="Increase tickets button")
        text, status = generate("F12", run(script, slug="bad-silent-value"), returncode=0,
                                failed=["bad-silent-value"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("| 1 | wrong | Decrease tickets button / Increase tickets button", retried(text))


def read_step(slug, phrases, focus, value, then_fails=False):
    """A first-attempt step row through recordStep: `focus` and `value` are
    JS expressions for the reads (`fails` throws); with `then_fails`, the
    await after the row (assertCaptureIsLive, the next capture) throws."""
    return ("try {\n"
            f"  await w.recordStep({{ browser: 'chromium', slug: {json.dumps(slug)}, phrases: {json.dumps(phrases)},\n"
            f"    readFocus: {focus}, readValue: {value}, log }});\n"
            + ("  await fails();\n" if then_fails else "") +
            "} catch (e) {}\n")


@unittest.skipUnless(NODE, "needs node")
class EachObservationIsHeldBeforeTheNextAwait(unittest.TestCase):
    """Codex, F12 round 3, and the sweep after it: for each kind of
    observation in the web VoiceOver walk, something already wrong, then a
    failure of the next await, then a passing retry, is Result FAIL.
    Speech before a failed poll is SpeechHeardBeforeAFailedPollIsHeld;
    speech before a failed page read is AWrongStepCaptureSurvivesAFailedRead."""

    def fail(self, script, slug):
        text, status = generate("F12", run(script, slug=slug), returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return text

    def test_a_wrong_focus_then_a_failed_value_read_then_a_passing_retry_fails(self):
        text = self.fail(read_step("good-material", ["Decrease quantity"], "async () => 'outside'", "fails"),
                         "good-material")
        self.assertIn("| 1 | wrong | Decrease quantity [value not read; focus on outside]", retried(text))

    def test_a_right_focus_then_a_failed_value_read_is_incomplete_and_rescued(self):
        text, status = generate("F12", run(read_step("good-material", ["Decrease quantity"],
                                                     "async () => 'down'", "fails"), slug="good-material"),
                                returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("| 1 | incomplete | Decrease quantity [value not read; focus on down]", retried(text))

    def test_a_wrong_value_then_a_failed_next_await_then_a_passing_retry_fails(self):
        # The value is the last read; its verdict is printed before the next
        # await (bad-silent-value's assertCaptureIsLive).
        text = self.fail(read_step("bad-silent-value", ["Decrease tickets button"], "async () => 'down'",
                                   "async () => '4'", then_fails=True), "bad-silent-value")
        self.assertIn("| 1 | wrong | Decrease tickets button [value 4; focus on down]", retried(text))

    def test_a_wrong_button_row_then_a_failed_wait_then_a_passing_retry_fails(self):
        # A button row's verdict is printed before waitUntilQuiet.
        script = ("try {\n"
                  "  log.print(w.buttonRecord('chromium', 'good-cupertino', 'down', ['Decrease quantity'],\n"
                  "    w.judgeButton('good-cupertino', 'down', ['Decrease quantity'])), 'down');\n"
                  "  await fails();\n"
                  "} catch (e) {}\n")
        text, status = generate("F12", run(script, slug="good-cupertino", buttons=False), returncode=0,
                                failed=["good-cupertino"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("### `good-cupertino-down` (chromium)", retried(text))


HINT_ONLY = "You are currently on a button. To click this button, press Control-Option-Space."


@unittest.skipUnless(NODE, "needs node")
class APrintedVerdictIsNeverWeakerThanAHeldOne(unittest.TestCase):
    """Codex, F12 round 4: with no page speech (none, or VoiceOver's hint
    alone) the speech is incomplete, but focus off Decrease or a value
    other than 5, observed on their own, are wrong, and stay wrong when the
    row is printed, whatever comes after: a failed read, a failed next
    await, or nothing."""

    def check(self, script, slug="good-material"):
        text, status = generate("F12", run(script, slug=slug), returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | ", retried(text))

    def test_no_page_speech_and_focus_lost_with_the_value_read(self):
        for phrases in ([], [HINT_ONLY]):
            with self.subTest(phrases=phrases):
                self.check(read_step("good-material", phrases, "async () => 'outside'", "async () => '5'",
                                     then_fails=True))

    def test_no_page_speech_and_focus_lost_then_a_failed_value_read(self):
        for phrases in ([], [HINT_ONLY]):
            with self.subTest(phrases=phrases):
                self.check(read_step("good-material", phrases, "async () => 'outside'", "fails"))

    def test_no_page_speech_and_a_wrong_value_then_a_failed_next_await(self):
        for phrases in ([], [HINT_ONLY]):
            with self.subTest(phrases=phrases):
                self.check(read_step("good-material", phrases, "async () => 'down'", "async () => '4'",
                                     then_fails=True))

    def test_no_page_speech_and_a_wrong_value_on_a_finished_row(self):
        for phrases in ([], [HINT_ONLY]):
            with self.subTest(phrases=phrases):
                self.check(read_step("good-material", phrases, "async () => 'down'", "async () => '4'"))

    def test_a_completed_walk_with_focus_lost_and_no_retry_fails(self):
        # One attempt for each example, none retried; good-material's step
        # had no page speech and focus off Decrease.
        code = (f"import * as w from {json.dumps(os.path.join(VO, 'f12_vo_walks.js'))};\n"
                f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
                "let hook = null; const retry = 0;\n"
                "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
                "const begin = keepAttempts(test, w.abortedRecord);\n"
                "const right = { verdict: 'right', reason: 'r' };\n"
                f"for (const slug of {json.dumps(SLUGS)}) {{\n"
                "  const log = begin('chromium', slug);\n"
                "  log.print(w.buttonRecord('chromium', slug, 'down', ['x button'], right));\n"
                "  log.print(w.buttonRecord('chromium', slug, 'up', ['x button'], right));\n"
                "  if (slug === 'good-material') {\n"
                f"    await w.recordStep({{ browser: 'chromium', slug, phrases: [{json.dumps(HINT_ONLY)}],\n"
                "      readFocus: async () => 'outside', readValue: async () => '5', log });\n"
                "  } else {\n"
                "    log.print(w.stepRecord('chromium', slug, ['x button'], { value: '5', focus: 'down' }, right), 'step');\n"
                "  }\n"
                "  log.done();\n"
                "  await hook({}, { status: 'passed' });\n"
                "}\n")
        out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                             check=True).stdout.splitlines()
        text, status = generate("F12", out, returncode=0)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("good-material-step", text)


# Phrases VoiceOver might have said, each with words found nowhere else.
QUOTED_PHRASES = [
    'Claude, Done, "ZEBRA QUOKKA" finished "MARMOT" group',
    "Claude, it's 'ZEBRA' and 'QUOKKA' MARMOT",
    "Claude, Done\nZEBRA QUOKKA\nMARMOT group",
]
SECRET_WORDS = ["ZEBRA", "QUOKKA", "MARMOT"]


def stopped_by(messages):
    """Lines of one first attempt on bad-silent-value per message in
    `messages`, each stopped with that error message, through keepAttempts
    and F12's abortedRecord, then a passing retry of every example."""
    code = (f"import * as w from {json.dumps(os.path.join(VO, 'f12_vo_walks.js'))};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"for (const message of {json.dumps(messages)}) {{\n"
            "  begin('chromium', 'bad-silent-value');\n"
            "  await hook({}, { status: 'failed', error: { message } });\n"
            "  retry += 1;\n"
            "}\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  const log = begin('chromium', slug);\n"
            "  log.print(w.buttonRecord('chromium', slug, 'down', ['x button'], right));\n"
            "  log.print(w.buttonRecord('chromium', slug, 'up', ['x button'], right));\n"
            "  log.print(w.stepRecord('chromium', slug, ['x button'], { value: '5', focus: 'down' }, right), 'step');\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    """Codex, F12 rounds 4 and 5: an error that quotes what VoiceOver said
    (assertCaptureIsLive, waitUntilQuiet, a failed AppleScript read of the
    last phrase) stops an attempt; none of that speech may reach the
    transcript, whatever quotes or line breaks it holds. The messages are
    built as web_tests/vo/vo_helpers.js and vo_logic.js build them."""

    def transcript(self, message):
        text, _ = generate("F12", stopped_by([message]), returncode=0, failed=["bad-silent-value"])
        return text

    def assert_no_speech(self, text):
        for word in SECRET_WORDS:
            self.assertNotIn(word, text)

    def test_a_liveness_failure_quotes_no_speech(self):
        for phrase in QUOTED_PHRASES:
            with self.subTest(phrase=phrase):
                text = self.transcript(f'VoiceOver capture is not live: last phrase stayed "{phrase}" '
                                       "after moving the cursor")
                self.assert_no_speech(text)
                self.assertIn("VoiceOver capture is not live (speech not recorded)", text)

    def test_a_wait_for_quiet_quotes_no_speech(self):
        for phrase in QUOTED_PHRASES:
            with self.subTest(phrase=phrase):
                text = self.transcript("VoiceOver did not go quiet within 10 seconds of focusing Back; "
                                       f'it last said "{phrase}"')
                self.assert_no_speech(text)
                self.assertIn("VoiceOver did not go quiet (speech not recorded)", text)

    def test_a_failed_applescript_read_quotes_nothing_it_returned(self):
        for phrase in QUOTED_PHRASES:
            with self.subTest(phrase=phrase):
                text = self.transcript(f"AppleScript failed: {phrase}")
                self.assert_no_speech(text)
                self.assertIn("AppleScript failed (its output not recorded)", text)

    def test_an_unknown_error_is_not_quoted(self):
        for phrase in QUOTED_PHRASES:
            with self.subTest(phrase=phrase):
                text = self.transcript(f"{phrase}: something else went wrong")
                self.assert_no_speech(text)
                self.assertIn("stopped on an error not recorded here", text)

    def test_a_playwright_timeout_is_kept_as_its_fixed_words(self):
        # Positive control: the record still says why the attempt stopped.
        text = self.transcript("\u001b[31mlocator.focus: Timeout 30000ms exceeded.\u001b[39m\n"
                               "Call log: waiting for locator('[flt-semantics-identifier=\"f12-x\"]')")
        self.assertIn("locator.focus: Timeout 30000ms exceeded", text)
        self.assertNotIn("Call log", text)
        text = self.transcript("Test timeout of 180000ms exceeded.")
        self.assertIn("Test timeout of 180000ms exceeded", text)
        text = self.transcript("the test timedOut")
        self.assertIn("the test timedOut", text)


def records_of(script):
    """The lines a node script prints with F12's walks module as `w`."""
    code = f"import * as w from {json.dumps(os.path.join(VO, 'f12_vo_walks.js'))};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


if __name__ == "__main__":
    unittest.main()

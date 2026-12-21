"""F14's web VoiceOver rows through tool/voiceover_web.py, with every attempt
kept, and F14's judge scoped to the rows it was measured on.

The spec runs walkAll (web_tests/vo/f14_vo_walks.js), with every call it
awaits passed in from the spec. These tests run the same walkAll, walkRow
and keepAttempts (web_tests/vo/vo_attempts.js) with node, under a stand-in
for Playwright's `test`, with VoiceOver and the page replaced by functions
that read made-up phrases and can be made to throw at each step. A first
attempt on good-checkbox-list, then a retry in which every row of every
example is right, are fed to the tool. Wrong speech or a wrong reading then
any failure must fail the run; right speech then a failure is incomplete
and rescued by the retry. A row whose recorded speech is silence is right
only once the next row is heard right. No process is started for the tool:
the helpers of tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f14_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
HINT = "You are currently on a check box. To check this check box, press Control-Option-Space."
MIXED = "Claude, Review complete, Cancel button"
WRONG = "Back button"
SLUG = "good-checkbox-list"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", f"import * as w from {json.dumps(WALKS)};\n{code}"],
                         capture_output=True, text=True, check=True)
    return out.stdout


def expected():
    """EXPECTED, STATE, ROWS and OBSERVED, as the walks file has them."""
    return json.loads(node("console.log(JSON.stringify({ e: w.EXPECTED, s: w.STATE, rows: w.ROWS, obs: w.OBSERVED, all: w.ALL }));"))


DATA = expected() if NODE else {"e": {}, "s": {}, "rows": [], "obs": [], "all": []}


def right(slug, name):
    """The first right list of phrases of `name` on `slug`."""
    return DATA["e"][slug][name][0]


def spoken_rows(slug=SLUG):
    """The rows of `slug` whose first right form is not silence."""
    return [r for r in DATA["rows"] if DATA["e"][slug][r] and right(slug, r)]


def silent_rows(slug=SLUG):
    """The rows of `slug` where silence is a right form, with a row after them."""
    rows = DATA["rows"]
    return [r for r in rows[:-1] if any(len(l) == 0 for l in DATA["e"][slug][r])]


def row(name, phrases, fail=None, seen=None, slug=SLUG):
    """A node statement running walkRow on `slug`'s row `name`, whose
    capture reads `phrases` one a poll after the phrase from before the
    action, and whose page readings are the row's STATE, with `seen` (name
    -> value) in place of any of them. `fail` throws: 'wait' (the polling,
    after the last phrase), 'read' (VoiceOver's next read, after the last
    phrase), 'obs:<name>' (that reading of the page), 'after' (the next
    await after the row), or None."""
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
        f"  const got = await w.walkRow({{ browser: 'chromium', slug: {json.dumps(slug)}, "
        f"row: {json.dumps(name)}, log, readPhrase, wait, action: async () => {{ polls = 1; }},\n"
        "    ms: 50 * (said.length + 2), now: () => clock, observe });\n"
        "  if (fail === 'after') throw new Error('voiceOver.press: VoiceOver stopped');\n"
        "})();\n")


def run(first_attempt, slug=SLUG):
    """The lines of a first attempt on `slug` running the node script
    `first_attempt`, which throws or not, ended as a failed test; then a
    second attempt in which every row of every example is right."""
    code = (f"import {{ keepAttempts }} from {json.dumps(ATTEMPTS)};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"let log = begin('chromium', {json.dumps(slug)});\n"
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
    return node(code).splitlines()


def run_tool(script, slug=SLUG):
    return generate("F14", run(script, slug), returncode=0, failed=[slug])


def judge(slug, name, phrases):
    return json.loads(node(f"console.log(JSON.stringify(w.judge({json.dumps(slug)}, {json.dumps(name)}, "
                           f"{json.dumps(phrases)})));"))["verdict"]


def judge_so_far(slug, name, phrases):
    return node(f"console.log(w.judgeSoFar({json.dumps(slug)}, {json.dumps(name)}, {json.dumps(phrases)}).verdict);").strip()


def printed(script, slug=SLUG):
    """The rows `script` prints in the first attempt."""
    return [l for l in run(script, slug) if "[attempt 1]" in l and "[aborted]" not in l]


@unittest.skipUnless(NODE, "needs node")
class EveryExampleAndRowHasARecordedForm(unittest.TestCase):
    def test_every_row_of_every_example_has_a_form_and_a_state(self):
        self.assertEqual(DATA["all"], ["good-checkbox-list", "bad-selected-tiles", "bad-check-mark-only"])
        for slug in DATA["all"]:
            for r in DATA["rows"]:
                with self.subTest(slug=slug, row=r):
                    self.assertTrue(DATA["e"][slug][r], "no form recorded")
                    self.assertEqual(set(DATA["s"][slug][r]), set(DATA["obs"]))

    def test_the_last_row_may_not_be_silent(self):
        # Nothing after it would show that the capture was live.
        for slug in DATA["all"]:
            self.assertFalse(any(len(l) == 0 for l in DATA["e"][slug][DATA["rows"][-1]]), slug)


@unittest.skipUnless(NODE, "needs node")
class WrongSpeechThenAFailureFails(unittest.TestCase):
    """Wrong speech, then each kind of failure, then a passing retry: FAIL."""

    def assert_fails(self, script, spoken, key=f"{SLUG}-first"):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn(f"| 1 | wrong | {spoken}", retried(text))

    def test_a_wrong_phrase_then_the_polling_fails(self):
        self.assert_fails(row("first", [WRONG], fail="wait"), WRONG)

    def test_a_wrong_phrase_then_a_read_of_voiceover_fails(self):
        self.assert_fails(row("first", [WRONG], fail="read"), WRONG)

    def test_a_wrong_capture_then_the_read_of_the_page_fails(self):
        self.assert_fails(row("first", [WRONG], fail="obs:status"), WRONG)

    def test_a_right_phrase_then_a_wrong_one_then_the_polling_fails(self):
        r = right(SLUG, "first")
        self.assert_fails(row("first", [*r, WRONG], fail="wait"), " / ".join([*r, WRONG]))

    def test_a_wrong_phrase_then_a_hint_alone_stays_wrong(self):
        self.assert_fails(row("first", [WRONG, HINT], fail="wait"), f"{WRONG} / {HINT}")

    def test_a_wrong_phrase_then_a_notification_stays_wrong(self):
        self.assert_fails(row("first", [WRONG, MIXED], fail="wait"), f"{WRONG} / {MIXED}")

    def test_a_silent_capture_where_speech_is_required_then_the_read_of_the_page_fails(self):
        text, status = run_tool(row("first", [], fail="obs:status"))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn("| 1 | wrong |", retried(text))

    def test_expected_then_a_notification_then_expected_then_the_polling_fails(self):
        r = right(SLUG, "first")
        heard = [*r, MIXED, *r]
        self.assert_fails(row("first", heard, fail="wait"), " / ".join(heard))

    def test_a_wrong_row_printed_then_a_later_row_fails(self):
        script = row("first", [WRONG]) + row("next", right(SLUG, "next"), fail="wait")
        self.assert_fails(script, WRONG)


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    """Right speech, or speech not yet complete, then a failure: incomplete,
    and the passing retry rescues it."""

    def assert_rescued(self, script, key=f"{SLUG}-first"):
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn(f"### `{key}` (chromium)", retried(text))
        self.assertIn("| 1 | incomplete |", retried(text))
        self.assertNotIn("| 1 | wrong |", retried(text))

    def test_a_right_capture_then_the_polling_fails(self):
        self.assert_rescued(row("first", right(SLUG, "first"), fail="wait"))

    def test_a_right_capture_then_a_read_of_voiceover_fails(self):
        self.assert_rescued(row("first", right(SLUG, "first"), fail="read"))

    def test_right_readings_then_each_later_reading_fails(self):
        for k in DATA["obs"]:
            with self.subTest(failing=k):
                self.assert_rescued(row("first", right(SLUG, "first"), fail=f"obs:{k}"))

    def test_missing_speech_is_not_judged_before_the_capture_ends(self):
        for slug in DATA["all"]:
            for r in DATA["rows"]:
                long = [l for l in DATA["e"][slug][r] if len(l) > 1]
                if long:
                    with self.subTest(slug=slug, row=r):
                        self.assertEqual(judge_so_far(slug, r, long[0][:1]), "incomplete")
                        self.assertEqual(judge(slug, r, long[0][:1]), "wrong")

    def test_a_right_capture_with_a_notification_is_incomplete(self):
        text, status = run_tool(row("first", [*right(SLUG, "first"), MIXED]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("| 1 | incomplete (incomplete-notification) |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongReadingThenAFailureFails(unittest.TestCase):
    """A wrong reading of the page, then the next await fails, then a
    passing retry: FAIL, at every boundary between readings."""

    def test_each_wrong_reading_then_the_next_await_fails(self):
        obs = DATA["obs"]
        wrong_values = {"status": "Chosen: none", "items": "cheese button current=true", "focus": "outside"}
        for i, name in enumerate(obs):
            nxt = f"obs:{obs[i + 1]}" if i + 1 < len(obs) else "after"
            with self.subTest(reading=name):
                text, status = run_tool(row("first", right(SLUG, "first"), fail=nxt, seen={name: wrong_values[name]}))
                self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
                self.assertEqual(status, 1)
                self.assertIn("| 1 | wrong |", retried(text))

    def test_the_choice_not_made_then_the_next_await_fails(self):
        script = row("again", right(SLUG, "again"), fail="obs:items", seen={"status": "Chosen: Cheese"})
        text, status = run_tool(script)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertIn(f"### `{SLUG}-again` (chromium)", retried(text))


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsJudged(unittest.TestCase):
    """With no failure at all, a row whose speech is right and one reading
    wrong prints wrong; with every reading right it prints right."""

    def test_right_rows_print_right(self):
        rows = spoken_rows()[:2]
        lines = printed("".join(row(r, right(SLUG, r)) for r in rows))
        self.assertEqual(sum("[verdict right]" in l for l in lines), len(rows), lines)

    def test_every_wrong_reading_prints_wrong(self):
        cases = {"status": "Chosen: Cheese, Olives", "items": "cheese checkbox checked=false; olives checkbox checked=false; peppers checkbox checked=false",
                 "focus": "olives"}
        for name, value in cases.items():
            with self.subTest(reading=name):
                lines = printed(row("first", right(SLUG, "first"), seen={name: value}))
                self.assertEqual(len(lines), 1, lines)
                self.assertIn("[verdict wrong]", lines[0])
                self.assertIn(f"{name}: {json.dumps(value)}", lines[0])

    def test_a_selected_state_where_a_checked_one_is_expected_prints_wrong(self):
        value = "cheese checkbox checked=true selected=true; olives checkbox checked=false; peppers checkbox checked=false"
        lines = printed(row("first", right(SLUG, "first"), seen={"items": value}))
        self.assertIn("[verdict wrong]", lines[0])

    def test_a_reading_with_no_expected_value_is_wrong(self):
        out = node("console.log(w.judgeState('good-checkbox-list', 'first', { nothing: 'x' }).verdict);")
        self.assertEqual(out.strip(), "wrong")


@unittest.skipUnless(NODE, "needs node")
class SilenceIsJudgedWithTheNextRow(unittest.TestCase):
    """A row whose recorded form is silence is held incomplete, and printed
    right only when the next row is right."""

    def walk(self, slug, phrases, fail_at=None):
        """The real walkAll on `slug`, each row hearing `phrases[row]` (its
        first right form by default), with the call numbered `fail_at`
        throwing. Returns the first attempt's records."""
        code = (f"import {{ keepAttempts }} from {json.dumps(ATTEMPTS)};\n"
                "const lines = []; const log0 = console.log; console.log = (l) => lines.push(String(l));\n"
                "let hook = null;\n"
                "const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry: 0 }) }, w.abortedRecord);\n"
                f"const slug = {json.dumps(slug)}; const phrases = {json.dumps(phrases)}; const failAt = {json.dumps(fail_at)};\n"
                "const log = begin('chromium', slug);\n"
                "let row = null; let reads = 0; let clock = 0; let calls = 0;\n"
                "const count = () => { calls += 1; if (calls === failAt) throw new Error('the page closed'); };\n"
                "let error = 'the test failed';\n"
                "try {\n"
                "  await w.walkAll({ browser: 'chromium', slug, log, now: () => clock,\n"
                "    prepare: async (r) => { count(); row = r; reads = 0; return async () => { count(); reads = 1; }; },\n"
                "    readPhrase: async () => { count(); const said = ['before', ...(phrases[row] ?? w.EXPECTED[slug][row][0])]; return said[Math.min(reads, said.length - 1)]; },\n"
                "    wait: async () => { count(); reads += 1; clock += 50; },\n"
                "    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, async () => { count(); return w.STATE[slug][row][k]; }])) });\n"
                "  log.done();\n"
                "} catch (e) { error = e.message; }\n"
                "await hook({}, { status: error === 'the test failed' ? 'passed' : 'failed', error: { message: error } });\n"
                "console.log = log0; console.log(JSON.stringify(lines));\n")
        return json.loads(node(code).strip().splitlines()[-1])

    def silent_cases(self):
        return [(slug, r) for slug in DATA["all"] for r in silent_rows(slug)]

    def test_a_silent_row_is_right_when_the_next_row_is(self):
        if not self.silent_cases():
            self.skipTest("no row is recorded as silent")
        for slug, r in self.silent_cases():
            with self.subTest(slug=slug, row=r):
                lines = self.walk(slug, {r: []})
                mine = [l for l in lines if f" {slug}-{r} " in l]
                self.assertEqual(len(mine), 1, lines)
                self.assertIn("[verdict right]", mine[0])

    def test_a_silent_row_is_incomplete_when_the_next_row_is_wrong(self):
        for slug, r in self.silent_cases():
            nxt = DATA["rows"][DATA["rows"].index(r) + 1]
            with self.subTest(slug=slug, row=r):
                lines = self.walk(slug, {r: [], nxt: [WRONG]})
                mine = [l for l in lines if f" {slug}-{r} " in l]
                self.assertIn("[verdict incomplete]", mine[0])
                self.assertTrue(any(f" {slug}-{nxt} [verdict wrong]" in l for l in lines), lines)

    def test_silence_where_it_was_never_recorded_is_wrong(self):
        for slug in DATA["all"]:
            for r in DATA["rows"]:
                if not any(len(l) == 0 for l in DATA["e"][slug][r]):
                    self.assertEqual(judge(slug, r, []), "wrong", (slug, r))
                    self.assertEqual(judge(slug, r, [HINT]), "wrong", (slug, r))

    def test_a_hint_alone_is_silence_only_where_silence_was_recorded(self):
        for slug, r in self.silent_cases():
            self.assertEqual(judge(slug, r, [HINT]), "silent", (slug, r))


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        for tail in ([], [HINT], [MIXED], right(SLUG, "first")):
            self.assertEqual(judge_so_far(SLUG, "first", [WRONG, *tail]), "wrong", tail)
            self.assertEqual(judge(SLUG, "first", [WRONG, *tail]), "wrong", tail)

    def test_clean_speech_on_both_sides_of_a_notification_that_fits_no_form_is_wrong(self):
        # Codex, F14 round 1: every spoken row allows one utterance, so the
        # expected utterance, a notification read with page speech, and the
        # expected utterance again cannot fit any form, whatever follows.
        for slug in DATA["all"]:
            for r in spoken_rows(slug):
                r0 = right(slug, r)
                with self.subTest(slug=slug, row=r):
                    for tail in ([], [HINT], [MIXED], r0):
                        heard = [*r0, MIXED, *r0, *tail]
                        self.assertEqual(judge_so_far(slug, r, heard), "wrong", tail)
                        self.assertEqual(judge(slug, r, heard), "wrong", tail)

    def test_a_notification_never_makes_a_fitting_capture_wrong(self):
        # The mirror rule: wrong only when nothing later could make it fit.
        for slug in DATA["all"]:
            for r in spoken_rows(slug):
                r0 = right(slug, r)
                with self.subTest(slug=slug, row=r):
                    for heard in ([*r0, MIXED], [MIXED, *r0], [MIXED], [*r0, MIXED, MIXED]):
                        self.assertEqual(judge_so_far(slug, r, heard), "incomplete", heard)
                        self.assertEqual(judge(slug, r, heard), "incomplete-notification", heard)

    def test_the_clean_speech_must_fit_a_form_in_order_and_with_multiplicity(self):
        # fits(list, segments): the clean speech between notifications
        # (segments) placed in order in one form, the first segment at its
        # start, each segment contiguous, a notification covering any gap.
        cases = [
            (["a", "b", "c"], [["a"], ["c"]], True),
            (["a", "b", "c"], [["a"], ["b", "c"]], True),
            (["a", "b", "c"], [[], ["b"]], True),
            (["a", "b", "c"], [["a", "b", "c"]], True),
            (["a"], [["a"], ["a"]], False),
            (["a", "b"], [["b"]], False),
            (["a", "b", "c"], [["a"], ["c", "b"]], False),
            (["a", "b", "c"], [["a", "c"]], False),
            (["a", "b", "a"], [["a"], ["a"]], True),
            ([], [[], []], True),
            ([], [[], ["a"]], False),
        ]
        for form, segments, want in cases:
            out = node(f"console.log(w.fits({json.dumps(form)}, {json.dumps(segments)}));").strip()
            self.assertEqual(out, "true" if want else "false", (form, segments))

    def test_whole_utterances_only(self):
        for slug in DATA["all"]:
            for r in spoken_rows(slug):
                r0 = right(slug, r)
                with self.subTest(slug=slug, row=r):
                    self.assertEqual(judge(slug, r, r0), "right")
                    self.assertEqual(judge(slug, r, [r0[0] + ", dimmed", *r0[1:]]), "wrong")
                    self.assertEqual(judge(slug, r, [*r0, "Olives"]), "wrong")


@unittest.skipUnless(NODE, "needs node")
class EachFormOnlyWhereItWasRecorded(unittest.TestCase):
    """A form is right on the example and row it was recorded on, and on no
    other unless it was recorded there too."""

    def test_no_form_is_borrowed(self):
        e = DATA["e"]
        for slug in DATA["all"]:
            for r in DATA["rows"]:
                for other in DATA["all"]:
                    for r2 in DATA["rows"]:
                        for form in e[other][r2]:
                            if not form or form in e[slug][r]:
                                continue
                            with self.subTest(form=form, on=(slug, r)):
                                self.assertNotEqual(judge(slug, r, form), "right")


@unittest.skipUnless(NODE, "needs node")
class TheCaptureKeepsAReturnToTheBaseline(unittest.TestCase):
    """Only the leading phrase unchanged from before the action is left
    out; a later return to it is kept."""

    def capture(self, reads):
        code = (f"const reads = {json.dumps(reads)}; let i = 0; let clock = 0;\n"
                "const out = await w.capture({ readPhrase: async () => reads[Math.min(i, reads.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; }, action: async () => { i = 1; }, ms: 50 * (reads.length + 1), now: () => clock });\n"
                "console.log(JSON.stringify(out));\n")
        return json.loads(node(code))

    def test_the_leading_baseline_is_left_out(self):
        self.assertEqual(self.capture(["Order button", "Order button", "Olives checkbox"]), ["Olives checkbox"])

    def test_a_return_to_the_baseline_is_kept(self):
        self.assertEqual(self.capture(["Order button", "Olives checkbox", "Order button"]),
                         ["Olives checkbox", "Order button"])

    def test_an_empty_read_between_two_same_phrases_is_not_a_new_phrase(self):
        self.assertEqual(self.capture(["x", "Olives", "", "Olives"]), ["Olives"])


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    def reason(self, message):
        return node(f"console.log(w.abortReason(new Error({json.dumps(message)})));").strip()

    def test_errors_that_quote_speech_are_put_in_fixed_words(self):
        self.assertEqual(self.reason('VoiceOver did not go quiet: last phrase "Olives checkbox"'),
                         "VoiceOver did not go quiet (speech not recorded)")
        self.assertEqual(self.reason('AppleScript failed: "Olives checkbox"'), "AppleScript failed (its output not recorded)")
        self.assertEqual(self.reason('expect(received).toBe(expected) "Olives checkbox"'),
                         "stopped on an error not recorded here (it may quote speech; see the run log)")
        self.assertEqual(self.reason("locator.focus: Timeout 5000ms exceeded.\nCall log: Olives"),
                         "locator.focus: Timeout 5000ms exceeded")

    def test_the_aborted_record_holds_the_fixed_words_only(self):
        out = node("console.log(w.abortedRecord('chromium', 'good-checkbox-list', new Error('the speech was \"Olives\"')));").strip()
        self.assertNotIn("Olives", out)
        self.assertTrue(out.startswith("F14VO chromium good-checkbox-list [aborted] | "), out)


# A stand-in for Playwright's page: each awaited call (evaluate) is
# counted, and `fail_after` calls in, every further one throws, as a page
# that closed would.
FAKE_PAGE = """
const fakePage = (failAfter, answers) => {
  const page = { calls: 0 };
  page.evaluate = async (fn, arg) => {
    page.calls += 1;
    if (page.calls > failAfter) throw new Error('the page closed');
    const key = typeof arg === 'string' ? (arg.endsWith('status') ? 'status' : 'focus') : 'items';
    return answers[key];
  };
  return page;
};
"""


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    def test_each_reading_makes_one_call(self):
        code = (FAKE_PAGE +
                "const out = {};\n"
                "for (const name of w.OBSERVED) {\n"
                "  const page = fakePage(Infinity, { status: 's', items: 'i', focus: 'f' });\n"
                "  const value = await w.observeOf(page, 'good-checkbox-list')[name]();\n"
                "  out[name] = [page.calls, value];\n"
                "}\n"
                "console.log(JSON.stringify(out));\n")
        out = json.loads(node(code))
        for name, (calls, _) in out.items():
            self.assertEqual(calls, 1, f"{name} made {calls} calls")

    def test_a_wrong_reading_then_a_failing_read_then_a_passing_retry_fails(self):
        # The status says the choice was not made, then the next reading
        # throws: the wrong reading is printed, and a passing retry still
        # gives FAIL. The row is walked with the spec's own readings
        # (observeOf) on a stand-in page.
        code = (f"import {{ keepAttempts }} from {json.dumps(ATTEMPTS)};\n" + FAKE_PAGE +
                "const lines = []; const log0 = console.log; console.log = (l) => lines.push(String(l));\n"
                "let hook = null; let retry = 0;\n"
                "const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);\n"
                "const log = begin('chromium', 'good-checkbox-list');\n"
                "const page = fakePage(1, { status: 'Chosen: Cheese' });\n"
                "const said = ['before', ...w.EXPECTED['good-checkbox-list'].again[0]]; let n = 0;\n"
                "let clock = 0; let error = '';\n"
                "try {\n"
                "  await w.walkRow({ browser: 'chromium', slug: 'good-checkbox-list', row: 'again', log, ms: 3000,\n"
                "    now: () => clock, action: async () => {},\n"
                "    readPhrase: async () => said[Math.min(n, said.length - 1)],\n"
                "    wait: async () => { n += 1; clock += 50; },\n"
                "    observe: w.observeOf(page, 'good-checkbox-list') });\n"
                "  log.done();\n"
                "} catch (e) { error = e.message; }\n"
                "await hook({}, { status: 'failed', error: { message: error } });\n"
                "retry = 1;\n"
                "for (const s of w.ALL) {\n"
                "  const l = begin('chromium', s);\n"
                "  for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);\n"
                "  l.done(); await hook({}, { status: 'passed' });\n"
                "}\n"
                "console.log = log0; console.log(JSON.stringify({ error, lines }));\n")
        out = json.loads(node(code).strip().splitlines()[-1])
        self.assertEqual(out["error"], "the page closed")
        joined = "\n".join(out["lines"])
        self.assertIn("good-checkbox-list-again [verdict wrong] [attempt 1]", joined)
        text, status = generate("F14", out["lines"], returncode=0, failed=["good-checkbox-list"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)


# The real walk (walkAll in f14_vo_walks.js) of one example with stand-ins
# for every awaited call: prepare (a row's setup), the action, VoiceOver's
# reads, the polling waits, and each reading. Run once to find the call
# whose answer makes a row wrong (`seen`) and the first call before which a
# wrong record is held or printed; then once with each call failing in
# turn, each followed by the attempt's afterEach and a passing retry.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug ?? 'good-checkbox-list';
const rows = w.rowsOf(slug);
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
  let clock = 0; let row = null; let reads = 0; let matches = 0;
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return typeof value === 'function' ? value() : value;
  };
  const phrases = (r) => sc.phrases?.[r] ?? w.EXPECTED[slug][r][0];
  const values = (r) => ({ ...w.STATE[slug][r], ...(sc.seen?.[r] ?? {}) });
  const isBad = (r, kind, what) => sc.observe.row === r && sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  const api = {
    prepare: (r) => count('prepare', () => { row = r; reads = 0; return count('action', null); })(),
    readPhrase: () => count('read', () => {
      const said = ['before', ...phrases(row)];
      const p = said[Math.min(reads, said.length - 1)];
      if (seen === null && isBad(row, 'phrase', p) && ++matches === (sc.observe.nth ?? 1)) seen = calls.length - 1;
      return p;
    })(),
    wait: () => count('wait', () => { reads += 1; clock += 50; })(),
    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, () => count(`observe:${k}`, () => {
      if (seen === null && isBad(row, 'reading', k)) seen = calls.length - 1;
      return values(row)[k];
    })()])),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      await w.walkAll({ browser: 'chromium', slug, log, now: () => clock, ...api,
        readPhrase: async () => { const p = await api.readPhrase(); if (reads === 0) reads = 1; return p; } });
      log.done();
    } catch (e) { error = e.message; }
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    await hook({}, { status: 'failed', error: { message: error } });
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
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
  // A silent row where speech is required is wrong once its capture ends: its last wait.
  let r = -1; let last = null;
  full.calls.forEach((c, i) => { if (c === 'prepare') r += 1; if (rows[r] === sc.observe.row && c === 'wait') last = i; });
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
const fullWrong = full.lines.filter((l) => l.includes('[attempt 1]')).some((l) => l.includes('[verdict wrong]'));
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, nextCall: full.calls[seen + 1] ?? null,
  missing, early, fullWrong, lines: failRight ?? full.lines }));
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout.strip().splitlines()[-1])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk (walkAll) is run with each awaited call failing in
    turn. For each wrong observation, a wrong phrase, a silent row where
    speech is required, or a wrong reading of the page, a failure at any
    later call still prints it wrong, a failure at or before it prints
    nothing wrong, and a failure right after it followed by a passing retry
    gives Result FAIL."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        slug = scenario.get("slug", SLUG)
        text, status = generate("F14", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_wrong_phrase_on_each_row_of_each_example(self):
        for slug in DATA["all"]:
            for r in DATA["rows"]:
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: [WRONG]},
                                "observe": {"row": r, "kind": "phrase", "what": WRONG}}, "wait")

    def test_expected_then_a_notification_then_expected_on_each_row_of_each_example(self):
        # Codex, F14 round 1: wrong when the second clean utterance is read,
        # the notification between them notwithstanding.
        for slug in DATA["all"]:
            for r in spoken_rows(slug):
                r0 = right(slug, r)
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: [*r0, MIXED, *r0]},
                                "observe": {"row": r, "kind": "phrase", "what": r0[-1], "nth": 2}}, "wait")

    def test_a_silent_row_where_speech_is_required(self):
        for slug in DATA["all"]:
            r = spoken_rows(slug)[0]
            with self.subTest(slug=slug, row=r):
                self.check({"slug": slug, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}},
                           "observe:status")

    def test_each_wrong_reading_of_each_row(self):
        wrong_values = {"status": "Chosen: Peppers", "items": "(wrong)", "focus": "nowhere"}
        obs = DATA["obs"]
        rows = DATA["rows"]
        for slug in DATA["all"]:
            for ri, r in enumerate(rows):
                for i, name in enumerate(obs):
                    with self.subTest(slug=slug, row=r, reading=name):
                        if i + 1 < len(obs):
                            nxt = f"observe:{obs[i + 1]}"
                        else:
                            nxt = "prepare" if ri + 1 < len(rows) else None
                        self.check({"slug": slug, "seen": {r: {name: wrong_values[name]}},
                                    "observe": {"row": r, "kind": "reading", "what": name}}, nxt)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in DATA["all"]:
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertFalse(got["fullWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                text, status = generate("F14", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))


if __name__ == "__main__":
    unittest.main()

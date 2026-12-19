"""F05's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and F05's judge scoped to the rows it was measured on.

The spec runs walkAll (web_tests/vo/f05_vo_walks.js), given every call it
awaits. These tests run that same walkAll and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by counted functions that read
made-up phrases and values, and fail each awaited call in turn
(EveryAwaitOfTheWalkFails, as F13's tool/test_voiceover_web_f13.py). A
first attempt, then a retry in which every row of every example is right,
are fed to the tool: wrong speech or a wrong reading, then any failure,
must fail the run; a right walk stopped anywhere is incomplete and rescued
by the retry. No process is started for the tool: the helpers of
tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f05_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
FIELD_HELP = ("You are currently on a text field, inside of web content. To enter text in this field, type. "
              "To exit this web area, press Control-Option-Shift-Up Arrow.")
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
HEADING_HELP = "You are currently on a heading level 1."
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def call(walks, expr):
    """The JSON of `expr`, evaluated with the walks module as `w`."""
    return json.loads(node(f"import * as w from {json.dumps(walks)};\nconsole.log(JSON.stringify({expr}));\n")
                      .splitlines()[-1])


def expected():
    return call(WALKS, "w.EXPECTED")


def want(slug, row, browser="chromium"):
    """The first right list of phrases at `row` of `slug` in `browser`."""
    return expected()[slug][row][browser][0]


def judge(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


def judge_so_far(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


# The real walk (walkAll) of one example with counted stand-ins for every
# awaited call: prepare, the action, VoiceOver's reads, the polling waits,
# the phrase Guidepup logged for a move (`logged`, by row; '' if not
# given), and each reading of the page. VoiceOver's last phrase is `current`: an
# action queues the row's phrases (by default its first expected list), one
# of which arrives at each wait; after a row's last reading a late phrase
# may arrive (`late`). Run once to find the call whose answer makes the walk
# wrong (`seen`) and the first call before which a wrong record is held or
# printed; then once with each call failing in turn, each followed by the
# attempt's afterEach and a passing retry of every example.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const browser = sc.browser ?? 'chromium';
const rows = w.rowsOf(slug);
function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin(browser, slug);
  let wrongHeld = false;
  const realHold = log.hold; const realPrint = log.print;
  log.hold = (k, l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realHold(k, l); };
  log.print = (l, k) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realPrint(l, k); };
  const calls = []; let firstWrong = null; let seen = null;
  let clock = 0; let row = null; let current = 'before'; let queue = [];
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return typeof value === 'function' ? value() : value;
  };
  const phrases = (r) => sc.phrases?.[r] ?? w.listsOf(slug, r, browser)[0];
  const values = (r) => ({ ...w.STATE[slug][r], ...(sc.seen?.[r] ?? {}) });
  const isBad = (r, kind, what) => sc.observe.row === r && sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  const api = {
    prepare: (r) => count('prepare', () => { row = r; return count('action', () => { queue = [...phrases(r)]; }); })(),
    readPhrase: () => count('read', () => {
      if (seen === null && sc.observe.kind === 'phrase' && current === sc.observe.what && isBad(row, 'phrase')) seen = calls.length - 1;
      if (seen === null && sc.observe.kind === 'late' && current === sc.observe.what) seen = calls.length - 1;
      return current;
    })(),
    readLogged: () => count('logged', () => {
      if (seen === null && isBad(row, 'logged')) seen = calls.length - 1;
      return sc.logged?.[row] ?? '';
    })(),
    wait: () => count('wait', () => { clock += 50; if (queue.length) current = queue.shift(); })(),
    observe: Object.fromEntries(w.OBSERVED.map((k, i) => [k, () => count(`observe:${k}`, () => {
      if (seen === null && isBad(row, 'reading', k)) seen = calls.length - 1;
      if (i === w.OBSERVED.length - 1 && sc.late?.[row] !== undefined) current = sc.late[row];
      return values(row)[k];
    })()])),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      await w.walkAll({ browser, slug, log, now: () => clock, ...api });
      log.done();
    } catch (e) { error = e.message; }
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    await hook({}, { status: 'failed', error: { message: error } });
    retry = 1;
    for (const s of w.ALL) {
      const l = begin(browser, s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord(browser, s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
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
  // A silent row is wrong once its capture ends: its last wait.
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
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, nextCall: full.calls[seen + 1] ?? null,
  missing, early, lines: failRight ?? full.lines, full: full.lines }));
"""


def sweep(scenario, walks=WALKS):
    code = (SWEEP.replace("__WALKS__", json.dumps(walks))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    return json.loads(node(code).splitlines()[-1])


def tool(lines, slug):
    return generate("F05", lines, returncode=0, failed=[slug])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk (walkAll) is run with each awaited call failing in
    turn. For each wrong observation, a wrong phrase, a silent row, a wrong
    reading of the page, or late page speech, a failure at any later call
    still prints it wrong, a failure at or before it prints nothing wrong,
    and a failure right after it followed by a passing retry gives Result
    FAIL."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = tool(got["lines"], scenario["slug"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return got

    def test_a_wrong_phrase_on_each_row_of_each_example(self):
        for slug, rows in expected().items():
            for r in rows:
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: ["Back button, dimmed"]},
                                "observe": {"row": r, "kind": "phrase", "what": "Back button, dimmed"}}, "wait")

    def test_the_bad_examples_speech_on_the_good_one_is_wrong(self):
        # good-steps's order number read empty once it has had focus, as
        # bad-asks-again's is (on landing Chromium reads both empty, FL-610).
        self.check({"slug": "good-steps", "phrases": {"again": ["Order number edit text"]},
                    "observe": {"row": "again", "kind": "phrase", "what": "Order number edit text"}}, "wait")

    def test_a_silent_row(self):
        # A silent move asks for Guidepup's logged phrase, and with nothing
        # logged is wrong as soon as that answers; a silent activation is
        # wrong when its capture ends.
        moves = call(WALKS, "w.MOVES")
        for slug, rows in expected().items():
            for r in rows:
                with self.subTest(slug=slug, row=r):
                    kind = "logged" if r in moves else "silence"
                    self.check({"slug": slug, "phrases": {r: []}, "observe": {"row": r, "kind": kind}},
                               "observe:checked")

    def test_a_row_with_only_help(self):
        # Help first asks for Guidepup's logged phrase; with nothing logged
        # the row is wrong as soon as that answers.
        self.check({"slug": "bad-asks-again", "phrases": {"order": [FIELD_HELP]},
                    "observe": {"row": "order", "kind": "logged"}}, "observe:checked")

    def test_help_then_a_wrong_logged_phrase(self):
        for slug, r, help_, logged in (("good-steps", "again", FIELD_HELP, "Order number edit text"),
                                       ("bad-asks-again", "order", FIELD_HELP, "ORD-0042 Order number edit text"),
                                       ("good-same-as-shipping", "billing", FIELD_HELP, "Back button"),
                                       ("good-cupertino", "again", FIELD_HELP, FIELD_HELP),
                                       ("good-steps", "title", HEADING_HELP, "Requests sent: 0")):
            with self.subTest(slug=slug, row=r):
                self.check({"slug": slug, "phrases": {r: [help_]}, "logged": {r: logged},
                            "observe": {"row": r, "kind": "logged"}}, "observe:checked")

    def test_help_then_the_baseline_logged_is_not_speech(self):
        # Guidepup's log still holding the phrase from before the move.
        self.check({"slug": "good-steps", "phrases": {"order": [FIELD_HELP]}, "logged": {"order": "before"},
                    "observe": {"row": "order", "kind": "logged"}}, "observe:checked")

    def test_each_wrong_reading_of_each_row(self):
        wrong_values = {"checked": "mixed", "value": "ORD-9", "focus": "nowhere", "count": "Changes: 99"}
        following = {"checked": "observe:value", "value": "observe:focus", "focus": "observe:count"}
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                for name, value in wrong_values.items():
                    with self.subTest(slug=slug, row=r, reading=name):
                        nxt = following.get(name) or ("prepare" if i + 1 < len(names) else "read")
                        self.check({"slug": slug, "seen": {r: {name: value}},
                                    "observe": {"row": r, "kind": "reading", "what": name}}, nxt)

    def test_late_page_speech_after_a_row(self):
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                with self.subTest(slug=slug, row=r):
                    nxt = "action" if i + 1 < len(names) else None
                    self.check({"slug": slug, "late": {r: "Changes: 0"},
                                "observe": {"kind": "late", "what": "Changes: 0"}}, nxt)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in expected():
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                self.assertTrue(all("[verdict right]" in l for l in got["full"]
                                    if "[attempt 1]" in l and "[aborted]" not in l), got["full"])
                text, status = tool(got["lines"], slug)
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertEqual(status, 0)
                self.assertIn("| 1 | incomplete", retried(text))
                self.assertNotIn("| 1 | wrong", retried(text))

    def test_help_then_the_right_logged_phrase_is_right_and_rescued(self):
        for slug, rows in expected().items():
            moves = [r for r in rows if r in call(WALKS, "w.MOVES")]
            fields = call(WALKS, "w.FIELD_HINT_ROWS")[slug]
            # On a field its help; elsewhere help that names no field.
            phrases = {r: [FIELD_HELP if r in fields else HEADING_HELP] for r in moves}
            logged = {r: rows[r]["chromium"][0][0] for r in moves}
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "phrases": phrases, "logged": logged,
                             "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                self.assertEqual(len(printed), len(rows), printed)
                self.assertTrue(all("[verdict right]" in l for l in printed), printed)
                self.assertTrue(all("[logged] " in l for l in printed if any(f"-{m} [verdict" in l for m in moves)))
                text, status = tool(got["lines"], slug)
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertNotIn("| 1 | wrong", retried(text))

    def test_nothing_read_then_the_right_logged_phrase_is_right(self):
        got = sweep({"slug": "good-cupertino", "phrases": {"again": []},
                     "logged": {"again": want("good-cupertino", "again")[0]}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "good-cupertino-again [verdict" in l)
        self.assertIn("[verdict right]", line)
        self.assertIn("[logged] 12 Test Lane", line)

    def test_a_phrase_logged_for_the_move_before_is_wrong(self):
        self.check({"slug": "good-same-as-shipping", "phrases": {"again": []},
                    "logged": {"again": want("good-same-as-shipping", "back")[0]},
                    "observe": {"row": "again", "kind": "logged"}}, "observe:checked")

    def test_late_help_is_allowed_and_rescued(self):
        got = sweep({"slug": "good-steps", "late": {"order": FIELD_HELP}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        self.assertTrue(any("[late] " in l and "[verdict right]" in l for l in got["full"]), got["full"])


@unittest.skipUnless(NODE, "needs node")
class TheLoggedPhraseOnlyWhereHelpReplacedAReading(unittest.TestCase):
    """Guidepup's logged phrase is asked for only on a move whose first new
    phrase is VoiceOver's help, or where nothing new was read, and put
    first only when it is speech from the move."""

    def test_asked_only_on_a_move_that_starts_with_help_or_read_nothing(self):
        got = call(WALKS, "[w.wantsLogged('order', [" + json.dumps(FIELD_HELP) + "]),"
                   " w.wantsLogged('ticked', [" + json.dumps(FIELD_HELP) + "]),"
                   " w.wantsLogged('opened', [" + json.dumps(BUTTON_HELP) + "]),"
                   " w.wantsLogged('order', ['ORD-0042 Order number edit text', " + json.dumps(FIELD_HELP) + "]),"
                   " w.wantsLogged('order', [])]")
        self.assertEqual(got, [True, False, False, False, True])
        self.assertFalse(call(WALKS, "w.wantsLogged('ticked', [])"))

    def test_put_first_only_when_it_is_speech_from_the_move(self):
        help_ = json.dumps([FIELD_HELP])
        got = call(WALKS, f"[w.withLogged({help_}, 'A', 'B'), w.withLogged({help_}, '', 'B'),"
                   f" w.withLogged({help_}, 'B', 'B'), w.withLogged({help_}, {json.dumps(FIELD_HELP)}, 'B'),"
                   f" w.withLogged({help_}, null, 'B')]")
        self.assertEqual(got[0], {"heard": ["A", FIELD_HELP], "filled": True})
        for g in got[1:]:
            self.assertEqual(g, {"heard": [FIELD_HELP], "filled": False})

    def test_not_asked_when_the_reading_was_heard(self):
        got = sweep({"slug": "good-steps", "observe": {"row": None, "kind": "none"}})
        self.assertNotIn("[logged]", "\n".join(got["full"]))


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsJudged(unittest.TestCase):
    """With no failure at all, a right walk prints right on every row, and
    any wrong reading prints that row wrong, with the reading in it."""

    def test_right_walks_print_right(self):
        for slug, rows in expected().items():
            for browser in ("chromium", "webkit"):
                with self.subTest(slug=slug, browser=browser):
                    got = sweep({"slug": slug, "browser": browser, "observe": {"row": None, "kind": "none"}})
                    printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                    self.assertEqual(len(printed), len(rows), printed)
                    self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_the_value_reading_is_judged(self):
        # The carried value missing from the page after focus, and a value on
        # bad-asks-again's empty field, are both wrong: on `order`, where
        # Chromium's speech is the same for both, the reading tells them apart.
        for slug, value in (("good-steps", ""), ("bad-asks-again", "ORD-0042")):
            got = sweep({"slug": slug, "seen": {"order": {"value": value}},
                         "observe": {"row": "order", "kind": "reading", "what": "value"}})
            line = next(l for l in got["full"] if f"{slug}-order [verdict" in l)
            self.assertIn("[verdict wrong]", line)
            self.assertIn(f"value: {json.dumps(value)}, expected", line)

    def test_the_checked_reading_is_judged(self):
        got = sweep({"slug": "good-same-as-shipping", "seen": {"ticked": {"checked": "false"}},
                     "observe": {"row": "ticked", "kind": "reading", "what": "checked"}})
        line = next(l for l in got["full"] if "ticked [verdict" in l)
        self.assertIn("[verdict wrong]", line)

    def test_a_reading_with_no_expected_value_is_wrong(self):
        self.assertEqual(call(WALKS, "w.judgeState('good-steps', 'ticked', { checked: 'true' }).verdict"), "wrong")


@unittest.skipUnless(NODE, "needs node")
class TheCaptureKeepsEveryNewPhrase(unittest.TestCase):
    """capture leaves out only the leading unchanged baseline."""

    def capture(self, reads, before="before"):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"const reads = {json.dumps(reads)}; let i = 0; let clock = 0;\n"
                f"const got = await w.capture({{ before: {json.dumps(before)}, action: async () => {{}}, ms: 50 * reads.length,\n"
                "  now: () => clock, readPhrase: async () => reads[Math.min(i, reads.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; } });\n"
                "console.log(JSON.stringify(got));\n")
        return json.loads(node(code).splitlines()[-1])

    def test_a_return_to_the_baseline_is_kept(self):
        self.assertEqual(self.capture(["before", "A", "before"])["phrases"], ["A", "before"])

    def test_an_empty_read_is_skipped_and_the_last_phrase_kept(self):
        got = self.capture(["", "A", "", "A", "B"])
        self.assertEqual(got["phrases"], ["A", "B"])
        self.assertEqual(got["last"], "B")


@unittest.skipUnless(NODE, "needs node")
class EachAllowanceOnlyWhereItWasMeasured(unittest.TestCase):
    """VoiceOver's text field hint is taken out on the rows where the cursor
    lands on a field, and refused elsewhere; nothing stands in for speech."""

    def test_the_field_hint_is_taken_out_on_a_field_row(self):
        for slug, r in (("good-steps", "order"), ("bad-asks-again", "order"),
                        ("good-same-as-shipping", "billing"), ("good-cupertino", "billing")):
            for browser in ("chromium", "webkit"):
                self.assertEqual(judge(slug, r, [*want(slug, r, browser), FIELD_HELP], browser), "right", (slug, r))

    def test_the_field_hint_is_refused_elsewhere(self):
        for slug, r in (("good-steps", "title"), ("good-steps", "opened"), ("good-same-as-shipping", "ticked"),
                        ("good-cupertino", "ticked"), ("bad-asks-again", "title"), ("good-cupertino", "back"),
                        ("good-steps", "back")):
            self.assertEqual(judge(slug, r, [*want(slug, r), FIELD_HELP]), "wrong", (slug, r))

    def test_the_field_hint_alone_is_never_the_fields_speech(self):
        self.assertEqual(judge("bad-asks-again", "order", [FIELD_HELP]), "wrong")
        self.assertEqual(judge("good-same-as-shipping", "billing", [FIELD_HELP]), "wrong")

    def test_help_with_a_control_option_command_is_taken_out_anywhere(self):
        self.assertEqual(judge("good-steps", "opened", [*want("good-steps", "opened"), BUTTON_HELP]), "right")

    def test_whole_utterances_only(self):
        w = want("good-steps", "again")
        self.assertEqual(judge("good-steps", "again", [w[0] + ", dimmed"]), "wrong")
        self.assertEqual(judge("good-steps", "again", [*w, "ORD-0042"]), "wrong")
        self.assertEqual(judge("good-steps", "again", []), "wrong")
        # The bad example's empty field, and the good one's filled field,
        # are each other's wrong speech: on `again` in both browsers, and on
        # `order` in WebKit (Chromium reads both empty there, FL-610).
        for browser in ("chromium", "webkit"):
            self.assertEqual(judge("good-steps", "again", want("bad-asks-again", "again", browser), browser), "wrong")
            self.assertEqual(judge("bad-asks-again", "again", want("good-steps", "again", browser), browser), "wrong")
        self.assertEqual(judge("good-steps", "order", want("bad-asks-again", "order", "webkit"), "webkit"), "wrong")
        self.assertEqual(judge("bad-asks-again", "order", want("good-steps", "order", "webkit"), "webkit"), "wrong")

    def test_each_browsers_speech_only_in_that_browser(self):
        # Chromium's empty reading of a filled field is wrong in WebKit, and
        # WebKit's longer reading of the ticked box is wrong in Chromium.
        for slug, r in (("good-steps", "order"), ("good-same-as-shipping", "billing"), ("good-cupertino", "billing")):
            self.assertEqual(judge(slug, r, want(slug, r, "chromium"), "webkit"), "wrong", (slug, r))
        for slug in ("good-same-as-shipping", "good-cupertino"):
            self.assertEqual(judge(slug, "ticked", want(slug, "ticked", "webkit"), "chromium"), "wrong", slug)
        self.assertEqual(judge("good-steps", "order", want("good-steps", "order", "chromium"), "firefox"), "wrong")

    def test_a_notification_alone_is_left_out_and_mixed_is_incomplete(self):
        w = want("good-steps", "title")
        self.assertEqual(judge("good-steps", "title", [*w, NOTE]), "right")
        self.assertEqual(judge("good-steps", "title", [*w, MIXED]), "incomplete-notification")
        self.assertEqual(judge("good-steps", "title", [NOTE]), "wrong")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        w = want("good-steps", "order")
        for tail in ([], [FIELD_HELP], [MIXED], w):
            self.assertEqual(judge_so_far("good-steps", "order", ["Back button", *tail]), "wrong", tail)
            self.assertEqual(judge("good-steps", "order", ["Back button", *tail]), "wrong", tail)

    def test_the_start_of_a_right_row_is_incomplete_so_far(self):
        self.assertEqual(judge_so_far("good-steps", "order", []), "incomplete")

    def test_late_page_speech_makes_a_right_row_wrong_and_help_does_not(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const lines = []; const log = { print: (l) => lines.push(l), hold() {} };\n"
                "const row = (late) => w.finishRow(log, { browser: 'chromium', slug: 'good-steps', row: 'order',\n"
                "  heard: w.listsOf('good-steps', 'order', 'chromium')[0], judged: { verdict: 'right', reason: 'r' },\n"
                "  seen: w.STATE['good-steps'].order, last: 'x' }, late).verdict;\n"
                f"console.log(JSON.stringify([row('x'), row({json.dumps(FIELD_HELP)}), row('Changes: 0'), row({json.dumps(MIXED)}), lines]));\n")
        got = json.loads(node(code).splitlines()[-1])
        self.assertEqual(got[:4], ["right", "right", "wrong", "wrong"])
        self.assertIn("[late] Changes: 0", got[4][2])


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsCarryNoSpeech(unittest.TestCase):
    def reason(self, message):
        return call(WALKS, f"w.abortedRecord('chromium', 'good-steps', new Error({json.dumps(message)}))")

    def test_fixed_words_for_known_errors(self):
        self.assertEqual(self.reason('VoiceOver capture is not live: last phrase stayed "ORD-0042"'),
                         "F05VO chromium good-steps [aborted] | VoiceOver capture is not live (speech not recorded)")
        self.assertEqual(self.reason("locator.click: Timeout 30000ms exceeded.\nCall log: Order number"),
                         "F05VO chromium good-steps [aborted] | locator.click: Timeout 30000ms exceeded")
        self.assertEqual(self.reason("Test timeout of 180000ms exceeded."),
                         "F05VO chromium good-steps [aborted] | Test timeout of 180000ms exceeded")

    def test_anything_else_is_not_quoted(self):
        got = self.reason("expect(received).toBe(expected) Order number edit text")
        self.assertNotIn("Order number", got)
        self.assertIn("not recorded here", got)


# A stand-in for Playwright's page: each `evaluate` is counted, and after
# `fail_after` calls every further one throws, as a page that closed would.
FAKE_PAGE = """
const fakePage = (failAfter) => {
  const page = { calls: 0 };
  page.evaluate = async (fn, arg) => { page.calls += 1; if (page.calls > failAfter) throw new Error('the page closed'); return String(arg); };
  page.locator = () => { throw new Error('a second kind of call'); };
  page.getByRole = () => { throw new Error('a second kind of call'); };
  return page;
};
"""


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    def test_each_reading_makes_one_call(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n" + FAKE_PAGE +
                "const out = {};\n"
                "for (const slug of w.ALL) for (const name of w.OBSERVED) {\n"
                "  const page = fakePage(Infinity);\n"
                "  const value = await w.observeOf(page, slug)[name]();\n"
                "  out[`${slug} ${name}`] = [page.calls, value];\n"
                "}\n"
                "console.log(JSON.stringify(out));\n")
        out = json.loads(node(code).splitlines()[-1])
        for name, (calls, _) in out.items():
            self.assertEqual(calls, 1, f"{name} made {calls} calls")
        # Each reads its own part of its own example.
        self.assertEqual(out["good-steps value"][1], "f05-good-steps-confirm-order")
        self.assertEqual(out["good-cupertino value"][1], "f05-good-cupertino-bill-street")
        self.assertEqual(out["good-same-as-shipping checked"][1], "f05-good-same-as-shipping-same")


def mutated(old, new):
    """A copy of the walks file in a temporary folder beside it, with `old`
    replaced by `new` (which must be found)."""
    with open(WALKS) as f:
        text = f.read()
    if old not in text:
        raise AssertionError(f"not in the walks file: {old!r}")
    folder = tempfile.mkdtemp(dir=VO, prefix=".mutant-")
    path = os.path.join(folder, "f05_vo_walks.js")
    with open(path, "w") as f:
        f.write(text.replace(old, new))
    return folder, path


@unittest.skipUnless(NODE, "needs node")
class TheTestsCatchABrokenWalk(unittest.TestCase):
    """Mutation checks on copies of the walks file: each break is one these
    tests catch."""

    def run_mutant(self, old, new, scenario):
        folder, path = mutated(old, new)
        try:
            return sweep(scenario, walks=path)
        finally:
            shutil.rmtree(folder)

    def test_holding_nothing_on_a_new_phrase_loses_it(self):
        got = self.run_mutant(
            "onPhrase: (sofar) => log.hold(row,", "onPhrase: (sofar) => (() => {})(row,",
            {"slug": "good-steps", "phrases": {"order": ["Back button, dimmed"]},
             "observe": {"row": "order", "kind": "phrase", "what": "Back button, dimmed"}})
        self.assertNotEqual(got["missing"], [])

    def test_not_holding_after_a_reading_loses_it(self):
        got = self.run_mutant(
            "    seen[name] = await observe[name]();\n    hold(false);", "    seen[name] = await observe[name]();",
            {"slug": "good-steps", "seen": {"order": {"value": ""}},
             "observe": {"row": "order", "kind": "reading", "what": "value"}})
        self.assertNotEqual(got["missing"], [])

    def test_ignoring_late_speech_lets_it_pass(self):
        got = self.run_mutant(
            "const late = read && read !== last ? [read] : [];", "const late = [];",
            {"slug": "good-steps", "late": {"title": "Changes: 0"}, "observe": {"kind": "late", "what": "Changes: 0"}})
        self.assertIsNone(got["firstWrong"])

    def test_never_asking_the_log_leaves_help_alone_wrong(self):
        got = self.run_mutant(
            "const { heard, filled } = wantsLogged(row, captured)", "const { heard, filled } = false",
            {"slug": "good-steps", "phrases": {"order": [FIELD_HELP]},
             "logged": {"order": "ORD-0042 Order number edit text"}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNotNone(got["firstWrong"])

    def test_taking_the_baseline_from_the_log_lets_it_pass(self):
        got = self.run_mutant(
            " || phrase === before)", ")",
            {"slug": "good-steps", "phrases": {"order": [FIELD_HELP]}, "logged": {"order": "before"},
             "observe": {"row": "order", "kind": "logged"}})
        # 'before' is in no expected list, so the mutant still judges it
        # wrong; the baseline check is what keeps it out of the heard speech.
        line = next(l for l in got["full"] if "good-steps-order [verdict" in l)
        self.assertIn("[logged] before", line)

    def test_dropping_every_return_to_the_baseline_loses_speech(self):
        folder, path = mutated("if (phrase && phrase !== last && phrase !== out[out.length - 1])",
                               "if (phrase && phrase !== before && phrase !== last && phrase !== out[out.length - 1])")
        try:
            code = (f"import * as w from {json.dumps(path)};\n"
                    "const reads = ['before', 'A', 'before']; let i = 0; let clock = 0;\n"
                    "const got = await w.capture({ before: 'before', action: async () => {}, ms: 150, now: () => clock,\n"
                    "  readPhrase: async () => reads[Math.min(i, 2)], wait: async () => { i += 1; clock += 50; } });\n"
                    "console.log(JSON.stringify(got.phrases));\n")
            self.assertEqual(json.loads(node(code).splitlines()[-1]), ["A"])
        finally:
            shutil.rmtree(folder)


if __name__ == "__main__":
    unittest.main()

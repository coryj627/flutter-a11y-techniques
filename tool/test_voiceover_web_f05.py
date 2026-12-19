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


def judge(slug, row, phrases, walks=WALKS):
    return call(walks, f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)})")["verdict"]


def judge_so_far(slug, row, phrases, walks=WALKS):
    return call(walks, f"w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)})")["verdict"]


# The real walk (walkAll) of one example with counted stand-ins for every
# awaited call: prepare, the action, VoiceOver's reads, the polling waits,
# and each reading of the page. VoiceOver's last phrase is `current`: an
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
  let clock = 0; let row = null; let current = 'before'; let queue = [];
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
    prepare: (r) => count('prepare', () => { row = r; return count('action', () => { queue = [...phrases(r)]; }); })(),
    readPhrase: () => count('read', () => {
      if (seen === null && sc.observe.kind === 'phrase' && current === sc.observe.what && isBad(row, 'phrase')) seen = calls.length - 1;
      if (seen === null && sc.observe.kind === 'late' && current === sc.observe.what) seen = calls.length - 1;
      return current;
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
      await w.walkAll({ browser: 'chromium', slug, log, now: () => clock, ...api });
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
        # good-steps's order number read empty, as bad-asks-again's is.
        self.check({"slug": "good-steps", "phrases": {"order": ["Order number edit text"]},
                    "observe": {"row": "order", "kind": "phrase", "what": "Order number edit text"}}, "wait")

    def test_a_silent_row(self):
        for slug, rows in expected().items():
            for r in rows:
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}},
                               "observe:checked")

    def test_a_row_with_only_help(self):
        self.check({"slug": "bad-asks-again", "phrases": {"order": [FIELD_HELP]},
                    "observe": {"row": "order", "kind": "silence"}}, "observe:checked")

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

    def test_late_help_is_allowed_and_rescued(self):
        got = sweep({"slug": "good-steps", "late": {"order": FIELD_HELP}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        self.assertTrue(any("[late] " in l and "[verdict right]" in l for l in got["full"]), got["full"])


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsJudged(unittest.TestCase):
    """With no failure at all, a right walk prints right on every row, and
    any wrong reading prints that row wrong, with the reading in it."""

    def test_right_walks_print_right(self):
        for slug, rows in expected().items():
            got = sweep({"slug": slug, "observe": {"row": None, "kind": "none"}})
            printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
            self.assertEqual(len(printed), len(rows), printed)
            self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_the_value_reading_is_judged(self):
        # The carried value missing from the page after focus, and a value on
        # bad-asks-again's empty field, are both wrong.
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
            want = expected()[slug][r][0]
            self.assertEqual(judge(slug, r, [*want, FIELD_HELP]), "right", (slug, r))

    def test_the_field_hint_is_refused_elsewhere(self):
        for slug, r in (("good-steps", "title"), ("good-steps", "opened"), ("good-same-as-shipping", "ticked"),
                        ("good-cupertino", "ticked"), ("bad-asks-again", "title")):
            want = expected()[slug][r][0]
            self.assertEqual(judge(slug, r, [*want, FIELD_HELP]), "wrong", (slug, r))

    def test_the_field_hint_alone_is_never_the_fields_speech(self):
        self.assertEqual(judge("bad-asks-again", "order", [FIELD_HELP]), "wrong")
        self.assertEqual(judge("good-same-as-shipping", "billing", [FIELD_HELP]), "wrong")

    def test_help_with_a_control_option_command_is_taken_out_anywhere(self):
        want = expected()["good-steps"]["opened"][0]
        self.assertEqual(judge("good-steps", "opened", [*want, BUTTON_HELP]), "right")

    def test_whole_utterances_only(self):
        want = expected()["good-steps"]["order"][0]
        self.assertEqual(judge("good-steps", "order", [want[0] + ", dimmed"]), "wrong")
        self.assertEqual(judge("good-steps", "order", [*want, "ORD-0042"]), "wrong")
        self.assertEqual(judge("good-steps", "order", []), "wrong")
        # The bad example's empty field, and the good one's filled field,
        # are each other's wrong speech.
        self.assertEqual(judge("good-steps", "order", expected()["bad-asks-again"]["order"][0]), "wrong")
        self.assertEqual(judge("bad-asks-again", "order", expected()["good-steps"]["order"][0]), "wrong")

    def test_a_notification_alone_is_left_out_and_mixed_is_incomplete(self):
        want = expected()["good-steps"]["title"][0]
        self.assertEqual(judge("good-steps", "title", [*want, NOTE]), "right")
        self.assertEqual(judge("good-steps", "title", [*want, MIXED]), "incomplete-notification")
        self.assertEqual(judge("good-steps", "title", [NOTE]), "wrong")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        want = expected()["good-steps"]["order"][0]
        for tail in ([], [FIELD_HELP], [MIXED], want):
            self.assertEqual(judge_so_far("good-steps", "order", ["Back button", *tail]), "wrong", tail)
            self.assertEqual(judge("good-steps", "order", ["Back button", *tail]), "wrong", tail)

    def test_the_start_of_a_right_row_is_incomplete_so_far(self):
        self.assertEqual(judge_so_far("good-steps", "order", []), "incomplete")

    def test_late_page_speech_makes_a_right_row_wrong_and_help_does_not(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const lines = []; const log = { print: (l) => lines.push(l), hold() {} };\n"
                "const row = (late) => w.finishRow(log, { browser: 'chromium', slug: 'good-steps', row: 'order',\n"
                "  heard: w.EXPECTED['good-steps'].order[0], judged: { verdict: 'right', reason: 'r' },\n"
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

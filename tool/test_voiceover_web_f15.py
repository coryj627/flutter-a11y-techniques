"""F15's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and F15's judge scoped to the rows it was measured on.

The spec runs the whole walk through walkAll (web_tests/vo/f15_vo_walks.js),
every awaited call passed in. These tests run that code, and keepAttempts
(web_tests/vo/vo_attempts.js), with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by functions that read made-up
phrases and can be made to throw at each call. A first attempt on
good-autocomplete, then a retry in which every row of every example is
right, are fed to the tool. Wrong speech or a wrong reading, then any
failure, must fail the run; right speech then a failure is incomplete and
rescued by the retry (as F13's tool/test_voiceover_web_f13.py). No process
is started for the tool: the helpers of
tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f15_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
HINT = "You are currently on a text field, inside of web content."
MIXED = "Claude, Review complete, Cancel button"
# A late phrase that holds only hints once they are stripped, one of them
# a notification's: still a notification read together with page speech.
HINT_NOTE = HINT + " To open the notifications menu, press Control-Option-N."
SLUG = "good-autocomplete"


def node(code):
    """Runs `code`, an ES module with `w` bound to the walks, and returns
    its last line of output, parsed as JSON."""
    out = subprocess.run([NODE, "--input-type=module", "-e",
                          f"import * as w from {json.dumps(WALKS)};\n" + code],
                         capture_output=True, text=True, check=True)
    return json.loads(out.stdout.strip().splitlines()[-1])


def expected(slug=SLUG):
    """slug's rows and, for each, its first right list, whether silence is
    also right (a row heard silent in one recording and speaking in
    another), and its STATE."""
    return node(f"const s = {json.dumps(slug)};\n"
                "console.log(JSON.stringify(Object.fromEntries(w.rowsOf(s).map((r) => "
                "[r, { said: w.EXPECTED[s][r][0], silentOk: w.EXPECTED[s][r].some((l) => l.length === 0), "
                "state: w.STATE[s][r] }]))));\n")


def judge(slug, row, phrases):
    return node(f"console.log(JSON.stringify(w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)})));\n")["verdict"]


def judge_so_far(slug, row, phrases):
    return node(f"console.log(JSON.stringify(w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)})));\n")["verdict"]


# The real walk (walkAll) of one example, with stand-ins for every awaited
# call: start, each row's action, VoiceOver's reads, the polling waits, and
# each reading of the page. VoiceOver says, for each row, the phrases of
# `phrases[row]` (by default the row's first right list), one a read, after
# the action; and `late[row]`, if given, once the capture has ended (as the
# first read before the next action, or after the last row). Run once to
# find the call whose answer makes a row wrong (`seen`) and the first call
# before which a wrong record is held or printed; then once with each call
# failing in turn, each followed by the attempt's afterEach and a passing
# retry. With `failAt` alone, one run.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug ?? 'good-autocomplete';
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
  let clock = 0;
  // What VoiceOver has said last, and the queue of what it says next.
  let current = 'Search button'; let queue = []; let rowIndex = -1;
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return typeof value === 'function' ? value() : value;
  };
  const phrases = (r) => sc.phrases?.[r] ?? w.EXPECTED[slug][r][0];
  const values = (r) => ({ ...w.STATE[slug][r], ...(sc.seen?.[r] ?? {}) });
  const isBad = (r, kind, what) => sc.observe.row === r && sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  let capturing = false;
  const api = {
    start: count('start', null),
    act: (r) => count('action', () => {
      rowIndex = rows.indexOf(r); queue = [...phrases(r)]; capturing = true;
    }),
    readPhrase: () => count('read', () => {
      const r = rows[rowIndex];
      if (!capturing && rowIndex >= 0 && sc.late?.[r] !== undefined && !api.lateSaid?.[r]) {
        api.lateSaid = { ...(api.lateSaid ?? {}), [r]: true };
        current = sc.late[r];
        if (seen === null && isBad(r, 'late', current)) seen = calls.length - 1;
      } else if (capturing && queue.length) {
        current = queue.shift();
        if (seen === null && isBad(r, 'phrase', current)) seen = calls.length - 1;
      }
      return current;
    })(),
    wait: () => count('wait', () => { clock += 50; })(),
    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, () => count(`observe:${k}`, () => {
      capturing = false;
      const r = rows[rowIndex];
      if (seen === null && isBad(r, 'reading', k)) seen = calls.length - 1;
      return values(r)[k];
    })()])),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      const verdicts = await w.walkAll({ browser: 'chromium', slug, log, now: () => clock, ...api });
      // As the spec: an error with no speech in it.
      if (verdicts.some(([, v]) => v.verdict !== 'right')) throw new Error('a row was not right');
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
    return { lines, calls, firstWrong, seen, error };
  })();
}
if (sc.failAt !== undefined) {
  const got = await run(sc.failAt);
  console.log(JSON.stringify(got));
} else {
  const full = await run(-1);
  let seen = full.seen;
  if (sc.observe.kind === 'silence') {
    // A row that must speak and is silent is wrong once its capture ends:
    // its last wait.
    let r = -1; let last = null;
    full.calls.forEach((c, i) => { if (c === 'action') r += 1; if (rows[r] === sc.observe.row && c === 'wait') last = i; });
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
    missing, early, lines: failRight ?? full.lines, fullLines: full.lines, error: full.error }));
}
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout.strip().splitlines()[-1])


def first_attempt(lines):
    return [l for l in lines if "[attempt 1]" in l]


def tool(lines, slug=SLUG):
    return generate("F15", lines, returncode=0, failed=[slug])


@unittest.skipUnless(NODE, "needs node")
class ARightWalk(unittest.TestCase):
    """The real walk, every phrase and reading as STATE and EXPECTED give
    them: every row right, nothing wrong held, and a failure at any call
    rescued by the retry."""

    def test_every_example_walks_right(self):
        for slug in node("console.log(JSON.stringify(w.ALL));\n"):
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "observe": {"row": None, "kind": "none"}, "failAt": -1})
                self.assertEqual(got["error"], "the test failed", got["lines"])
                printed = [l for l in first_attempt(got["lines"]) if "[aborted]" not in l]
                self.assertTrue(printed)
                self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        got = sweep({"observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        self.assertEqual(got["early"], [])
        self.assertGreater(got["n"], 300)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk (walkAll) is run with each awaited call failing in
    turn. For each wrong observation, a wrong phrase, a silent row that
    must speak, speech after a capture, or a wrong reading of the page, a
    failure at any later call still prints it wrong, a failure at or
    before it prints nothing wrong, and a failure right after it followed
    by a passing retry gives Result FAIL."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return got

    def test_a_wrong_phrase_on_each_row(self):
        for row in expected():
            with self.subTest(row=row):
                self.check({"phrases": {row: ["Back button"]},
                            "observe": {"row": row, "kind": "phrase", "what": "Back button"}}, "wait")

    def test_a_silent_row_that_must_speak(self):
        for row, e in expected().items():
            if not e["said"] or e["silentOk"]:
                continue
            with self.subTest(row=row):
                self.check({"phrases": {row: []}, "observe": {"row": row, "kind": "silence"}}, "observe:status")

    def test_speech_after_each_capture_is_judged_with_its_row(self):
        rows = list(expected())
        for i, row in enumerate(rows):
            nxt = "action" if i + 1 < len(rows) else None
            with self.subTest(row=row):
                self.check({"late": {row: "Back button"},
                            "observe": {"row": row, "kind": "late", "what": "Back button"}}, nxt)

    def test_each_wrong_reading_of_each_row(self):
        wrong_values = {"status": "Going to: Paris", "shown": "Paris", "value": "Paris",
                        "expanded": "true", "focus": "nowhere"}
        following = {"status": "observe:shown", "shown": "observe:value", "value": "observe:expanded",
                     "expanded": "observe:focus", "focus": "read"}
        for row in expected():
            for name, value in wrong_values.items():
                with self.subTest(row=row, reading=name):
                    self.check({"seen": {row: {name: value}}, "observe": {"row": row, "kind": "reading", "what": name}},
                               following[name])


@unittest.skipUnless(NODE, "needs node")
class TheCaptureFilter(unittest.TestCase):
    """Only the leading phrase that VoiceOver had already said is left out
    of a capture: a later return to it is kept and judged."""

    def capture(self, before, said):
        return node(
            f"const said = {json.dumps(said)}; let i = 0; let clock = 0;\n"
            f"const got = await w.capture({{ before: {json.dumps(before)}, action: async () => {{}},\n"
            "  readPhrase: async () => said[Math.min(i, said.length - 1)], wait: async () => { i += 1; clock += 50; },\n"
            "  ms: 50 * (said.length + 2), now: () => clock });\n"
            "console.log(JSON.stringify(got));\n")

    def test_the_leading_unchanged_phrase_is_left_out(self):
        self.assertEqual(self.capture("Search button", ["Search button", "Destination edit text"])["heard"],
                         ["Destination edit text"])

    def test_a_later_return_to_it_is_kept(self):
        self.assertEqual(self.capture("Search button", ["Search button", "Destination", "Search button"])["heard"],
                         ["Destination", "Search button"])

    def test_an_empty_read_does_not_reset_it(self):
        self.assertEqual(self.capture("l", ["", "l", "", "Search results found"])["heard"], ["Search results found"])


@unittest.skipUnless(NODE, "needs node")
class LateSpeech(unittest.TestCase):
    """Speech after a row's capture is judged with that row."""

    def test_a_stray_phrase_after_a_right_row_prints_it_wrong(self):
        got = sweep({"late": {"field": "Back button"}, "observe": {"row": "field", "kind": "late", "what": "Back button"},
                     "failAt": -1})
        field = [l for l in first_attempt(got["lines"]) if f"{SLUG}-field " in l]
        self.assertEqual(len(field), 2, field)
        self.assertIn("[verdict right]", field[0])
        self.assertIn("[verdict wrong]", field[1])
        self.assertIn("heard after the capture ended", field[1])
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))

    def test_a_hint_after_a_row_changes_nothing(self):
        got = sweep({"late": {"field": HINT}, "observe": {"row": None, "kind": "none"}, "failAt": -1})
        printed = [l for l in first_attempt(got["lines"]) if "[aborted]" not in l]
        self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_the_rows_last_phrase_read_again_changes_nothing(self):
        e = expected()
        last = [p for p in e["field"]["said"]][-1] if e["field"]["said"] else "Search button"
        got = sweep({"late": {"field": last}, "observe": {"row": None, "kind": "none"}, "failAt": -1})
        printed = [l for l in first_attempt(got["lines"]) if "[aborted]" not in l]
        self.assertTrue(all("[verdict right]" in l for l in printed), printed)


@unittest.skipUnless(NODE, "needs node")
class LateMixedNotification(unittest.TestCase):
    """A notification read together with page speech after a row's capture
    spoils that row: it is printed incomplete-notification before the
    walk's next await, the walk does not end right, and an existing wrong
    is never weakened (Codex, F15 round 1). The same for a phrase that is
    nothing but hints once they are stripped, one of them a notification's
    (Codex, F15 round 2)."""

    FRAGMENTS = (MIXED, HINT_NOTE)

    def records(self, lines, row):
        return [l for l in first_attempt(lines) if f"{SLUG}-{row} " in l]

    def check_spoiled(self, row, fragment):
        got = sweep({"late": {row: fragment}, "observe": {"row": None, "kind": "none"}, "failAt": -1})
        printed = self.records(got["lines"], row)
        self.assertEqual(len(printed), 2, printed)
        self.assertIn("[verdict right]", printed[0])
        self.assertIn("[verdict incomplete-notification]", printed[1])
        self.assertIn("heard after the capture ended", printed[1])
        self.assertEqual(got["error"], "a row was not right")
        self.assertFalse(any("[verdict wrong]" in l for l in first_attempt(got["lines"])))
        text, _ = tool(got["lines"])
        self.assertIn("incomplete-notification", text)

    def test_between_rows(self):
        for fragment in self.FRAGMENTS:
            with self.subTest(fragment=fragment):
                self.check_spoiled("typed", fragment)

    def test_after_the_final_row(self):
        for fragment in self.FRAGMENTS:
            with self.subTest(fragment=fragment):
                self.check_spoiled("chosen", fragment)

    def test_printed_before_the_next_await(self):
        rows = list(expected())
        for row in ("typed", "chosen"):
            for fragment in self.FRAGMENTS:
                full = sweep({"late": {row: fragment}, "observe": {"row": None, "kind": "none"}, "failAt": -1})
                calls = full["calls"]
                actions = [i for i, c in enumerate(calls) if c == "action"]
                # The read before the next row's action, or the walk's last read.
                late = actions[rows.index(row) + 1] - 1 if row != rows[-1] else len(calls) - 1
                self.assertEqual(calls[late], "read")
                # After the final row's late read there is no further await.
                cases = [(late, False)] + ([(late + 1, True)] if late + 1 < len(calls) else [])
                for fail, printed in cases:
                    with self.subTest(row=row, fragment=fragment, fail_at=fail):
                        got = sweep({"late": {row: fragment}, "observe": {"row": None, "kind": "none"},
                                     "failAt": fail})
                        spoiled = [l for l in self.records(got["lines"], row)
                                   if "[verdict incomplete-notification]" in l]
                        self.assertEqual(bool(spoiled), printed, got["lines"])

    def test_a_wrong_row_stays_wrong(self):
        for row in ("narrowed", "chosen"):
            for fragment in self.FRAGMENTS:
                with self.subTest(row=row, fragment=fragment):
                    got = sweep({"phrases": {row: ["Back button"]}, "late": {row: fragment},
                                 "observe": {"row": None, "kind": "none"}, "failAt": -1})
                    printed = self.records(got["lines"], row)
                    self.assertTrue(printed and all("[verdict wrong]" in l for l in printed), printed)
                    text, status = tool(got["lines"])
                    self.assertTrue(result(text).startswith("Result: FAIL"), result(text))

    def test_late_wrong_speech_after_a_spoiled_row_is_wrong(self):
        node_out = node(
            "const log = { print: (l) => console.log(l) };\n"
            "const done = { verdict: { verdict: 'incomplete-notification', reason: 'r' }, heard: ['lo', "
            + json.dumps(MIXED) + "], last: " + json.dumps(MIXED) + ", seen: {} };\n"
            "const v = w.lateSpeech({ browser: 'chromium', slug: 'good-autocomplete', row: 'narrowed', done, "
            "phrase: 'Back button', log });\n"
            "console.log(JSON.stringify(v));\n")
        self.assertEqual(node_out["verdict"], "wrong")

    def test_the_same_fragment_inside_a_capture_is_spoiled(self):
        # In a capture the phrases are judged unstripped: judge and
        # judgeSoFar never take the notification's words for a hint.
        right = expected()["typed"]["said"]
        self.assertEqual(judge(SLUG, "typed", [*right, HINT_NOTE]), "incomplete-notification")
        self.assertEqual(judge(SLUG, "narrowed", ["lo", HINT_NOTE]), "incomplete-notification")
        self.assertEqual(judge_so_far(SLUG, "narrowed", ["lo", HINT_NOTE]), "incomplete")
        self.assertEqual(judge(SLUG, "narrowed", ["Back button", HINT_NOTE]), "wrong")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        right = expected()["field"]["said"]
        for tail in ([], [HINT], [MIXED], right):
            self.assertEqual(judge_so_far(SLUG, "field", ["Back button", *tail]), "wrong", tail)
            self.assertEqual(judge(SLUG, "field", ["Back button", *tail]), "wrong", tail)

    def test_whole_utterances_only(self):
        right = expected()["field"]["said"]
        self.assertEqual(judge(SLUG, "field", right), "right")
        self.assertEqual(judge(SLUG, "field", [right[0] + ", dimmed", *right[1:]]), "wrong")
        self.assertEqual(judge(SLUG, "field", [*right, "London"]), "wrong")
        self.assertEqual(judge(SLUG, "field", []), "wrong")

    def test_a_notification_with_page_speech_is_spoiled_not_right(self):
        right = expected()["field"]["said"]
        self.assertEqual(judge(SLUG, "field", [*right, MIXED]), "incomplete-notification")


@unittest.skipUnless(NODE, "needs node")
class OnlyTheRecordedFormsAreRight(unittest.TestCase):
    """Each row allows the one list its committed recording heard, and
    VoiceOver's hints: an announcement where the recording heard none, the
    hint alone where speech is required, or a list from another example's
    row, is wrong."""

    def test_no_announcement_where_none_was_heard(self):
        cases = {"typed": "Search results found", "emptied": "No results found", "refilled": "Search results found"}
        for slug in node("console.log(JSON.stringify(w.ALL));\n"):
            rows = expected(slug)
            for row, phrase in cases.items():
                if row not in rows:
                    continue
                with self.subTest(slug=slug, row=row):
                    self.assertEqual(judge(slug, row, [*rows[row]["said"], phrase]), "wrong")
                    self.assertEqual(judge(slug, row, [phrase]), "wrong")

    def test_silent_rows_allow_the_hint_and_nothing_else(self):
        for slug in node("console.log(JSON.stringify(w.ALL));\n"):
            for row, e in expected(slug).items():
                if e["said"]:
                    continue
                with self.subTest(slug=slug, row=row):
                    self.assertEqual(judge(slug, row, []), "right")
                    self.assertEqual(judge(slug, row, [HINT]), "right")
                    self.assertEqual(judge(slug, row, ["l"]), "wrong")

    def test_a_hint_never_stands_in_for_required_speech(self):
        for slug in node("console.log(JSON.stringify(w.ALL));\n"):
            for row, e in expected(slug).items():
                if not e["said"] or e["silentOk"]:
                    continue
                with self.subTest(slug=slug, row=row):
                    self.assertEqual(judge(slug, row, [HINT]), "wrong")

    def test_emptied_is_the_text_or_nothing_and_never_an_announcement(self):
        for slug in ("good-autocomplete", "good-dropdown-menu"):
            with self.subTest(slug=slug):
                self.assertEqual(judge(slug, "emptied", ["lox"]), "right")
                self.assertEqual(judge(slug, "emptied", []), "right")
                self.assertEqual(judge(slug, "emptied", ["No results found"]), "wrong")
                self.assertEqual(judge(slug, "emptied", ["lox", "No results found"]), "wrong")
                self.assertEqual(judge(slug, "emptied", ["x"]), "wrong")

    def test_another_examples_field_is_wrong(self):
        self.assertEqual(judge("bad-no-label", "field", ["Destination edit text"]), "wrong")
        self.assertEqual(judge("good-autocomplete", "field", ["edit text blank"]), "wrong")
        self.assertEqual(judge("good-autocomplete", "moved", ["London"]), "wrong")


# A stand-in for Playwright's page: each evaluate is counted, and after
# `failAfter` calls every further one throws, as a page that closed would.
FAKE_PAGE = """
const fakePage = (failAfter, answer) => {
  const page = { calls: 0 };
  page.evaluate = async (fn, arg) => { page.calls += 1; if (page.calls > failAfter) throw new Error('the page closed'); return answer(arg); };
  page.locator = () => { throw new Error('a reading used a locator'); };
  page.getByRole = () => { throw new Error('a reading used a locator'); };
  return page;
};
"""


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    """Codex, F13 round 2: a reading made of two awaits loses its first
    answer when the second throws. Each reading of observeOf is one call."""

    def test_each_reading_makes_one_call(self):
        out = node(FAKE_PAGE +
                   "const out = {};\n"
                   "for (const name of w.OBSERVED) {\n"
                   "  const page = fakePage(Infinity, () => 'x');\n"
                   "  await w.observeOf(page, 'good-autocomplete')[name]();\n"
                   "  out[name] = page.calls;\n"
                   "}\n"
                   "console.log(JSON.stringify(out));\n")
        self.assertEqual(set(out), {"status", "shown", "value", "expanded", "focus"})
        for name, calls in out.items():
            self.assertEqual(calls, 1, f"{name} made {calls} calls")


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsCarryNoSpeech(unittest.TestCase):
    def test_errors_are_put_in_fixed_words(self):
        cases = {
            'VoiceOver did not go quiet: last phrase "Destination edit text"':
                "VoiceOver did not go quiet (speech not recorded)",
            "locator.focus: Timeout 30000ms exceeded.\nCall log: London":
                "locator.focus: Timeout 30000ms exceeded",
            "Error: expected right, heard \"London\"":
                "stopped on an error not recorded here (it may quote speech; see the run log)",
            "a row was not right":
                "a row was not right (each row is printed with its verdict)",
            "a row was not right: London":
                "stopped on an error not recorded here (it may quote speech; see the run log)",
        }
        for message, words in cases.items():
            with self.subTest(message=message):
                got = node(f"console.log(JSON.stringify(w.abortedRecord('chromium', 'good-autocomplete', "
                           f"new Error({json.dumps(message)}))));\n")
                self.assertEqual(got, f"F15VO chromium good-autocomplete [aborted] | {words}")


if __name__ == "__main__":
    unittest.main()

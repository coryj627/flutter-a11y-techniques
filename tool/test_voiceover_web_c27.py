"""C27's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and C27's judge.

The spec runs walkAll (web_tests/vo/c27_vo_walks.js), given every call it
awaits. These tests run that same walkAll and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by counted functions that read
made-up phrases and values, and fail each awaited call in turn
(EveryAwaitOfTheWalkFails, as F05's tool/test_voiceover_web_f05.py). A
first attempt, then a retry in which every row of every walk is right, are
fed to the tool: wrong speech or a wrong reading, then any failure, must
fail the run; a right walk stopped anywhere is incomplete and rescued by
the retry. No process is started for the tool."""
import functools
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "c27_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
TEXT_HELP = "You are currently on a selectable text, inside of web content."
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
HEADING_HELP = "You are currently on a heading level 2, inside of web content."
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."
# The rows whose stop is not a plain text, and VoiceOver's help there.
HELP = {"title": HEADING_HELP, "example": HEADING_HELP, "switch": BUTTON_HELP}


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def call(expr):
    """The JSON of `expr`, evaluated with the walks module as `w`."""
    return json.loads(node(f"import * as w from {json.dumps(WALKS)};\nconsole.log(JSON.stringify({expr}));\n")
                      .splitlines()[-1])


@functools.lru_cache(maxsize=None)
def expected():
    return call("w.EXPECTED")


def verdicts(cases, judge="judge"):
    """The verdict of w.`judge` on each (walk, row, phrases)."""
    return call(f"{json.dumps(cases)}.map((c) => w.{judge}(...c).verdict)")


# The real walk (walkAll) with counted stand-ins for every awaited call:
# the start, each move, VoiceOver's reads, the polling waits, the phrase
# Guidepup logged for a move (`logged`, by row; '' if not given), and the
# reading of the page. VoiceOver's last phrase is `current`: a move queues
# the row's phrases, one of which arrives at each wait; after a row's
# reading a late phrase may arrive (`late`). Run once to find the call whose
# answer makes the walk wrong (`seen`) and the first call before which a
# wrong record is held or printed; then once with each call failing in turn,
# each followed by the attempt's afterEach and a passing retry of every walk.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const walk = sc.walk;
const browser = 'chromium';
const rows = w.rowsOf(walk);
function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin(browser, walk);
  let wrongHeld = false;
  const realHold = log.hold; const realPrint = log.print;
  log.hold = (k, l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realHold(k, l); };
  log.print = (l, k) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realPrint(l, k); };
  const calls = []; let firstWrong = null; let seen = null;
  let clock = 0; let at = -1; let current = 'before'; let queue = [];
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return value();
  };
  const isBad = (kind) => rows[at] === sc.observe.row && sc.observe.kind === kind;
  const api = {
    start: count('start', () => {}),
    next: count('next', () => { at += 1; queue = [...(sc.phrases?.[rows[at]] ?? [w.EXPECTED[walk][rows[at]]])]; }),
    readPhrase: count('read', () => {
      if (seen === null && (isBad('phrase') || sc.observe.kind === 'late') && current === sc.observe.what) seen = calls.length - 1;
      return current;
    }),
    readLogged: count('logged', () => {
      if (seen === null && isBad('logged')) seen = calls.length - 1;
      const entry = sc.logged?.[rows[at]] ?? '';
      if (w.loggedPhrases(entry, current).length) current = entry;
      return entry;
    }),
    wait: count('wait', () => { clock += 50; if (queue.length) current = queue.shift(); }),
    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, count(`observe:${k}`, () => {
      if (seen === null && isBad('reading')) seen = calls.length - 1;
      if (sc.late?.[rows[at]] !== undefined) current = sc.late[rows[at]];
      return sc.seen?.[rows[at]] ?? w.stateOf(walk)[k];
    })])),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      await w.walkAll({ browser, walk, log, now: () => clock, ...api });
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
  let r = -1;
  full.calls.forEach((c, i) => { if (c === 'next') r += 1; if (rows[r] === sc.observe.row && c === 'wait') seen = i; });
}
const missing = []; const early = []; let failRight = null;
for (let i = 0; i < full.calls.length; i += 1) {
  const got = await run(i);
  const wrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
  if (seen !== null && i > seen && !wrong) missing.push([i, full.calls[i]]);
  if ((seen === null || i <= seen) && wrong) early.push([i, full.calls[i]]);
  if (i === (seen ?? 0) + 1) failRight = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, nextCall: full.calls[seen + 1] ?? null,
  missing, early, lines: failRight ?? full.lines, full: full.lines }));
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    return json.loads(node(code).splitlines()[-1])


def attempt_1(lines):
    return [l for l in lines if "[attempt 1]" in l and "[aborted]" not in l]


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk is run with each awaited call failing in turn. For each
    wrong observation, a failure at any later call still prints it wrong, a
    failure at or before it prints nothing wrong, and a failure right after
    it followed by a passing retry gives Result FAIL."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("C27", got["lines"], returncode=0, failed=[scenario["walk"]])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_wrong_phrase_on_each_row_of_each_walk(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: ["Back button"]},
                                "observe": {"row": r, "kind": "phrase", "what": "Back button"}}, "wait")

    def test_speech_after_the_rows_own_is_wrong(self):
        walk = "bad-nothing-exposed"
        self.check({"walk": walk, "phrases": {"summary": [expected()[walk]["summary"], "Q1, 20 orders"]},
                    "observe": {"row": "summary", "kind": "phrase", "what": "Q1, 20 orders"}}, "wait")

    def test_a_silent_row(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}},
                               "observe:chart")

    def test_a_row_with_only_help_is_incomplete_and_never_wrong(self):
        for r in ("q1", "example", "switch"):
            with self.subTest(row=r):
                got = sweep({"walk": "good-data-points", "phrases": {r: [HELP.get(r, TEXT_HELP)]},
                             "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                row = [l for l in attempt_1(got["full"]) if f"good-data-points-{r} " in l]
                self.assertEqual(len(row), 1)
                self.assertIn("[verdict incomplete]", row[0])

    def test_wrong_logged_speech_then_right_polling(self):
        for walk, r, logged in (("good-data-points-after", "q1", "Q1, 20 orders, below target"),
                                ("good-data-points", "q3", "50 orders. " + TEXT_HELP),
                                ("bad-nothing-exposed", "legend", "Q1, 20 orders"),
                                ("good-series-shapes", "last-year", "This year Last year")):
            with self.subTest(walk=walk, row=r):
                self.check({"walk": walk, "logged": {r: logged}, "observe": {"row": r, "kind": "logged"}}, "read")

    def test_a_wrong_reading_of_each_row(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "seen": {r: "Orders in 1999"},
                                "observe": {"row": r, "kind": "reading"}}, "read")

    def test_late_page_speech_after_a_row(self):
        for walk, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "late": {r: "Next stop"}, "observe": {"kind": "late", "what": "Next stop"}},
                               "next" if i + 1 < len(names) else None)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for walk in expected():
            with self.subTest(walk=walk):
                got = sweep({"walk": walk, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                self.assertTrue(all("[verdict right]" in l for l in attempt_1(got["full"])), got["full"])
                self.assertEqual(len(attempt_1(got["full"])), len(expected()[walk]))
                text, status = generate("C27", got["lines"], returncode=0, failed=[walk])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertEqual(status, 0)
                self.assertIn("| 1 | incomplete", retried(text))
                self.assertNotIn("| 1 | wrong", retried(text))

    def test_right_speech_logged_with_its_help_is_counted_once_and_right(self):
        for walk, rows in expected().items():
            def entry(r, text):
                return (text if text.endswith(".") else text + ".") + " " + HELP.get(r, TEXT_HELP)
            with self.subTest(walk=walk):
                got = sweep({"walk": walk, "logged": {r: entry(r, t) for r, t in rows.items()},
                             "phrases": {r: [HELP.get(r, TEXT_HELP)] for r in rows},
                             "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"], got["full"])
                self.assertTrue(all("[verdict right]" in l and "[logged] " in l for l in attempt_1(got["full"])))

    def test_the_phrase_from_before_logged_for_a_move_is_shown_and_not_right(self):
        # Guidepup logs the same words when VoiceOver has not spoken yet and
        # when it said them again.
        rows = expected()["good-data-points"]
        got = sweep({"walk": "good-data-points", "logged": {"q2": rows["q1"]}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        q2 = [l for l in attempt_1(got["full"]) if "good-data-points-q2 " in l]
        self.assertEqual(len(q2), 1)
        self.assertIn(f"[verdict incomplete] [attempt 1] | [as before] {rows['q1']} / {rows['q2']} ", q2[0])
        self.assertEqual(sum("[verdict right]" in l for l in attempt_1(got["full"])), len(rows) - 1)

    def test_a_wrong_after_the_phrase_from_before_is_still_wrong(self):
        rows = expected()["good-data-points"]
        self.check({"walk": "good-data-points", "logged": {"q2": rows["q1"]}, "phrases": {"q2": ["Wrong words"]},
                    "observe": {"row": "q2", "kind": "phrase", "what": "Wrong words"}}, "wait")


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_every_rows_own_phrase_is_right_with_or_without_its_help(self):
        cases = []
        for walk, rows in expected().items():
            for r, text in rows.items():
                own = HELP.get(r, TEXT_HELP)
                stop = "" if text.endswith(".") else "."
                cases += [(walk, r, [text]), (walk, r, [text, own]), (walk, r, [f"{text}{stop} {own}"]), (walk, r, [text, NOTE])]
        self.assertEqual(set(verdicts(cases)), {"right"})

    def test_every_other_rows_phrase_is_wrong(self):
        cases = [(walk, r, [other]) for walk, rows in expected().items() for r, text in rows.items()
                 for others in expected().values() for other in others.values() if other != text]
        self.assertGreater(len(cases), 1000)
        self.assertEqual(set(verdicts(cases)), {"wrong"})
        self.assertEqual(set(verdicts(cases, "judgeSoFar")), {"wrong"})

    def test_a_cut_doubled_or_extended_phrase_is_wrong(self):
        cases = []
        for walk, rows in expected().items():
            for r, text in rows.items():
                cases += [(walk, r, [text, text]), (walk, r, [text + " image"]), (walk, r, ["image", text]),
                          (walk, r, [text.rsplit(" ", 1)[0]]), (walk, r, [text + ", dimmed"]), (walk, r, [text, "end of group"])]
        self.assertEqual(set(verdicts(cases)), {"wrong"})

    def test_help_is_never_the_rows_speech_and_the_text_hint_stays_on_text_rows(self):
        rows = expected()["good-data-points"]
        self.assertEqual(set(verdicts([("good-data-points", r, [HELP.get(r, TEXT_HELP)]) for r in rows])), {"incomplete"})
        self.assertEqual(verdicts([("good-data-points", "q1", [NOTE]), ("good-data-points", "title", [TEXT_HELP])]), ["incomplete", "wrong"])
        self.assertEqual(set(verdicts([("good-data-points", r, [rows[r], TEXT_HELP]) for r in HELP])), {"wrong"})

    def test_a_notification_with_page_speech_spoils_a_row_but_never_hides_a_wrong(self):
        text = expected()["good-data-points"]["q1"]
        self.assertEqual(verdicts([("good-data-points", "q1", [text, MIXED]), ("good-data-points", "q1", ["Q2", MIXED]),
                                   ("good-data-points", "q1", [MIXED, "Q2"])]),
                         ["incomplete-notification", "wrong", "wrong"])

    def test_speech_still_missing_is_judged_only_at_the_end(self):
        self.assertEqual(verdicts([("good-data-points", "q1", [])], "judgeSoFar"), ["incomplete"])
        self.assertEqual(verdicts([("good-data-points", "q1", [])]), ["wrong"])

    def test_a_doubled_phrase_is_held_as_wrong_before_the_capture_ends(self):
        text = expected()["good-data-points"]["q1"]
        self.assertEqual(verdicts([("good-data-points", "q1", [text]), ("good-data-points", "q1", [text, text])],
                                  "judgeSoFar"), ["incomplete", "wrong"])

    def test_a_wrong_record_held_during_a_row_is_the_one_printed(self):
        # The walk's own verdicts never go back from wrong, so the guard is
        # given a row that ended right with a wrong record held.
        out = json.loads(node(f"""
import * as w from {json.dumps(WALKS)};
const printed = [];
const log = {{ print: (record, row) => printed.push([record, row]) }};
const row = (held) => ({{ browser: 'chromium', walk: 'good-data-points', row: 'q1', heard: ['Q1, 20 orders, below target'],
  judged: {{ verdict: 'right', reason: 'as expected' }}, seen: {{ chart: 'Orders in 2025' }},
  last: 'Q1, 20 orders, below target', wrongRecord: () => held }});
const verdicts = ['HELD WRONG', null].map((held) => w.finishRow(log, row(held), 'Q1, 20 orders, below target').verdict);
console.log(JSON.stringify({{ verdicts, printed }}));
"""))
        self.assertEqual(out["verdicts"], ["wrong", "right"])
        self.assertEqual(out["printed"][0], ["HELD WRONG", "q1"])
        self.assertIn("[verdict right]", out["printed"][1][0])

    def test_a_late_notification_that_is_not_whole_is_wrong(self):
        # The hint alone, its sender lost: taken out as help, it would leave
        # nothing to judge.
        hint = "To open the notifications menu, press Control-Option-N."
        self.assertEqual(call(f"{json.dumps([[MIXED], [hint], [NOTE], []])}.map((l) => w.lateFault('q1', l)?.verdict ?? null)"),
                         ["wrong", "wrong", None, None])

    def test_only_page_speech_from_before_a_move_keeps_a_row_from_being_right(self):
        def after(verdict, stale):
            return call(f"w.staleVerdict({{ verdict: {json.dumps(verdict)}, reason: 'r' }}, {json.dumps(stale)}).verdict")
        for stale in ("Q1, 20 orders", MIXED, f"Q1, 20 orders. {TEXT_HELP}"):
            self.assertEqual(after("right", stale), "incomplete")
            self.assertEqual(after("wrong", stale), "wrong")
            self.assertEqual(after("incomplete-notification", stale), "incomplete-notification")
        for stale in ("", TEXT_HELP, BUTTON_HELP, HEADING_HELP, NOTE):
            self.assertEqual(after("right", stale), "right")

    def test_each_hint_is_help_with_and_without_the_web_content(self):
        for r, hint in (("title", HEADING_HELP), ("q1", TEXT_HELP), ("switch", BUTTON_HELP), ("switch", "You are currently in a group, inside of web content.")):
            text = expected()["good-data-points"][r]
            for form in (hint, hint.replace(", inside of web content", "")):
                self.assertEqual(verdicts([("good-data-points", r, [text, form]), ("good-data-points", r, [form])]),
                                 ["right", "incomplete"], form)

    def test_a_place_in_a_set_and_the_more_content_sentence_are_help(self):
        more = "Press Control-Option-Command-Slash to bring up the more content menu."
        for r, hint in (("title", "You are currently on a heading level 1, 1 of 2."), ("q1", "You are currently on a selectable text, 3 of 5."),
                        ("switch", f"You are currently on a button, 3 of 5. To click this button, press Control-Option-Space. {more}"), ("q1", more)):
            text = expected()["good-data-points"][r]
            self.assertEqual(verdicts([("good-data-points", r, [text, hint]), ("good-data-points", r, [hint]),
                                       ("good-data-points", r, [f"{hint} Image"])]), ["right", "incomplete", "wrong"], hint)
        self.assertEqual(call(f"w.loggedPhrases({json.dumps('Q3, 50 orders. ' + more)}, 'before')"), ["Q3, 50 orders.", more])

    def test_a_full_stop_inside_a_text_does_not_split_it(self):
        legend = expected()["good-data-points"]["legend"]
        self.assertEqual(call(f"w.loggedPhrases({json.dumps(legend)}, 'x')"), [legend])
        self.assertEqual(verdicts([("good-data-points", "legend", [legend.split('. ')[0] + "."])]), ["wrong"])

    def test_an_unknown_walk_or_row_is_wrong(self):
        self.assertEqual(verdicts([("good-other", "q1", ["x"]), ("good-data-points", "q9", ["x"]),
                                   ("good-data-points", "constructor", ["x"])]), ["wrong"] * 3)

    def test_the_defects_are_heard(self):
        rows = expected()
        good, after, stale = rows["good-data-points"], rows["good-data-points-after"], rows["bad-stale-points-after"]
        names = list(rows["bad-nothing-exposed"])
        self.assertEqual(names[names.index("summary") + 1:], ["legend"])
        for q in ("q1", "q2", "q3", "q4"):
            self.assertNotIn(q.upper(), rows["bad-bare-values"][q])
            self.assertNotIn("target", rows["bad-colour-in-alternative"][q])
            self.assertEqual(stale[q], good[q])
            self.assertNotEqual(stale[q], after[q])
        self.assertEqual(stale["chart"], after["chart"])


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsHoldNoSpeech(unittest.TestCase):
    def test_no_words_of_the_error_are_recorded(self):
        for message in ("AppleScript failed: Secret words", "locator.click: Timeout 30000ms exceeded. Secret words",
                        "Secret words", "VoiceOver did not go quiet; it last said Secret words"):
            line = call(f"w.abortedRecord('chromium', 'good-data-points', new Error({json.dumps(message)}))")
            self.assertTrue(line.startswith("C27VO chromium good-data-points [aborted] | "), line)
            self.assertNotIn("Secret", line)


class TheSpecRunsThisWalk(unittest.TestCase):
    def test_the_spec_passes_every_call_and_judges_every_row(self):
        with open(os.path.join(VO, "c27_charts_vo.spec.js")) as f:
            spec = f.read()
        for line in ("start: async () => {", "next: () => voiceOver.next(),", "readPhrase: lastPhrase,",
                     "readLogged: () => voiceOver.lastSpokenPhrase(),",
                     "wait: () => page.waitForTimeout(READ_EVERY_MS),", "observe: observeOf(page, walk),"):
            self.assertIn(line, spec)
        self.assertIn("for (const walk of ALL)", spec)
        self.assertIn("expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));", spec)
        self.assertIn("toBe('right')", spec)
        self.assertLess(spec.index("toBe('right')"), spec.index("log.done()"))
        # The initial capture, which loggedPhrases rests on.
        self.assertNotIn("voiceOverStartOptions", spec)


if __name__ == "__main__":
    unittest.main()

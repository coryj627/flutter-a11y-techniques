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
TEXT_HELP_WHOLE = TEXT_HELP + " To exit this web area, press Control-Option-Shift-Up Arrow."
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
HEADING_HELP = "You are currently on a heading level 2, inside of web content."
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."
# The end of one, its start lost.
NOTE_END = "To open the notifications menu, press Control-Option-N."
# Help that names a role that no text has.
OTHER_HELP = (BUTTON_HELP, "You are currently on a button, 3 of 5.", "You are currently on an image, inside of web content.",
              "You are currently in a group, inside of web content.", "You are currently on a link.", HEADING_HELP)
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
# the start, each move, VoiceOver's reads, the polling waits, and the
# reading of the page. VoiceOver's last phrase is `current`: a move queues
# the row's phrases, one of which arrives at each wait; after a row's
# reading a late phrase may arrive (`late`). A move can take time (`takes`,
# by row, in waits), while VoiceOver speaks, and then fail (`fails`, a row);
# with neither it ends at once. A read or a wait that fails while a move is
# still going lets the move end soon after. Run once to find the call whose
# answer makes the walk wrong (`seen`) and the first call before which a
# wrong record is held or printed; then once with each call failing in turn,
# each followed by the attempt's afterEach and a passing retry of every walk.
# A scenario with `once` is only run once, with its afterEach and its passing
# retry.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
async function study(sc) {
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
  let clock = 0; let at = -1; let current = 'before'; let queue = []; let going = null;
  const endMove = () => { const end = going?.end; going = null; end?.(); };
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) {
      setTimeout(endMove, 0);
      throw new Error(`${name} failed`);
    }
    return value();
  };
  const isBad = (kind) => rows[at] === sc.observe.row && sc.observe.kind === kind;
  const api = {
    start: count('start', () => {}),
    next: count('next', () => {
      at += 1;
      const row = rows[at];
      queue = [...(sc.phrases?.[row] ?? [w.EXPECTED[walk][row]])];
      if (!sc.takes?.[row]) return undefined;
      return new Promise((resolve, reject) => {
        going = { waits: sc.takes[row], end: sc.fails === row ? () => reject(new Error('the move failed')) : resolve };
      });
    }),
    readPhrase: count('read', () => {
      if (seen === null && (isBad('phrase') || sc.observe.kind === 'late') && current === sc.observe.what) seen = calls.length - 1;
      return current;
    }),
    wait: count('wait', () => {
      clock += 50;
      if (queue.length) current = queue.shift();
      if (going && (going.waits -= 1) === 0) endMove();
    }),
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
if (sc.once) return { full: full.lines };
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
return { n: full.calls.length, seen, firstWrong: full.firstWrong, nextCall: full.calls[seen + 1] ?? null,
  missing, early, lines: failRight ?? full.lines, full: full.lines };
}
const out = [];
for (const sc of __SCENARIOS__) out.push(await study(sc));
console.log(JSON.stringify(out));
"""


def studies(scenarios):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIOS__", json.dumps(scenarios)))
    return json.loads(node(code).splitlines()[-1])


def sweep(scenario):
    return studies([scenario])[0]


def once(scenarios):
    """Every record printed for each scenario: the walk run once, and then a
    retry in which every row is right."""
    return [got["full"] for got in studies([{**s, "once": True, "observe": {"row": None, "kind": "none"}}
                                            for s in scenarios])]


def row_line(lines, walk, row):
    """The one record of `row` in the first attempt of `lines`."""
    found = [l for l in attempt_1(lines) if f" {walk}-{row} [" in l]
    assert len(found) == 1, found
    return found[0]


def verdict_of(lines, walk, row):
    return row_line(lines, walk, row).split("[verdict ", 1)[1].split("]", 1)[0]


def run_result(lines, walk):
    text, status = generate("C27", lines, returncode=0, failed=[walk])
    return result(text).split(" ")[1].rstrip(".,:"), status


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

    # What VoiceOver says and replaces while a move is still awaited: the
    # polling begins with the move, so it is heard, held and judged.
    def test_a_wrong_phrase_replaced_by_the_right_one_during_the_move(self):
        for walk in ("good-data-points", "bad-nothing-exposed"):
            rows = expected()[walk]
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: ["Wrong words", rows[r]]}, "takes": {r: 5},
                                "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}}, "wait")

    def test_a_wrong_phrase_and_then_a_failing_move(self):
        walk = "good-data-points"
        for r, own in expected()[walk].items():
            with self.subTest(row=r):
                scenario = {"walk": walk, "phrases": {r: ["Wrong words", own]}, "takes": {r: 5}, "fails": r}
                self.check({**scenario, "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}}, "wait")
                [lines] = once([scenario])
                self.assertEqual(verdict_of(lines, walk, r), "wrong")
                self.assertTrue(any("[aborted]" in l for l in lines))
                self.assertEqual(run_result(lines, walk), ("FAIL", 1))

    def test_a_right_phrase_and_then_a_failing_move_is_rescued(self):
        walk = "good-data-points"
        for r, own in expected()[walk].items():
            with self.subTest(row=r):
                [lines] = once([{"walk": walk, "phrases": {r: [own]}, "takes": {r: 5}, "fails": r}])
                self.assertEqual(verdict_of(lines, walk, r), "incomplete")
                self.assertEqual(run_result(lines, walk), ("PASS", 0))

    def test_right_speech_and_its_help_during_the_move_is_right(self):
        for walk, rows in expected().items():
            for r, own in rows.items():
                for phrases in ([own], [own, HELP.get(r, TEXT_HELP)]):
                    with self.subTest(walk=walk, row=r, phrases=phrases):
                        [lines] = once([{"walk": walk, "phrases": {r: phrases}, "takes": {r: 5}}])
                        self.assertEqual({verdict_of(lines, walk, x) for x in rows}, {"right"}, lines)
                        self.assertEqual(run_result(lines, walk), ("PASS", 0))

    def test_the_listening_time_counts_from_the_end_of_the_move(self):
        # A move of 70 waits is longer than the 3 seconds listened to after
        # it: what is said once it has ended is heard all the same.
        walk, own = "good-data-points", expected()["good-data-points"]["q1"]
        [lines] = once([{"walk": walk, "phrases": {"q1": [""] * 90 + [own]}, "takes": {"q1": 70}}])
        self.assertEqual(verdict_of(lines, walk, "q1"), "right")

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

    def test_the_same_words_after_an_empty_read_are_new_speech(self):
        good, silent = expected()["good-data-points"], expected()["bad-nothing-exposed"]
        q1, q2 = good["q1"], good["q2"]
        for walk, row, scenario in (
                # The row's own words twice.
                ("good-data-points", "q1", {"phrases": {"q1": [q1, "", q1]}}),
                # The words from before the move, again.
                ("good-data-points", "q2", {"phrases": {"q2": ["", q1, q2]}}),
                ("bad-nothing-exposed", "legend", {"phrases": {"legend": ["", silent["summary"], silent["legend"]]}}),
                # The row's own words, late.
                ("good-data-points", "q1", {"phrases": {"q1": [q1, ""]}, "late": {"q1": q1}})):
            with self.subTest(row=row, scenario=scenario):
                [lines] = once([{"walk": walk, **scenario}])
                self.assertEqual(verdict_of(lines, walk, row), "wrong", lines)
                self.assertEqual(run_result(lines, walk), ("FAIL", 1))

    def test_an_empty_read_alone_changes_nothing(self):
        q1 = expected()["good-data-points"]["q1"]
        for phrases in (["", q1], [q1, "", TEXT_HELP], [q1, TEXT_HELP, ""]):
            with self.subTest(phrases=phrases):
                [lines] = once([{"walk": "good-data-points", "phrases": {"q1": phrases}}])
                self.assertEqual({verdict_of(lines, "good-data-points", r) for r in expected()["good-data-points"]}, {"right"})

    def test_the_help_of_the_text_before_heard_first_is_shown_and_not_judged(self):
        # VoiceOver gives its help about three seconds after a text, which is
        # when the next move is made. The help is that text's, whether it
        # comes while the move is awaited or after it.
        for walk, rows in expected().items():
            for row in [r for r in ("example", "switch") if r in rows]:
                own = rows[row]
                for help_ in (TEXT_HELP, TEXT_HELP_WHOLE):
                    for takes in ({}, {row: 1}, {row: 5}):
                        with self.subTest(walk=walk, row=row, takes=takes, help=help_):
                            [lines] = once([{"walk": walk, "phrases": {row: [help_, own]}, "takes": takes}])
                            self.assertEqual({verdict_of(lines, walk, r) for r in rows}, {"right"}, lines)
                            self.assertIn("You are currently on a selectable text", row_line(lines, walk, row))
                            self.assertEqual(run_result(lines, walk), ("PASS", 0))

    def test_the_help_of_the_text_before_never_stands_for_the_rows_own_speech(self):
        walk = "good-data-points"
        for row in ("example", "switch"):
            with self.subTest(row=row):
                got = sweep({"walk": walk, "phrases": {row: [TEXT_HELP_WHOLE]}, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(verdict_of(got["full"], walk, row), "incomplete")

    def test_the_help_of_a_text_anywhere_else_is_wrong_on_a_heading_or_the_button(self):
        walk = "good-data-points"
        rows = expected()[walk]
        for row, scenario in (
                # After the row's own phrase it is help on this stop.
                ("example", {"phrases": {"example": [rows["example"], TEXT_HELP]}}),
                ("switch", {"phrases": {"switch": [TEXT_HELP, rows["switch"], TEXT_HELP]}}),
                # Late.
                ("example", {"late": {"example": TEXT_HELP}}),
                ("switch", {"late": {"switch": TEXT_HELP}}),
                # The title follows the Back button, which is no text.
                ("title", {"phrases": {"title": [TEXT_HELP, rows["title"]]}}),
                ("title", {"phrases": {"title": [TEXT_HELP, rows["title"]]}, "takes": {"title": 5}}),
                # Page speech with it.
                ("switch", {"phrases": {"switch": [f"{TEXT_HELP} Image", rows["switch"]]}})):
            with self.subTest(row=row, scenario=scenario):
                [lines] = once([{"walk": walk, **scenario}])
                self.assertEqual(verdict_of(lines, walk, row), "wrong", lines)
                self.assertEqual(run_result(lines, walk), ("FAIL", 1))

    def test_help_that_names_another_role_is_wrong_on_a_text_wherever_it_is_heard(self):
        # A point has no role. Where VoiceOver's own phrase leaves a role
        # out, only its help may name it (F17's recording: "Bold / You are
        # currently on a button.").
        walk = "good-data-points"
        rows = expected()[walk]
        for help_ in OTHER_HELP:
            for row, scenario in (
                    # In the row, after its own phrase and in it.
                    ("q1", {"phrases": {"q1": [rows["q1"], help_]}}),
                    ("q1", {"phrases": {"q1": [f"{rows['q1']}. {help_}"]}}),
                    ("legend", {"phrases": {"legend": [rows["legend"], help_]}}),
                    # Late.
                    ("q1", {"late": {"q1": help_}}),
                    ("q4", {"late": {"q4": help_}}),
                    # First on the text after it, about the point before.
                    ("q2", {"phrases": {"q2": [help_, rows["q2"]]}}),
                    ("q2", {"phrases": {"q2": [help_, rows["q2"]]}, "takes": {"q2": 5}}),
                    ("legend", {"phrases": {"legend": [help_, rows["legend"]]}})):
                with self.subTest(row=row, scenario=scenario):
                    [lines] = once([{"walk": walk, **scenario}])
                    self.assertEqual(verdict_of(lines, walk, row), "wrong", lines)
                    self.assertEqual(run_result(lines, walk), ("FAIL", 1))

    def test_the_help_of_the_heading_before_heard_first_on_a_text_is_not_judged(self):
        for walk, rows in expected().items():
            for row in ("about", "chart"):
                with self.subTest(walk=walk, row=row):
                    [lines] = once([{"walk": walk, "phrases": {row: [HEADING_HELP, rows[row]]}}])
                    self.assertEqual({verdict_of(lines, walk, r) for r in rows}, {"right"}, lines)

    def test_the_cut_end_of_a_notification_heard_first_spoils_the_row(self):
        # Its sender lost, it looks like VoiceOver's help for the row before.
        walk = "good-data-points"
        rows = expected()[walk]
        for row in rows:
            with self.subTest(row=row):
                [lines] = once([{"walk": walk, "phrases": {row: [NOTE_END, rows[row]]}}])
                self.assertEqual(verdict_of(lines, walk, row), "incomplete-notification", lines)
                self.assertEqual(run_result(lines, walk), ("PASS", 0))

    def test_a_capture_that_ended_wrong_stays_wrong_whatever_comes_late(self):
        # Every row, every way for its capture to end wrong, and every kind of
        # late phrase, each with a passing retry.
        scenarios = []
        for walk, rows in expected().items():
            for row, own in rows.items():
                for ended in ([], ["Wrong words"], [own, own + "!"], [MIXED, own, HELP.get(row, TEXT_HELP), own]):
                    for late in (NOTE, MIXED, HELP.get(row, TEXT_HELP), own, None):
                        scenarios.append((row, {"walk": walk, "phrases": {row: ended},
                                                **({"late": {row: late}} if late else {})}))
        self.assertGreater(len(scenarios), 1000)
        for (row, scenario), lines in zip(scenarios, once([s for _, s in scenarios])):
            with self.subTest(row=row, scenario=scenario):
                self.assertEqual(verdict_of(lines, scenario["walk"], row), "wrong")
                self.assertEqual(run_result(lines, scenario["walk"]), ("FAIL", 1))

    def test_what_comes_late_after_a_right_row(self):
        scenarios = [(row, kind, {"walk": walk, "late": {row: late}}) for walk, rows in expected().items()
                     for row, own in rows.items()
                     for kind, late in (("right", NOTE), ("right", HELP.get(row, TEXT_HELP)), ("right", own),
                                        ("incomplete-notification", MIXED), ("wrong", "Next stop"))]
        for (row, kind, scenario), lines in zip(scenarios, once([s for _, _, s in scenarios])):
            with self.subTest(row=row, kind=kind, scenario=scenario):
                self.assertEqual(verdict_of(lines, scenario["walk"], row), kind)
                self.assertEqual(run_result(lines, scenario["walk"])[0], "FAIL" if kind == "wrong" else "PASS")


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_a_repeat_or_a_wrong_order_after_a_notification_is_wrong(self):
        for walk, rows in expected().items():
            for r, text in rows.items():
                own = HELP.get(r, TEXT_HELP)
                self.assertEqual(verdicts([(walk, r, [MIXED, text, own, text]), (walk, r, [text, MIXED, text]),
                                           (walk, r, [MIXED, text]), (walk, r, [MIXED, own])]),
                                 ["wrong", "wrong", "incomplete-notification", "incomplete-notification"], (walk, r))
                self.assertEqual(verdicts([(walk, r, [MIXED, text, own, text])], "judgeSoFar"), ["wrong"])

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
        # A whole one that says what help says is a notification all the same.
        note = f"Claude, Done, You are currently on a button group {NOTE_END}"
        self.assertEqual(verdicts([("good-data-points", "q1", [text, note])]), ["right"])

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

    def test_a_row_that_ended_wrong_is_wrong_whatever_was_read_after_it(self):
        # finishRow by itself, with no record held.
        late = [NOTE, MIXED, TEXT_HELP, "Q1, 20 orders, below target", "Q9", ""]
        got = json.loads(node(f"""
import * as w from {json.dumps(WALKS)};
const row = {{ browser: 'chromium', walk: 'good-data-points', row: 'q1', heard: ['Q9'],
  judged: w.judge('good-data-points', 'q1', ['Q9']), seen: {{ chart: 'Orders in 2025' }}, last: 'Q9', wrongRecord: () => null }};
console.log(JSON.stringify({json.dumps(late)}.map((read) => w.finishRow({{ print: () => {{}} }}, row, read))));
"""))
        self.assertEqual({g["verdict"] for g in got}, {"wrong"})
        # Its own reason, and not that of what came late.
        self.assertEqual(len({g["reason"] for g in got}), 1)

    def test_a_failed_read_waits_for_the_move_it_was_made_during(self):
        got = json.loads(node(f"""
import * as w from {json.dumps(WALKS)};
let ended = false;
const action = () => new Promise((resolve) => setTimeout(() => {{ ended = true; resolve(); }}, 20));
let error = null;
try {{
  await w.capture({{ action, readPhrase: async () => {{ throw new Error('read failed'); }}, wait: async () => {{}}, ms: 1, before: '' }});
}} catch (e) {{ error = e.message; }}
console.log(JSON.stringify([error, ended]));
"""))
        self.assertEqual(got, ["read failed", True])

    def test_a_late_notification_that_is_not_whole_spoils_the_row(self):
        # The hint alone, its sender lost: taken out as help, it would leave
        # nothing to judge. Page speech beside either is wrong all the same.
        self.assertEqual(call(f"{json.dumps([[MIXED], [NOTE_END], [NOTE], [], [MIXED, 'Q2'], ['Q2', MIXED]])}"
                              ".map((l) => w.lateFault('q1', l)?.verdict ?? null)"),
                         ["incomplete-notification", "incomplete-notification", None, None, "wrong", "wrong"])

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
        self.assertEqual(verdicts([("good-data-points", "q3", ["Q3, 50 orders. " + more])]), ["right"])

    def test_a_text_cut_at_a_full_stop_inside_it_is_wrong(self):
        for walk, r in (("good-data-points", "legend"), ("bad-nothing-exposed", "defect")):
            text = expected()[walk][r]
            self.assertEqual(verdicts([(walk, r, [text.split(". ")[0] + "."])]), ["wrong"])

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
        self.assertNotIn("40", " ".join(rows["bad-colour-in-alternative"].values()))
        self.assertIn("40 orders", good["legend"])
        for q in ("q1", "q2", "q3", "q4"):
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
        for line in ("start: async () => {", "next: () => voiceOver.next(SENT),", "readPhrase: lastPhrase,",
                     "wait: () => page.waitForTimeout(READ_EVERY_MS),", "observe: observeOf(page, walk),"):
            self.assertIn(line, spec)
        self.assertIn("for (const walk of ALL)", spec)
        self.assertIn("expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));", spec)
        self.assertIn("toBe('right')", spec)
        self.assertLess(spec.index("toBe('right')"), spec.index("log.done()"))
        # Guidepup reads nothing of its own while a move is awaited, and the
        # walk is the only thing that commands VoiceOver.
        self.assertEqual(call("w.SENT"), {"capture": False})
        self.assertEqual(spec.count("voiceOver."), 1)


if __name__ == "__main__":
    unittest.main()

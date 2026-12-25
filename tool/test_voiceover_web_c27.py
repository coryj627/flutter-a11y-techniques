"""C27's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and C27's judge.

The spec runs walkAll (web_tests/vo/c27_vo_walks.js), given every call it
awaits. These tests run that same walkAll and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, on the clock of tool/test_vo_listener.py, whose VoiceOver and page
say made-up phrases and values and are slow or fail at any call. A first
attempt, then a retry in which every row of every walk is right, are fed to
the tool: wrong speech or a wrong reading, then any failure, must fail the
run; a right walk stopped anywhere is incomplete and rescued by the retry.
What the listener promises by itself is tested there. No process is started
for the tool."""
import functools
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("C27_WALKS", os.path.join(VO, "c27_vo_walks.js"))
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
    # On stdin: Linux allows one argument 128 KiB, and the scenarios need more.
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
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


# The real walk (walkAll) on the listener's stand-in clock, then the attempt's
# afterEach and a passing retry of every walk. A scenario: `walk`; `phrases`,
# what is said for a row's move, one a poll from its start (default: the row's
# phrase); `delay`, by row, how much later (ms); `takes`, by row, how many
# polls the move lasts; `fails`, the row whose move fails once it has lasted
# that long; `late`, by row, what is said once the row has closed; `seen`, by
# row, what the page's reading gives; `readTakes`, by row, how many polls that
# lasts, and `readFails`, the row whose reading then fails; `help`, { own,
# after }: each row's phrase is said `own` ms after its move and its help
# `after` ms after that. '' is a phrase cleared.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of `what` from the move of
# `row` on, the reading of the page at `row`, or, for "silence", the read that
# closed it. In each run it is looked for again: a read or a wait that fails
# does not end a row, so it may still come.
#
# `mode` "moments" says `x` at every moment (`every` ms) of the walk, with
# each move and each reading slow and failing in turn (`ways`), and checks
# that it is in the record of one row, the right one, and that row wrong.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function run(sc, fail = null, more = {}) {
  const { walk } = sc;
  const rows = w.rowsOf(walk);
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', walk);
  const opts = { fail, pollMs: sc.pollMs, readMs: sc.readMs, ...more };
  const vo = standIn(opts);
  const poll = (opts.pollMs ?? 50) + (opts.readMs ?? 0);
  // The last call before a wrong record was first held or printed.
  let firstWrong = null;
  const see = (l) => { if (firstWrong === null && l.includes('[verdict wrong]')) firstWrong = vo.calls.length - 1; };
  const { hold, print } = log;
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); print(l, k); };
  // Each phrase halfway between two reads.
  const sayAll = (phrases, from = 0) => phrases.forEach((p, i) => vo.say(p, from + (i + 0.5) * poll));
  let at = -1;
  const api = {
    start: vo.call('start', () => { vo.say('Back button', 0.5 * poll); }),
    next: vo.call('next', async () => {
      const row = rows[++at];
      const own = w.EXPECTED[walk][row];
      if (sc.help) {
        vo.say(own, sc.help.own);
        vo.say(sc.helpOf[row] ?? sc.textHelp, sc.help.own + sc.help.after);
      } else sayAll(sc.phrases?.[row] ?? [own], sc.delay?.[row] ?? 0);
      const takes = (sc.takes?.[row] ?? 0) * poll;
      if (sc.late?.[row] !== undefined) sayAll([sc.late[row]], takes + w.LISTEN_MS);
      if (takes) await vo.sleep(takes);
      if (sc.fails === row) throw new Error('the move failed');
    }),
    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, vo.call(`observe:${k}`, async () => {
      const row = rows[at];
      if (sc.readTakes?.[row]) await vo.sleep(sc.readTakes[row] * poll);
      if (sc.readFails === row) throw new Error('the reading failed');
      return sc.seen?.[row] ?? w.stateOf(walk)[k];
    })])),
  };
  let error = 'the test failed';
  try {
    await vo.run(w.walkAll({ browser: 'chromium', walk, log, now: vo.now, readPhrase: vo.readPhrase, wait: vo.wait, ...api }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls: vo.calls, firstWrong, end: vo.now() };
}
const isWrong = (r) => r.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
const isMove = (c) => c.name === 'next';
function seenIn(sc, calls) {
  const { row, kind, what } = sc.observe;
  const n = w.rowsOf(sc.walk).indexOf(row);
  if (kind === 'none') return -1;
  if (kind === 'reading') {
    const c = calls.filter((d) => d.name.startsWith('observe:'))[n];
    return c && !c.failed ? calls.indexOf(c) : -1;
  }
  const move = calls.filter(isMove)[n];
  if (!move) return -1;
  const from = calls.indexOf(move);
  if (kind === 'phrase') return calls.findIndex((c, i) => i > from && c.name === 'read' && !c.failed && c.gave === what);
  const at = calls.findIndex((c, i) => i > from && c.name === 'read' && c.began >= move.ended + w.LISTEN_MS);
  return calls.slice(0, at + 1).some((c) => c.failed) ? -1 : at;
}
async function study(sc) {
  if (sc.mode === 'sweep') {
    const full = await run(sc);
    const seen = seenIn(sc, full.calls);
    const missing = []; const early = []; let after = null;
    for (let i = 0; i < full.calls.length; i += 1) {
      const got = await run(sc, i);
      const saw = seenIn(sc, got.calls) >= 0;
      if (saw && !isWrong(got)) missing.push([i, full.calls[i].name]);
      if (!saw && isWrong(got)) early.push([i, full.calls[i].name]);
      if (i === seen + 1) after = got.lines;
    }
    return { n: full.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: after ?? full.lines, full: full.lines };
  }
  if (sc.mode === 'moments') {
    // As in the listener's own sweep: one wait and two reads.
    const rows = w.rowsOf(sc.walk);
    const time = { pollMs: 500, readMs: 100, looks: 'turns' };
    const ways = [{}];
    if (sc.ways) {
      (await run(sc, null, time)).calls.forEach((c, n) => {
        if (c.name !== 'read' && c.name !== 'wait') ways.push({ fail: n }, { slow: { call: n, ms: 4000 } });
      });
    }
    const bad = []; let ran = 0; const rowsHit = {}; const kept = {};
    for (const way of ways) {
      for (let at = 0, end = 0; at <= end; at += sc.every) {
        const insert = { at, phrase: sc.x, stands: 700 };
        const got = await run(sc, way.fail ?? null, { ...time, slow: way.slow, insert });
        end = got.end; ran += 1;
        const say = (what) => bad.push([what, way, at, got.lines.filter((l) => l.includes('[attempt 1]'))]);
        const found = []; const verdict = {};
        for (const row of rows) {
          for (const l of got.lines.filter((m) => m.includes('[attempt 1]') && m.includes(` ${sc.walk}-${row} [verdict `))) {
            verdict[row] = l.split(' [verdict ')[1].split(']')[0];
            const n = l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0].split(sc.x).length - 1;
            for (let i = 0; i < n; i++) found.push(row);
          }
        }
        const hit = rowOf(got.calls, isMove, insert);
        const last = got.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
        if (hit === null && at <= last.ended + (last.name === 'next' ? w.LISTEN_MS : 0)) say('no read heard it');
        const want = hit === null || hit < 0 ? [] : [rows[hit]];
        if (found.join() !== want.join()) say(`in ${found}, not ${want}`);
        if (want.length && verdict[want[0]] !== 'wrong') say('not wrong');
        if (!want.length && isWrong(got)) say('wrong, and not heard');
        if (want.length) {
          rowsHit[want[0]] = true;
          kept[`${want[0]} ${Object.keys(way)}`] ??= got.lines;
        }
      }
    }
    return { ran, ways: ways.length, rows: Object.keys(rowsHit), nBad: bad.length, bad: bad.slice(0, 3), kept: Object.values(kept) };
  }
  const got = await run(sc);
  return { full: got.lines, end: got.end };
}
const out = [];
for (const sc of __SCENARIOS__) out.push(await study(sc));
console.log(JSON.stringify(out));
"""


def studies(scenarios):
    code = (RUNNER.replace("__WALKS__", json.dumps(WALKS)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__STAND_IN__", STAND_IN).replace("__SCENARIOS__", json.dumps(scenarios)))
    return json.loads(node(code).splitlines()[-1])


def sweep(scenario):
    return studies([{"pollMs": 500, **scenario, "mode": "sweep"}])[0]


def once(scenarios):
    """Every record printed for each scenario: the walk run once, and then a
    retry in which every row is right."""
    return [got["full"] for got in studies(scenarios)]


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
    """The real walk is run with each awaited call failing in turn. Each wrong
    observation is held at once; whichever call fails, the attempt is wrong
    if it was still made, and not wrong if it was not; and a failure right
    after it, followed by a passing retry, gives Result FAIL."""

    def check(self, scenario):
        got = sweep(scenario)
        self.assertGreater(got["seen"], 0)
        # A silent row is judged when its closing read has ended, just after
        # the listener has called its next wait: before the next read.
        self.assertEqual(got["firstWrong"], got["seen"] + (scenario["observe"]["kind"] == "silence"), "held at once")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("C27", got["lines"], returncode=0, failed=[scenario["walk"]])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_wrong_phrase_on_each_row_of_each_walk(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: ["Wrong words"]},
                                "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}})

    def test_speech_after_the_rows_own_is_wrong(self):
        walk = "bad-nothing-exposed"
        self.check({"walk": walk, "phrases": {"summary": [expected()[walk]["summary"], "Q1, 20 orders"]},
                    "observe": {"row": "summary", "kind": "phrase", "what": "Q1, 20 orders"}})

    def test_a_silent_row(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}})

    def test_a_row_with_only_help_is_incomplete_and_never_wrong(self):
        for r in ("q1", "example", "switch"):
            with self.subTest(row=r):
                got = sweep({"walk": "good-data-points", "phrases": {r: [HELP.get(r, TEXT_HELP)]},
                             "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                row = [l for l in attempt_1(got["full"]) if f"good-data-points-{r} " in l]
                self.assertEqual(len(row), 1)
                self.assertIn("[verdict incomplete]", row[0])

    # What VoiceOver says and replaces while a move is still awaited is heard,
    # held and judged.
    def test_a_wrong_phrase_replaced_by_the_right_one_during_the_move(self):
        for walk in ("good-data-points", "bad-nothing-exposed"):
            rows = expected()[walk]
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "phrases": {r: ["Wrong words", rows[r]]}, "takes": {r: 5},
                                "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}})

    def test_a_wrong_phrase_and_then_a_failing_move(self):
        walk = "good-data-points"
        for r, own in expected()[walk].items():
            with self.subTest(row=r):
                scenario = {"walk": walk, "phrases": {r: ["Wrong words", own]}, "takes": {r: 5}, "fails": r}
                self.check({**scenario, "observe": {"row": r, "kind": "phrase", "what": "Wrong words"}})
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

    def test_a_move_that_fails_with_nothing_heard_is_incomplete_and_never_a_silent_wrong(self):
        # The command may have been sent all the same, so what comes after the
        # row's time is no late speech either, unless it is wrong by itself.
        walk = "good-data-points"
        for r, own in expected()[walk].items():
            for late, verdict in ((None, "incomplete"), (own, "incomplete"), (HELP.get(r, TEXT_HELP), "incomplete"),
                                  ("Wrong words", "wrong")):
                with self.subTest(row=r, late=late):
                    [lines] = once([{"walk": walk, "phrases": {r: []}, "takes": {r: 5}, "fails": r,
                                     **({"late": {r: late}} if late else {})}])
                    self.assertEqual(verdict_of(lines, walk, r), verdict)
                    self.assertEqual(run_result(lines, walk), ("FAIL", 1) if verdict == "wrong" else ("PASS", 0))

    def test_a_row_is_listened_to_for_three_seconds_from_the_end_of_its_move(self):
        walk = "good-data-points"
        for r in expected()[walk]:
            for takes in (0, 70):
                for ms, verdict in ((2900, "right"), (3010, "wrong")):
                    with self.subTest(row=r, takes=takes, ms=ms):
                        [lines] = once([{"walk": walk, "delay": {r: takes * 50 + ms}, "takes": {r: takes}}])
                        self.assertEqual(verdict_of(lines, walk, r), verdict, lines)

    def test_a_right_walk_with_its_speech_and_help_at_any_time_is_right(self):
        cases = [(walk, own, after) for walk in expected() for own in range(75, 3000, 400) for after in range(100, 3050, 350)]
        got = once([{"walk": walk, "help": {"own": own, "after": after}, "helpOf": HELP, "textHelp": TEXT_HELP}
                    for walk, own, after in cases])
        for (walk, own, after), lines in zip(cases, got):
            with self.subTest(walk=walk, own=own, after=after):
                rows = expected()[walk]
                self.assertEqual({verdict_of(lines, walk, r) for r in rows}, {"right"}, lines)
                self.assertEqual(run_result(lines, walk), ("PASS", 0))
        # The help was heard in its own row, late, and first in the next.
        self.assertTrue(any(f"[late] {TEXT_HELP}" in l for lines in got for l in lines))
        self.assertTrue(any(f"| {TEXT_HELP} / Show the other year button" in l for lines in got for l in lines))

    def test_a_wrong_phrase_at_any_moment_is_in_its_row_and_fails_the_run(self):
        scenarios = [{"mode": "moments", "walk": walk, "x": "Wrong words", "every": 170} for walk in expected()]
        scenarios += [{"mode": "moments", "walk": "bad-nothing-exposed", "x": "Wrong words", "every": 430, "ways": True}]
        for scenario, got in zip(scenarios, studies(scenarios)):
            with self.subTest(scenario=scenario):
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertEqual(got["rows"], list(expected()[scenario["walk"]]))
                for lines in got["kept"]:
                    self.assertEqual(run_result(lines, scenario["walk"]), ("FAIL", 1))

    def test_a_wrong_reading_of_each_row(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "seen": {r: "Orders in 1999"},
                                "observe": {"row": r, "kind": "reading"}})

    def test_late_page_speech_after_a_row(self):
        for walk, rows in expected().items():
            for r in rows:
                with self.subTest(walk=walk, row=r):
                    self.check({"walk": walk, "late": {r: "Next stop"},
                                "observe": {"row": r, "kind": "phrase", "what": "Next stop"}})

    def test_late_speech_while_the_page_is_read_and_that_reading_then_failing(self):
        walk = "good-data-points"
        for r in expected()[walk]:
            for late, verdict, gives in (("Next stop", "wrong", ("FAIL", 1)), (HELP.get(r, TEXT_HELP), "incomplete", ("PASS", 0))):
                with self.subTest(row=r, late=late):
                    [lines] = once([{"walk": walk, "late": {r: late}, "readTakes": {r: 5}, "readFails": r}])
                    self.assertIn(f"[late] {late}", row_line(lines, walk, r))
                    self.assertEqual(verdict_of(lines, walk, r), verdict)
                    self.assertEqual(run_result(lines, walk), gives)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for walk in expected():
            with self.subTest(walk=walk):
                got = sweep({"walk": walk, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 60)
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
                line = row_line(lines, scenario["walk"], row)
                self.assertEqual(verdict_of(lines, scenario["walk"], row), "wrong")
                # For its own reason, with what came late shown beside it.
                self.assertNotIn("wrong: then, late", line)
                if scenario.get("late", {}).get(row) in (NOTE, MIXED):
                    self.assertIn("[late] Claude, ", line)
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

    def test_a_row_held_as_wrong_is_printed_so_whatever_is_observed_after_it(self):
        # rowOfWalk by itself: no walk reads the page twice at a row.
        out = json.loads(node(f"""
import * as w from {json.dumps(WALKS)};
const held = []; const printed = [];
const log = {{ hold: (row, record) => held.push(record), print: (record) => printed.push(record) }};
const row = w.rowOfWalk({{ browser: 'chromium', walk: 'good-data-points', row: 'q1', from: 'summary', log }});
row.hear('Q1, 20 orders, below target', false);
row.close();
row.read('chart', 'Orders in 1999');
row.read('chart', 'Orders in 2025');
console.log(JSON.stringify([held, printed, row.print().verdict, printed]));
"""))
        held, _, verdict, printed = out
        self.assertEqual(["wrong" in h.split("]")[0] for h in held], [False, False, False, True, True])
        self.assertEqual(verdict, "wrong")
        self.assertIn("Orders in 1999", printed[0])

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

    def test_a_hint_with_two_key_commands_is_help_whole(self):
        # Recorded in docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt.
        move = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow"
        on_list = f"You are currently on a list, inside of web content. {move}"
        rows = expected()["good-data-points"]
        # A list is a role that no text has, so on a text its name is wrong
        # (OTHER_HELP), and the sentence alone is help.
        for r, hint in (*(("switch", h) for h in (move, on_list)), *(("example", h) for h in (move, on_list)), ("q1", move)):
            for form in (hint, hint + "."):
                with self.subTest(row=r, form=form):
                    self.assertEqual(verdicts([("good-data-points", r, [rows[r], form]), ("good-data-points", r, [form]),
                                               ("good-data-points", r, [rows[r], f"{form} Garden button 2 of 3"])]),
                                     ["right", "incomplete", "wrong"])
                    self.assertEqual(call(f"w.speech({json.dumps(form + ' Garden button 2 of 3')})"), "Garden button 2 of 3")
        self.assertEqual(verdicts([("good-data-points", "q1", [rows["q1"], on_list])]), ["wrong"])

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
        for line in ("start: () => page.getByRole('button', { name: 'Back' }).focus(),",
                     "next: () => voiceOver.next(SENT),", "readPhrase: lastPhrase,",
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
        # Nothing blocks the program, or the listener hears nothing meanwhile.
        with open(os.path.join(VO, "c27_vo_walks.js")) as f:
            self.assertNotRegex(spec + f.read(), r"\w+Sync\(")


if __name__ == "__main__":
    unittest.main()

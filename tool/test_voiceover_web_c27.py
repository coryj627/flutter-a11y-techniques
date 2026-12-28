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
import re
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
TITLE_HELP = "You are currently on a heading level 1, inside of web content."
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."
# The end of one, its start lost.
NOTE_END = "To open the notifications menu, press Control-Option-N."
# Help that names a role that no text has.
OTHER_HELP = (BUTTON_HELP, "You are currently on a button, 3 of 5.", "You are currently on an image, inside of web content.",
              "You are currently in a group, inside of web content.", "You are currently on a link.", HEADING_HELP)
CLICK = "To click this button, press Control-Option-Space."
MOVE_IN_LIST = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow."
WEB_AREA = "To exit this web area, press Control-Option-Shift-Up Arrow."
# Help of every kind that names a role, and the sentences alone that name one.
ROLE_HELP = (*OTHER_HELP, TITLE_HELP, TEXT_HELP, f"{TEXT_HELP} {WEB_AREA}", CLICK, MOVE_IN_LIST,
             "You are currently on a slider.", "You are currently on a button, group.", f"{TEXT_HELP} {CLICK}",
             f"You are currently on a list, inside of web content. {MOVE_IN_LIST} {WEB_AREA}",
             "You are currently on a checkbox. To select or deselect this checkbox, press Control-Option-Space.",
             "To select this option, press Control-Option-Space.", "To enter text in this field, type.",
             "To interact with items in this group, press Control-Option-Shift-Down Arrow.",
             "To exit this group, press Control-Option-Shift-Up Arrow.", "You are currently on a button, inside of a group.")


def names_only(role, help_):
    """Whether `help_`, one of ROLE_HELP, is right at a stop whose role is `role`."""
    return help_ in {"heading level 1": (TITLE_HELP,), "heading level 2": (HEADING_HELP,),
                     "button": (BUTTON_HELP, "You are currently on a button, 3 of 5.", CLICK)}.get(
                         role, (TEXT_HELP, f"{TEXT_HELP} {WEB_AREA}"))


# The rows whose stop is not a plain text, and VoiceOver's help there.
HELP = {"title": TITLE_HELP, "example": HEADING_HELP, "switch": BUTTON_HELP}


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
# phrase); `browser` (default Chromium); `delay`, by row, how much later (ms);
# `takes`, by row, how many polls the move lasts; `fails`, the row whose move
# fails once it has lasted that long; `startDelay`, how much later (ms) Back is
# said; `noBackHelp`, its help is not, so that the wait after it ends at its
# limit; `late`, by row, what is said once the row has closed
# (`lateBy` ms after that); `seen`, by row,
# what the page's reading gives; `readTakes`, by row, how many polls that
# lasts, and `readFails`, the row whose reading then fails; `help`, { own,
# after, afterOf, drops }: each row's phrase is said `own` ms after its move
# and its help `after` ms after that (null: never; `afterOf` names the rows
# with another time), unless the next move comes first;
# `ticks`, a clock that is 1 ms on each time it is looked at;
# with `drops`, the phrase of a move made before that help stands 15 ms. That
# stands in for what the probe saw at I07's start
# (docs/evidence/probes/c27/README.md). '' is a phrase cleared.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of `what` from the move of
# `row` on, the reading of the page at `row`, or, for "silence", the read that
# ended the wait after it, at the limit of the words before (speech_end.js). In each run it is looked for again: a read or a wait that fails
# does not end a row, so it may still come.
#
# `mode` "moments" says `x` at every moment (`every` ms) of the walk, with
# each move and each reading slow and failing in turn (`ways`), and checks
# that it is in the record of one row, the right one, and that row wrong.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
const BUTTON = 'You are currently on a button.';
async function run(sc, fail = null, more = {}) {
  const { walk } = sc; const browser = sc.browser ?? 'chromium';
  const rows = w.rowsOf(walk);
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin(browser, walk);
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
  let at = -1; let helpAt = -1; let looks = 0;
  const api = {
    start: [vo.call('click', () => { vo.say('web content', 0.5 * poll); vo.say(BUTTON, 2.5 * poll); }),
      vo.call('start', () => { const from = sc.startDelay ?? 0; vo.say('Back button', from + 0.5 * poll); if (!sc.noBackHelp) vo.say(BUTTON, from + 2.5 * poll); })],
    next: vo.call('next', async () => {
      const row = rows[++at];
      const own = w.EXPECTED[walk][row];
      if (sc.help) {
        vo.say(own, sc.help.own);
        if (sc.help.drops && vo.now() < helpAt) vo.say('', sc.help.own + 15);
        const after = sc.help.afterOf?.[row] ?? sc.help.after;
        helpAt = after === null ? -1 : vo.now() + sc.help.own + after;
        const mine = at; // a move cuts short what has not been said
        if (after !== null) vo.call('help', async () => {
          await vo.sleep(sc.help.own + after);
          if (at === mine) vo.say(sc.helpOf[row] ?? sc.textHelp);
        })();
      } else sayAll(sc.phrases?.[row] ?? [own], sc.delay?.[row] ?? 0);
      const takes = (sc.takes?.[row] ?? 0) * poll;
      if (sc.late?.[row] !== undefined) sayAll([sc.late[row]], takes + w.LISTEN_MS + (sc.lateBy ?? 0));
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
  const times = []; const notes = [];
  let error = 'the test failed';
  try {
    await vo.run(w.walkAll({ browser, walk, log, now: sc.ticks ? () => vo.now() + (looks += 1) : vo.now, readPhrase: vo.readPhrase, wait: vo.wait, times, note: (t) => { notes.push(t); }, ...api }));
    log.done();
  } catch (e) { error = e.message; }
  const ended = vo.now();
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin(browser, s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord(browser, s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls: vo.calls, firstWrong, end: ended, times, notes };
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
  const before = n > 0 ? w.EXPECTED[sc.walk][w.rowsOf(sc.walk)[n - 1]] : 'Back button';
  const at = calls.findIndex((c, i) => i > from && c.name === 'read' && c.ended >= move.ended + 3000 + 75 * before.length);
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
  return { full: got.lines, end: got.end, times: got.times, notes: got.notes };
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
        # A silent row is judged when the read that ends the wait after it has
        # ended, just after the listener has called its next wait.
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
        # The help was heard in its own row, late too, and never in the next.
        self.assertTrue(any(f"[late] {TEXT_HELP}" in l for lines in got for l in lines))
        self.assertFalse(any(f"| {TEXT_HELP}" in l for lines in got for l in lines))

    def helped(self, walk, **help_):
        return {"walk": walk, "help": {"own": 75, "drops": True, **help_}, "helpOf": HELP, "textHelp": TEXT_HELP}

    def test_no_words_are_lost_when_a_move_before_the_help_would_lose_them(self):
        # The quarters' words take 3.5 s and their help comes 1 s later; then
        # help for every row at each moment round the one at which the walk
        # once moved on; and no help at all.
        walk = "good-series-shapes"
        rows = expected()[walk]
        long = {q: 4500 for q in ("q1", "q2", "q3", "q4")}
        scenarios = [{"after": 1700, "afterOf": long}, *({"after": after} for after in range(2700, 3600, 25)), {"after": None}]
        got = studies([self.helped(walk, **one) for one in scenarios])
        for scenario, one in zip(scenarios, got):
            with self.subTest(scenario=scenario):
                self.assertEqual({r: verdict_of(one["full"], walk, r) for r in rows}, dict.fromkeys(rows, "right"))
        # Without help each stop is waited for to its limit, the last too, and
        # each such wait is noted.
        self.assertEqual([len(one["notes"]) for one in got], [0] * (len(got) - 1) + [len(rows)])
        self.assertGreater(got[-1]["end"], sum(3000 + 75 * len(t) for t in rows.values()))

    def test_words_lost_after_help_later_than_the_limit_are_never_right(self):
        # 4.5 s after "This year", 9 characters, is more than its limit.
        walk = "good-series-shapes"
        [lines] = once([self.helped(walk, after=4500)])
        self.assertEqual({r for r in expected()[walk] if verdict_of(lines, walk, r) != "right"}, {"last-year"})

    def test_words_lost_all_the_same_make_the_row_incomplete(self):
        walk = "good-series-shapes"
        for phrases in (["", TEXT_HELP], [TEXT_HELP]):
            [lines] = once([{"walk": walk, "phrases": {"q2": phrases}}])
            self.assertEqual(verdict_of(lines, walk, "q2"), "incomplete")
            self.assertEqual({verdict_of(lines, walk, r) for r in expected()[walk] if r != "q2"}, {"right"})

    def test_a_false_hint_after_the_last_rows_time_is_heard(self):
        # After its 3 s, while the walk waits for the last stop's help.
        walk = "good-series-shapes"
        # At once the listener's own last read would hear it, without a wait.
        for by in (0, 200, 500):
            for hint, verdict in ((HELP["switch"], "wrong"), (TEXT_HELP, "right")):
                with self.subTest(by=by, hint=hint):
                    [lines] = once([{"walk": walk, "late": {"last-year": hint}, "lateBy": by}])
                    self.assertEqual(verdict_of(lines, walk, "last-year"), verdict)
                    self.assertIn(f"[late] {hint}", row_line(lines, walk, "last-year"))

    def test_a_wait_reads_though_the_clock_ticks_between_two_looks_at_it(self):
        # I14's first recording lost an attempt so: a pause of 1 ms was over
        # before its first read, and the wait then had read nothing.
        for walk, rows in expected().items():
            with self.subTest(walk=walk):
                [lines] = once([{"walk": walk, "ticks": True}])
                self.assertEqual([l for l in lines if "[aborted]" in l], [])
                self.assertEqual({verdict_of(lines, walk, r) for r in rows}, {"right"}, lines)

    def test_each_command_is_waited_for_as_a_stop_of_its_own(self):
        # Words that come long after their command, when the help of the stop
        # before had been heard: they are not the next stop's.
        walk = "good-data-points"
        rows = expected()[walk]
        [lines, late] = once([{"walk": walk, "startDelay": 2000},
                              {"walk": walk, "phrases": {"q1": [rows["q1"], TEXT_HELP]}, "delay": {"q2": 4500}}])
        self.assertEqual({verdict_of(lines, walk, r) for r in rows}, {"right"}, lines)
        self.assertIn(f"[late] {rows['q2']}", row_line(late, walk, "q2"))
        self.assertEqual({r for r in rows if verdict_of(late, walk, r) != "right"}, {"q2"})

    def test_silence_is_judged_when_the_wait_after_the_row_is_over(self):
        # Nothing in the row's time, and then late: a hint of this stop, as if
        # in time; one of another role; the row's own words; a hint and words.
        cases = []
        for walk, rows in expected().items():
            for row, own in rows.items():
                for late, verdict in ((None, "wrong"), (NOTE, "incomplete"), (MIXED, "incomplete-notification"),
                                      (NOTE_END, "incomplete-notification"),
                                      (HELP.get(row, TEXT_HELP), "incomplete"), (own, "wrong"), ("Wrong words", "wrong"),
                                      (f"{own}. {HELP.get(row, TEXT_HELP)}", "wrong"),
                                      *([(HELP["switch"], "incomplete")] if row not in HELP else [])):
                    cases.append((walk, row, late, verdict))
        got = once([{"walk": walk, "phrases": {row: []}, **({"late": {row: late}} if late else {})} for walk, row, late, _ in cases])
        for (walk, row, late, verdict), lines in zip(cases, got):
            with self.subTest(walk=walk, row=row, late=late):
                self.assertEqual(verdict_of(lines, walk, row), verdict)
                self.assertEqual(run_result(lines, walk), ("FAIL", 1) if verdict == "wrong" else ("PASS", 0))
                if late:
                    self.assertIn(f"[late] {late}", row_line(lines, walk, row))
        # The same as in time, and the page's reading is still judged.
        walk = "good-data-points"
        [lines] = once([{"walk": walk, "phrases": {"q2": []}, "late": {"q2": TEXT_HELP}, "seen": {"q2": "Orders in 2024"}}])
        self.assertEqual(verdict_of(lines, walk, "q2"), "wrong")

    def test_a_silent_row_is_incomplete_after_a_hint_that_it_gives_too_and_else_wrong(self):
        walk = "good-data-points"
        other = "You are currently on a heading level 1, inside of web content."
        for row, before, hint, verdict in (
                ("q2", "q1", TEXT_HELP, "incomplete"), ("q2", "q1", "You are currently on a selectable text.", "incomplete"),
                ("q2", "q1", None, "wrong"), ("about", "title", HELP["title"], "wrong"), ("about", "title", other, "wrong"),
                ("example", "about", TEXT_HELP, "wrong"), ("switch", "legend", TEXT_HELP, "wrong"), ("title", None, None, "wrong")):
            with self.subTest(row=row, hint=hint):
                phrases = {row: []}
                if hint:
                    phrases[before] = [expected()[walk][before], hint]
                [lines] = once([{"walk": walk, "phrases": phrases}])
                self.assertEqual(verdict_of(lines, walk, row), verdict)
        # The hint may be late, and words after it make silence wrong again.
        [lines] = once([{"walk": walk, "phrases": {"q2": []}, "late": {"q1": TEXT_HELP}}])
        self.assertEqual(verdict_of(lines, walk, "q2"), "incomplete")
        # Two stops with a button's or a heading's hint in turn are in no walk: by hand.
        for w_row, standing, verdict in (("switch", HELP["switch"], "incomplete"), ("title", HELP["switch"], "wrong"),
                                         ("example", HELP["example"], "incomplete"), ("example", other, "wrong"),
                                         ("switch", "You are currently on a button group.", "wrong"),
                                         ("switch", f"Q1. {HELP['switch']}", "wrong"), ("q1", "", "wrong")):
            got = call(f"""(() => {{ const r = w.rowOfWalk({{ browser: 'b', walk: {json.dumps(walk)}, row: {json.dumps(w_row)}, from: w.BACK,
  standing: {json.dumps(standing)}, log: {{ hold() {{}}, print() {{}} }} }}); r.close(); r.read('chart', w.stateOf({json.dumps(walk)}).chart);
  r.over(); return r.print().verdict; }})()""")
            self.assertEqual(got, verdict, (w_row, standing))

    def test_the_times_of_a_walk_are_kept_without_its_speech(self):
        walk = "good-series-shapes"
        [got] = studies([{"walk": walk, "readMs": 40, "help": {"own": 75, "after": 3100}, "helpOf": HELP, "textHelp": TEXT_HELP}])
        self.assertEqual([t["row"] for t in got["times"]], list(expected()[walk]))
        for t in got["times"]:
            self.assertEqual([kind for kind, *_ in t["heard"]], ["words", "help"])
            (_, a, b), (_, c, d) = t["heard"]
            self.assertTrue(a <= 75 + 90 and 75 <= b and 3175 <= d and b - a == d - c == 40, t)
            self.assertEqual((t["slowest"], t["unheard"], t["returned"]), (40, 130, 0))
        text = call(f"w.timesText('one walk', {json.dumps(got['times'][:2])})").splitlines()
        self.assertEqual(text[0], "one walk")
        self.assertRegex(text[1], r"^  title: returned 0; words \d+-\d+, help \d+-\d+; \d+ reads, slowest 40, unheard 130, next sent \d+$")
        self.assertNotIn("next sent", text[2])
        # A walk that stops has the times until then.
        [got] = studies([{"walk": walk, "fails": "q1"}])
        self.assertEqual(got["times"][-1]["row"], "q1")

    def test_a_walk_fits_in_the_time_limit_without_any_help(self):
        for walk in expected():
            most = call(f"w.longestWalk({json.dumps(walk)})")
            [got] = studies([{"walk": walk, "help": {"own": 75, "after": None}, "helpOf": HELP, "textHelp": TEXT_HELP}])
            self.assertLess(got["end"], most, walk)
            # Each row's text, and 162 characters for each command of the start.
            texts = [*(len(t) for t in expected()[walk].values()), *([162] * (3 if walk.endswith("-after") else 2))]
            self.assertEqual(most, sum(3000 + 75 * n + 4050 for n in texts), walk)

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
                # The title follows the Back button, whose help names a button.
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

    def test_the_hints_of_a_list_item_and_of_a_chosen_radio_button_are_wrong_on_every_row(self):
        # Heard in I16's and I13's first recordings. C27 has neither. The
        # helpers' pattern (HINT_SENTENCES), which the judge once used, cuts
        # these two in two, and takes the other forms out whole: so each is
        # to be wrong as it was heard, and not for what is left of it.
        walk = "good-data-points"
        rows = expected()[walk]
        item, radio = "You are currently on a selectable list item.", "You are currently on a selected radio button, 1 of 4."
        for help_ in (item, radio, item[:-1] + ", inside of web content.", "You are currently on a list, inside of web content.",
                      "You are currently on a radio button.", "To select this option, press Control-Option-Space."):
            for row, own in rows.items():
                for scenario in ({"phrases": {row: [own, help_]}}, {"phrases": {row: [f"{own}. {help_}"]}},
                                 {"phrases": {row: [help_, own]}}, {"late": {row: help_}}):
                    with self.subTest(row=row, scenario=scenario):
                        [lines] = once([{"walk": walk, **scenario}])
                        self.assertEqual(verdict_of(lines, walk, row), "wrong", lines)
                        self.assertIn(help_, row_line(lines, walk, row).split("(wrong: ", 1)[1])
                        self.assertEqual(run_result(lines, walk), ("FAIL", 1))

    def test_help_may_name_only_the_role_of_its_own_stop(self):
        # On every kind of row: after the row's words, in one phrase with
        # them, late, alone, and first in the row, where the help that is
        # right for the stop before is left out.
        walk = "good-data-points"
        rows = expected()[walk]
        roles = {"title": "heading level 1", "example": "heading level 2", "switch": "button"}
        before = dict(zip(list(rows)[1:], rows))
        cases = []
        for row, own in rows.items():
            joined = own if own.endswith(".") else own + "."
            for help_ in ROLE_HELP:
                mine = names_only(roles.get(row), help_)
                theirs = names_only(roles.get(before[row]) if row in before else "button", help_)
                cases += [(row, help_, {"phrases": {row: [own, help_]}}, "right" if mine else "wrong"),
                          # The same without its last full stop.
                          (row, help_, {"phrases": {row: [own, help_.removesuffix(".")]}}, "right" if mine else "wrong"),
                          (row, help_, {"phrases": {row: [f"{joined} {help_}"]}}, "right" if mine else "wrong"),
                          (row, help_, {"late": {row: help_}}, "right" if mine else "wrong"),
                          (row, help_, {"phrases": {row: [help_]}}, "incomplete" if mine or theirs else "wrong"),
                          (row, help_, {"phrases": {row: [help_, own]}}, "right" if mine or theirs else "wrong")]
        self.assertGreater(sum(verdict == "wrong" for *_, verdict in cases), 800)
        for (row, help_, scenario, verdict), lines in zip(cases, once([{"walk": walk, **c[2]} for c in cases])):
            with self.subTest(row=row, scenario=scenario):
                self.assertEqual(verdict_of(lines, walk, row), verdict, lines)
                self.assertEqual(run_result(lines, walk), ("FAIL", 1) if verdict == "wrong" else ("PASS", 0))

    def test_the_help_of_the_back_button_heard_first_on_the_title_is_not_judged(self):
        # The wait after Back can end at its limit, before Back's help.
        cases = []
        for browser in ("chromium", "webkit"):
            for walk, rows in expected().items():
                own = rows["title"]
                for help_ in (BUTTON_HELP, f"You are currently on a button. {CLICK}", "You are currently on a button.", CLICK):
                    cases += [(browser, walk, {"phrases": {"title": [help_, own]}}, "right"),
                              (browser, walk, {"phrases": {"title": [help_, own]}, "takes": {"title": 5}}, "right"),
                              (browser, walk, {"phrases": {"title": [help_]}}, "incomplete"),
                              (browser, walk, {"phrases": {"title": [help_, "Back button"]}}, "wrong"),
                              (browser, walk, {"phrases": {"title": [help_, "Back button", own]}}, "wrong"),
                              (browser, walk, {"phrases": {"title": [f"Back button. {help_}", own]}}, "wrong"),
                              (browser, walk, {"phrases": {"title": [own, help_]}}, "wrong"),
                              (browser, walk, {"late": {"title": help_}}, "wrong")]
                # Said again: after its help, or it would be no new phrase.
                cases += [(browser, walk, {"noBackHelp": False, "phrases": {"title": ["Back button", own]}}, "wrong"),
                          (browser, walk, {"phrases": {"title": ["You are currently on a slider.", own]}}, "wrong")]
        for (browser, walk, scenario, verdict), lines in zip(cases, once([{"browser": b, "walk": w, "noBackHelp": True, **s} for b, w, s, _ in cases])):
            with self.subTest(browser=browser, walk=walk, scenario=scenario):
                self.assertEqual(verdict_of(lines, walk, "title"), verdict, lines)
                self.assertTrue(row_line(lines, walk, "title").startswith(f"C27VO {browser} "))
                self.assertEqual({verdict_of(lines, walk, r) for r in expected()[walk] if r != "title"}, {"right"}, lines)
                # Shown, though it is not judged.
                said = (scenario.get("phrases") or scenario["late"])["title"]
                for phrase in [said] if isinstance(said, str) else said:
                    self.assertIn(phrase, row_line(lines, walk, "title"))

    def test_a_whole_notification_does_not_end_the_help_of_the_stop_before(self):
        # Before that help, between two phrases of it, and after it, at every
        # change of role and at the title.
        walk = "good-data-points"
        rows = expected()[walk]
        before = dict(zip(list(rows)[1:], rows))
        slider = "You are currently on a slider."
        cases = []
        for row in ("title", "about", "example", "chart", "switch", "q2"):
            own = rows[row]
            theirs = HELP.get(before[row], TEXT_HELP) if row in before else BUTTON_HELP
            other = theirs.split(", inside")[0] + "."
            starts = ([NOTE, theirs], [theirs, NOTE, other], [theirs, NOTE], [NOTE, theirs, NOTE])
            for start in starts:
                cases += [(row, [*start, own], {}, "right"), (row, [*start, own], {"takes": {row: 8}}, "right"), (row, start, {}, "incomplete"),
                          (row, start, {"takes": {row: 8}, "fails": row}, "incomplete"),
                          # Help of a third role beside it, and page speech.
                          (row, [*start, slider, own], {}, "wrong"), (row, [slider, *start, own], {}, "wrong"),
                          (row, [*start, own, slider], {}, "wrong"), (row, [*start, "Wrong words", own], {}, "wrong"),
                          (row, [*start, own], {"late": {row: slider}}, "wrong")]
            if row != "q2":  # the same role: there it is right after the row's words too
                cases += [(row, [NOTE, own, theirs], {}, "wrong"), (row, [own, NOTE, theirs], {}, "wrong")]
            # One read together with page speech spoils the row, as ever.
            cases += [(row, [MIXED, own], {}, "incomplete-notification"), (row, [theirs, MIXED, own], {}, "incomplete-notification"),
                      (row, [NOTE, theirs, MIXED, own], {}, "incomplete-notification"),
                      (row, [NOTE, theirs, f"{own} {NOTE}"], {}, "incomplete-notification")]
        got = once([{"walk": walk, "noBackHelp": True, "phrases": {row: phrases}, **more} for row, phrases, more, _ in cases])
        for (row, phrases, more, verdict), lines in zip(cases, got):
            with self.subTest(row=row, phrases=phrases, more=more):
                self.assertEqual(verdict_of(lines, walk, row), verdict, lines)
                self.assertEqual(run_result(lines, walk), ("FAIL", 1) if verdict == "wrong" else ("PASS", 0))
                self.assertIn(" / ".join(phrases), row_line(lines, walk, row))

    def test_a_row_that_heard_only_a_notification_is_silent_for_late_help(self):
        # As a row that heard nothing: no words show which stop it is about.
        walk = "good-data-points"
        cases = [(row, late, verdict) for row in expected()[walk]
                 for late, verdict in (("You are currently on a slider.", "incomplete"), (HELP["switch"], "incomplete"), (TEXT_HELP, "incomplete"),
                                       ("You are currently on a slider. Garden", "wrong"), ("Wrong words", "wrong"))]
        for (row, late, verdict), lines in zip(cases, once([{"walk": walk, "phrases": {row: [NOTE]}, "late": {row: late}} for row, late, _ in cases])):
            with self.subTest(row=row, late=late):
                self.assertEqual(verdict_of(lines, walk, row), verdict, lines)

    def test_every_rows_role_is_the_one_its_phrase_says(self):
        for walk, rows in expected().items():
            for row, own in rows.items():
                said = re.match(r"heading level \d|.*button$", own)
                want = "selectable text" if not said else "button" if own.endswith("button") else said.group(0)
                self.assertEqual(call(f"w.roleOf({json.dumps(row)})"), want, (walk, row))

    def test_a_late_hint_of_another_role_after_silence(self):
        # Nothing was heard in the row's time, so nothing shows which stop
        # the hint is about: incomplete. With words it is wrong.
        walk = "good-data-points"
        rows = expected()[walk]
        cases = [(row, late, "incomplete") for row in rows
                 for late in ("You are currently on a slider.", MOVE_IN_LIST, "You are currently on an image, inside of web content.",
                              f"You are currently on a list, inside of web content. {MOVE_IN_LIST} {WEB_AREA}")]
        cases += [(row, f"{late} Garden button 2 of 3", "wrong") for row, late, _ in cases]
        for (row, late, verdict), lines in zip(cases, once([{"walk": walk, "phrases": {row: []}, "late": {row: late}} for row, late, _ in cases])):
            with self.subTest(row=row, late=late):
                self.assertEqual(verdict_of(lines, walk, row), verdict)
        # The hint of another kind of stop here too, and one of a move that failed.
        for row in rows:
            [lines, failed] = once([{"walk": walk, "phrases": {row: []}, "late": {row: TEXT_HELP if row in HELP else BUTTON_HELP}},
                                    {"walk": walk, "phrases": {row: []}, "takes": {row: 5}, "fails": row,
                                     "late": {row: "You are currently on a slider."}}])
            self.assertEqual([verdict_of(x, walk, row) for x in (lines, failed)], ["incomplete"] * 2, row)

    def test_the_help_of_the_heading_before_heard_first_on_a_text_is_not_judged(self):
        for walk, rows in expected().items():
            before = dict(zip(list(rows)[1:], rows))
            for row in ("about", "chart"):
                with self.subTest(walk=walk, row=row):
                    [lines] = once([{"walk": walk, "phrases": {row: [HELP[before[row]], rows[row]]}}])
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
        # late phrase, each with a passing retry. (Silence ends with the wait
        # after the row: the test of silence.)
        scenarios = []
        for walk, rows in expected().items():
            for row, own in rows.items():
                for ended in (["Wrong words"], [own, own + "!"], [MIXED, own, HELP.get(row, TEXT_HELP), own]):
                    for late in (NOTE, MIXED, HELP.get(row, TEXT_HELP), own, None):
                        scenarios.append((row, {"walk": walk, "phrases": {row: ended},
                                                **({"late": {row: late}} if late else {})}))
        self.assertGreater(len(scenarios), 900)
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
        for r, hint in (("title", TITLE_HELP), ("q1", TEXT_HELP), ("example", HEADING_HELP), ("switch", BUTTON_HELP)):
            text = expected()["good-data-points"][r]
            for form in (hint, hint.replace(", inside of web content", "")):
                self.assertEqual(verdicts([("good-data-points", r, [text, form]), ("good-data-points", r, [form])]),
                                 ["right", "incomplete"], form)

    def test_a_hint_with_two_key_commands_is_one_hint(self):
        # Recorded in docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt.
        # It is taken out whole, so that no key command is left as speech; and
        # it names a list, which no stop here is, so it is wrong on each.
        rows = expected()["good-data-points"]
        for hint in (MOVE_IN_LIST, f"You are currently on a list, inside of web content. {MOVE_IN_LIST}"):
            for form in (hint, hint.rstrip(".")):
                self.assertEqual(call(f"[w.speech({json.dumps(form)}), w.speech({json.dumps(form + ' Garden button 2 of 3')})]"),
                                 ["", "Garden button 2 of 3"])
                self.assertTrue(call(f"w.isHint({json.dumps(form)})"))
                for r in ("title", "q1", "example", "switch"):
                    with self.subTest(row=r, form=form):
                        self.assertEqual(verdicts([("good-data-points", r, [rows[r], form]), ("good-data-points", r, [form]),
                                                   ("good-data-points", r, [rows[r], f"{form} Garden button 2 of 3"])]), ["wrong"] * 3)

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


    def test_an_errors_own_name_does_not_hide_its_reason(self):
        for message, reason in (
                ("TimeoutError: locator.focus: Timeout 10000ms exceeded. Secret words", "locator.focus: Timeout 10000ms exceeded"),
                ("\x1b[31mTimeoutError: locator.click: Timeout 10000ms exceeded.\x1b[0m", "locator.click: Timeout 10000ms exceeded"),
                ("Error: AppleScript failed: Secret words", "AppleScript failed (its output not recorded)"),
                ("Error: Secret words", "stopped on an error not recorded here (it may quote speech; see the run log)"),
                ("Secret words, TimeoutError: locator.focus: Timeout 10000ms exceeded",
                 "stopped on an error not recorded here (it may quote speech; see the run log)")):
            with self.subTest(message=message):
                self.assertEqual(call(f"w.abortReason(new Error({json.dumps(message)}))"), reason)


class TheSpecRunsThisWalk(unittest.TestCase):
    def test_the_spec_passes_every_call_and_judges_every_row(self):
        with open(os.path.join(VO, "c27_charts_vo.spec.js")) as f:
            spec = f.read()
        for line in ("() => page.getByRole('heading', { name: 'Example', level: 2 }).click({ timeout: 10_000 }),",
                     "await part(page, slug, 'switch').click({ timeout: 10_000 });", "() => focusBack(page),",
                     "note: waitLog('C27', `${browserName} ${walk}`),", "next: () => voiceOver.next(SENT),", "readPhrase: lastPhrase,",
                     "wait: () => page.waitForTimeout(READ_EVERY_MS),", "observe: observeOf(page, walk),"):
            self.assertIn(line, spec)
        # Every command is one of walkAll's, so none is sent before the stop
        # before has ended (speech_end.js).
        before = spec[spec.index("for (const walk of ALL)"):spec.index("await walkAll({")]
        self.assertNotRegex(before, r"\.(click|focus|press|tap)\(")
        self.assertIn("for (const walk of ALL)", spec)
        self.assertIn("expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));", spec)
        self.assertIn("toBe('right')", spec)
        self.assertLess(spec.index("toBe('right')"), spec.index("log.done()"))
        self.assertIn("appendFile(TIMES, timesText(", spec)
        self.assertIn("test.setTimeout(longestWalk(walk) + 60_000);", spec)
        # Guidepup reads nothing of its own while a move is awaited, and the
        # walk is the only thing that commands VoiceOver.
        self.assertEqual(call("w.SENT"), {"capture": False})
        self.assertEqual(spec.count("voiceOver."), 1)
        # Nothing blocks the program, or the listener hears nothing meanwhile.
        with open(os.path.join(VO, "c27_vo_walks.js")) as f:
            self.assertNotRegex(spec + f.read(), r"\w+Sync\(")

    def test_the_start_moves_the_pointer_off_back_and_does_not_wait_for_long(self):
        asked = json.loads(node(f"""
import * as w from {json.dumps(WALKS)};
const asked = [];
await w.focusBack({{ mouse: {{ move: async (...at) => {{ asked.push(['pointer', ...at]); }} }},
  getByRole: (role, o) => ({{ focus: async (f) => {{ asked.push([role, o, f]); }} }}) }});
console.log(JSON.stringify(asked));"""))
        # Not `exact`: with its tooltip open the button is named "Back" twice.
        self.assertEqual(asked, [["pointer", 1200, 600], ["button", {"name": "Back"}, {"timeout": 10000}]])


if __name__ == "__main__":
    unittest.main()

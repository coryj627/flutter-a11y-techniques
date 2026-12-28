"""I14's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and I14's judge.

The spec runs walkAll (web_tests/vo/i14_vo_walks.js), given every call it
awaits. These tests run that same walkAll, with the listener it uses
(web_tests/vo/listener.js) and keepAttempts (web_tests/vo/vo_attempts.js),
with node: on the clock of tool/test_vo_listener.py, under a stand-in for
Playwright's `test`, with VoiceOver and the page saying made-up phrases and
values, and with each awaited call in turn slow or failing. A first attempt,
then a retry in which every row of every example is right, are fed to the
tool: wrong speech or a wrong reading, then any failure, must fail the run;
a right walk stopped anywhere is incomplete and rescued by the retry. No
process is started for the tool: the helpers of
tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("I14_WALKS", os.path.join(VO, "i14_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
EXAMPLES = os.path.join(ROOT, "lib", "techniques", "i14_scrolling_regions", "examples.dart")
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
WRONG = "Back button, dimmed"
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."


def pairs(ones, others):
    """Each of `ones` with its own of `others`: as many of the one as of the other (zip's `strict` needs Python 3.10)."""
    ones, others = list(ones), list(others)
    if len(ones) != len(others):
        raise ValueError(f"{len(ones)} and {len(others)}")
    return list(zip(ones, others))


def node(code, limit=300):
    """What node prints for `code`, in a process group of its own, which is
    stopped whole at the limit: a walk that hangs leaves nothing running. The
    code goes in on stdin: Linux allows one argument 128 KiB, and it is more."""
    with subprocess.Popen([NODE, "--input-type=module", "-"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, text=True, encoding="utf-8", start_new_session=True) as run:
        try:
            out, err = run.communicate(code, timeout=limit)
        except subprocess.TimeoutExpired:
            os.killpg(run.pid, signal.SIGKILL)
            raise
    if run.returncode:
        raise AssertionError(err[-3000:] or f"node ended with {run.returncode}")
    return out.strip()


INSIDE = ", inside of web content. "
LEAVE = "To exit this web area, press Control-Option-Shift-Up Arrow."


KEYS = "press Control-Option-"
# What VoiceOver's help says to do, in every form a recording in
# docs/evidence has, with what it names: the stop's role, or None for what is
# round the stop.
ACTIONS = {
    f"To click this button, {KEYS}Space": "button",
    f"To select or deselect this checkbox, {KEYS}Space": "checkbox",
    f"To toggle this switch, {KEYS}Space": "switch",
    f"To start interacting with the slider, {KEYS}Shift-Down Arrow": "slider",
    f"To choose this menu item, {KEYS}Space": "menu item",
    f"To select this option, {KEYS}Space": "option",
    f"To move between items in this list, {KEYS}Right Arrow or Control-Option-Left Arrow": "list",
    f"To exit this web area, {KEYS}Shift-Up Arrow": None,
    f"To exit this group, {KEYS}Shift-Up Arrow": None,
    f"To interact with items in this group, {KEYS}Shift-Down Arrow": None,
}
MADE_UP = f"To spin this carousel, {KEYS}Space"


def help_for(role):
    """VoiceOver's help at a stop with `role`."""
    act = f"To click this {role}, press Control-Option-Space. " if role.startswith("button") else ""
    return f"You are currently on a {role}{INSIDE}{act}{LEAVE}"


def role_of(slug, r):
    """The role VoiceOver's help names at row `r`: a button's, a heading's or a text's."""
    said = want(slug, r)[0]
    if said.endswith(" button"):
        return "button"
    return " ".join(said.split()[:3]) if said.startswith("heading level ") else "selectable text"


def role_before(slug, r):
    """The same for the row before; the walk starts from a button."""
    rows = list(expected()[slug])
    return "button" if r == rows[0] else role_of(slug, rows[rows.index(r) - 1])


def call(walks, expr):
    """The JSON of `expr`, evaluated with the walks module as `w`."""
    return json.loads(node(f"import * as w from {json.dumps(walks)};\nconsole.log(JSON.stringify({expr}));\n")
                      .splitlines()[-1])


def expected():
    return call(WALKS, "w.EXPECTED")


def want(slug, row, browser="chromium"):
    """The first right list of phrases at `row` of `slug` in `browser`."""
    return expected()[slug][row][browser][0]


def committed_openings():
    """What VoiceOver said in Chromium as a screen or a step opened, in every
    committed recording of S06 and F05: (file, line number, phrases)."""
    found = []
    for name in ("S06/voiceover-web.md", "F05/voiceover-web.md", "probes/f05/voiceover-web-opening.md",
                 "probes/s06/voiceover-web-round1-fail.md.txt", "probes/s06/voiceover-web-2026-12-14-fail.md.txt",
                 "probes/s06/voiceover-web-2026-12-15-fail.md.txt"):
        browser = None
        with open(os.path.join(ROOT, "docs", "evidence", name)) as f:
            for number, line in enumerate(f, 1):
                if line.startswith("## "):
                    browser = "chromium" if "chromium" in line else None
                row = re.match(r"\| (?:`[^`]*-open(?:ing|ed)`|\d+ \| \w+) \| (.*) \|$", line.rstrip())
                if browser and row:
                    said = re.sub(r" (?:\(recorded, not judged|\[checked: ).*$", "", row[1]).removeprefix("[logged] ")
                    found.append((name, number, said.split(" / ")))
    return found


def judge(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


def judge_so_far(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


# For each scenario of a list, prints one line: the real walk of one example,
# once whole (`fail` null) or with one awaited call failing, then the
# attempt's afterEach and a retry in which everything is right. The scenario,
# by row where it says a row: `phrases`, what the row says, one a poll
# from the end of its command, or `delay` ms after it (default: its first
# expected list); `during`, what is said while the command still runs, which
# then takes one poll for each; `late`, what is said after the row's closing
# read; `seen`, readings of the page in place of stateOf's; `failsAfter`, a row
# whose command fails once it has run so long, and `then`, what is said
# after that; `start`, what is said once the walk's first button has focus;
# '' anywhere is a phrase cleared. `lastFails` is true for the
# last read of the walk to fail. `slow` and `insert` are the
# stand-in's.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of `phrase` from the
# command of the row `in` on, the `reading` of that row, or, for `silence`,
# the read that ended the wait after it. In each run it is looked for again: a read or a
# wait that fails does not end a row, so it may still come.
#
# `mode` "moments" says `x` at every moment of the walk, with each command
# and reading slow and failing, and each read and wait failing, and checks
# that it is in the record of one row, the right one, and that row wrong.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
for (const sc of __SCENARIOS__) {
const { slug } = sc;
const browser = sc.browser ?? 'chromium';
const rows = w.rowsOf(slug);
async function run(fail, more = {}) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin(browser, slug);
  const opts = { fail, slow: sc.slow, pollMs: sc.pollMs, ...more };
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
  let error = 'an expectation failed'; let verdicts = null;
  try {
    verdicts = await vo.run(w.walkAll({
      browser, slug, log, now: vo.now, readPhrase: vo.readPhrase, wait: vo.wait,
      start: ['click the page', 'focus the button'].map((c, i) => vo.call(c, () => { if (i === 1) sayAll(sc.start ?? []); })),
      move: vo.call('move', async (r) => {
        const during = sc.during?.[r] ?? [];
        sayAll(during);
        if (during.length) await vo.sleep(during.length * poll);
        if (sc.late?.[r] !== undefined) sayAll([sc.late[r]], w.listenMs(r));
        if (sc.failsAfter === r) {
          sayAll(sc.then ?? []);
          throw new Error('the command failed');
        }
        sayAll(sc.phrases?.[r] ?? w.listsOf(slug, r, browser)[0], sc.delay ?? 0);
      }),
      observe: Object.fromEntries(w.OBSERVED.map((k) => [k, vo.call(k, (r) => ({ ...w.stateOf(slug, r, browser), ...sc.seen?.[r] })[k])])),
    }));
    // As the spec: done only after every check.
    if (verdicts.every(([, v]) => v.verdict === 'right')) log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin(browser, s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord(browser, s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls: vo.calls, firstWrong, end: vo.now(), verdicts };
}
const first = (r) => r.lines.filter((l) => l.includes('[attempt 1]'));
const isWrong = (r) => first(r).some((l) => l.includes('[verdict wrong]'));
const isMove = (c) => c.name === 'move';
const seenIn = (calls) => {
  const { phrase, reading, silence, in: r } = sc.observe ?? {};
  const n = rows.indexOf(r);
  if (reading) return calls.findIndex((c) => c === calls.filter((d) => d.name === reading)[n] && !c.failed);
  const from = calls.filter(isMove)[n];
  if (!from) return -1;
  if (phrase !== undefined) return calls.findIndex((c, i) => i > calls.indexOf(from) && c.name === 'read' && !c.failed && c.gave === phrase);
  if (!silence) return -1;
  // Silence is final once the wait after the row is over: at the last read
  // before the next command, or, for the last row, of the walk.
  const next = calls.filter(isMove)[n + 1];
  if (!next && n < rows.length - 1) return -1;
  const at = calls.slice(0, next ? calls.indexOf(next) : undefined).findLastIndex((c) => c.name === 'read');
  return (next ? calls.slice(0, at + 1) : calls).some((c) => c.failed) ? -1 : at;
};
if (sc.mode === 'sweep') {
  const full = await run(null);
  const seen = seenIn(full.calls);
  const missing = []; const early = []; let after = null;
  for (let i = 0; i < full.calls.length; i++) {
    const got = await run(i);
    const saw = seenIn(got.calls) >= 0;
    if (saw && !isWrong(got)) missing.push([i, full.calls[i].name]);
    if (!saw && isWrong(got)) early.push([i, full.calls[i].name]);
    if (i === seen + 1) after = got.lines;
  }
  console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: after ?? full.lines }));
} else if (sc.mode === 'moments') {
  // As in the listener's own sweep: it stands for one wait and two reads.
  const time = { pollMs: 500, readMs: 100, looks: 'turns' };
  const plain = (await run(null, time)).calls;
  const ways = [{}];
  plain.forEach((c, n) => {
    ways.push({ fail: n });
    if (c.name !== 'read' && c.name !== 'wait') ways.push({ slow: { call: n, ms: 4000 } });
  });
  const bad = []; let ran = 0; const kept = {};
  for (const way of ways) {
    const name = way.fail === undefined ? null : plain[way.fail].name;
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      const insert = { at, phrase: sc.x, stands: name === 'read' ? 1300 : 700 };
      const got = await run(way.fail ?? null, { ...time, slow: way.slow, insert });
      end = got.end; ran += 1;
      const say = (what) => bad.push([what, way, name, at, first(got)]);
      const found = []; const verdict = {};
      for (const l of first(got).filter((line) => line.includes(' [verdict '))) {
        const r = l.split(' [verdict ')[0].split(`${slug}-`)[1];
        verdict[r] = l.split(' [verdict ')[1].split(']')[0];
        const shown = l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0];
        for (let i = 1; i < shown.split(sc.x).length; i++) found.push(r);
      }
      const n = rowOf(got.calls, isMove, insert);
      const last = got.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      // Listening begins after the start, and every row, its command failed
      // or not, is listened to for 3 s or more.
      const from = got.calls.find((c) => c.name === 'read')?.began ?? Infinity;
      if (n === null && at >= from && at <= last.ended + (isMove(last) ? 3000 : 0)) say('no read heard it');
      const want = n === null || n < 0 ? [] : [rows[n]];
      if (found.join() !== want.join()) say(`in ${found}, not ${want}`);
      if (want.length && verdict[want[0]] !== 'wrong') say('not wrong');
      if (!want.length && isWrong(got)) say('wrong, and not heard');
      if (want.length) kept[`${want[0]} ${name}`] ??= { row: want[0], lines: got.lines };
    }
  }
  console.log(JSON.stringify({ ran, nBad: bad.length, bad: bad.slice(0, 3), kept: Object.values(kept) }));
} else {
  const got = await run(sc.lastFails ? (await run(null)).calls.length - 1 : null);
  console.log(JSON.stringify({ lines: got.lines, firstWrong: got.firstWrong, verdicts: got.verdicts, calls: got.calls }));
}
}
"""


def run_all(scenarios, walks=WALKS):
    """What each of `scenarios` gave, all run by one node process."""
    code = (RUNNER.replace("__WALKS__", json.dumps(walks)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__STAND_IN__", STAND_IN).replace("__SCENARIOS__", json.dumps(scenarios)))
    return [json.loads(line) for line in node(code).splitlines()]


def tool(lines, slug):
    return generate("I14", lines, returncode=0, failed=[slug])


def record_of(got, slug, r):
    """The first attempt's record of row `r`, or ''."""
    return next((l for l in got["lines"] if f" {slug}-{r} [verdict" in l and "[attempt 1]" in l), "")


def every_row():
    return [(slug, r) for slug, rows in expected().items() for r in rows]


class WalkCase(unittest.TestCase):
    def each(self, scenarios, check):
        """Runs `scenarios`, and `check(scenario, what it gave)` for each."""
        for scenario, got in pairs(scenarios, run_all(scenarios)):
            with self.subTest(**scenario):
                check(scenario, got)

    def assert_result(self, got, slug, outcome):
        text, status = tool(got["lines"], slug)
        self.assertTrue(result(text).startswith(f"Result: {outcome}"), result(text))
        self.assertEqual(status, int(outcome == "FAIL"))
        return text


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    """The real walk is run with each awaited call failing in turn, for a
    wrong phrase, a silent row, a wrong reading and late page speech in every
    row of every example. Each is held at once; whichever call fails, the
    attempt is wrong if it was still made and not wrong if it was not; and a
    failure right after it, followed by a passing retry, gives Result FAIL."""

    def check(self, scenarios):
        def check(sc, got):
            self.assertGreater(got["seen"], 0, got)
            self.assertEqual(got["firstWrong"], got["seen"], "held at once")
            self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
            self.assertEqual(got["early"], [], "a wrong record before its observation")
            self.assert_result(got, sc["slug"], "FAIL")

        self.each([{"mode": "sweep", "pollMs": 500, **s} for s in scenarios], check)

    def test_a_wrong_phrase(self):
        self.check([{"slug": slug, "phrases": {r: [WRONG]}, "observe": {"in": r, "phrase": WRONG}}
                    for slug, r in every_row()])

    def test_an_extra_phrase_after_the_right_one(self):
        # Neither a group's name nor its end is allowed anywhere: no
        # recording of I14 has heard one.
        self.check([{"slug": "good-sideways-cards", "phrases": {"elm": ["Elm button", extra]},
                     "observe": {"in": "elm", "phrase": extra}} for extra in ("group", "end of group", "Changes: 0")])

    def test_a_wrong_phrase_while_the_command_runs(self):
        self.check([{"slug": slug, "during": {r: [WRONG]}, "observe": {"in": r, "phrase": WRONG}}
                    for slug, r in every_row()])

    def test_late_page_speech(self):
        self.check([{"slug": slug, "late": {r: WRONG}, "observe": {"in": r, "phrase": WRONG}}
                    for slug, r in every_row()])

    def test_a_silent_row(self):
        self.check([{"slug": slug, "phrases": {r: []}, "observe": {"in": r, "silence": True}}
                    for slug, r in every_row()])

    def test_each_wrong_reading(self):
        self.check([{"slug": slug, "seen": {r: {name: value}}, "observe": {"in": r, "reading": name}}
                    for slug, r in every_row() for name, value in (("focus", "nowhere"), ("inView", "no"))])

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        def check(sc, got):
            self.assertIsNone(got["firstWrong"])
            self.assertEqual(got["early"], [])
            self.assertGreater(got["n"], 50)
            text = self.assert_result(got, sc["slug"], "PASS")
            self.assertIn("| 1 | incomplete", retried(text))
            self.assertNotIn("| 1 | wrong", retried(text))

        self.each([{"mode": "sweep", "pollMs": 500, "slug": slug} for slug in expected()], check)


@unittest.skipUnless(NODE, "needs node")
class APhraseSaidAtAnyMoment(WalkCase):
    """As in tool/test_vo_listener.py, through I14's own walk: at every
    moment from the first command to the last read, with every command and
    reading slow and failing, and every read and wait failing."""

    def test_a_wrong_phrase_is_in_the_right_row_and_fails_the_run(self):
        def check(sc, got):
            self.assertEqual(got["nBad"], 0, got["bad"])
            self.assertGreater(got["ran"], 1000)
            self.assertEqual({k["row"] for k in got["kept"]}, set(expected()[sc["slug"]]))
            for one in got["kept"]:
                self.assert_result(one, sc["slug"], "FAIL")

        # VoiceOver's help ends each wait early, but for one walk, whose waits
        # go to their limits.
        self.each([{"mode": "moments", "slug": slug, "x": WRONG, "every": 410,
                    "late": {} if slug == "good-controls-inside" else {r: help_for(role_of(slug, r)) for r in rows}}
                   for slug, rows in expected().items()], check)


@unittest.skipUnless(NODE, "needs node")
class TheWalk(WalkCase):
    def assert_right(self, sc, got):
        self.assertIsNone(got["firstWrong"], got["lines"])
        records = [record_of(got, sc["slug"], r) for r in expected()[sc["slug"]]]
        self.assertTrue(all("[verdict right]" in l for l in records), records)
        self.assertFalse(any("[aborted]" in l for l in got["lines"]))
        self.assertEqual([v["verdict"] for _, v in got["verdicts"]], ["right"] * len(records))

    def test_right_speech_and_hints_wherever_they_come(self):
        """Speech up to the end of the row's time, while the command runs, or
        with VoiceOver's help before it, in it, after it, or late."""
        scenarios = []
        for slug, rows in expected().items():
            said = {r: rows[r]["chromium"][0] for r in rows}
            help_ = {r: help_for(role_of(slug, r)) for r in rows}
            before = {r: help_for(role_before(slug, r)) for r in rows}
            scenarios += [{"slug": slug, **s} for s in (
                {}, *({"delay": ms, "late": help_} for ms in (0, 700, 1900, 2900)),
                {"during": said, "phrases": {r: [] for r in rows}},
                {"during": said, "phrases": {r: [help_[r]] for r in rows}},
                {"during": {r: [before[r]] for r in rows}},
                {"phrases": {r: [before[r], *p, help_[r]] for r, p in said.items()}},
                {"phrases": {r: [f"{p[0]} {help_[r]}"] for r, p in said.items()}},
                {"phrases": {r: [*p, "", help_[r]] for r, p in said.items()}, "late": {r: NOTE for r in rows}})]
        self.each(scenarios, self.assert_right)

    def test_what_is_said_and_replaced_while_a_command_runs_is_heard(self):
        def check(sc, got):
            (r, (_, right)), = sc["during"].items()
            self.assertIn(f"[verdict wrong] [attempt 1] | {WRONG} / {right} [", record_of(got, sc["slug"], r))

        self.each([{"slug": slug, "during": {r: [WRONG, *want(slug, r)]}, "phrases": {r: []}}
                   for slug, r in every_row()], check)

    def test_silence_after_a_hint_the_stop_gives_too_is_incomplete(self):
        """Its words, and the empty phrase after them, can have fallen between
        two reads, and its own hint is then no new phrase. Any silent row is
        incomplete if help comes late, whatever it names, as if it had come in
        time. Never right; and any other silent row is wrong, as are these
        with a wrong reading or page speech late."""
        scenarios = []
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                prior, equal = role_before(slug, r), role_of(slug, r) == role_before(slug, r)
                hint = help_for(prior)
                words = want(slug, names[i - 1]) if i else ["Open ferry terms button"]
                for said, more, verdict in (
                        ([*words, hint], {}, "incomplete" if equal else "wrong"),
                        *((before, {"late": {r: help_for(role)}}, "incomplete") for before in ([*words, hint], words)
                          for role in {role_of(slug, r), prior, "slider"} if before == words or role != prior),
                        ([*words, hint], {"late": {r: WRONG}}, "wrong"),
                        ([*words, hint], {"seen": {r: {"focus": "nowhere"}}}, "wrong"),
                        ([*words, hint, ""], {}, "wrong"), ([f"{words[-1]} {hint}"], {}, "wrong"),
                        (words, {}, "wrong"), ([*words, NOTE], {}, "wrong")):
                    phrases = {r: [], **({names[i - 1]: said} if i else {})}
                    scenarios.append({"slug": slug, "row": r, "start": [] if i else said, "phrases": phrases, **more, "expect": verdict})

        def check(sc, got):
            self.assertIn(f"[verdict {sc['expect']}]", record_of(got, sc["slug"], sc["row"]))
            self.assert_result(got, sc["slug"], "FAIL" if sc["expect"] == "wrong" else "PASS")

        self.each(scenarios, check)
        self.assertGreater(sum(sc["expect"] == "incomplete" for sc in scenarios), 20)

    def test_a_row_with_no_page_speech_is_not_wrong_for_help_that_comes_late(self):
        """Codex, round 6: a notification alone, or a hint alone, in the row,
        and then, late, help for a role that the stop does not have. As if it
        had come in time, it is incomplete, and a passing retry rescues it.
        Page speech that comes late, the row's own too, is still wrong, and so
        is a wrong reading. Never right."""
        scenarios = []
        for slug, r in every_row():
            for heard in ([NOTE], [help_for(role_of(slug, r))], [help_for(role_before(slug, r))], [NOTE, help_for("slider")], [MIXED]):
                again = "incomplete-notification" if MIXED in heard else "incomplete"
                for late, seen, verdict in ((help_for("slider"), {}, again), (help_for("heading level 3"), {}, again),
                                            (help_for(role_of(slug, r)), {}, again), (NOTE, {}, again), (MIXED, {}, "incomplete-notification"),
                                            (WRONG, {}, "wrong"), (want(slug, r)[0], {}, "wrong"),
                                            (f"{WRONG} {help_for('slider')}", {}, "wrong"), (help_for("slider"), {"focus": "nowhere"}, "wrong")):
                    if late != heard[-1]:
                        scenarios.append({"slug": slug, "phrases": {r: heard}, "late": {r: late}, "seen": {r: seen}, "expect": verdict})

        def check(sc, got):
            (r, heard), = sc["phrases"].items()
            record = record_of(got, sc["slug"], r)
            self.assertIn(f"[verdict {sc['expect']}]", record)
            if sc["expect"] == "incomplete" and NOTE in heard:
                self.assertIn("only a notification, or that and a hint, was heard", record)
            self.assert_result(got, sc["slug"], "FAIL" if sc["expect"] == "wrong" else "PASS")

        self.each(scenarios, check)

    def test_a_command_that_fails(self):
        """Its row is listened to all the same. Nothing heard, or right
        speech, in its time or late, is incomplete, and rescued: never a
        silent wrong. A wrong phrase, before or after it, is wrong."""
        ways = {"nothing": ({}, "incomplete"), "right": ({"then": "right"}, "incomplete"),
                "right, before": ({"during": "right"}, "incomplete"), "right, late": ({"late": "right"}, "incomplete"),
                "wrong": ({"then": [WRONG]}, "wrong"), "wrong, before": ({"during": [WRONG]}, "wrong"),
                "wrong, late": ({"late": WRONG}, "wrong")}
        scenarios = []
        for slug, r in every_row():
            right = want(slug, r)
            for how, verdict in ways.values():
                sc = {"slug": slug, "failsAfter": r, "expect": verdict}
                if "then" in how:
                    sc["then"] = right if how["then"] == "right" else how["then"]
                if "during" in how:
                    sc["during"] = {r: right if how["during"] == "right" else how["during"]}
                if "late" in how:
                    sc["late"] = {r: right[0] if how["late"] == "right" else how["late"]}
                scenarios.append(sc)

        def check(sc, got):
            self.assertIn(f"[verdict {sc['expect']}]", record_of(got, sc["slug"], sc["failsAfter"]))
            self.assert_result(got, sc["slug"], "FAIL" if sc["expect"] == "wrong" else "PASS")
            # No further row began.
            rows = list(expected()[sc["slug"]])
            for later in rows[rows.index(sc["failsAfter"]) + 1:]:
                self.assertEqual(record_of(got, sc["slug"], later), "")

        self.each(scenarios, check)

    def test_a_row_with_only_help_is_incomplete_and_a_wrong_reading_makes_it_wrong(self):
        # Whatever role the help names.
        for seen, verdict in (({}, "incomplete"), ({"focus": "nowhere"}, "wrong")):
            def check(sc, got):
                r, = sc["phrases"]
                self.assertIn(f"[verdict {verdict}]", record_of(got, sc["slug"], r))

            self.each([{"slug": slug, "phrases": {r: [help_for(role)]}, "seen": {r: seen}}
                       for slug, r in every_row() for role in {role_of(slug, r), role_before(slug, r), "slider"}], check)

    def test_help_that_contradicts_the_row_is_wrong_in_it_and_late(self):
        """After the row's own speech, in its time or late, only its own
        role; before it, that of the row before as well. A retry in which
        everything is right does not rescue it."""
        scenarios = []
        for slug, r in every_row():
            right = want(slug, r)
            for role in ("slider", "heading level 3", "button", "selectable text", "heading level 1"):
                own, before, help_ = role == role_of(slug, r), role == role_before(slug, r), help_for(role)
                for ok, sc in ((own, {"phrases": {r: [*right, help_]}}), (own, {"late": {r: help_}}),
                               (own, {"phrases": {r: [f"{right[0]} {help_}"]}}),
                               (own or before, {"phrases": {r: [help_, *right]}}),
                               (own or before, {"during": {r: [help_]}})):
                    scenarios.append({"slug": slug, **sc, "expect": "right" if ok else "wrong"})

        def check(sc, got):
            r, = sc.get("phrases") or sc.get("late") or sc["during"]
            self.assertIn(f"[verdict {sc['expect']}]", record_of(got, sc["slug"], r))
            self.assert_result(got, sc["slug"], "PASS" if sc["expect"] == "right" else "FAIL")

        self.each(scenarios, check)

    def test_help_that_contradicts_the_row_before_a_command_fails(self):
        # Text and then a button's help, or a button and then a slider's: the
        # row's own command fails after it, or the next row's does.
        scenarios = []
        for slug, r in every_row():
            rows = list(expected()[slug])
            act = f"To click this button, {KEYS}Space" if role_of(slug, r) != "button" else f"To start interacting with the slider, {KEYS}Shift-Down Arrow"
            scenarios.append({"slug": slug, "row": r, "during": {r: [*want(slug, r), act]}, "failsAfter": r})
            for later in rows[rows.index(r) + 1:][:1]:
                scenarios.append({"slug": slug, "row": r, "phrases": {r: [*want(slug, r), act]}, "failsAfter": later})

        def check(sc, got):
            self.assertIn("[verdict wrong]", record_of(got, sc["slug"], sc["row"]))
            self.assert_result(got, sc["slug"], "FAIL")

        self.each(scenarios, check)

    def test_a_row_is_printed_when_the_next_one_begins(self):
        # Speech read in the last read before the next command is in it.
        def check(sc, got):
            self.assertIn(f"| Elm button / [late] {WRONG} [focus: elm; inView: yes] (wrong: then, late, ",
                          record_of(got, sc["slug"], "elm"))
            self.assertIn("[verdict right]", record_of(got, sc["slug"], "fern"))

        self.each([{"slug": "good-sideways-cards", "late": {"elm": WRONG}}], check)

    def test_a_closed_row_that_is_wrong_stays_wrong_whatever_is_said_late(self):
        """Every row, right or wrong in each way there is when it closed, and
        then each kind of late phrase, with a passing retry after it. Wrong
        stays wrong and the run fails. A right row is still right after a
        notification or a hint, incomplete, and so rescued, after a
        notification read with page speech, and wrong after page speech."""
        scenarios = []
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                right = want(slug, r)
                late = {"nothing": None, "a notification": NOTE, "mixed": MIXED, "a hint": help_for(role_of(slug, r)),
                        "the next row's": want(slug, names[(i + 1) % len(names)])[0]}
                for how, phrases in (("right", right), ("silent", []), ("a wrong phrase", [WRONG]),
                                     # Back said twice is one opening's form in Chromium.
                                     ("said twice", [*right, help_for(role_of(slug, r)), *(["Fern button"] if r == "opened" else right)])):
                    for kind, phrase in late.items():
                        verdict = ("incomplete" if how == "silent" and kind in ("a notification", "a hint")
                                   else "incomplete-notification" if how == "silent" and kind == "mixed"
                                   else "wrong" if how != "right" or kind == "the next row's"
                                   else "incomplete-notification" if kind == "mixed" else "right")
                        scenarios.append({"slug": slug, "phrases": {r: phrases},
                                          "late": {} if phrase is None else {r: phrase}, "expect": verdict})

        def check(sc, got):
            r, = sc["phrases"]
            self.assertIn(f"[verdict {sc['expect']}]", record_of(got, sc["slug"], r))
            self.assert_result(got, sc["slug"], "FAIL" if sc["expect"] == "wrong" else "PASS")

        self.each(scenarios, check)

    def test_nothing_is_right_until_the_walk_has_gone_on_from_it(self):
        # Its last read failed: what that would have given is not known.
        def check(sc, got):
            *before, last = expected()[sc["slug"]]
            self.assertIn("[verdict incomplete]", record_of(got, sc["slug"], last))
            for r in before:
                self.assertIn("[verdict right]", record_of(got, sc["slug"], r))
            self.assert_result(got, sc["slug"], "PASS")

        self.each([{"slug": slug, "lastFails": True} for slug in expected()], check)

    def test_a_wrong_reading_beats_a_mixed_notification(self):
        def check(sc, got):
            self.assertIn("[verdict wrong]", record_of(got, sc["slug"], "elm"))
            self.assert_result(got, sc["slug"], "FAIL")

        self.each([{"slug": "good-sideways-cards", "during": {"elm": [MIXED]}, "seen": {"elm": {"focus": "nowhere"}}}], check)

    def test_late_page_speech_beside_a_notification_is_wrong(self):
        late = call(WALKS, f"w.lateFault('good-sideways-cards', 'elm', {json.dumps([MIXED, 'Fern button'])})")
        self.assertEqual(late["verdict"], "wrong")

    def test_words_said_again_are_judged(self):
        # A return to what was last said before the row, and the same words
        # after an empty read.
        for phrases in (["Elm button", "Cedar button"], ["", "Cedar button", "Elm button"], ["Elm button", "", "Elm button"]):
            def check(sc, got):
                shown = " / ".join(p for p in phrases if p)
                self.assertIn(f"[verdict wrong] [attempt 1] | {shown} [", record_of(got, sc["slug"], "elm"))

            self.each([{"slug": "good-sideways-cards", "phrases": {"elm": phrases}}], check)

    def test_a_notification_alone_is_left_out_and_mixed_is_incomplete(self):
        for phrase, verdict in ((NOTE, "right"), (MIXED, "incomplete-notification")):
            def check(sc, got):
                self.assertIsNone(got["firstWrong"])
                self.assertIn(f"[verdict {verdict}]", record_of(got, sc["slug"], "elm"))

            self.each([{"slug": "good-sideways-cards", "during": {"elm": [phrase]}}], check)


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_whole_utterances_only(self):
        for slug, rows in expected().items():
            for r in rows:
                right = want(slug, r)
                self.assertEqual(judge(slug, r, right), "right")
                self.assertEqual(judge(slug, r, right, "webkit"), "right")
                # An opening may have "group" before Back.
                group = [] if r == "opened" else [["group", *right]]
                for bad in ([right[0] + " again"], [right[0][:-1]], *group, [*right, "end of group"], []):
                    self.assertEqual(judge(slug, r, bad), "wrong", (slug, r, bad))

    def test_every_committed_opening_is_right(self):
        found = committed_openings()
        self.assertEqual(len(found), 30)
        self.assertEqual(sum(phrases[0] != "Back button" for _, _, phrases in found), 15)
        for slug in ("good-material", "good-cupertino", "bad-own-controller"):
            for name, number, phrases in found:
                with self.subTest(slug=slug, file=name, line=number, phrases=phrases):
                    self.assertEqual(judge(slug, "opened", phrases), "right")
                    self.assertEqual(judge(slug, "opened", phrases, "webkit"), "right")

    def test_an_opening_holds_back_its_role_and_unnamed_groups_only(self):
        slug = "good-material"
        for bad in (["Open ferry terms button"], ["Open ferry terms button", "Back button"], ["Back button", "Open ferry terms button"],
                    ["Booking Book at least one hour", "Back button"], ["Back Booking button"], ["Back button Ferry terms"],
                    ["heading level 1 Ferry terms"], ["group"], ["button"], ["and 2 more items group"], ["Back button", "group"],
                    ["Feedback button"], ["Backbutton"], ["Back edit text"], ["Back button dimmed"], ["Ferry terms group", "Back button"],
                    ["Back and more items group"], ["end of group", "Back button"], []):
            with self.subTest(bad=bad):
                self.assertEqual(judge(slug, "opened", bad), "wrong")
                self.assertEqual(judge(slug, "opened", bad, "webkit"), "wrong")
        # While the capture goes on, only a word that may not be there is wrong.
        self.assertEqual(judge_so_far(slug, "opened", ["group"]), "incomplete")
        self.assertEqual(judge_so_far(slug, "opened", ["Back button", "group"]), "incomplete")
        self.assertEqual(judge_so_far(slug, "opened", ["group", "Fern button"]), "wrong")
        # On no other row.
        for browser in ("chromium", "webkit"):
            self.assertEqual(judge(slug, "title", ["group", "heading level 1 Ferry terms"], browser), "wrong")
        # As WebKit gave it once, in the first recording.
        self.assertEqual(judge(slug, "opened", ["group", "Back button", BUTTON_HELP], "webkit"), "right")
        # Its help as S06 recorded it, and as a hint only.
        help_ = BUTTON_HELP.replace("a button,", "a button, group,")
        self.assertEqual(judge("good-cupertino", "opened", ["Back button, group", help_]), "right")
        self.assertEqual(judge("good-cupertino", "opened", [help_]), "incomplete")

    def test_focus_is_on_the_pages_body_only_in_chromium_and_only_at_text_that_scrolls_alone(self):
        states = call(WALKS, "Object.fromEntries(['chromium', 'webkit'].map((b) => [b, w.ALL.flatMap((s) => "
                             "w.rowsOf(s).map((r) => [s, r, w.stateOf(s, r, b), ['body', 'flutter-view', 'a scroller', 'Back']"
                             ".filter((focus) => w.judgeState(s, r, { focus }, b) === null)]))]))")
        lost = {(s, r) for s in ("good-material", "good-cupertino", "bad-text-box", "bad-own-controller") for r in ("booking", "boarding")}
        self.assertEqual({(s, r) for s, r, state, _ in states["chromium"] if state["focus"] == "body"}, lost)
        self.assertEqual({(s, r) for s, r, state, _ in states["webkit"] if state["focus"] == "body"}, set())
        for browser, rows in states.items():
            self.assertEqual([(s, r) for s, r, _, _ in rows], every_row())
            for s, r, state, fine in rows:
                with self.subTest(browser=browser, slug=s, row=r):
                    # One place each, and never the element round the page or a scroller.
                    self.assertEqual(fine, [state["focus"]] if state["focus"] in ("body", "Back") else [])
                    if browser == "chromium" and (s, r) in lost:
                        self.assertEqual(state["inView"], "yes")

    def test_both_forms_of_the_hints_are_hints_only(self):
        more = "Press Control-Option-Command-Slash to bring up the more content menu."
        rows = {"button": ("good-sideways-cards", "fern"), "button, group": ("good-cupertino", "opened"), "group": ("good-sideways-cards", "fern"),
                "heading level 1": ("good-material", "title"), "selectable text": ("good-material", "booking")}
        for role, (slug, r) in rows.items():
            for inside in ("", ", inside of web content", ", 3 of 5", ", inside of web content, 3 of 5", f". {more}"):
                for on in ("on", "in"):
                    hint = f"You are currently {on} a {role}{inside}".removesuffix(".") + "."
                    with self.subTest(hint=hint):
                        self.assertEqual(judge(slug, r, [*want(slug, r), hint]), "right")
                        self.assertEqual(judge(slug, r, [hint]), "incomplete")

    def test_help_on_how_to_act_names_a_role_too(self):
        """Each sentence on every row, in both browsers: after the row's
        words and late, only its own role; before them, that of the row
        before as well. What is round the stop says nothing against it."""
        cases = []
        for slug, r in every_row():
            for sentence, role in {**ACTIONS, MADE_UP: "carousel"}.items():
                own = role in (None, role_of(slug, r))
                for browser in ("chromium", "webkit"):
                    words = want(slug, r, browser)
                    for hint in (sentence, f"{sentence}."):
                        for heard, late, ok in (([*words, hint], [], own), ([f"{words[0]} {hint}"], [], own), (words, [hint], own),
                                                ([hint, *words], [], own or role == role_before(slug, r))):
                            cases.append((slug, browser, {"row": r, "heard": heard, "late": late, "seen": {}, "closed": True, "ended": True},
                                          "right" if ok else "wrong"))
        got = call(WALKS, f"({json.dumps([c[:3] for c in cases])}).map(([slug, browser, r]) => w.rowVerdict(slug, browser, r).verdict)")
        for case, verdict in pairs(cases, got):
            with self.subTest(case=case):
                self.assertEqual(verdict, case[3])
        self.assertEqual({v for *_, v in cases}, {"right", "wrong"})

    def test_help_on_how_to_act_alone_is_incomplete(self):
        for sentence in (*ACTIONS, MADE_UP):
            self.assertEqual(judge("good-material", "booking", [sentence]), "incomplete", sentence)

    def test_an_empty_group_and_its_help_as_c09_recorded_them(self):
        # docs/evidence/C09/voiceover-web.md, in Chromium.
        help_ = "You are currently on a group. To interact with items in this group, press Control-Option-Shift-Down Arrow."
        self.assertEqual(judge("good-material", "opened", ["empty group", help_, "Back Back", "Back"]), "right")

    def test_the_help_of_the_row_before_comes_in_phrases_of_its_own(self):
        text, before = want("good-material", "booking")[0], help_for("heading level 1")
        self.assertEqual(judge("good-material", "booking", [before, text]), "right")
        self.assertEqual(judge("good-material", "booking", [f"{before} {text}"]), "wrong")
        self.assertEqual(judge("good-material", "booking", [before, text, before]), "wrong")
        # A notification alone is no speech of the row's, and what was read
        # together with one is not judged by its help.
        self.assertEqual(judge("good-material", "booking", [NOTE, before, text]), "right")
        self.assertEqual(judge("good-material", "booking", [f"{MIXED} {help_for('slider')}", text]), "incomplete-notification")
        # So far, help alone is not wrong; with the row's speech it is.
        self.assertEqual(judge_so_far("good-material", "booking", [help_for("slider")]), "incomplete")
        self.assertEqual(judge_so_far("good-material", "booking", [help_for("slider"), text]), "wrong")

    def test_the_hint_of_a_list_has_two_commands(self):
        # As recorded in docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt.
        # No row of I14 is in a list: what is left of a phrase is what counts.
        move = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow"
        for hint in (move, f"{move}.", f"You are currently on a list, inside of web content. {move}", f"You are currently on a list, inside of web content. {move}."):
            for phrase, left in ((hint, ""), (f"{hint} Birch button", "Birch button"), (f"Birch button {hint}", "Birch button")):
                with self.subTest(phrase=phrase):
                    self.assertEqual(call(WALKS, f"w.speech({json.dumps(phrase)})"), left)

    def test_help_for_a_text_in_a_list_item_is_whole_and_wrong_here(self):
        # As I16 heard it in Chromium.
        self.no_stop_has("You are currently on a selectable list item.", "selectable list item")

    def test_help_for_a_chosen_radio_button_is_whole_and_wrong_here(self):
        # As I13 heard it in Chromium.
        self.no_stop_has("You are currently on a selected radio button, 1 of 4.", "selected radio button")

    def no_stop_has(self, hint, role):
        """`hint` is taken out whole, and no row of I14, none of which is in a
        list or a radio button, is right with it, or for it."""
        for phrase, left in ((hint, ""), (hint[:-1], ""), (f"{hint} Birch button", "Birch button"), (f"Birch button {hint}", "Birch button"),
                             (f"{hint} {LEAVE}", "")):
            with self.subTest(phrase=phrase):
                self.assertEqual(call(WALKS, f"w.speech({json.dumps(phrase)})"), left)
        for slug, r in every_row():
            for browser in ("chromium", "webkit"):
                words = want(slug, r, browser)
                with self.subTest(slug=slug, row=r, browser=browser):
                    self.assertEqual(judge(slug, r, [hint], browser), "incomplete")
                    for heard in ([*words, hint], [hint, *words], [f"{words[0]} {hint}"]):
                        got = call(WALKS, f"w.judge({json.dumps(slug)}, {json.dumps(r)}, {json.dumps(heard)}, {json.dumps(browser)})")
                        self.assertEqual(got["verdict"], "wrong")
                        self.assertIn(f'help for "{role}"', got["reason"])

    def test_an_attempt_has_time_for_the_longest_walk(self):
        longest = call(WALKS, "Object.fromEntries(w.ALL.map((s) => [s, w.longestWalk(s)]))")
        self.assertEqual(max(longest, key=longest.get), "bad-text-box")
        self.assertEqual(round(longest["bad-text-box"] / 1000), 140)
        # The browser, two lookups, and VoiceOver's start.
        self.assertGreaterEqual(call(WALKS, "w.ATTEMPT_MS"), longest["bad-text-box"] + (20 + 2 * 10 + 175) * 1000)
        with open(os.path.join(VO, "i14_scrolling_regions_vo.spec.js")) as f:
            self.assertIn("test.describe.configure({ timeout: ATTEMPT_MS });", f.read())

    def test_a_row_is_not_the_next_ones(self):
        for slug, rows in expected().items():
            names = list(rows)
            for a, b in zip(names, names[1:]):
                self.assertEqual(judge(slug, a, want(slug, b)), "wrong", (slug, a, b))

    def test_after_a_notification_the_words_still_count(self):
        elm = "Elm button"
        for heard, verdict in (([MIXED, elm], "incomplete-notification"), ([MIXED], "incomplete-notification"),
                               ([MIXED, elm, elm], "wrong"), ([elm, MIXED, elm], "wrong"), ([MIXED, "Fern button"], "wrong")):
            with self.subTest(heard=heard):
                self.assertEqual(judge("good-sideways-cards", "elm", heard), verdict)
        self.assertEqual(judge("good-material", "opened", [MIXED, "group", "Back button"]), "incomplete-notification")
        self.assertEqual(judge("good-material", "opened", [MIXED, "Fern button"]), "wrong")

    def test_so_far_a_stray_phrase_is_wrong_and_silence_incomplete(self):
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", ["Fern button"]), "wrong")
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", []), "incomplete")

    def test_the_terms_are_the_examples_own(self):
        # Each part's speech is its name and its text, as the example has it.
        with open(EXAMPLES) as f:
            source = f.read().split("/// One part of the terms")[0]
        parts = [" ".join(re.findall(r"'([^']*)'", entry)).replace("  ", " ") for entry in source.split("\n  (\n")[1:]]
        self.assertEqual(len(parts), 12)
        for i, r in enumerate(("booking", "boarding")):
            for slug in ("good-material", "good-cupertino", "bad-own-controller", "bad-text-box"):
                self.assertEqual(want(slug, r), [parts[i]])
        self.assertEqual(want("good-controls-inside", "boarding"), [parts[1]])
        self.assertEqual(want("good-controls-inside", "luggage"), [parts[2]])


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsCarryNoSpeech(unittest.TestCase):
    def reason(self, message):
        return call(WALKS, f"w.abortedRecord('chromium', 'good-material', new Error({json.dumps(message)}))")

    def test_fixed_words_for_known_errors(self):
        self.assertEqual(self.reason("locator.focus: Timeout 30000ms exceeded.\nCall log: Booking"),
                         "I14VO chromium good-material [aborted] | locator.focus: Timeout 30000ms exceeded")
        self.assertEqual(self.reason("Test timeout of 180000ms exceeded."),
                         "I14VO chromium good-material [aborted] | Test timeout of 180000ms exceeded")

    def test_the_errors_own_name_and_colours_are_left_out(self):
        for name in ("Error: ", "TimeoutError: ", "\x1b[31mTimeoutError: "):
            with self.subTest(name):
                self.assertEqual(self.reason(name + "locator.focus: Timeout 30000ms exceeded."),
                                 "I14VO chromium good-material [aborted] | locator.focus: Timeout 30000ms exceeded")

    def test_a_row_that_was_not_right_is_named_and_not_quoted(self):
        for slug, row in every_row():
            with self.subTest(slug=slug, row=row):
                self.assertEqual(self.reason(f'Error: {slug} {row}: "Dogs travel free" is in none of\n\nexpect(received)'),
                                 f"I14VO chromium good-material [aborted] | the row {slug}-{row} was not right: it says why")
        # The spec gives its check that message.
        with open(os.path.join(VO, "i14_scrolling_regions_vo.spec.js")) as f:
            self.assertIn("`${slug} ${row}: ${judged.reason}`", f.read())
        for other in ("good-material fern: x", "good-material: x", "good-material booking"):
            self.assertIn("not recorded here", self.reason(f"Error: {other}"))

    def test_anything_else_is_not_quoted(self):
        got = self.reason("expect(received).toBe(expected) Dogs travel free")
        self.assertNotIn("Dogs", got)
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
    def test_each_reading_makes_one_call_at_most(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n" + FAKE_PAGE +
                "const out = [];\n"
                "for (const slug of w.ALL) for (const row of w.rowsOf(slug)) for (const name of w.OBSERVED) {\n"
                "  const page = fakePage(Infinity);\n"
                "  const value = await w.observeOf(page, slug)[name](row);\n"
                "  out.push([slug, row, name, page.calls, value, w.STATE[slug][row][name]]);\n"
                "}\n"
                "console.log(JSON.stringify(out));\n")
        for slug, row, name, calls, value, state in json.loads(node(code).splitlines()[-1]):
            with self.subTest(slug=slug, row=row, reading=name):
                if name == "inView" and state == "(none)":
                    self.assertEqual((calls, value), (0, "(none)"))
                else:
                    self.assertEqual(calls, 1)
                    self.assertEqual(value, f"i14-{slug}-" + ("" if name == "focus" else row))


# The real `focus` on a stand-in page: each element is [tag, its test
# identifier and those round it, its overflow, its aria-label].
FOCUS = """
import * as w from __WALKS__;
const out = {};
const body = {};
globalThis.getComputedStyle = (e) => ({ overflow: e.overflow });
for (const [why, made] of Object.entries(__CASES__)) {
  let e = made === 'body' ? body : null;
  if (Array.isArray(made)) {
    const [tagName, id, overflow, label] = made;
    e = { tagName, overflow, textContent: '', getAttribute: () => label, closest: () => (id ? { getAttribute: () => id } : null) };
  }
  globalThis.document = { body, activeElement: e };
  out[why] = await w.observeOf({ evaluate: async (fn, arg) => fn(arg) }, 'good-material').focus();
}
console.log(JSON.stringify(out));
"""


@unittest.skipUnless(NODE, "needs node")
class FocusTellsApartThePlacesOnNoControl(unittest.TestCase):
    def test_each_has_its_name(self):
        cases = {
            "body": "body",
            "nothing": None,
            "flutter-view": ["FLUTTER-VIEW", None, "hidden", None],
            "the scroller": ["FLT-SEMANTICS", None, "auto scroll", None],
            "the scroller just after the pointer moved": ["FLT-SEMANTICS", None, "hidden", None],
            "Back": ["FLT-SEMANTICS", None, "visible", "Back"],
            "a control": ["FLT-SEMANTICS", "i14-good-material-done", "visible", "Done"],
        }
        code = FOCUS.replace("__WALKS__", json.dumps(WALKS)).replace("__CASES__", json.dumps(cases))
        self.assertEqual(json.loads(node(code)), {
            "body": "body", "nothing": "body", "flutter-view": "flutter-view", "the scroller": "a scroller",
            "the scroller just after the pointer moved": "a scroller", "Back": "Back", "a control": "done"})


# The real observeOf on a stand-in page: `card` in elements round it, the
# inner one first, each [overflow, left, top, right, bottom], in a window of
# `size`.
IN_SIGHT = """
import * as w from __WALKS__;
const out = {};
for (const [why, { size, card, round }] of Object.entries(__CASES__)) {
  const el = ([overflow, left, top, right, bottom]) => ({ overflow, parentElement: null, getBoundingClientRect: () => ({ left, top, right, bottom, width: right - left, height: bottom - top }) });
  const body = el(['hidden', 0, 0, ...size]);
  const chain = [el(['visible', ...card]), ...round.map(el), body, el(['visible', 0, 0, size[0], 0])];
  chain.forEach((e, i) => { e.parentElement = chain[i + 1] ?? null; });
  globalThis.document = { body, querySelectorAll: () => [chain[0]] };
  globalThis.getComputedStyle = (e) => ({ overflow: e.overflow });
  [globalThis.innerWidth, globalThis.innerHeight] = size;
  const page = { evaluate: async (fn, arg) => fn(arg) };
  out[why] = await w.observeOf(page, 'good-sideways-cards').inView('elm');
}
console.log(JSON.stringify(out));
"""
ROW = ["scroll auto", 16, 100, 304, 228]
SAVE = ["auto scroll", 16, 100, 304, 340]
# why -> the reading, the part's rectangle, and what is round it.
SIGHT = {
    "a whole card": ("yes", [104, 100, 304, 188], [ROW]),
    "a whole Save button": ("yes", [28, 300, 138, 332], [SAVE]),
    "a line and a fifth of a card": ("yes", [264, 172, 464, 260], [["scroll auto", 16, 100, 304, 188]]),
    "too narrow a piece at the row's right": ("no", [265, 100, 465, 188], [ROW]),
    "too narrow a piece at the row's left": ("no", [-145, 100, 55, 188], [ROW]),
    "a card cut from below": ("no", [104, 213, 304, 301], [ROW]),
    "a card cut from above": ("no", [104, 27, 304, 115], [ROW]),
    "a Save button cut from the left": ("no", [-55, 200, 55, 232], [SAVE]),
    "a Save button cut from the right": ("no", [265, 200, 375, 232], [SAVE]),
    "the last part cut from above": ("no", [16, 19, 304, 115], [SAVE]),
    "the engine's own cut, a piece as it is given": ("no", [104, 100, 304, 115], [ROW]),
    "a row wholly below the viewport": ("no", [16, 900, 216, 988], [["scroll auto", 16, 900, 304, 1028]]),
    "a row wholly above the viewport": ("no", [16, -300, 216, -212], [["scroll auto", 16, -300, 304, -172]]),
    "a row past the viewport's right": ("no", [300, 100, 500, 188], [["scroll auto", 300, 100, 588, 228]]),
    "a row past the viewport's left": ("no", [-190, 100, 10, 188], [["scroll auto", -190, 100, 98, 228]]),
    "a row cut by the page round it": ("no", [16, 340, 216, 428], [["scroll auto", 16, 340, 304, 468],
                                                                  ["visible", 0, 0, 320, 640],
                                                                  ["auto scroll", 0, 56, 320, 350]]),
    "a row partly cut by the page round it": ("yes", [16, 330, 216, 418], [["scroll auto", 16, 330, 304, 458],
                                                                         ["auto scroll", 0, 56, 320, 350]]),
    "a parent that does not clip": ("yes", [104, 100, 304, 188], [ROW, ["visible", 0, 0, 0, 0]]),
    "a row whose overflow is hidden after the mouse": ("no", [104, 213, 304, 301], [["hidden", 16, 100, 304, 228]]),
    "no view that scrolls, only the page's body": ("(no scroll view)", [104, 100, 304, 188],
                                                  [["visible", 0, 0, 320, 640]]),
}
WINDOWS = [[320, 420], [320, 568], [320, 640], [768, 640], [1280, 720]]


def in_sight(size, only=None, walks=WALKS):
    """What `inView` reads for each case of SIGHT in a window of `size`."""
    cases = {why: {"size": size, "card": card, "round": around} for why, (_, card, around) in SIGHT.items()
             if only is None or why in only}
    return json.loads(node(IN_SIGHT.replace("__WALKS__", json.dumps(walks)).replace("__CASES__", json.dumps(cases)))
                      .splitlines()[-1])


@unittest.skipUnless(NODE, "needs node")
class InViewIsWhatIsInSight(unittest.TestCase):
    def test_every_edge_that_clips_counts(self):
        got = in_sight([320, 640])
        for why, (reading, _, _) in SIGHT.items():
            with self.subTest(why):
                self.assertEqual(got[why], reading)

    def test_a_whole_control_is_in_view_in_every_window(self):
        for size in WINDOWS:
            with self.subTest(size):
                self.assertEqual(set(in_sight(size, ("a whole card", "a whole Save button")).values()), {"yes"})


# The real commandsOf with a stand-in VoiceOver that records its commands.
COMMANDS = """
import * as w from __WALKS__;
const out = {};
for (const slug of w.ALL) {
  const steps = [];
  const command = (name) => async (options) => { steps.push([name, options ?? null]); };
  const at = (where) => ({ click: async (options) => { steps.push([`click ${where}`, options]); }, focus: async (options) => { steps.push([`focus ${where}`, options]); } });
  const page = {
    mouse: { move: async (x, y) => { steps.push(['pointer away', [x, y]]); } },
    getByRole: (role, { name, exact }) => at(`${role} ${name}${exact ? ' exactly' : ''}`),
    locator: (css) => at(css.match(/"(.*)"/)[1]),
  };
  const { start, move } = w.commandsOf(page, { next: command('next'), act: command('act') }, slug);
  for (const send of start) await send();
  for (const row of w.rowsOf(slug)) await move(row);
  out[slug] = { steps, rows: w.rowsOf(slug) };
}
console.log(JSON.stringify(out));
"""


# The real walk with a VoiceOver that says each stop's words 300 ms after its
# command, and its help 1.6 s and 37 ms a character after them (as probed,
# docs/evidence/probes/c27), or none with `noHelp`; and that loses the words
# of a command sent before it had finished with the last: only the help is
# said. With `slow` the help takes 2.9 s, and a screen that opens 4 s to be
# read, so that no row's listening time is enough by itself. `skip` leaves out the wait before that command, counted from
# 0, the click, or, after the last command, the walk's last wait. `lastHelp`
# is the help the last row gets in place of its own. With `ticks` the clock
# goes on 1 ms each time it is looked at. Prints, for each scenario, the commands sent early and the
# rows' verdicts, or what stopped the walk, and the notes.
EARLY = """
import * as w from __WALKS__;
import { speechEnd } from __SPEECH_END__;
__STAND_IN__
for (const { slug, browser, help, skip, noHelp, slow, lastHelp, ticks } of __SCENARIOS__) {
  const vo = standIn({ pollMs: 100 });
  const early = []; const notes = [];
  let n = -1; let doneAt = -Infinity;
  let looked = 0;
  const now = () => vo.now() + (ticks ? looked++ : 0);
  const says = (name, words) => vo.call(name, async (row) => {
    n += 1;
    const lost = vo.now() < doneAt;
    if (lost) early.push(n);
    const wordsAt = slow && row === 'opened' ? 4000 : 300;
    const helpAt = wordsAt + (slow ? 2900 : 1600) + 37 * words(row).join(' ').length;
    if (!lost) words(row).forEach((p) => vo.say(p, wordsAt));
    if (!noHelp) vo.say((row === w.rowsOf(slug).at(-1) && lastHelp) || (help[row] ?? help[name]), helpAt);
    doneAt = vo.now() + helpAt;
  });
  const end = speechEnd({ readPhrase: vo.readPhrase, now, note: (line) => { notes.push(line); } });
  const { finished } = end;
  end.finished = async (step) => (n + 1 === skip ? null : finished(step));
  const verdicts = await vo.run(w.walkAll({
    browser, slug, end, log: { hold: () => {}, print: () => {} }, now, wait: vo.wait,
    start: [says('click', () => ['heading level 2 Example']), says('focus', () => ['Open ferry terms button'])],
    move: says('move', (row) => w.listsOf(slug, row, browser)[0]),
    observe: Object.fromEntries(w.OBSERVED.map((k) => [k, vo.call(k, (r) => w.stateOf(slug, r, browser)[k])])),
  }));
  console.log(JSON.stringify({ early, notes, verdicts: verdicts.map(([, v]) => v.verdict) }));
}
"""


@unittest.skipUnless(NODE, "needs node")
class EachCommandWaitsUntilVoiceOverHasFinished(unittest.TestCase):
    def walked(self, scenarios, walks=WALKS):
        full = [{**s, "help": {"click": help_for("heading level 2"), "focus": help_for("button"),
                               **{r: help_for(role_of(s["slug"], r)) for r in expected()[s["slug"]]}}} for s in scenarios]
        code = (EARLY.replace("__WALKS__", json.dumps(walks)).replace("__SPEECH_END__", json.dumps(os.path.join(VO, "speech_end.js")))
                .replace("__STAND_IN__", STAND_IN).replace("__SCENARIOS__", json.dumps(full)))
        return [json.loads(line) for line in node(code).splitlines()]

    def every_walk(self, **more):
        return [{"slug": slug, "browser": browser, **more} for slug in expected() for browser in ("chromium", "webkit")]

    def test_no_command_is_early_and_no_words_are_lost(self):
        for more, notes in (({}, 0), ({"slow": True}, 0), ({"noHelp": True}, 1)):
            scenarios = self.every_walk(**more)
            for sc, got in pairs(scenarios, self.walked(scenarios)):
                with self.subTest(**sc):
                    self.assertEqual(got["early"], [])
                    self.assertEqual(set(got["verdicts"]), {"right"})
                    # One wait after each command: two start the walk.
                    self.assertEqual(len(got["notes"]), notes * (len(expected()[sc["slug"]]) + 2))

    def test_a_clock_that_ticks_between_two_looks_stops_no_walk(self):
        scenarios = self.every_walk(ticks=True)
        for sc, got in pairs(scenarios, self.walked(scenarios)):
            with self.subTest(**sc):
                self.assertEqual(set(got["verdicts"]), {"right"})
        # quiet(1, 1) then makes no read at all, as in the first recording.
        folder, path = mutated("ear.quiet(20, 20)", "ear.quiet(1, 1)")
        try:
            with self.assertRaisesRegex(AssertionError, "the wait for the end of speech reads nothing"):
                self.walked(scenarios[:1], walks=path)
        finally:
            shutil.rmtree(folder)

    def test_the_last_rows_help_is_judged_though_it_comes_after_its_time(self):
        """It comes 3.2 s and more after the command, and the row is listened
        to for 3: right if it is the row's own, wrong if it is another's.
        Without the walk's last wait nothing would hear it."""
        scenarios = []
        for sc in self.every_walk(slow=True):
            rows = list(expected()[sc["slug"]])
            for role in ("slider", "button", "selectable text", "heading level 3", "selectable list item"):
                last = {**sc, "lastHelp": help_for(role)}
                scenarios += [(last, "right" if role == role_of(sc["slug"], rows[-1]) else "wrong"),
                              ({**last, "skip": len(rows) + 2}, "right")]
        got = self.walked([sc for sc, _ in scenarios])
        for (sc, verdict), one in pairs(scenarios, got):
            with self.subTest(**sc):
                self.assertEqual(one["early"], [])
                self.assertEqual(one["verdicts"], [*["right"] * (len(one["verdicts"]) - 1), verdict])
        self.assertEqual({v for _, v in scenarios}, {"right", "wrong"})

    def test_each_wait_left_out_is_caught(self):
        scenarios = [{**sc, "skip": n} for sc in self.every_walk(slow=True) for n in range(1, len(expected()[sc["slug"]]) + 2)]
        for sc, got in pairs(scenarios, self.walked(scenarios)):
            with self.subTest(**sc):
                self.assertIn(sc["skip"], got["early"])
                if sc["skip"] >= 2:
                    # Its words are lost, and its help alone is heard, late. The
                    # first row's command then follows the focus at once, whose
                    # words come in the row's time.
                    self.assertEqual(got["verdicts"][sc["skip"] - 2], "wrong" if sc["skip"] == 2 else "incomplete")

    def test_the_spec_gives_the_walk_no_end_of_its_own(self):
        with open(os.path.join(VO, "i14_scrolling_regions_vo.spec.js")) as f:
            spec = re.sub(r"//.*", "", f.read())
        self.assertNotIn("end:", spec)
        self.assertNotIn(".click(", spec)
        self.assertIn("readPhrase: lastPhrase,", spec)
        self.assertIn("note: waitLog('I14', ", spec)


@unittest.skipUnless(NODE, "needs node")
class EveryCommandIsSentWithGuidepupsCaptureOff(unittest.TestCase):
    def test_the_commands_of_each_walk(self):
        off, found = {"capture": False}, {"timeout": 10000}
        for slug, got in json.loads(node(COMMANDS.replace("__WALKS__", json.dumps(WALKS))).splitlines()[-1]).items():
            with self.subTest(slug=slug):
                start = {"good-controls-inside": "i14-good-controls-inside-save-booking", "good-sideways-cards": "i14-good-sideways-cards-alder",
                         "bad-text-box": "button Back"}.get(slug, f"i14-{slug}-open")
                away = [["pointer away", [500, 600]]] if slug == "bad-text-box" else []
                self.assertEqual(got["steps"], [["click heading Example", found], *away, [f"focus {start}", found],
                                                *[["act" if r == "opened" else "next", off] for r in got["rows"]]])

    def test_the_spec_sends_no_command_of_its_own(self):
        with open(os.path.join(VO, "i14_scrolling_regions_vo.spec.js")) as f:
            self.assertNotIn("voiceOver.", re.sub(r"//.*", "", f.read()))


def mutated(old, new, *more):
    """A copy of the walks file in a temporary folder beside it, with `old`
    replaced by `new` (which must be found once), and each further (old, new)
    pair in `more` likewise."""
    with open(WALKS) as f:
        text = f.read()
    for o, n in ((old, new), *more, *((f"from './{name}'", f"from {json.dumps(os.path.join(VO, name))}") for name in ("listener.js", "speech_end.js"))):
        if text.count(o) != 1:
            raise AssertionError(f"{text.count(o)} times in the walks file: {o!r}")
        text = text.replace(o, n)
    folder = tempfile.mkdtemp(dir=VO, prefix=".mutant-")
    path = os.path.join(folder, "i14_vo_walks.js")
    with open(path, "w") as f:
        f.write(text)
    return folder, path


@unittest.skipUnless(NODE and "I14_WALKS" not in os.environ, "needs node, and the walks file itself")
class TheTestsCatchABrokenWalk(unittest.TestCase):
    """Mutation checks on copies of the walks file: each break is one these
    tests catch."""

    def with_mutant(self, check, *pairs):
        folder, path = mutated(*pairs)
        try:
            return check(path)
        finally:
            shutil.rmtree(folder)

    def swept(self, old, new, **scenario):
        return self.with_mutant(lambda path: run_all([{"slug": "good-sideways-cards", "mode": "sweep", "pollMs": 500,
                                                       **scenario}], walks=path)[0], old, new)

    def test_holding_nothing_on_a_new_phrase_loses_it(self):
        got = self.swept("(late ? r.late : r.heard).push(phrase);\n        hold(r);",
                         "(late ? r.late : r.heard).push(phrase);",
                         phrases={"elm": [WRONG]}, observe={"in": "elm", "phrase": WRONG})
        self.assertNotEqual(got["missing"], [])

    def test_not_holding_after_a_reading_loses_it(self):
        got = self.swept("await observe[name](r.row);\n        hold(r);", "await observe[name](r.row);",
                         seen={"elm": {"focus": "nowhere"}}, observe={"in": "elm", "reading": "focus"})
        self.assertNotEqual(got["missing"], [])

    def test_ignoring_late_speech_lets_it_pass(self):
        got = self.swept("closed ? lateFault(slug, row, late, silent) : null", "null",
                         late={"elm": WRONG}, observe={"in": "elm", "phrase": WRONG})
        self.assertIsNone(got["firstWrong"])

    def test_counting_a_notification_or_a_hint_as_speech_makes_a_late_hint_wrong(self):
        for heard in (NOTE, help_for("button")):
            row = {"slug": "good-sideways-cards", "phrases": {"elm": [heard]}, "late": {"elm": help_for("slider")}}
            with self.subTest(heard=heard):
                got = self.with_mutant(lambda path: run_all([row], walks=path)[0],
                                       "heardOf(heard.filter((p) => mixedNotification([p]) === null)).length === 0", "heard.length === 0")
                self.assertIn("[verdict wrong]", record_of(got, "good-sideways-cards", "elm"))

    def test_silence_that_is_final_as_the_row_closes_makes_a_late_hint_wrong(self):
        late = {"slug": "good-sideways-cards", "phrases": {"elm": []}, "late": {"elm": help_for("button")}}
        for old, new, verdict in (("closed && (ended || heard.length > 0)", "closed", "wrong"),
                                  ("silent ? [...heard, ...late] : heard", "heard", "wrong"), ("const silent = closed &&", "const silent = closed &&", "incomplete")):
            with self.subTest(new=new):
                got = self.with_mutant(lambda path: run_all([late], walks=path)[0], old, new)
                self.assertIn(f"[verdict {verdict}]", record_of(got, "good-sideways-cards", "elm"))

    def test_closing_a_row_whose_command_failed_makes_it_a_silent_wrong(self):
        got = self.swept("      }), listenMs(r.row));\n      r.closed = true;",
                         "      }), listenMs(r.row)).catch((e) => { r.closed = true; r.ended = true; hold(r); throw e; });\n      r.closed = true;")
        self.assertNotEqual(got["early"], [])

    def test_a_reading_that_leaves_an_edge_out_says_a_hidden_part_is_in_view(self):
        viewport = "[Math.max(a.left, 0), Math.max(a.top, 0), Math.min(a.right, innerWidth), Math.min(a.bottom, innerHeight)]"
        for why, old, new in (
                ("a row cut by the page round it", "let v = found[0].parentElement; v; v = v.parentElement",
                 "let v = found[0].parentElement; v && !views; v = v.parentElement"),
                ("a card cut from below", "Math.min(bottom, b.bottom)", "bottom"),
                ("a card cut from above", "Math.max(top, b.top)", "top"),
                ("a Save button cut from the left", "Math.max(left, b.left)", "left"),
                ("a Save button cut from the right", "Math.min(right, b.right)", "right")):
            with self.subTest(why):
                got = self.with_mutant(lambda path: in_sight([320, 640], (why,), walks=path), old, new)
                self.assertEqual(got, {why: "yes"})
        # The body clips at the viewport as well, so both are taken out.
        for why in [w for w in SIGHT if "viewport" in w]:
            with self.subTest(why):
                got = self.with_mutant(lambda path: in_sight([320, 640], (why,), walks=path),
                                       viewport, "[a.left, a.top, a.right, a.bottom]",
                                       ("if (overflow === 'visible') continue;",
                                        "if (overflow === 'visible' || v === document.body) continue;"))
                self.assertEqual(got, {why: "yes"})

    def test_not_judging_the_order_after_a_notification_lets_a_repeat_pass(self):
        heard = [MIXED, "Elm button", "Elm button"]
        self.assertEqual(self.with_mutant(lambda path: judge("good-sideways-cards", "elm", heard, walks=path),
                                          "if (!lists.some((l) => isWithin(clean, l)))", "if (false)"),
                         "incomplete-notification")

    def test_a_judge_that_ignores_missing_speech_lets_a_silent_row_pass(self):
        self.assertEqual(self.with_mutant(lambda path: judge("good-sideways-cards", "elm", [], walks=path),
                                          "a.length === b.length && a.every((x, i) => x === b[i]);\n",
                                          "a.every((x, i) => !(i in b) || x === b[i]);\n"), "right")
        self.assertEqual(judge("good-sideways-cards", "elm", []), "wrong")

    def test_a_judge_that_ignores_extra_speech_lets_it_pass(self):
        # Three checks refuse it, each enough alone: a phrase in none of the
        # row's lists, phrases out of a list's order, and phrases that start
        # none of them.
        heard = ["Elm button", "group"]
        self.assertEqual(self.with_mutant(lambda path: judge_so_far("good-sideways-cards", "elm", heard, walks=path),
                                          "a.length <= b.length && a.every((x, i) => x === b[i]);\n",
                                          "a.every((x, i) => !(i in b) || x === b[i]);\n",
                                          ("clean.find((p) => !lists.some((l) => l.includes(p)))", "undefined"),
                                          ("if (!lists.some((l) => isWithin(clean, l)))", "if (false)")), "incomplete")
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", heard), "wrong")


if __name__ == "__main__":
    unittest.main()

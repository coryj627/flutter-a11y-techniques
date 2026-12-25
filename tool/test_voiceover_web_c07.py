"""C07's web VoiceOver walk through tool/voiceover_web.py, with every
attempt kept.

`walk` in web_tests/vo/c07_vo_walks.js, which the spec runs with VoiceOver
and the page, judges each phrase as listener.js hands it on and holds what is
already wrong (keepAttempts' `log.hold`) at once. These tests run that same
walk with node, on the stand-in clock of tool/test_vo_listener.py: with each
call it awaits slow, and failing, in turn, and with a wrong phrase at every
moment of it; each run followed by a second attempt in which every row of
every example is right; and feed the lines to the tool. Wrong speech and any
failure must fail the run although the retry passes; right speech and a
failure is incomplete, and the retry rescues it. No process is started for
the tool, as in tool/test_voiceover_web_attempt_records.py, whose helpers are
used.

The speech is made up from the walk's own forms, which are what the
recording heard (docs/evidence/C07/voiceover-web.md); the recording itself is
walked again too."""
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("C07_WALKS", os.path.join(VO, "c07_vo_walks.js"))
ALL = ["good-material", "good-scrollable-icons", "bad-no-selected-state", "bad-panel-merged",
       "bad-cupertino-tab-bar"]

# A hint that may come in any example, and on the last tab by which the walk
# knows that the tab's words are no longer the last phrase.
HINT = "You are currently on a group, inside of web content."
TAB_HINT = "You are currently on a tab, 3 of 3. To select this option, press Control-Option-Space."
# Hints of stops that C07 does not have. A list's names two key commands
# (docs/evidence/probes/s08).
LIST = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow"
NOT_HERE = [LIST, f"{LIST}.", f"You are currently on a list, inside of web content. {LIST}",
            f"You are currently on a list, inside of web content. {LIST}. To exit this web area, "
            "press Control-Option-Shift-Up Arrow.",
            "You are currently on a selectable list item.", "You are currently on a selected radio button, 1 of 4."]

# Runs the walk of one example for each scenario of a list, and prints one
# line for each. Each command says its step's phrases, one a poll from its
# end ('' clears the last), and the last tab's its hint after them. The
# scenario: `replace`, other phrases for a step; `late`, what is said after
# a step's closing read; `during`, what is said while its command still runs,
# which then takes one poll for each; `fails`, the steps whose command then
# fails, its phrases said all the same; `extra`, moves after the last step;
# `showing`, the line; `delay`, how long after its command each step speaks,
# and `hints`, how long after that its hint comes, in ms; `slow`, [a call's
# name, ms], and `fail`, a call's name, the first of that name; `insert` as
# the stand-in's, its `at` counted from when the call named `from` began.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of `phrase` from the
# step `in` on (after a read of `after`, if given), the read that closed the
# step `silence`, in which nothing was said, or the reading of the line. In
# each run it is looked for again: a read or a wait that fails does not end
# a row, so it may still come.
#
# `mode` "moments" says `x` at every moment of the walk, with each command
# and the reading of the line slow, and failing (with `polls`, reads and
# waits too), and checks that it is shown at one step, the right one, and
# that row wrong; or, with `harmless`, that no row is wrong for it.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
const HINT = __HINT__;
const COMMANDS = ['focusFirst', 'previous', 'next', 'act'];
const isAction = (c) => COMMANDS.includes(c.name);
const msOf = (step) => (['start', 'change'].includes(step) ? 3000 : 2000);
const rowNamed = (step) => (step.startsWith('tab') ? 'tabs' : step.startsWith('panel') ? 'panel' : step === 'live' ? 'change' : step);
for (const sc of __SCENARIOS__) {
const slug = sc.slug;
const n = w.tabMoves(slug);
const has = (r) => w.rows(slug).includes(r);
const steps = [['start', [w.startForms(slug)[0]]]];
if (has('back')) steps.push(['back', [w.backForms(slug)[0]]]);
for (let i = 0; i < n; i++) steps.push([`tab${i}`, w.moveForms(slug, i)]);
if (sc.hints === undefined) steps.at(-1)[1] = [...steps.at(-1)[1], HINT];
steps.push(['change', w.changeForms(slug)], ['live', w.liveForms(slug)]);
if (has('panel')) w.panelParts(slug).forEach((p, i) => steps.push([`panel${i}`, [p]]));
for (const [k, said] of Object.entries(sc.replace ?? {})) steps.find(([name]) => name === k)[1] = said;
steps.push(...(sc.extra ?? []));

async function run(fail, more = {}) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', slug);
  const opts = { fail, pollMs: sc.pollMs, ...more };
  const vo = standIn(opts);
  const poll = (opts.pollMs ?? 50) + (opts.readMs ?? 0);
  // `firstWrong`: the last call before a wrong record was first held or
  // printed; `printed`: the last call before each row was printed.
  let firstWrong = null; const printed = [];
  const see = (l) => { if (firstWrong === null && l.includes('[verdict wrong]')) firstWrong = vo.calls.length - 1; };
  const { hold, print } = log;
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); printed.push([k, vo.calls.length - 1]); print(l, k); };
  let step = -1;
  // Each phrase halfway between two reads.
  const sayAll = (phrases, from = 0) => phrases.forEach((p, i) => vo.say(p, from + i * (opts.gap ?? poll) + 0.5 * poll));
  const command = (name) => vo.call(name, async () => {
    const [k, said] = steps[++step] ?? ['', []];
    const during = sc.during?.[k] ?? [];
    sayAll(during);
    if (during.length) await vo.sleep(during.length * poll);
    sayAll(said, sc.delay);
    if (sc.hints !== undefined) sayAll([HINT], (sc.delay ?? 0) + sc.hints);
    sayAll(sc.late?.[k] ?? [], msOf(k));
    if (sc.fails?.includes(k)) throw new Error(`${k} failed`);
  });
  let error = 'the test failed'; let judged = null;
  try {
    judged = await vo.run(w.walk({
      browser: 'chromium', slug, log, now: vo.now, readPhrase: vo.readPhrase, wait: vo.wait,
      focusFirst: command('focusFirst'), previous: command('previous'), next: command('next'), act: command('act'),
      readShowing: vo.call('readShowing', () => sc.showing ?? `Showing: ${w.last(slug).name}`),
    }));
  } catch (e) { error = e.message; }
  await hook({}, { status: error === 'the test failed' && firstWrong === null ? 'passed' : 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rows(s)) l.print(w.record('chromium', `${s}-${r}`, ['x'], { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, vo, firstWrong, printed, judged, error, end: vo.now() };
}
const isWrong = (r) => r.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
const seenIn = (calls) => {
  const { phrase, silence, showing, after } = sc.observe ?? {};
  if (showing) return calls.findIndex((c) => c.name === 'readShowing' && !c.failed);
  // The change is judged silent once the move after it has closed.
  const step = silence === 'change' ? 'live' : silence ?? sc.observe?.in;
  const from = calls.filter(isAction)[steps.findIndex(([k]) => k === step)];
  if (!from) return -1;
  if (silence !== undefined) {
    const at = calls.findIndex((c, i) => i > calls.indexOf(from) && c.name === 'read' && c.began >= from.ended + msOf(step));
    return calls.slice(0, at + 1).some((c) => c.failed) ? -1 : at;
  }
  const heard = (p, since) => calls.findIndex((c, i) => i > since && c.name === 'read' && !c.failed && c.gave === p);
  const first = after === undefined ? calls.indexOf(from) : heard(after, calls.indexOf(from));
  return first < 0 ? -1 : heard(phrase, first);
};
if (sc.mode === 'sweep') {
  const full = await run(null);
  const seen = seenIn(full.vo.calls);
  const missing = []; const early = []; let after = null;
  for (let i = 0; i < full.vo.calls.length; i++) {
    const got = await run(i);
    const saw = seenIn(got.vo.calls) >= 0;
    if (saw && !isWrong(got)) missing.push([i, full.vo.calls[i].name]);
    if (!saw && isWrong(got)) early.push([i, full.vo.calls[i].name]);
    if (i === seen + 1) after = got.lines;
  }
  console.log(JSON.stringify({ n: full.vo.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: after ?? full.lines }));
} else if (sc.mode === 'moments') {
  // As in the listener's own sweep: one wait and two reads. The last tab's
  // hint comes so long after its words that `x` cannot stand in for both.
  const time = { pollMs: 500, readMs: 100, looks: 'turns', gap: 2200 };
  const plain = (await run(null, time)).vo.calls;
  const ways = [{}];
  plain.forEach((c, i) => {
    if (c.name !== 'read' && c.name !== 'wait') ways.push({ fail: i }, { slow: { call: i, ms: 4000 } });
    else if (sc.polls) ways.push({ fail: i });
  });
  const bad = []; let ran = 0; const kept = {};
  for (const way of ways) {
    const name = way.fail !== undefined ? plain[way.fail].name : null;
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      const insert = { at, phrase: sc.x, stands: name === 'read' ? 1300 : 700 };
      const got = await run(way.fail ?? null, { ...time, slow: way.slow, insert });
      end = got.end; ran += 1;
      const mine = got.lines.filter((l) => l.includes('[attempt 1]'));
      const say = (what) => bad.push([what, way, name, at, mine]);
      const verdict = {}; const found = [];
      for (const l of mine.filter((line) => line.includes(' [verdict '))) {
        const key = l.split(' [verdict ')[0].split('-').at(-1);
        verdict[key] = l.split(' [verdict ')[1].split(']')[0];
        const shown = l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0];
        const parts = key === 'change' ? shown.split('; a move after: ') : ['tabs', 'panel'].includes(key) ? shown.split('; ') : [shown];
        parts.forEach((part, i) => {
          const step = key === 'change' ? ['change', 'live'][i] : key === 'tabs' ? `tab${i}` : key === 'panel' ? `panel${i}` : key;
          for (let k = part.split(sc.x).length - 1; k > 0; k--) found.push(step);
        });
      }
      if (sc.harmless) {
        if (isWrong(got)) say('wrong');
        if (name === null && w.rows(slug).some((r) => verdict[r] !== 'right')) say('not right');
        continue;
      }
      const row = rowOf(got.vo.calls, isAction, insert);
      const last = got.vo.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      // Every row, its command failed or not, is listened to for 2 s or more.
      if (row === null && last && at <= last.ended + (last.name === 'readShowing' ? 0 : 2000)) say('no read heard it');
      const want = row === null || row < 0 ? [] : [steps[row][0]];
      if (found.join() !== want.join()) say(`at ${found}, not ${want}`);
      const judged = want.length > 0;
      if (judged && verdict[rowNamed(want[0])] !== 'wrong') say('not wrong');
      if (!judged && isWrong(got)) say('wrong, and not heard');
      if (judged) kept[`${want[0]} ${name}`] ??= { row: rowNamed(want[0]), lines: got.lines };
    }
  }
  console.log(JSON.stringify({ ran, ways: ways.length, nBad: bad.length, bad: bad.slice(0, 3), kept: Object.values(kept) }));
} else {
  const plain = sc.slow || sc.fail || sc.insert?.from ? (await run(null)).vo.calls : [];
  const nth = (name) => plain.findIndex((c) => c.name === name);
  const got = await run(sc.fail ? nth(sc.fail) : null, {
    slow: sc.slow && { call: nth(sc.slow[0]), ms: sc.slow[1] },
    insert: sc.insert && { ...sc.insert, at: sc.insert.at + (sc.insert.from ? plain[nth(sc.insert.from)].began : 0) },
  });
  console.log(JSON.stringify({ lines: got.lines, judged: got.judged, error: got.error, printed: got.printed, calls: got.vo.calls.map((c) => c.name) }));
}
}
"""


def walks(scenarios):
    """What each scenario gave, all run by one node process, each with a passing retry after it."""
    code = (RUNNER.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__STAND_IN__", STAND_IN)
            .replace("__HINT__", json.dumps(HINT))
            .replace("__SCENARIOS__", json.dumps(scenarios)))
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=False,
                         timeout=300)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:] or f"node ended with {out.returncode}")
    return [json.loads(line) for line in out.stdout.splitlines()]


def walk(slug, **scenario):
    return walks([{"slug": slug, **scenario}])[0]


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", f"import * as w from {json.dumps(WALKS)};\n{code}"],
                         capture_output=True, text=True, check=True, timeout=60)
    return out.stdout.strip()


def first_attempt(got):
    return [l for l in got["lines"] if "[attempt 1]" in l]


def verdicts(got):
    """The first attempt's verdict per row, as printed."""
    return {l.split(" [verdict ")[0].split("-")[-1]: l.split(" [verdict ")[1].split("]")[0]
            for l in first_attempt(got) if " [verdict " in l}


class WalkCase(unittest.TestCase):
    def assert_right(self, got):
        self.assertEqual({j["verdict"] for j in (got["judged"] or {"stopped": {"verdict": got["error"]}}).values()},
                         {"right"}, got["lines"][:6])

    def assert_fails(self, got, slug, row):
        """Wrong, whatever came after it, and then a passing retry: Result FAIL."""
        text, status = generate("C07", got["lines"], returncode=0, failed=[slug])
        self.assertEqual((result(text).split(" (")[0], status), ("Result: FAIL", 1), first_attempt(got))
        self.assertIn("| 1 | wrong |", retried(text))
        self.assertEqual(verdicts(got).get(row), "wrong", first_attempt(got))

    def assert_rescued(self, got, slug, row):
        text, status = generate("C07", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertNotIn("wrong", verdicts(got).values(), first_attempt(got))
        self.assertEqual(verdicts(got).get(row, "incomplete"), "incomplete", first_attempt(got))
        # Of the row, or, where nothing was held of it, of the attempt.
        self.assertRegex(retried(text), r"\| 1 \| incomplete( \(aborted\))? \|")


def row_of(step):
    return "tabs" if step.startswith("tab") else "panel" if step.startswith("panel") else "change" if step == "live" else step


@unittest.skipUnless(NODE, "needs node")
class ARightWalk(WalkCase):
    def test_every_example_ends_with_each_row_right(self):
        for slug in ALL:
            with self.subTest(slug):
                got = walk(slug)
                self.assert_right(got)
                self.assertEqual(len(first_attempt(got)), 3 if slug == "bad-cupertino-tab-bar" else 5)
                self.assertEqual(sorted(set(got["calls"])), sorted(
                    ["act", "focusFirst", "next", "previous", "read", "readShowing", "wait"]))

    def test_with_speech_and_hints_delayed(self):
        # Words near the end of their row, and hints in it, in the next one
        # or while the walk waits for the last tab's.
        for delay, hints in ((0, 300), (1500, 300), (1500, 700), (1900, 200), (1900, 1000), (0, 9000)):
            with self.subTest(delay=delay, hints=hints):
                for got in walks([{"slug": slug, "delay": delay, "hints": hints} for slug in ALL]):
                    self.assert_right(got)

    def test_a_row_is_printed_as_the_next_begins_before_its_command(self):
        for slug in ALL:
            with self.subTest(slug):
                got = walk(slug)
                for row, after in got["printed"][:-1]:
                    self.assertEqual(got["calls"][after], "read", row)
                    self.assertIn(got["calls"][after + 1], ("previous", "next", "act"), row)
                self.assertEqual(got["printed"][-1][1], len(got["calls"]) - 1)

    def test_what_is_said_until_the_start_is_quiet_is_the_starts(self):
        # 2 s with nothing new, for 10 s at most, after the row's own 3 s.
        talk = [HINT, TAB_HINT] * 200
        for before, row in (([""] * 36, "start"), ([""] * 44, "back"), (talk[:196], "start"), (talk[:204], "back")):
            with self.subTest(row=row, polls=len(before)):
                got = walk("good-material", late={"start": [*before, "Back button"]})
                self.assertEqual([r for r, v in verdicts(got).items() if v == "wrong"], [row], first_attempt(got))

    def test_a_panel_row_that_is_wrong_goes_no_further(self):
        got = walk("good-material", replace={"panel1": ["Back button"]})
        self.assertEqual(got["calls"].count("next"), 3 + 2)

    def test_no_failure_of_it_is_wrong_and_the_retry_rescues_it(self):
        for slug in ALL:
            with self.subTest(slug):
                got = walk(slug, mode="sweep", pollMs=250)
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 150)
        got = walk("good-material", fail="readShowing")
        self.assert_rescued(got, "good-material", "change")
        self.assertIn("then (not read)", "".join(first_attempt(got)))


@unittest.skipUnless(NODE, "needs node")
class TheRecordingWalkedAgain(WalkCase):
    """docs/evidence/C07/voiceover-web.md, said again to the present walk."""

    def test_every_row_comes_out_as_recorded(self):
        with open(os.path.join(VO, "..", "..", "docs", "evidence", "C07", "voiceover-web.md"), encoding="utf-8") as f:
            cells = dict(re.findall(r"^\| `([a-z-]+)` \| (.*) \|$", f.read(), flags=re.M))
        self.assertEqual(len(cells), 23)
        for slug in ALL:
            mine = {k[len(slug) + 1:]: v for k, v in cells.items() if k.startswith(f"{slug}-")}
            said = {"tabs": [], "panel": []}
            for row, cell in mine.items():
                spoken = re.split(r" \((?:right|wrong|incomplete): ", cell)[0]
                if row in said:
                    for i, move in enumerate(spoken.split("; ")):
                        said[f"{row[:-1] if row == 'tabs' else row}{i}"] = move.split(": ", 1)[1]
                elif row == "change":
                    said["change"], showing, said["live"] = re.fullmatch(
                        r"(.*); then (.*); a move after: (.*)", spoken).groups()
                else:
                    said[row] = spoken
            del said["tabs"], said["panel"]
            phrases = {k: [] if v == "(nothing new)" else v.split(" / ") for k, v in said.items()}
            late = "later: "
            got = walk(slug, showing=showing, delay=100,
                       replace={k: [p for p in v if not p.startswith(late)] for k, v in phrases.items()},
                       late={k: [p[len(late):] for p in v if p.startswith(late)] for k, v in phrases.items()})
            again = {l.split(" [verdict ")[0].split(f"{slug}-")[1]: l.split(" | ", 1)[1] for l in first_attempt(got)}
            with self.subTest(slug):
                self.assertEqual(set(verdicts(got).values()), {"right"}, first_attempt(got))
                if slug == "bad-cupertino-tab-bar":
                    # Recorded before that change was judged: what was heard is the same.
                    for rows in (again, mine):
                        rows["change"] = rows["change"].split(" (right: ")[0]
                self.assertEqual(again, mine)


@unittest.skipUnless(NODE, "needs node")
class APhraseSaidAtAnyMoment(WalkCase):
    """As in tool/test_vo_listener.py, through C07's own walk: at every
    moment, with every command and the reading of the line slow and failing,
    and every read and wait failing."""

    def test_a_wrong_phrase_is_at_the_right_step_and_fails_the_run(self):
        for slug in ALL:
            with self.subTest(slug):
                got = walk(slug, mode="moments", x="Zebra button", every=290,
                           polls=slug in ("bad-no-selected-state", "bad-cupertino-tab-bar"))
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["ran"], 1000)
                self.assertGreater(len(got["kept"]), 5)
                for one in got["kept"]:
                    self.assert_fails(one, slug, one["row"])

    def test_a_hint_is_no_fault(self):
        for slug in ALL:
            with self.subTest(slug):
                got = walk(slug, mode="moments", x=HINT, harmless=True, every=290)
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["ran"], 1000)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    """For each wrong observation: it is held at once; whichever call then
    fails, the attempt is wrong if it was still made, and not wrong if it was
    not; and a failure right after it, followed by a passing retry, gives
    Result FAIL."""

    def check(self, slug, step, said, **scenario):
        """`said` in place of what `step` says, its last phrase the wrong one; None: `scenario` says it."""
        if said is not None:
            scenario = {"replace": {step: said}, "observe": {"phrase": said[-1], "in": step} if said else {"silence": step},
                        **scenario}
        got = walk(slug, mode="sweep", pollMs=250, **scenario)
        self.assertGreater(got["seen"], 0, "the wrong observation was not made")
        # A row found silent is judged when its closing read has ended, just
        # after the listener has called its next wait: before the next read.
        self.assertEqual(got["firstWrong"], got["seen"] + ("silence" in scenario["observe"]), "held at once")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        self.assert_fails(got, slug, row_of(step))

    def test_a_wrong_phrase_in_each_capture(self):
        for action in ("start", "back", "tab0", "tab2", "change", "live", "panel0", "panel1", "panel2", "panel4"):
            with self.subTest(action):
                self.check("good-material", action, ["Back button"])

    def test_a_wrong_phrase_after_a_right_one(self):
        self.check("good-material", "tab1", ["Activity tab 2 of 3", "Back button"])

    def test_each_capture_that_says_nothing(self):
        # The change is judged for silence only once the move after it has
        # shown that it was heard live; that move is never wrong for it.
        for action in ("start", "back", "tab1", "change", "panel1"):
            with self.subTest(action):
                self.check("good-material", action, [])
        self.check("bad-cupertino-tab-bar", "change", [])

    def test_an_announced_state_where_there_is_none(self):
        self.check("bad-no-selected-state", "tab0", ["Overview selected button"])
        self.check("bad-no-selected-state", "change", ["selected"])
        self.check("bad-cupertino-tab-bar", "tab1", ["Overview tab 1 of 3"])

    def test_a_panel_whose_parts_are_apart_where_they_are_merged(self):
        self.check("bad-panel-merged", "panel2", ["Files tab panel"])

    def test_a_wrong_phrase_after_each_capture_ended(self):
        # Heard in quiet() after the start, while the walk waits for the hint
        # after the last tab or reads the line, by the read before the next
        # action, and by the last read of all.
        for slug, actions in (("good-material", ("start", "back", "tab0", "tab2", "change", "live", "panel0", "panel4")),
                              ("bad-cupertino-tab-bar", ("start", "tab0", "tab3", "change", "live"))):
            for action in actions:
                with self.subTest(f"{slug} {action}"):
                    self.check(slug, action, None, late={action: ["Back button"]},
                               observe={"phrase": "Back button", "in": action})

    def test_a_state_announced_late_where_there_is_none(self):
        self.check("bad-no-selected-state", "change", None, late={"change": ["selected"]},
                   observe={"phrase": "selected", "in": "change"})

    def test_the_tab_said_again_for_a_change_that_must_be_silent(self):
        # After the hint, and with no hint but an empty read between.
        self.check("bad-no-selected-state", "change", ["Files button"])
        self.check("bad-no-selected-state", "change", None, replace={"tab2": ["Files button"], "change": ["", "Files button"]},
                   observe={"phrase": "Files button", "in": "change", "after": ""})

    def test_a_line_that_names_a_tab_the_walk_was_not_on(self):
        for slug, line in (("good-material", "Showing: Activity"), ("bad-no-selected-state", "Showing: Activity"),
                           ("good-scrollable-icons", "Showing: Files")):
            with self.subTest(slug):
                self.check(slug, "change", None, observe={"showing": True}, showing=line)

    def test_a_state_announced_for_a_tab_that_did_not_open(self):
        self.check("good-material", "change", None, observe={"showing": True}, showing="Showing: Overview")


@unittest.skipUnless(NODE, "needs node")
class ACaptureThatMissedSomething(WalkCase):
    """A row that is neither right nor wrong: incomplete, which a retry
    rescues."""

    def incomplete(self, row, slug, **scenario):
        got = walk(slug, **scenario)
        self.assertEqual(got["judged"][row]["verdict"], "incomplete", got["judged"][row])
        others = {k: j["verdict"] for k, j in got["judged"].items() if k != row}
        self.assertEqual(set(others.values()), {"right"}, others)
        self.assert_rescued(got, slug, row)
        return got["judged"][row]["reason"]

    def test_a_move_that_heard_only_the_hint(self):
        for row, action in (("start", "start"), ("back", "back"), ("tabs", "tab1"), ("panel", "panel1"),
                            ("panel", "panel4")):
            with self.subTest(action):
                self.assertIn("only VoiceOver's hint", self.incomplete(row, "good-material", replace={action: [HINT]}))

    def test_a_hint_that_names_another_role_is_wrong_and_never_cut_in_two(self):
        words = "Activity tab, 2 of 3"
        for hint in NOT_HERE:
            for said in ([hint], [words, hint], [f"{words} {hint}"], [f"{hint} {words}"]):
                with self.subTest(said):
                    judged = walk("good-material", replace={"tab1": said})["judged"]["tabs"]
                    self.assertEqual(judged["verdict"], "wrong")
                    self.assertRegex(judged["reason"], r'^move 2: "(You are currently|To move) .* names what is not here$')
        # What stands beside a hint is judged as ever.
        got = walk("good-material", replace={"tab1": [f"{TAB_HINT} Garden button 2 of 3"]})
        self.assertIn('"Garden button 2 of 3" is none of', got["judged"]["tabs"]["reason"])

    def test_the_words_said_after_its_capture_do_not_supply_it(self):
        self.incomplete("tabs", "good-material", replace={"tab1": [HINT]}, late={"tab1": ["Activity tab 2 of 3"]})
        self.incomplete("panel", "good-material", replace={"panel1": [HINT]}, late={"panel1": ["end of Project Fern group"]})
        judged = walk("good-material", replace={"tab1": []}, late={"tab1": ["Activity tab 2 of 3"]})["judged"]
        self.assertEqual(judged["tabs"]["verdict"], "wrong")

    def test_silence_that_cannot_be_told_from_a_repeat(self):
        # No hint came on the last tab, so its own words are the last phrase:
        # said again for the change, they read as nothing new.
        words = "Files button"
        for said in ([], [words]):
            with self.subTest(said):
                reason = self.incomplete("change", "bad-no-selected-state", replace={"tab2": [words], "change": said})
                self.assertIn("a repeat could not be told from silence", reason)

    def test_the_hint_is_waited_for(self):
        # 10 s after the last tab's row has closed, and no longer.
        slug, words = "bad-no-selected-state", ["Files button"]
        for after in (["", HINT], [""] * 190 + [HINT]):
            self.assert_right(walk(slug, replace={"tab2": words}, late={"tab2": [*words, *after]}))
        got = walk(slug, replace={"tab2": words}, late={"tab2": [*words * 210, HINT]})
        self.assertEqual(got["judged"]["change"]["verdict"], "incomplete", got["judged"])

    def test_a_press_that_opened_nothing_and_said_nothing(self):
        reason = self.incomplete("change", "good-material", replace={"change": []}, showing="Showing: Overview")
        self.assertIn('the tab was not opened: "Showing: Overview"', reason)


@unittest.skipUnless(NODE, "needs node")
class TheChange(WalkCase):
    def verdict(self, slug, **scenario):
        return walk(slug, **scenario)["judged"]["change"]["verdict"]

    def test_a_silent_change(self):
        # Wrong where VoiceOver has something to say, once the move after it
        # was heard; and what bad-no-selected-state must be.
        for slug in ALL:
            with self.subTest(slug):
                mute = slug == "bad-no-selected-state"
                self.assertEqual(self.verdict(slug, replace={"change": []}), "right" if mute else "wrong")
                # Another hint than the one before it, which would read as nothing new.
                hint = "You are currently on a group."
                self.assertEqual(self.verdict(slug, replace={"change": [hint]}), "right" if mute else "incomplete")
                self.assertEqual(self.verdict(slug, replace={"change": [], "live": []}), "incomplete")

    def test_an_empty_read_before_it_tells_silence_from_a_repeat(self):
        slug, words = "bad-no-selected-state", "Files button"
        silent, again = (g["judged"]["change"] for g in walks([
            {"slug": slug, "replace": {"tab2": [words, ""], "change": said}} for said in ([], [words])]))
        self.assertEqual(silent["verdict"], "right", silent)
        self.assertEqual((again["verdict"], again["reason"]), ("wrong", f'the change was announced: "{words}"'))

    def test_the_change_in_a_cupertino_tab_bar(self):
        slug = "bad-cupertino-tab-bar"
        self.assertEqual(self.verdict(slug, replace={"change": ["selected"]}), "wrong")
        self.assertEqual(self.verdict(slug, replace={"live": ["Activity Tab 2 of 3 button"]}), "wrong")
        self.assertEqual(self.verdict(slug, showing="Showing: Overview"), "incomplete")
        self.assertEqual(self.verdict(slug, showing="Showing: Activity"), "wrong")

    def test_the_line_is_held_as_soon_as_it_is_read(self):
        # The walk stops at the next command.
        got = walk("good-material", replace={"change": []}, showing="Showing: Overview", fails=["live"])
        held = [l for l in first_attempt(got) if "good-material-change" in l]
        self.assertEqual(len(held), 1, got["lines"])
        self.assertIn("; then Showing: Overview", held[0])

    def test_speech_while_the_line_is_read(self):
        # Said and replaced while that call is pending, which may then fail.
        for slug, wrong in (("good-material", "Back button"), ("bad-no-selected-state", "Files button")):
            for more in ({}, {"fail": "readShowing"}):
                with self.subTest(slug=slug, more=more):
                    got = walk(slug, slow=["readShowing", 400], **more,
                               insert={"from": "readShowing", "at": 120, "phrase": wrong, "stands": 50})
                    self.assertIn(f"later: {wrong}", "".join(first_attempt(got)))
                    self.assert_fails(got, slug, "change")


def steps_of(slug):
    """The walk's actions, by name, with the row each belongs to."""
    tabs = {"good-scrollable-icons": 5, "bad-cupertino-tab-bar": 4}.get(slug, 3)
    out = [("start", "start")] + [(f"tab{i}", "tabs") for i in range(tabs)] + [("change", "change"), ("live", "change")]
    if slug != "bad-cupertino-tab-bar":
        parts = 3 if slug == "bad-panel-merged" else 5
        out += [("back", "back")] + [(f"panel{i}", "panel") for i in range(parts)]
    return out


@unittest.skipUnless(NODE, "needs node")
class AFinishedWrongIsNeverWeakened(WalkCase):
    """Once a capture has ended wrong, nothing said after it changes that:
    not a notification alone, nor one mixed with page speech, nor a hint,
    nor the row's own words. Each walk is followed by a passing retry, and
    the run must fail."""

    NOTE = "Claude, Done, The task finished group To open the notifications menu, press Control-Option-N."

    def late_kinds(self, words):
        return {"nothing": None, "a notification": [self.NOTE], "one mixed with page speech": [f"{words} {self.NOTE} x"],
                "a hint": [HINT], "its own words": [words]}

    def words(self, slug, action):
        return node("const slug = %s, a = %s; const f = a === 'start' ? w.startForms(slug)[0] : a === 'back' ? w.backForms(slug)[0]"
                    " : a.startsWith('tab') ? w.moveForms(slug, Number(a.slice(3)))[0] : a === 'change' ? w.changeForms(slug)[0]"
                    " : a === 'live' ? w.liveForms(slug)[0] : w.panelParts(slug)[Number(a.slice(5))];"
                    " console.log(f ?? 'Files button');" % (json.dumps(slug), json.dumps(action)))

    def fail(self, scenarios):
        self.assertTrue(scenarios)
        for sc, got in zip(scenarios, walks([s for _, s in scenarios])):
            what, scenario, row = *sc, sc[0].split(": ")[0].split(" ")[1]
            with self.subTest(what):
                self.assert_fails(got, scenario["slug"], row)

    def cases(self, slug, row, what, scenario, late_after, words):
        for kind, said in self.late_kinds(words).items():
            for at in (late_after if said else late_after[:1]):
                yield (f"{slug} {row}: {what}, then {kind} after {at}",
                       {"slug": slug, **scenario, **({"late": {at: said}} if said else {})})

    def test_silence_and_wrong_speech_in_every_capture(self):
        out = []
        for slug in ALL:
            for action, row in steps_of(slug):
                words = self.words(slug, action)
                after = ["change", "live"] if action == "change" else [action]
                # The move after the change, silent, is incomplete, and so is
                # the change then; bad-no-selected-state's says nothing.
                if action != "live" and (slug, action) != ("bad-no-selected-state", "change"):
                    out += self.cases(slug, row, f"{action} silent", {"replace": {action: []}}, after, words)
                out += self.cases(slug, row, f"{action} wrong", {"replace": {action: ["Back button"]}}, after, words)
        self.assertGreater(len(out), 200)
        self.fail(out)

    def test_a_line_that_names_another_section(self):
        self.fail([c for slug in ALL for c in self.cases(
            slug, "change", "the wrong line", {"showing": f"Showing: {'Files' if slug == 'good-scrollable-icons' else 'Activity'}"},
            ["change", "live"], self.words(slug, "change"))])

    def test_a_panel_part_that_never_came(self):
        for slug in ("good-material", "good-scrollable-icons", "bad-no-selected-state"):
            self.fail(list(self.cases(slug, "panel", "an unnamed group in its place", {"replace": {"panel3": ["group"]}},
                                      ["panel3"], self.words(slug, "panel3"))))


@unittest.skipUnless(NODE, "needs node")
class SpeechWhileTheCommandRuns(WalkCase):
    """A command takes time, and may fail, with the key sent or not; and
    VoiceOver may speak and speak again meanwhile."""

    def each(self, scenario, check):
        """check(slug, action, row, what it gave) for scenario(slug, action) at every step of every example."""
        cases = [(slug, action, row) for slug in ALL for action, row in steps_of(slug)]
        cases = [(c, sc) for c in cases if (sc := scenario(*c[:2])) is not None]
        self.assertGreater(len(cases), 40)
        for (slug, action, row), got in zip([c for c, _ in cases], walks([{"slug": c[0], **sc} for c, sc in cases])):
            with self.subTest(f"{slug} {action}"):
                check(slug, action, row, got)

    def fails(self, slug, action, row, got):
        self.assert_fails(got, slug, row)

    def rescued(self, slug, action, row, got):
        self.assertIsNone(got["judged"])
        self.assert_rescued(got, slug, row)

    words = AFinishedWrongIsNeverWeakened.words

    def test_wrong_and_then_right_is_wrong(self):
        self.each(lambda slug, action: {"during": {action: ["Back button"]}}, self.fails)

    def test_right_and_then_the_old_hint_is_right(self):
        def said(slug, action):
            if slug == "bad-no-selected-state" and action == "change":
                return None
            return {"during": {action: [self.words(slug, action), HINT]}, "replace": {action: [HINT]}}
        self.each(said, lambda slug, action, row, got: self.assert_right(got))

    def test_wrong_and_then_a_failing_command_is_wrong(self):
        for said in (["Back button"], ["", "", "Back button"]):
            self.each(lambda slug, action: {"during": {action: said}, "fails": [action]}, self.fails)

    def test_wrong_after_a_command_has_failed_is_wrong(self):
        # At once, in the last wait of the row, and after its closing read.
        def waits(action):
            return 60 if action in ("start", "change") else 40
        for said in (lambda a: {"replace": {a: ["Back button"]}},
                     lambda a: {"replace": {a: [""] * (waits(a) - 1) + ["Back button"]}},
                     lambda a: {"late": {a: ["Back button"]}}):
            self.each(lambda slug, action: {"fails": [action], **said(action)}, self.fails)

    def test_right_or_nothing_and_a_failing_command_is_rescued(self):
        # Nothing heard of a move that failed is no silent move.
        self.each(lambda slug, action: {"fails": [action]}, self.rescued)
        self.each(lambda slug, action: {"fails": [action], "replace": {action: []}}, self.rescued)

    def test_the_listening_time_counts_from_the_end_of_the_command(self):
        # Words that come in the last wait after a command that took 5 s, and one poll later.
        for more, want in ((-1, "right"), (0, "wrong")):
            got = walk("good-material", during={"tab1": [""] * 100},
                       replace={"tab1": [""] * (40 + more) + ["Activity tab 2 of 3"]})
            self.assertEqual(got["judged"]["tabs"]["verdict"], want, got["judged"])


class EveryCommandOfTheSpecReturnsAtOnce(unittest.TestCase):
    """Without `{ capture: false }` Guidepup reads VoiceOver itself before a
    command returns."""

    def test_each_passes_the_option(self):
        with open(os.path.join(VO, "c07_tabs_vo.spec.js"), encoding="utf-8") as f:
            code = re.sub(r"^\s*//.*$", "", f.read(), flags=re.M)
        commands = re.findall(r"voiceOver\s*\.\s*(\w+)\s*\(([^()]*)\)", code)
        self.assertEqual(sorted(commands), [(c, "{ capture: false }") for c in ("act", "next", "previous")])
        # Every other mention is the test's own parameter.
        self.assertEqual(len(re.findall(r"\bvoiceOver\b", code)), len(commands) + 1)


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordHoldsNoSpeech(unittest.TestCase):
    def test_an_error_that_quotes_speech_is_not_copied(self):
        for message in ('VoiceOver did not go quiet within 10 seconds; it last said "secret words"',
                        "AppleScript failed: secret words", "secret words"):
            line = node(f"console.log(w.abortedRecord('chromium', 'good-material', new Error({json.dumps(message)})));")
            self.assertTrue(line.startswith("C07VO chromium good-material [aborted] | "), line)
            self.assertNotIn("secret", line)


if __name__ == "__main__":
    unittest.main()

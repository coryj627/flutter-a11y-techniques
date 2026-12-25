"""I07's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept.

The walk (`walk` in web_tests/vo/i07_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives, and
each reading of the page (where DOM focus is, the "Changes:" line and the
slider's value) as it returns, and holds what is already wrong
(keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js) before anything
else is awaited. These tests run that same walk with node, with a stand-in
for VoiceOver and the page that says chosen phrases, reads chosen values and
throws at a chosen call, under a stand-in for Playwright's `test`; then a
retry in which every row of every example is right; and feed the lines to
the tool. For each kind of observation, a wrong one followed by any failure
must fail the run although the retry passes; a right one followed by a
failure is incomplete, and the retry rescues it.

The phrases each step says and the state each reading returns are read
from the walks file's own FORMS and STATE, so the tests follow them as
recordings fix them. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLIDERS = ["good-material", "good-cupertino", "bad-stuck-step", "bad-next-value"]
SLUGS = [*SLIDERS, "bad-no-adjust"]
WALKS = os.environ.get("I07_WALKS", os.path.join(VO, "i07_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
NOTIFICATION = ("Claude, Review complete, Your changes are ready group, "
                "To open the notifications menu, press Control-Option-N")
WRONG = "Back button"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


_TABLES = {}


def tables(slug):
    """FORMS[slug] and STATE[slug] from the walks file, with each row's
    first form as `needs`."""
    if slug not in _TABLES:
        s = json.dumps(slug)
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"console.log(JSON.stringify({{ f: w.FORMS[{s}], s: w.STATE[{s}] ?? null }}));\n")
        _TABLES[slug] = t = json.loads(node(code)[0])
        for row in (t["f"]["start"], t["f"]["back"], *t["f"]["moves"], *([t["f"]["change"]] if t["s"] else [])):
            row["needs"] = row["forms"][0]
    return _TABLES[slug]


def names(slug):
    """The steps of the walk of `slug`, in order."""
    return ["START", *(["CHANGE"] if slug in SLIDERS else []), "BACK",
            *[f"MOVE{i + 1}" for i in range(len(tables(slug)["f"]["moves"]))]]


def row_of(slug, name):
    f = tables(slug)["f"]
    return f["moves"][int(name[4:]) - 1] if name.startswith("MOVE") else f[name.lower()]


def key_of(name):
    return "moves" if name.startswith("MOVE") else name.lower()


# For each scenario of a list, prints one line: runs the walk of one
# example with stand-ins, once whole (`fail` null) or
# with one awaited call failing, then a retry in which everything is right.
# The scenario: `phrases`, what each step named says (default: its row's
# first form), read from the end of its command on; `during`, what is said
# while a step's command, or "refocus", still runs, which then takes one
# wait for each phrase ('' for a phrase cleared); `failsAfter`, the step
# whose command fails once it has run so long, and `lastWords`, what is said
# just before that; `late`, what is said once a step's capture has ended, at the next
# read; `quiet`, what is said while the walk waits for quiet after the
# start, and `quietThrows`, whether that wait then throws; `state` (by
# default the key arrived) and `focus`, what those readings return;
# `refocus`, what is said for giving focus again, read before what the
# change says; `fail`, the number of the call that throws; `error`, its
# message. `mode` "sweep" fails each call in turn.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
for (const sc of __SCENARIOS__) {
const slug = sc.slug;
const f = w.FORMS[slug];
const names = ['START', ...(w.changes(slug) ? ['CHANGE'] : []), 'BACK', ...f.moves.map((_, i) => `MOVE${i + 1}`)];
const rowOf = (n) => (n.startsWith('MOVE') ? f.moves[Number(n.slice(4)) - 1] : f[n.toLowerCase()]);
let spoken = [];
const said = (n) => [...(n === 'CHANGE' ? spoken : []), ...(sc.phrases?.[n] ?? [rowOf(n).forms[0]])];
const msOf = (n) => (n === 'START' || n === 'CHANGE' ? 3000 : 2000);
async function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', slug);
  let wrongHeld = false;
  const { hold, print } = log;
  const see = (l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; };
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); print(l, k); };
  // `firstWrong`: the last call before a wrong record was held or printed;
  // `seen`: the call that returned the wrong observation.
  const calls = []; let firstWrong = null; let seen = null;
  spoken = [];
  let clock = 0; let step = -1; let reads = 0; let nFocus = 0; let last = 'before';
  // The walk reads beside a command that still runs. `pending`: what is said
  // meanwhile. `active`: the next waits let the command's own steps go first.
  // `openUntil`: when the capture ends; `listened`: how long each went on
  // after its command had ended; `at`: the time of each named call.
  let pending = null; let active = 0; let dead = false; let until = 0; let openUntil = 0; let fresh = true;
  const at = {}; const listened = {}; let ended = 0;
  const closed = () => { if (step >= 0) listened[names[step]] = clock - ended; };
  const tick = () => new Promise((resolve) => { setImmediate(resolve); });
  const slow = async (what) => {
    pending = sc.during?.[what] ?? null;
    if (pending === null) return;
    reads = 0; fresh = true;
    // From the first read beside it. It ends too where nothing reads.
    until = Infinity;
    for (let idle = 0, was = clock; idle < 100 && clock < until; idle++, was = clock) {
      await tick();
      if (clock !== was) idle = 0;
    }
    last = pending[pending.length - 1];
    pending = null;
  };
  const call = (name, fn) => async (...args) => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    at[name] = clock;
    if (name !== 'read' && name !== 'wait') active = 3;
    if (calls.length - 1 === failAt) throw new Error(sc.error ?? `${name} failed`);
    return fn(...args);
  };
  const isBad = (kind, what) => sc.observe?.kind === kind && sc.observe.what === what;
  const act = (name) => call(name, async () => {
    closed();
    step += 1; reads = 0; fresh = true;
    openUntil = Infinity;
    await slow(names[step]);
    ended = clock;
    openUntil = clock + msOf(names[step]);
    reads = 0; fresh = true; active = 3;
    if (sc.failsAfter !== names[step]) return;
    last = sc.lastWords ?? last;
    dead = true;
    throw new Error(sc.error ?? `${name} failed`);
  });
  const api = {
    quiet: call('quiet', (onPhrase) => {
      for (const p of sc.quiet ?? []) {
        last = p;
        if (seen === null && isBad('quiet', p)) seen = calls.length - 1;
        onPhrase(p);
      }
      if (sc.quietThrows) throw new Error('quiet failed');
    }),
    focusStart: act('focus'), pressKey: act('key'), previous: act('previous'), next: act('next'),
    readPhrase: call('read', () => {
      if (dead) return last;
      fresh = false;
      if (pending !== null) {
        if (until === Infinity) until = clock + 50 * pending.length;
        last = pending[Math.min(reads, pending.length - 1)];
        if (seen === null && isBad('during', last)) seen = calls.length - 1;
        return last;
      }
      const late = clock < openUntil || step < 0 ? undefined : sc.late?.[names[step]];
      if (late !== undefined) {
        last = late;
        if (seen === null && isBad('late', names[step])) seen = calls.length - 1;
        return last;
      }
      // After the capture, and after quiet()'s own phrases, nothing new.
      const s = clock >= openUntil ? [] : said(names[step]);
      if (s.length === 0) return last;
      last = s[Math.min(reads, s.length - 1)];
      if (seen === null && isBad('phrase', `${names[step]}:${last}`)) seen = calls.length - 1;
      return last;
    }),
    wait: call('wait', async () => {
      const beside = active > 0 || pending !== null;
      if (beside) await tick();
      // The phrase after one that was read; the first, if none was yet.
      if (!fresh) reads += 1;
      clock += 50; active -= 1;
      if (beside) { await tick(); await tick(); await tick(); }
    }),
    readState: call('readState', () => {
      if (isBad('state')) seen = calls.length - 1;
      return { arrived: true, ...(sc.state ?? w.STATE[slug]) };
    }),
    readFocus: call('readFocus', () => sc.focus?.[nFocus++] ?? true),
    refocus: call('refocus', async () => { spoken = sc.refocus ?? []; await slow('refocus'); }),
  };
  let error = 'an expectation failed';
  try {
    await w.walk({ browser: 'chromium', slug, log, now: () => clock, ...api });
  } catch (e) { error = e.message; }
  closed();
  if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const k of w.rowsOf(s)) l.print(w.record('chromium', `${s}-${k}`, { ...w.heardNothing(), phrases: ['x'] }, { verdict: 'right', reason: 'r' }), k);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls, firstWrong, seen, at, listened };
}
const full = await run(null);
if (sc.mode !== 'sweep') {
  let failAt = null;
  if (sc.fail) {
    // The nth call of that name, counted from 0.
    let n = -1;
    failAt = full.calls.findIndex((c) => c === sc.fail[0] && ++n === sc.fail[1]);
    if (failAt < 0) throw new Error(`no call ${sc.fail}`);
  }
  console.log(JSON.stringify(failAt === null ? full : await run(failAt)));
} else {
  let { seen } = full;
  if (sc.observe?.kind === 'silence') {
    // A row in which nothing was said is wrong once its capture has ended:
    // its last wait; the change, once the move back's has.
    let s = -1;
    const at = names.indexOf(sc.observe.what) + (sc.observe.what === 'CHANGE' ? 1 : 0);
    full.calls.forEach((c, i) => {
      if (['focus', 'key', 'previous', 'next'].includes(c)) s += 1;
      if (s === at && c === 'wait') seen = i;
    });
  }
  const missing = []; const early = []; let after = null;
  for (let i = 0; i < full.calls.length; i++) {
    const got = await run(i);
    const wrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
    if (seen !== null && i > seen && !wrong) missing.push([i, full.calls[i]]);
    if ((seen === null || i <= seen) && wrong) early.push([i, full.calls[i]]);
    if (i === (seen ?? 0) + 1) after = got.lines;
  }
  console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong,
    nextCall: full.calls[seen + 1] ?? null, missing, early, lines: after ?? full.lines }));
}
}
"""


def run_all(slug, scenarios):
    """What each of `scenarios` gave, all run by one node process."""
    code = (RUNNER.replace("__WALKS__", json.dumps(WALKS)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIOS__", json.dumps([{"slug": slug, **s} for s in scenarios])))
    return [json.loads(line) for line in node(code)]


def run(slug, **scenario):
    return run_all(slug, [scenario])[0]


def first_attempt(got):
    return [l for l in got["lines"] if "[attempt 1]" in l]


def verdict_of(line):
    return line.split(" [verdict ")[1].split("]")[0]


def verdicts(got):
    """The first attempt's verdict per row, the last printed of each."""
    out = {}
    for line in first_attempt(got):
        if " [verdict " in line:
            out[line.split(" [verdict ")[0].split()[-1]] = verdict_of(line)
    return out


def right_walk(slug):
    keys = ["start", *(["change"] if slug in SLIDERS else []), "back", "moves"]
    return {f"{slug}-{k}": "right" for k in keys}


def section(text, key):
    """The Retried table of `key` (e.g. good-material-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    return body.split(head, 1)[1].split("\n### ", 1)[0] if head in body else ""


class WalkCase(unittest.TestCase):
    def assert_fails(self, got, slug, key):
        """Wrong, then a failure, then a passing retry: Result FAIL."""
        text, status = generate("I07", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, f"{slug}-{key}"), retried(text))

    def assert_rescued(self, got, slug, key):
        text, status = generate("I07", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", section(text, f"{slug}-{key}"), retried(text))
        self.assertNotIn("| wrong |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_of_every_example_prints_every_record_right(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = run(slug)
                self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                self.assertFalse(any("[aborted]" in l for l in first_attempt(got)))

    def test_a_required_announcement_heard_only_as_its_hint_is_incomplete(self):
        for slug in SLUGS:
            for name in names(slug):
                hints = row_of(slug, name)["hints"]
                self.assertTrue(hints)
                for hint in hints:
                    with self.subTest(slug=slug, step=name, hint=hint):
                        got = run(slug, phrases={name: [hint]})
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "incomplete", got["lines"])

    def test_the_inside_of_web_content_hints(self):
        # Allowed with the announcement, in rows of the hint's own role
        # only; none is allowed for a slider.
        inside = ", inside of web content."
        by_role = {}
        for slug in SLUGS:
            for name in names(slug):
                row = row_of(slug, name)
                role = next(r for r in ("slider", "group", "text", "button") if f"on a {r}" in row["hints"][0]
                            or f"on a selectable {r}" in row["hints"][0])
                by_role.setdefault(role, (slug, name, row))
                self.assertEqual(sum(inside in h for h in row["hints"]), {"slider": 0, "group": 2}.get(role, 1))
        self.assertEqual(set(by_role), {"slider", "group", "text", "button"})
        for role, (slug, name, row) in by_role.items():
            for other, (_, _, theirs) in by_role.items():
                for hint in (h for h in theirs["hints"] if inside in h):
                    with self.subTest(row=role, hint=other):
                        got = run(slug, phrases={name: [row["needs"], hint]})
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"],
                                         "right" if role == other else "wrong", got["lines"])
        slider = ("You are currently on a slider, inside of web content. To exit this web area, "
                  "press Control-Option-Shift-Up Arrow.")
        got = run("good-material", phrases={"CHANGE": ["Large slider", slider]})
        self.assertEqual(verdicts(got)["good-material-change"], "wrong")

    def test_the_group_hints_recorded_elsewhere(self):
        # I03, I08 and C09; the F13 probe. Hints only, and a group's only.
        interact = "To interact with items in this group, press Control-Option-Shift-Down Arrow."
        leave = "To exit this web area, press Control-Option-Shift-Up Arrow."
        for hint in (f"You are currently on a group. {interact}",
                     f"You are currently on a group, inside of web content. {interact} {leave}",
                     "You are currently in a group."):
            with self.subTest(hint):
                for said, want in ((["Text size group", hint], "right"), ([hint], "incomplete")):
                    got = run("good-cupertino", phrases={"BACK": said})
                    self.assertEqual(verdicts(got)["good-cupertino-back"], want, got["lines"])
                got = run("good-cupertino", phrases={"MOVE3": ["Smaller button", hint]})
                self.assertEqual(verdicts(got)["good-cupertino-moves"], "wrong")
        # "button, group" was recorded in two bad examples, S13
        # bad-role-on-standard (a button inside a button) and F09
        # bad-tile-not-merged, and in one good one, S06 good-cupertino: it
        # can mark a real fault, so its hint is not allowed.
        nested = "You are currently on a button, group. To click this button, press Control-Option-Space."
        got = run("bad-no-adjust", phrases={"START": ["Smaller button group", nested]})
        self.assertEqual(verdicts(got)["bad-no-adjust-start"], "wrong")

    def test_the_first_button_may_be_read_with_its_group_at_the_start_only(self):
        slug = "bad-no-adjust"
        for form in ("Smaller button", "Smaller button group"):
            with self.subTest(form):
                self.assertEqual(verdicts(run(slug, phrases={"START": [form]})), right_walk(slug))
        got = run(slug, phrases={"MOVE1": ["Smaller button group"]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")
        got = run("good-cupertino", phrases={"MOVE3": ["Smaller button group"]})
        self.assertEqual(verdicts(got)["good-cupertino-moves"], "wrong")

    def test_a_wrong_phrase_beats_a_notification_in_the_same_capture(self):
        slug = "good-material"
        for name in names(slug):
            for said in ([WRONG, NOTIFICATION], [NOTIFICATION, WRONG]):
                with self.subTest(step=name, said=said):
                    got = run(slug, phrases={name: said})
                    self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong")

    def test_a_hint_of_another_row_is_wrong(self):
        slug = "good-cupertino"
        got = run(slug, phrases={"MOVE3": [row_of(slug, "MOVE3")["needs"], row_of(slug, "MOVE1")["hints"][0]]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_a_percentage_in_place_of_the_words_is_wrong(self):
        for name, text in (("START", "33% slider Text size group"), ("CHANGE", "67% slider"),
                           ("MOVE1", "67% slider")):
            with self.subTest(name):
                got = run("good-cupertino", phrases={name: [text]})
                self.assertEqual(verdicts(got)[f"good-cupertino-{key_of(name)}"], "wrong")

    def test_a_role_heard_on_bad_no_adjust_is_wrong(self):
        got = run("bad-no-adjust", phrases={"BACK": ["Medium slider Text size group"]})
        self.assertEqual(verdicts(got)["bad-no-adjust-back"], "wrong")

    def test_a_wrong_move_beats_a_move_that_heard_only_its_hint(self):
        slug = "good-cupertino"
        got = run(slug, phrases={"MOVE1": row_of(slug, "MOVE1")["hints"], "MOVE3": [WRONG]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_a_phrase_that_returns_to_the_one_before_the_action_is_judged(self):
        slug = "good-material"
        one, two = row_of(slug, "MOVE1")["needs"], row_of(slug, "MOVE2")["needs"]
        got = run(slug, phrases={"MOVE2": [two, one]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_the_same_words_after_an_empty_read_were_said_again(self):
        slug = "good-material"
        before = row_of(slug, "CHANGE")["needs"]
        for said, want in ((["", before, "Text size group"], "wrong"), ([before, "Text size group"], "right"),
                           (["Text size group", "", "Text size group"], "right"), (["", "Text size group"], "right")):
            with self.subTest(said):
                got = run(slug, phrases={"BACK": said})
                self.assertEqual(verdicts(got)[f"{slug}-back"], want, got["lines"])
        # After the capture, too: the row before the move said again.
        got = run(slug, phrases={"BACK": ["Text size group", ""]}, late={"BACK": before})
        self.assertEqual(verdicts(got)[f"{slug}-back"], "wrong")
        # And while the walk waits for quiet: shown, if no fault.
        got = run(slug, quiet=["", row_of(slug, "START")["needs"]])
        self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
        self.assertIn(f"[late] {row_of(slug, 'START')['needs']}", got["lines"][0])

    def test_the_hint_of_the_row_before_heard_first_is_shown_and_not_judged(self):
        # It can come between the read before the move and the row's own
        # speech. It is that row's, and never stands in for this one's.
        slug = "good-material"
        hint = row_of(slug, "CHANGE")["hints"][0]
        for at in ("phrases", "during"):
            for said, want in (([hint, "Text size group"], "right"), ([hint], "wrong"), ([hint, WRONG], "wrong"),
                               ([hint, "Text size group", WRONG], "wrong"), (["Text size group", hint], "wrong"),
                               ([hint, *row_of(slug, "BACK")["hints"][:1]], "incomplete")):
                with self.subTest(at=at, said=said):
                    scenario = {at: {"BACK": said}}
                    if at == "during":
                        scenario["phrases"] = {"BACK": []}
                    line = [l for l in first_attempt(run(slug, **scenario)) if f" {slug}-back [" in l][-1]
                    self.assertEqual(verdict_of(line), want, line)
                    self.assertEqual(f"| [row before] {hint}" in line, said[0] == hint, line)
        # Not a hint of any other row.
        got = run(slug, phrases={"MOVE2": [row_of(slug, "MOVE3")["hints"][0], row_of(slug, "MOVE2")["needs"]]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")


@unittest.skipUnless(NODE, "needs node")
class SpeechWhileACommandRuns(WalkCase):
    """VoiceOver speaks, and replaces what it said, before the call that made
    it speak has returned: the focus, the key and each move, in every row."""

    def each(self, scenario, check):
        """check(slug, name, what it gave) for scenario(row, name) in every row of every example."""
        for slug in SLUGS:
            steps = names(slug)
            for name, got in zip(steps, run_all(slug, [scenario(row_of(slug, n), n) for n in steps])):
                with self.subTest(slug=slug, step=name):
                    check(slug, name, got)

    def test_wrong_then_right_is_wrong(self):
        def check(slug, name, got):
            self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong", got["lines"])
            self.assert_fails(got, slug, key_of(name))
        for after in (lambda row: [row["needs"]], lambda row: [row["needs"], row["hints"][0]],
                      lambda row: [row["hints"][0]], lambda row: [""]):
            self.each(lambda row, n: {"during": {n: [WRONG, *after(row)]}}, check)

    def test_right_then_cleared_or_replaced_by_its_hint_is_right(self):
        def check(slug, name, got):
            self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
        for after in (lambda row: [], lambda row: [""], lambda row: ["", ""], lambda row: [row["hints"][0]],
                      lambda row: ["", row["hints"][-1]]):
            self.each(lambda row, n: {"during": {n: [row["needs"], *after(row)]}, "phrases": {n: [""]}}, check)

    def test_wrong_and_then_a_failing_command_is_wrong(self):
        def check(slug, name, got):
            self.assertTrue(any("[aborted]" in l for l in first_attempt(got)))
            self.assert_fails(got, slug, key_of(name))
        for after in (lambda row: [], lambda row: [""], lambda row: [row["needs"]]):
            self.each(lambda row, n: {"during": {n: [WRONG, *after(row)]}, "failsAfter": n}, check)

    def test_wrong_just_before_a_command_fails_is_wrong(self):
        self.each(lambda row, n: {"during": {n: [row["needs"]]}, "failsAfter": n, "lastWords": WRONG},
                  lambda slug, name, got: self.assert_fails(got, slug, key_of(name)))

    def test_right_and_then_a_failing_command_is_rescued(self):
        def check(slug, name, got):
            self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
            self.assert_rescued(got, slug, key_of(name))
        self.each(lambda row, n: {"during": {n: [row["needs"]]}, "failsAfter": n}, check)

    def test_wrong_while_focus_is_given_again(self):
        slug = "good-material"
        for scenario in ({}, {"fail": ("key", 0)}, {"fail": ("readFocus", 1)}):
            with self.subTest(scenario):
                got = run(slug, focus=[False, True], during={"refocus": [WRONG, "Medium slider"]}, **scenario)
                self.assert_fails(got, slug, "change")
        got = run(slug, focus=[False, True], during={"refocus": ["Medium slider", ""]})
        self.assertEqual(verdicts(got), right_walk(slug), got["lines"])

    def test_a_read_that_fails_lets_the_command_end_before_the_walk_stops(self):
        # What the command itself still observes is held, and nothing of a
        # stopped attempt runs on into the next.
        scenario = {"focus": [False, True], "during": {"refocus": [""]}}
        calls = run("good-material", **scenario)["calls"]
        for name in ("read", "wait"):
            with self.subTest(name):
                got = run("good-material", fail=(name, calls[:calls.index("refocus")].count(name)), **scenario)
                self.assertEqual(got["calls"][-1], "key")
                line = [l for l in first_attempt(got) if " good-material-change [" in l][-1]
                self.assertIn("given again: on the slider at the key", line)

    def test_the_listening_time_counts_from_the_end_of_the_command(self):
        def check(slug, name, got):
            waits = 60 if name in ("START", "CHANGE") else 40
            self.assertEqual(got["listened"], {n: 3000 if n in ("START", "CHANGE") else 2000 for n in names(slug)})
            # Its own words at the last read of that time.
            got = run(slug, during={name: [""] * 100}, phrases={name: [""] * (waits - 1) + [row_of(slug, name)["needs"]]})
            self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
        self.each(lambda row, n: {"during": {n: [""] * 100}}, check)


class EveryCommandOfTheSpecReturnsAtOnce(unittest.TestCase):
    """Without `{ capture: false }` Guidepup reads VoiceOver itself before a
    command returns, and its log holds one sample of what was said."""

    COMMAND = re.compile(r"voiceOver\s*\.\s*(\w+)\s*\(([^()]*)\)")

    def test_each_passes_the_option_and_none_reads_the_log(self):
        with open(os.path.join(VO, "i07_adjustable_vo.spec.js"), encoding="utf-8") as f:
            code = re.sub(r"^\s*//.*$", "", f.read(), flags=re.M)
        commands = self.COMMAND.findall(code)
        self.assertEqual(sorted(commands), [("next", "{ capture: false }"), ("previous", "{ capture: false }")])
        # Every other mention is the test's own parameter.
        self.assertEqual(len(re.findall(r"\bvoiceOver\b", code)), len(commands) + 1)


@unittest.skipUnless(NODE, "needs node")
class SpeechAfterACaptureEnded(WalkCase):
    """It is judged with the row before it, which it can only make worse."""

    def test_a_wrong_phrase_makes_the_row_before_it_wrong(self):
        for slug in SLUGS:
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    got = run(slug, late={name: WRONG})
                    want = right_walk(slug)
                    want[f"{slug}-{key_of(name)}"] = "wrong"
                    self.assertEqual(verdicts(got), want, got["lines"])
                    line = [l for l in first_attempt(got) if f" {slug}-{key_of(name)} [" in l][-1]
                    self.assertIn(f"[late] {WRONG}", line)

    def test_it_never_supplies_the_announcement(self):
        slug = "good-cupertino"
        for name in names(slug):
            row = row_of(slug, name)
            for said, want in ((row["hints"][:1], "incomplete"), ([], "wrong")):
                with self.subTest(step=name, said=said):
                    got = run(slug, phrases={name: said}, late={name: row["needs"]})
                    self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], want, got["lines"])

    def test_the_rows_own_hint_changes_nothing(self):
        slug = "good-cupertino"
        for name in names(slug):
            with self.subTest(name):
                self.assertEqual(verdicts(run(slug, late={name: row_of(slug, name)["hints"][-1]})), right_walk(slug))

    def test_a_notification_spoils_it_and_does_not_rescue_a_wrong_row(self):
        slug = "good-material"
        for name in names(slug):
            with self.subTest(name):
                key = f"{slug}-{key_of(name)}"
                self.assertEqual(verdicts(run(slug, late={name: NOTIFICATION}))[key], "incomplete-notification")
                self.assertEqual(verdicts(run(slug, phrases={name: [WRONG]}, late={name: NOTIFICATION}))[key], "wrong")

    def test_every_phrase_read_while_waiting_for_quiet_is_the_starts(self):
        for slug in ("good-cupertino", "bad-no-adjust"):
            hint = row_of(slug, "START")["hints"][0]
            for quiet, want in (([hint], "right"), ([WRONG, hint], "wrong"), ([hint, WRONG], "wrong"),
                                ([NOTIFICATION, hint], "incomplete-notification")):
                with self.subTest(slug=slug, quiet=quiet):
                    self.assertEqual(verdicts(run(slug, quiet=quiet))[f"{slug}-start"], want)
            # Held before the wait goes on.
            got = run(slug, quiet=[WRONG, hint], quietThrows=True)
            self.assert_fails(got, slug, "start")


@unittest.skipUnless(NODE, "needs node")
class TheChange(WalkCase):
    """The key: where DOM focus was, the state after it, and the move back
    as its liveness."""

    def change(self, slug, **scenario):
        return verdicts(run(slug, **scenario))[f"{slug}-change"]

    def test_a_slider_whose_focus_had_left_is_given_it_again_and_says_so(self):
        for slug in SLIDERS:
            with self.subTest(slug):
                got = run(slug, focus=[False, True])
                line = [l for l in first_attempt(got) if f" {slug}-change [" in l][-1]
                self.assertEqual(verdict_of(line), "right", line)
                self.assertIn("DOM focus had left the slider (FL-127); given again: on the slider at the key", line)
                self.assertLess(got["calls"].index("refocus"), got["calls"].index("key"))

    def test_the_focus_reading_is_held_before_the_refocus(self):
        got = run("good-material", focus=[False], fail=("refocus", 0))
        held = [l for l in first_attempt(got) if " good-material-change [" in l]
        self.assertEqual(len(held), 1, got["lines"])
        self.assertIn("[verdict incomplete]", held[0])
        self.assertIn("DOM focus had left the slider (FL-127)", held[0])

    def test_a_slider_that_kept_focus_is_not_given_it_again(self):
        got = run("good-material", focus=[True])
        self.assertNotIn("refocus", got["calls"])

    def test_a_key_pressed_off_the_slider_is_never_right(self):
        # bad-stuck-step above all: "nothing changed" is its right state,
        # and is no evidence when the key did not reach the slider.
        for slug in SLIDERS:
            with self.subTest(slug):
                state = {"count": "Changes: 0", "value": "Medium", "arrived": False}
                self.assertEqual(self.change(slug, focus=[False, False], state=state), "incomplete")
                # The listener is the later and the better witness: a key
                # that arrived and changed nothing is wrong for the three
                # that move.
                self.assertEqual(self.change(slug, focus=[False, False], state={**state, "arrived": True}),
                                 "incomplete" if slug == "bad-stuck-step" else "wrong")

    def test_a_key_that_did_not_arrive_is_never_right_nor_wrong(self):
        for slug in SLIDERS:
            with self.subTest(slug):
                got = run(slug, state={"count": "Changes: 0", "value": "Medium", "arrived": False})
                self.assertEqual(verdicts(got)[f"{slug}-change"], "incomplete")
                self.assertTrue(any("the key did not arrive" in l for l in first_attempt(got)))
        # And so is a listener that said nothing.
        self.assertEqual(self.change("bad-stuck-step", state={"count": "Changes: 0", "value": "Medium",
                                                              "arrived": None}), "incomplete")

    def test_a_wrong_state_is_wrong_wherever_the_key_went(self):
        for slug, count, value in (
                ("good-material", 2, "Large"), ("good-material", 0, "33%"), ("good-material", 0, "Large"),
                ("good-cupertino", 1, "67%"), ("bad-next-value", 1, "Medium"),
                ("bad-stuck-step", 1, "Large"), ("bad-stuck-step", 0, "Large")):
            for focus, arrived in (([False, False], True), ([False, False], False), ([True], False)):
                with self.subTest(slug=slug, count=count, value=value, focus=focus, arrived=arrived):
                    self.assertEqual(self.change(slug, focus=focus, state={
                        "count": f"Changes: {count}", "value": value, "arrived": arrived}), "wrong")

    def test_wrong_speech_stays_wrong_when_the_key_was_pressed_off_the_slider(self):
        self.assertEqual(self.change("good-material", phrases={"CHANGE": [WRONG]}, focus=[False, False],
                                     state={"count": "Changes: 0", "value": "Medium"}), "wrong")

    def test_a_wrong_state_is_wrong_even_with_a_notification_in_the_speech(self):
        slug = "good-material"
        self.assertEqual(self.change(slug, phrases={"CHANGE": [row_of(slug, "CHANGE")["needs"], NOTIFICATION]},
                                     state={"count": "Changes: 2", "value": "Large"}), "wrong")

    def test_a_notification_in_the_speech_is_never_right(self):
        slug = "good-material"
        for said in ([row_of(slug, "CHANGE")["needs"], NOTIFICATION], [f"Large slider {NOTIFICATION}"]):
            with self.subTest(said):
                self.assertEqual(self.change(slug, phrases={"CHANGE": said}), "incomplete-notification")

    def test_a_move_back_that_did_not_read_the_page_leaves_the_change_incomplete(self):
        slug = "good-material"
        for back in ([], [NOTIFICATION], [WRONG], row_of(slug, "BACK")["hints"]):
            with self.subTest(back):
                self.assertEqual(self.change(slug, phrases={"BACK": back}), "incomplete")


MOVED = [s for s in SLIDERS if s != "bad-stuck-step"]
READINGS = ["Medium slider", "Medium slider Text size group"]
NOTHING_CHANGED = {"count": "Changes: 0", "value": "Medium"}


@unittest.skipUnless(NODE, "needs node")
class SpeechForGivingFocusAgain(WalkCase):
    """FL-127: where focus had left the slider, VoiceOver may read the
    slider, with its value from before the key, for being given it again."""

    LOST = [False, True]

    def change(self, slug, **scenario):
        # The hint after the start, so that the slider's reading with its
        # group is not the phrase from before the change, which a poll
        # cannot tell from nothing new.
        scenario.setdefault("quiet", row_of(slug, "START")["hints"][:1])
        got = run(slug, **scenario)
        line = [l for l in first_attempt(got) if f" {slug}-change [" in l][-1]
        return verdict_of(line), line, got

    def test_the_old_value_may_come_before_the_new_one(self):
        for slug in MOVED:
            for reading in READINGS:
                with self.subTest(slug=slug, reading=reading):
                    verdict, line, got = self.change(slug, focus=self.LOST, refocus=[reading])
                    self.assertEqual(verdict, "right", line)
                    self.assertIn(f"| [focus given again] {reading} / Large slider;", line)
                    self.assertEqual(verdicts(got), right_walk(slug))

    def test_it_never_stands_in_for_the_change(self):
        for slug in MOVED:
            for reading in READINGS:
                with self.subTest(slug=slug, reading=reading):
                    verdict, line, got = self.change(slug, focus=self.LOST, refocus=[reading], phrases={"CHANGE": []})
                    self.assertEqual(verdict, "wrong", line)
                    self.assertIn(f'only the value from before the key was read, "{reading}"', line)
                    self.assert_fails(got, slug, "change")
        # With the hint alone after it, the reader may have missed the change.
        hint = row_of("good-material", "CHANGE")["hints"][0]
        verdict, line, _ = self.change("good-material", focus=self.LOST, refocus=READINGS[:1],
                                       phrases={"CHANGE": [hint]})
        self.assertEqual(verdict, "incomplete", line)
        # Nor is the new value enough once the capture has ended.
        verdict, line, _ = self.change("good-material", focus=self.LOST, refocus=READINGS[:1],
                                       phrases={"CHANGE": []}, late={"CHANGE": "Large slider"})
        self.assertEqual(verdict, "wrong", line)

    def test_it_is_wrong_after_the_changes_own_phrase(self):
        for slug in MOVED:
            for reading in READINGS:
                for scenario in ({"phrases": {"CHANGE": ["Large slider", reading]}}, {"late": {"CHANGE": reading}}):
                    with self.subTest(slug=slug, reading=reading, scenario=scenario):
                        verdict, line, _ = self.change(slug, focus=self.LOST, **scenario)
                        self.assertEqual(verdict, "wrong", line)
                        self.assertNotIn("[focus given again]", line)

    def test_it_is_not_allowed_where_focus_was_kept(self):
        for slug in SLIDERS:
            for reading in READINGS if slug in MOVED else READINGS[1:]:
                with self.subTest(slug=slug, reading=reading):
                    own = row_of(slug, "CHANGE")["needs"]
                    verdict, line, _ = self.change(slug, focus=[True], phrases={"CHANGE": [reading, own]})
                    self.assertEqual(verdict, "wrong", line)
                    self.assertNotIn("[focus given again]", line)

    def test_with_a_lost_key_it_is_no_fault(self):
        # Correct speech for a slider that has not changed.
        lost = {**NOTHING_CHANGED, "arrived": False}
        for slug in SLIDERS:
            for reading in READINGS:
                for focus in ([True], self.LOST, [False, False]):
                    with self.subTest(slug=slug, reading=reading, focus=focus):
                        verdict, line, got = self.change(slug, focus=focus, phrases={"CHANGE": [reading]}, state=lost)
                        self.assertEqual(verdict, "incomplete", line)
                        self.assert_rescued(got, slug, "change")
                        # Any other phrase with it stays wrong.
                        verdict, line, _ = self.change(slug, focus=focus, phrases={"CHANGE": [reading, WRONG]},
                                                       state=lost)
                        self.assertEqual(verdict, "wrong", line)

    def test_a_key_that_arrived_and_left_the_old_value_alone_is_wrong(self):
        for slug in MOVED:
            for focus in ([True], self.LOST):
                for scenario in ({"state": NOTHING_CHANGED}, {}):
                    with self.subTest(slug=slug, focus=focus, scenario=scenario):
                        verdict, line, _ = self.change(slug, focus=focus, phrases={"CHANGE": READINGS[:1]}, **scenario)
                        self.assertEqual(verdict, "wrong", line)

    def test_bad_stuck_step_is_then_judged_by_its_state_alone(self):
        slug = "bad-stuck-step"
        hint = row_of(slug, "CHANGE")["hints"][0]
        for refocus, phrases in ((READINGS[:1], []), (READINGS[1:], []), (READINGS[:1], READINGS[:1]),
                                 ([], []), ([], [hint]), (READINGS[:1], [hint])):
            with self.subTest(refocus=refocus, phrases=phrases):
                verdict, line, _ = self.change(slug, focus=self.LOST, refocus=refocus, phrases={"CHANGE": phrases})
                self.assertEqual(verdict, "right", line)
                self.assertIn("speech after the key was not shown", line)
                for reading in refocus:
                    self.assertIn(f"[focus given again] {reading}", line)
        verdict, line, _ = self.change(slug, focus=self.LOST, late={"CHANGE": READINGS[1]})
        self.assertEqual(verdict, "right", line)
        for scenario, want in (
                ({"phrases": {"CHANGE": [WRONG]}}, "wrong"), ({"late": {"CHANGE": WRONG}}, "wrong"),
                ({"phrases": {"CHANGE": ["Large slider"]}}, "wrong"),
                ({"state": {"count": "Changes: 1", "value": "Large"}}, "wrong"),
                ({"state": {"count": "Changes: 0", "value": "Large"}}, "wrong"),
                ({"state": {**NOTHING_CHANGED, "arrived": False}}, "incomplete"),
                ({"phrases": {"BACK": []}}, "incomplete"),
                ({"phrases": {"CHANGE": [NOTIFICATION]}}, "incomplete-notification")):
            with self.subTest(scenario):
                verdict, line, _ = self.change(slug, focus=self.LOST, refocus=READINGS[:1], **scenario)
                self.assertEqual(verdict, want, line)

    def test_bad_stuck_step_with_focus_kept_must_still_be_read(self):
        verdict, line, _ = self.change("bad-stuck-step", focus=[True], phrases={"CHANGE": []})
        self.assertEqual(verdict, "wrong", line)
        verdict, line, _ = self.change("bad-stuck-step", focus=[True])
        self.assertEqual(verdict, "right", line)
        self.assertNotIn("not shown", line)

    def test_the_key_follows_the_focus_with_no_pause(self):
        # The poll's reads and waits go on beside it; the time does not.
        got = run("good-material", focus=self.LOST, refocus=READINGS[:1])
        self.assertEqual([c for c in got["calls"] if c in ("refocus", "readFocus", "key")],
                         ["readFocus", "refocus", "readFocus", "key"])
        self.assertEqual(got["at"]["key"], got["at"]["refocus"])


@unittest.skipUnless(NODE, "needs node")
class AFinishedCaptureThatIsWrongStaysWrong(WalkCase):
    """The rule, for every row of every example: whatever way its finished
    capture is wrong, and whatever is said after it, a passing retry does
    not make the run pass."""

    @staticmethod
    def wrongs(slug, name):
        """(what, scenario) for each way the capture of `name` can be wrong."""
        row = row_of(slug, name)
        steps = names(slug)
        out = [("a wrong phrase", {"phrases": {name: [WRONG]}}),
               ("a wrong phrase after the right one", {"phrases": {name: [row["needs"], WRONG]}})]
        if name != "CHANGE":
            out.append(("silence", {"phrases": {name: []}}))
        out.append(("a wrong phrase while the command ran", {"during": {name: [WRONG]}}))
        out.append(("one, then the hint, while the command ran", {
            "during": {name: [WRONG, row["hints"][0]]}, "phrases": {name: [row["needs"]]}}))
        if name not in ("START", "CHANGE"):
            before = row_of(slug, steps[steps.index(name) - 1])
            others = [h for h in before["hints"] if h not in row["hints"]]
            if others:
                out.append(("the hint of the row before alone", {"phrases": {name: others[:1]}}))
        if name == "CHANGE":
            moved = slug in MOVED
            lost = {"focus": [False, True], "quiet": row_of(slug, "START")["hints"][:1]}
            out.append(("silence", {"phrases": {name: []}}))
            out.append(("a count too high", {"state": {"count": "Changes: 2", "value": "Large"}}))
            out.append(("no count", {"state": {"count": "", "value": "Medium"}}))
            out.append(("a value against its count", {"state": {"count": "Changes: 0", "value": "Large"}}))
            out.append(("that, with focus off the slider", {
                "focus": [False, False], "state": {"count": "Changes: 0", "value": "Large", "arrived": False}}))
            if moved:
                out.append(("nothing changed", {"state": NOTHING_CHANGED}))
                out.append(("nothing changed, focus read off the slider", {
                    "focus": [False, False], "state": NOTHING_CHANGED}))
                out.append(("the old value alone, focus kept", {"phrases": {name: READINGS[:1]}}))
                out.append(("silence, focus given again", {**lost, "phrases": {name: []}}))
                out.append(("the old value alone, focus given again", {
                    **lost, "refocus": READINGS[:1], "phrases": {name: []}}))
        return out

    @staticmethod
    def lates(slug, name):
        """(what, phrase) for each kind of late phrase; None for nothing."""
        row = row_of(slug, name)
        return [("a notification", NOTIFICATION), ("a notification with page speech", f"{row['needs']} {NOTIFICATION}"),
                ("a hint", row["hints"][0]), ("the row's own words", row["needs"]), ("nothing", None)]

    def test_whatever_is_said_after_it(self):
        n = 0
        for slug in SLUGS:
            cases = []
            for name in names(slug):
                for wrong, scenario in self.wrongs(slug, name):
                    for late, phrase in self.lates(slug, name):
                        said = {} if phrase is None else {"late": {name: phrase}}
                        cases.append(((name, wrong, late), {**scenario, **said}))
                        if name == "START" and phrase is not None:
                            # While the walk waits for quiet, too.
                            cases.append(((name, wrong, f"{late}, in quiet()"), {**scenario, "quiet": [phrase]}))
            for (name, wrong, late), got in zip([c[0] for c in cases], run_all(slug, [c[1] for c in cases])):
                with self.subTest(slug=slug, step=name, capture=wrong, late=late):
                    n += 1
                    self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong")
                    self.assert_fails(got, slug, key_of(name))
        self.assertGreater(n, 600)


@unittest.skipUnless(NODE, "needs node")
class RightThenAFailureIsRescued(WalkCase):
    def test_each_row(self):
        for slug, fail, key in (
                ("good-material", ("wait", 1), "start"),
                ("good-material", ("readState", 0), "change"),
                ("bad-stuck-step", ("previous", 0), "change"),
                ("bad-no-adjust", ("previous", 0), None),
                ("good-cupertino", ("next", 2), "moves"),
                ("bad-next-value", ("next", 4), "moves")):
            with self.subTest(slug=slug, fail=fail):
                got = run(slug, fail=fail)
                if key is None:
                    # Nothing held: only the aborted record.
                    self.assertTrue(any("[aborted]" in l for l in first_attempt(got)))
                    self.assertNotIn("wrong", verdicts(got).values())
                    continue
                self.assert_rescued(got, slug, key)


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(WalkCase):
    """An attempt that stops is recorded with one of two fixed reasons,
    never the error's text, which can quote what VoiceOver said."""

    def test_the_reason_is_fixed(self):
        for error, reason in (('expected "Large slider" got "Back button"', "a step failed"),
                              ("Timeout 30000ms exceeded", "a step timed out")):
            got = run("good-material", fail=("key", 0), error=error)
            aborted = [l for l in first_attempt(got) if "[aborted]" in l]
            self.assertEqual(len(aborted), 1)
            self.assertIn(f"| {reason} before the walk ended", aborted[0])
            self.assertFalse(any("Back button" in l or "30000" in l for l in got["lines"]))


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    """As F13's and F18's: the real walk is run with each awaited call
    failing in turn. For each wrong observation (a wrong phrase in each row
    of each example, a row in which nothing was said, a wrong state), it is
    held before the next await; a failure at any later call still prints it
    wrong; a failure at or before it prints nothing wrong; and a failure
    right after it, followed by a passing retry, gives Result FAIL."""

    def check(self, slug, key, next_call=None, **scenario):
        got = run(slug, mode="sweep", **scenario)
        self.assertIsNotNone(got["seen"], got)
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        if next_call is not None:
            self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        self.assert_fails(got, slug, key)

    def test_a_wrong_phrase_in_every_row(self):
        for slug in SLUGS:
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check(slug, key_of(name), "wait", phrases={name: [WRONG]},
                               observe={"kind": "phrase", "what": f"{name}:{WRONG}"})

    def test_a_wrong_phrase_after_a_right_one(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE4")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), "wait", phrases={name: [row_of(slug, name)["needs"], WRONG]},
                           observe={"kind": "phrase", "what": f"{name}:{WRONG}"})

    def test_a_wrong_phrase_while_the_command_runs(self):
        for slug, name in (("good-material", "START"), ("good-material", "CHANGE"), ("good-material", "BACK"),
                           ("bad-no-adjust", "START"), ("good-cupertino", "MOVE2")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), "wait", during={name: ["", WRONG, row_of(slug, name)["hints"][0]]},
                           observe={"kind": "during", "what": WRONG})

    def test_a_wrong_phrase_after_the_capture_of_every_row(self):
        for slug in ("good-material", "bad-no-adjust", "good-cupertino"):
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check(slug, key_of(name), late={name: WRONG}, observe={"kind": "late", "what": name})

    def test_speech_for_giving_focus_again(self):
        # A wrong phrase after the allowed one; the old value after the new.
        self.check("good-material", "change", "wait", focus=[False, True], refocus=["Medium slider"],
                   phrases={"CHANGE": [WRONG]}, observe={"kind": "phrase", "what": f"CHANGE:{WRONG}"})
        self.check("good-material", "change", "wait", focus=[False, True],
                   phrases={"CHANGE": ["Large slider", "Medium slider"]},
                   observe={"kind": "phrase", "what": "CHANGE:Medium slider"})
        # With focus kept, the old value is wrong once the key is known to
        # have arrived.
        self.check("good-material", "change", focus=[True], phrases={"CHANGE": ["Medium slider"]},
                   observe={"kind": "state"})

    def test_a_wrong_phrase_while_waiting_for_quiet(self):
        for slug in ("good-material", "bad-no-adjust"):
            with self.subTest(slug):
                hint = row_of(slug, "START")["hints"][0]
                self.check(slug, "start", "read", quiet=[WRONG, hint], observe={"kind": "quiet", "what": WRONG})

    def test_a_row_in_which_nothing_was_said(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-stuck-step", "CHANGE"),
                           ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE3")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), phrases={name: []},
                           observe={"kind": "silence", "what": name})

    def test_each_wrong_state(self):
        for slug, state in (
                ("good-material", {"count": "Changes: 2", "value": "Large"}),
                ("good-material", {"count": "Changes: 0", "value": "Medium"}),
                ("good-material", {"count": "Changes: 0", "value": "Large"}),
                ("good-cupertino", {"count": "Changes: 1", "value": "67%"}),
                ("bad-next-value", {"count": "Changes: 1", "value": "Medium"}),
                ("bad-stuck-step", {"count": "Changes: 1", "value": "Large"}),
                ("bad-stuck-step", {"count": "Changes: 0", "value": "Large"}),
                ("good-material", {"count": "", "value": "Large"})):
            with self.subTest(slug=slug, state=state):
                self.check(slug, "change", "read", state=state, observe={"kind": "state"})

    def test_a_right_walk_is_never_wrong(self):
        for slug in SLUGS:
            for focus in ([True], [False, True]):
                with self.subTest(slug=slug, focus=focus):
                    got = run(slug, mode="sweep", focus=focus)
                    self.assertIsNone(got["firstWrong"])
                    self.assertEqual(got["early"], [])
                    text, _ = generate("I07", got["lines"], returncode=0, failed=[slug])
                    self.assertTrue(result(text).startswith("Result: PASS"), result(text))


if __name__ == "__main__":
    unittest.main()

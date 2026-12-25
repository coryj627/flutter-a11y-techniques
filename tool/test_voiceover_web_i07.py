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
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLIDERS = ["good-material", "good-cupertino", "bad-stuck-step", "bad-next-value"]
LONGEST_MS = 98_000  # the longest walk with no hint at all, as the spec says beside its time limit
MOVED = ("good-material", "good-cupertino", "bad-next-value")  # those the key changes
SLUGS = [*SLIDERS, "bad-no-adjust"]
WALKS = os.environ.get("I07_WALKS", os.path.join(VO, "i07_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
NOTIFICATION = ("Claude, Review complete, Your changes are ready group, "
                "To open the notifications menu, press Control-Option-N")
WRONG = "Back button"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True, timeout=300)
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
# example, once whole (`fail` null) or with one awaited call failing, on the
# clock of tool/test_vo_listener.py, then a retry in which everything is
# right. The scenario: `phrases`, what each step named says, one a poll from
# the end of its command (default: its row's first form, and in the two modes
# below its hint three polls later, so that the waits are short); `during`, what is
# said while a step's command, or "refocus", still runs, which then takes one
# poll for each; `failsAfter`, the step whose command fails once it has run
# so long, `lastWords`, what is said just before that, and `then`, what is
# said from then on, one a poll; `late`, what is
# said after a step's closing read; `quiet`, what is said while the walk
# waits, after the start, for the next command; '' anywhere is a phrase cleared; `state`
# (by default the key arrived) and `focus`, what those readings return;
# `refocus`, what is said for giving focus again, before what the change
# says; `fail`, the number of the call that throws; `error`, its message;
# `slow` and `insert` as the stand-in's.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of `phrase` from the
# step `in` on (once `after` was heard, if that is what makes it wrong), the
# reading of the state, or the read that closed a step in which nothing was
# said. In each run it is looked for again: a read or a wait that fails does
# not end a row, so it may still come.
#
# `mode` "moments" says `x` at every moment of the walk, with each call
# slow and failing (`polls`: reads and waits too), and checks that it is in
# the record of one row, the right one, and that row wrong; or, with x
# "hint", the hint of the row then heard, that nothing is wrong.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
for (const sc of __SCENARIOS__) {
const slug = sc.slug;
const f = w.FORMS[slug];
const names = ['START', ...(w.changes(slug) ? ['CHANGE'] : []), 'BACK', ...f.moves.map((_, i) => `MOVE${i + 1}`)];
const keyOf = (n) => (n.startsWith('MOVE') ? 'moves' : n.toLowerCase());
const rowNamed = (n) => (n.startsWith('MOVE') ? f.moves[Number(n.slice(4)) - 1] : f[n.toLowerCase()]);
const msOf = (n) => (n === 'START' || n === 'CHANGE' ? 3000 : 2000);
const COMMANDS = ['focus', 'key', 'previous', 'next'];
async function run(fail, more = {}) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', slug);
  const opts = { fail, error: sc.error, slow: sc.slow, insert: sc.insert, pollMs: sc.pollMs, readMs: sc.readMs, ...more };
  const vo = standIn(opts);
  const poll = (opts.pollMs ?? 50) + (opts.readMs ?? 0);
  // `firstWrong`: the last call before a wrong record was first held or printed.
  let firstWrong = null;
  const see = (l) => { if (firstWrong === null && l.includes('[verdict wrong]')) firstWrong = vo.calls.length - 1; };
  const { hold, print } = log;
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); print(l, k); };
  let step = -1; let spoken = []; let nFocus = 0;
  // Each phrase halfway between two reads.
  const sayAll = (phrases, from = 0) => phrases.forEach((p, i) => vo.say(p, from + (i + 0.5) * poll));
  const during = async (what) => {
    const phrases = sc.during?.[what] ?? [];
    sayAll(phrases);
    if (phrases.length) await vo.sleep(phrases.length * poll);
  };
  // A VoiceOver that takes words back (`takesBack`: what it says for the
  // click). `speaks`: from when, until when, the last stop is being said,
  // its hint included; `pause`, before its hint, in ms; `noHints`. `noWait`: the
  // number of the step whose wait is left out (without_a_wait's walk).
  let nWaits = 0;
  globalThis.waits = () => nWaits++ !== sc.noWait;
  const taken = []; let speaks = [0, 0]; let queue = [];
  const stop = (n, words, hint) => {
    const t = vo.now();
    const lost = t > speaks[0] + 20 && t < speaks[1];
    if (lost) taken.push(n);
    const over = t + 100 + (lost ? 1600 : 50 * words.length + (sc.pause ?? 1600));
    queue = queue.filter((q) => q.at <= t);
    // Between two reads, 50 ms apart: words taken back are not seen.
    queue.push({ at: t + 110, phrase: words }, ...(lost ? [{ at: t + 125, phrase: '' }] : []),
      ...(sc.noHints ? [] : [{ at: over, phrase: hint }]));
    speaks = [t + 100, sc.noHints ? t : over];
  };
  const command = (name) => vo.call(name, async () => {
    const n = names[++step];
    if (sc.takesBack) return stop(n, rowNamed(n).forms[0], rowNamed(n).hints[0]);
    await during(n);
    if (sc.failsAfter === n) {
      if (sc.lastWords !== undefined) vo.say(sc.lastWords);
      sayAll(sc.then ?? []);
      if (sc.late?.[n] !== undefined) sayAll([sc.late[n]], msOf(n));
      throw new Error(sc.error ?? `${name} failed`);
    }
    const words = rowNamed(n).forms[0];
    const usual = sc.mode ? [words, words, words, rowNamed(n).hints[0]] : [words];
    sayAll([...(n === 'CHANGE' ? spoken : []), ...(sc.phrases?.[n] ?? usual)]);
    if (sc.late?.[n] !== undefined) sayAll([sc.late[n]], msOf(n));
    if (n === 'START') sayAll(sc.quiet ?? [], msOf(n));
    // `later`: [ms after a step's command, phrase], where the walk still waits.
    if (sc.later?.[n]) vo.say(sc.later[n][1], sc.later[n][0]);
  });
  const notes = [];
  const readPhrase = sc.takesBack ? vo.call('read', () => queue.filter((q) => q.at <= vo.now()).at(-1)?.phrase ?? 'before', sc.readMs ?? 0) : vo.readPhrase;
  let error = 'an expectation failed';
  try {
    await vo.run(w.walk({
      browser: 'chromium', slug, log, now: vo.now, readPhrase, wait: vo.wait,
      click: vo.call('click', () => { if (sc.takesBack) stop('CLICK', sc.takesBack, 'You are currently on a selectable text.'); }),
      note: (n) => { notes.push(n); },
      focusStart: command('focus'), pressKey: command('key'), previous: command('previous'), next: command('next'),
      readState: vo.call('readState', () => ({ arrived: true, ...(sc.state ?? w.STATE[slug]) })),
      readFocus: vo.call('readFocus', () => sc.focus?.[nFocus++] ?? true),
      refocus: vo.call('refocus', async () => { if (sc.takesBack) return stop('REFOCUS', 'Medium slider', f.start.hints[0]); spoken = sc.refocus ?? []; await during('refocus'); }),
    }));
  } catch (e) { error = e.message; }
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const k of w.rowsOf(s)) l.print(w.record('chromium', `${s}-${k}`, { ...w.heardNothing(), phrases: ['x'] }, { verdict: 'right', reason: 'r' }), k);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, vo, firstWrong, end: vo.now(), taken, notes };
}
const out = (r) => ({ lines: r.lines, calls: r.vo.calls.map((c) => c.name), times: r.vo.calls, firstWrong: r.firstWrong, taken: r.taken, notes: r.notes });
const isWrong = (r) => r.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
// The step a call is in: the change's begins with the first reading of focus.
const isAction = (c, i, calls) => ['focus', 'previous', 'next'].includes(c.name)
  || (c.name === 'readFocus' && calls.findIndex((d) => d.name === 'readFocus') === i);
const seenIn = (calls) => {
  const { phrase, silence, state } = sc.observe ?? {};
  if (state) return calls.findIndex((c) => c.name === 'readState' && !c.failed);
  if (phrase !== undefined) {
    const from = calls.filter((c) => COMMANDS.includes(c.name))[names.indexOf(sc.observe.in)];
    if (!from) return -1;
    const heard = (p, since) => calls.findIndex((c, i) => i > since && c.name === 'read' && !c.failed && c.gave === p);
    const { after } = sc.observe;
    const first = after === undefined ? calls.indexOf(from) : heard(after, calls.indexOf(from));
    return after !== undefined && first < 0 ? -1 : heard(phrase, first);
  }
  if (silence === undefined) return -1;
  // A row is judged silent just before the next command: the wait after it is over.
  if (silence !== 'CHANGE') return calls.indexOf(calls.filter((c) => COMMANDS.includes(c.name))[names.indexOf(silence) + 1] ?? null) - 1;
  // The change is judged silent once the move back has closed.
  const n = names.indexOf(silence) + 1;
  const from = calls.filter((c) => COMMANDS.includes(c.name))[n];
  if (!from) return -1;
  const at = calls.findIndex((c, i) => i > calls.indexOf(from) && c.name === 'read' && c.began >= from.ended + msOf(names[n]));
  return calls.slice(0, at + 1).some((c) => c.failed) ? -1 : at;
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
  // As in the listener's own sweep: one wait and two reads.
  const time = { pollMs: 500, readMs: 100, looks: 'turns' };
  const plain = (await run(null, time)).vo.calls;
  const ways = [{}];
  plain.forEach((c, n) => {
    const poll = c.name === 'read' || c.name === 'wait';
    if (!poll) ways.push({ fail: n }, { slow: { call: n, ms: 4000 } });
    else if (sc.polls) ways.push({ fail: n });
  });
  const hint = (calls) => {
    const n = calls.filter((c, i, all) => c.began <= hint.at && isAction(c, i, all)).length - 1;
    return n < 0 ? '' : rowNamed(names[n]).hints[0];
  };
  const bad = []; let ran = 0; const kept = {};
  for (const way of ways) {
    const name = way.fail !== undefined ? plain[way.fail].name : null;
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      hint.at = at;
      const insert = { at, phrase: sc.x === 'hint' ? hint : sc.x, stands: name === 'read' ? 1300 : 700 };
      const got = await run(way.fail ?? null, { ...time, slow: way.slow, insert });
      end = got.end; ran += 1;
      const say = (what) => bad.push([what, way, name, at, got.lines.filter((l) => l.includes('[attempt 1]'))]);
      const verdict = {}; const found = [];
      for (const l of got.lines.filter((line) => line.includes('[attempt 1]') && line.includes(' [verdict '))) {
        const key = l.split(' [verdict ')[0].split('-').at(-1);
        verdict[key] = l.split(' [verdict ')[1].split(']')[0];
        const shown = l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0];
        for (const part of key === 'moves' ? shown.split('; ') : [shown]) {
          const n = part.split(sc.x).length - 1;
          for (let i = 0; i < n; i++) found.push(key === 'moves' ? `MOVE${/^move (\d+)/.exec(part)[1]}` : key.toUpperCase());
        }
      }
      if (sc.x === 'hint') {
        if (isWrong(got)) say('wrong');
        if (name === null && (Object.keys(verdict).length !== w.rowsOf(slug).length || Object.values(verdict).some((v) => v !== 'right'))) say('not right');
        continue;
      }
      const row = rowOf(got.vo.calls, isAction, insert);
      const last = got.vo.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      // Every row, its command failed or not, is listened to for 2 s or more.
      if (row === null && last && at <= last.ended + (last.name === 'readState' ? 0 : 2000)) say('no read heard it');
      const want = row === null || row < 0 ? [] : [names[row]];
      if (found.join() !== want.join()) say(`in ${found}, not ${want}`);
      if (want.length && verdict[keyOf(want[0])] !== 'wrong') say('not wrong');
      if (!want.length && isWrong(got)) say('wrong, and not heard');
      if (want.length) kept[`${want[0]} ${name}`] ??= { key: keyOf(want[0]), lines: got.lines };
    }
  }
  console.log(JSON.stringify({ ran, ways: ways.length, nBad: bad.length, bad: bad.slice(0, 3), kept: Object.values(kept) }));
} else {
  let failAt = null;
  if (sc.fail) {
    // The nth call of that name, counted from 0.
    let n = -1;
    failAt = (await run(null)).vo.calls.findIndex((c) => c.name === sc.fail[0] && ++n === sc.fail[1]);
    if (failAt < 0) throw new Error(`no call ${sc.fail}`);
  }
  console.log(JSON.stringify(out(await run(failAt))));
}
}
"""


def without_a_wait(folder):
    """A copy of the walks file in `folder` that asks before each wait whether to make it."""
    with open(WALKS, encoding="utf-8") as f:
        code = f.read()
    wait = "  const finished = (ear) => end.finished(() => ear.quiet(1, 1));"
    assert code.count(wait) == 1 and code.count("end.finished(") == 1, "each wait is made in one place"
    path = os.path.join(folder, "walks.mjs")
    with open(path, "w", encoding="utf-8") as f:
        # Left out, a short pause instead, for the click to be spoken of.
        f.write(code.replace(wait, "  const finished = (ear) => (globalThis.waits() ? "
                                   "end.finished(() => ear.quiet(1, 1)) : ear.quiet(300, 300));")
                .replace("from './", f"from '{VO}/"))
    return path


def run_all(slug, scenarios, walks=WALKS):
    """What each of `scenarios` gave, all run by one node process."""
    code = (RUNNER.replace("__WALKS__", json.dumps(walks)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__STAND_IN__", STAND_IN)
            .replace("__SCENARIOS__", json.dumps([{"slug": slug, **s} for s in scenarios])))
    return [json.loads(line) for line in node(code)]


def run(slug, walks=WALKS, **scenario):
    return run_all(slug, [scenario], walks)[0]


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

    def test_a_slider_read_dimmed_is_accepted_and_printed_as_heard(self):
        # FL-127: F10's recording read every Flutter slider in Chromium so.
        for slug in SLIDERS:
            said = {name: [row_of(slug, name)["needs"].replace("slider", "dimmed slider")] for name in ("START", "CHANGE", "MOVE1")}
            for only in (*({n: p} for n, p in said.items()), said):
                with self.subTest(slug=slug, said=only):
                    got = run(slug, phrases=only)
                    self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                    text = "".join(first_attempt(got))
                    # Heard once, and named once in the reason of a row of its own.
                    self.assertEqual(text.count("dimmed"), sum(1 if n == "MOVE1" else 2 for n in only), text)
            with self.subTest(slug=slug, said="its old value, dimmed, for giving focus again"):
                got = run(slug, focus=[False, True], refocus=["Medium dimmed slider"])
                self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
        # The value counts as ever, and no other place is a slider.
        for slug, name, phrase in (("good-material", "CHANGE", "Medium dimmed slider"),
                                   ("good-cupertino", "MOVE1", "67% dimmed slider"),
                                   ("good-cupertino", "BACK", "dimmed Text size group"),
                                   ("good-cupertino", "MOVE3", "Smaller dimmed button"),
                                   ("bad-no-adjust", "START", "Smaller dimmed button"),
                                   ("bad-no-adjust", "BACK", "Medium dimmed slider Text size group")):
            with self.subTest(slug=slug, step=name, phrase=phrase):
                got = run(slug, phrases={name: [phrase]})
                self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong", got["lines"])
        self.assertNotIn("dimmed", json.dumps(tables("bad-no-adjust")))

    def test_the_new_value_alone_after_the_key_is_right(self):
        # The first recording (docs/evidence/probes/i07/): "Large" and the
        # hint, in good-cupertino. VoiceOver's cursor had not left the slider.
        for slug in MOVED:
            hint = row_of(slug, "CHANGE")["hints"][0]
            for said in (["Large"], ["Large", hint], ["Large", "Large slider"]):
                for more in ({}, {"focus": [False, True]}, {"focus": [False, True], "refocus": ["Medium slider"]}):
                    with self.subTest(slug=slug, said=said, **more):
                        got = run(slug, phrases={"CHANGE": said}, **more)
                        self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                        self.assertTrue(any('(right: the change: "Large")' in l or "Large slider" in said
                                            for l in first_attempt(got)), got["lines"])

    def test_the_new_value_alone_is_right_only_where_the_state_shows_the_change(self):
        for slug in MOVED:
            for count, value, arrived, want in (("Changes: 0", "Medium", True, "wrong"),
                                                ("Changes: 0", "Large", True, "wrong"),
                                                ("Changes: 1", "Medium", True, "wrong"),
                                                ("Changes: 0", "Medium", False, "incomplete"),
                                                ("Changes: 1", "Large", False, "incomplete")):
                with self.subTest(slug=slug, count=count, value=value, arrived=arrived):
                    got = run(slug, phrases={"CHANGE": ["Large"]}, state={"count": count, "value": value, "arrived": arrived})
                    self.assertEqual(verdicts(got)[f"{slug}-change"], want, got["lines"])

    def test_the_old_value_alone_after_the_key_is_wrong(self):
        for slug in SLIDERS:
            for said in (["Medium"], ["Medium", row_of(slug, "CHANGE")["needs"]], [row_of(slug, "CHANGE")["needs"], "Medium"]):
                for more in ({}, {"focus": [False, True]}):
                    with self.subTest(slug=slug, said=said, **more):
                        got = run(slug, phrases={"CHANGE": said}, **more)
                        self.assertEqual(verdicts(got)[f"{slug}-change"], "wrong", got["lines"])
        for slug in MOVED:
            with self.subTest(slug=slug, said="the old reading after the new value"):
                got = run(slug, phrases={"CHANGE": ["Large", "Medium slider"]}, focus=[False, True])
                self.assertEqual(verdicts(got)[f"{slug}-change"], "wrong", got["lines"])
        got = run("bad-stuck-step", phrases={"CHANGE": ["Large"]})
        self.assertEqual(verdicts(got)["bad-stuck-step-change"], "wrong", got["lines"])

    def test_a_value_alone_in_any_other_row_is_wrong(self):
        for slug in SLUGS:
            for name in names(slug):
                for value in ("Medium", "Large"):
                    if name != "CHANGE":
                        with self.subTest(slug=slug, step=name, value=value):
                            got = run(slug, phrases={name: [value]})
                            self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong", got["lines"])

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
        # And while the walk waits after it: shown, if no fault.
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

    def test_wrong_after_a_command_has_failed_is_wrong(self):
        # Codex, round 7: the key may have been sent. In the listening time,
        # up to its last wait, and late, after the closing read.
        def polls(n):
            return 60 if n in ("START", "CHANGE") else 40
        for then in (lambda row, n: [WRONG], lambda row, n: [row["needs"], WRONG, row["hints"][0]],
                     lambda row, n: [""] * (polls(n) - 1) + [WRONG]):
            self.each(lambda row, n: {"failsAfter": n, "then": then(row, n)},
                      lambda slug, name, got: self.assert_fails(got, slug, key_of(name)))

        def check(slug, name, got):
            line = [l for l in first_attempt(got) if f" {slug}-{key_of(name)} [" in l][-1]
            self.assertIn(f"[late] {WRONG}", line)
            self.assert_fails(got, slug, key_of(name))
        self.each(lambda row, n: {"failsAfter": n, "then": [row["needs"]], "late": {n: WRONG}}, check)

    def test_right_after_a_command_has_failed_is_rescued(self):
        def check(slug, name, got):
            self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
            self.assert_rescued(got, slug, key_of(name))
        self.each(lambda row, n: {"failsAfter": n, "then": [row["needs"]]}, check)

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

    def test_a_read_that_fails_cuts_neither_the_command_nor_the_listening_short(self):
        scenario = {"focus": [False, True], "during": {"refocus": ["", "", ""]}}
        calls = run("good-material", **scenario)["calls"]
        for name in ("read", "wait"):
            fail = (name, calls[:calls.index("refocus")].count(name) + 1)
            with self.subTest(name):
                got = run("good-material", fail=fail, **scenario)
                self.assertIn("key", got["calls"])
                self.assertNotIn("readState", got["calls"])
                line = [l for l in first_attempt(got) if " good-material-change [" in l][-1]
                self.assertIn("given again: on the slider at the key", line)
                self.assertIn("Large slider", line)
                self.assert_rescued(got, "good-material", "change")
                # Codex, round 5: what is said after the failure counts.
                got = run("good-material", fail=fail, **{**scenario, "during": {"refocus": ["", "", WRONG]}})
                self.assert_fails(got, "good-material", "change")

    def test_the_rows_own_words_in_the_last_wait_of_its_listening_time(self):
        # Codex, round 5. The time counts from the end of the command.
        for slow in (0, 100):
            def said(row, n, more):
                waits = (60 if n in ("START", "CHANGE") else 40) + more
                return {"during": {n: [""] * slow}, "phrases": {n: [""] * waits + [row["needs"]]}}
            self.each(lambda row, n: said(row, n, -1),
                      lambda slug, name, got: self.assertEqual(verdicts(got), right_walk(slug), got["lines"]))
            # One poll later they are late, and the row was silent.
            self.each(lambda row, n: said(row, n, 0), lambda slug, name, got: self.assertEqual(
                verdicts(got)[f"{slug}-{key_of(name)}"], "wrong", got["lines"]))

    def test_while_the_state_is_read(self):
        # Codex, round 5: said and replaced while that call is pending.
        slug = "good-material"
        n = run(slug)["calls"].index("readState")
        at = run(slug)["times"][n]["began"]
        for more in ({}, {"fail": ("readState", 0)}):
            with self.subTest(more):
                got = run(slug, slow={"call": n, "ms": 400}, insert={"at": at + 120, "phrase": WRONG, "stands": 50}, **more)
                self.assertIn(f"[late] {WRONG}", "".join(l for l in got["lines"] if "-change [" in l))
                self.assert_fails(got, slug, "change")


@unittest.skipUnless(NODE, "needs node")
class EachCommandWaitsForTheStopBefore(WalkCase):
    """web_tests/vo/speech_end.js in I07's walk, with a VoiceOver made up
    for it (`takesBack`): it says a stop at 50 ms a character and gives its
    hint 1.6 s later; the words of a command sent before that hint, and
    after it began to speak, are taken back after 15 ms, and only their hint
    is heard. That is what the second recording's start looked like
    (docs/evidence/probes/i07/), not a claim on how VoiceOver works."""

    WEB_AREA = "Adjustable (increase / decrease) example " * 4 + "web content"

    LONG_PAUSE = 2900  # with 50 ms a character, more than any row and less than any limit

    def test_no_words_are_lost_and_no_wait_ends_at_its_limit(self):
        # A wait that is not told of a command, or of a read, ends too soon
        # or at its limit, which is noted.
        for slug in SLUGS:
            for focus in ([True], [False, True]):
                # With slow reads, the first ends after the click was made.
                for pause, read in ((1600, 0), (self.LONG_PAUSE, 0), (1600, 400)):
                    with self.subTest(slug=slug, focus=focus, pause=pause, read=read):
                        got = run(slug, takesBack=self.WEB_AREA, focus=focus, pause=pause, readMs=read)
                        self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                        self.assertEqual((got["taken"], got["notes"]), ([], []))

    def test_each_wait_left_out_loses_the_words_of_its_stop(self):
        with tempfile.TemporaryDirectory() as folder:
            walks = without_a_wait(folder)
            for slug in SLUGS:
                # A pause so long that each hint comes after its row.
                got = run(slug, walks, takesBack=self.WEB_AREA, pause=self.LONG_PAUSE)
                self.assertEqual((got["taken"], verdicts(got)), ([], right_walk(slug)), got["lines"])
                for i, name in enumerate(names(slug)):
                    with self.subTest(slug=slug, step=name):
                        got = run(slug, walks, takesBack=self.WEB_AREA, noWait=i, pause=self.LONG_PAUSE)
                        self.assertEqual(got["taken"], [name])
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "incomplete", got["lines"])

    def test_what_is_said_while_the_walk_waits_after_any_row_is_judged_with_it(self):
        # After the last row too: a false hint can come after its two seconds.
        for slug in SLUGS:
            for name in names(slug):
                ms = 3400 if name in ("START", "CHANGE") else 2800
                for said, want in ((row_of(slug, name)["hints"][0], "right"), (WRONG, "wrong"),
                                   ("You are currently on a selected radio button, 1 of 4.", "wrong")):
                    with self.subTest(slug=slug, step=name, said=said):
                        got = run(slug, later={name: [ms, said]})
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], want, got["lines"])
                        self.assertIn(f"[late] {said}", "".join(first_attempt(got)))

    def test_silence_after_a_hint_that_the_row_gives_too_is_incomplete(self):
        equal = {slug: [] for slug in SLUGS}
        for slug in SLUGS:
            steps = names(slug)
            for before, name in zip(steps, steps[1:]):
                hint = row_of(slug, before)["hints"][0]
                same = hint in row_of(slug, name)["hints"]
                if same:
                    equal[slug].append(name)
                said = {before: [row_of(slug, before)["needs"], hint]}
                key = f"{slug}-{key_of(name)}"
                with self.subTest(slug=slug, step=name):
                    got = run(slug, phrases={**said, name: []})
                    self.assertEqual(verdicts(got)[key], "incomplete" if same else "wrong", got["lines"])
                    (self.assert_rescued if same else self.assert_fails)(got, slug, key_of(name))
                    # Never without that hint, nor where it is not the last phrase.
                    for phrases in ([row_of(slug, before)["needs"]], [*said[before], ""]):
                        got = run(slug, phrases={before: phrases, name: []})
                        self.assertEqual(verdicts(got)[key], "wrong", got["lines"])
                    # What is wrong stays so: a late phrase, and a wrong state.
                    if same:
                        got = run(slug, phrases={**said, name: []}, late={name: WRONG})
                        self.assertEqual(verdicts(got)[key], "wrong", got["lines"])
                        got = run(slug, phrases={**said, name: []}, late={name: row_of(slug, name)["needs"]})
                        self.assertEqual(verdicts(got)[key], "incomplete", got["lines"])
                    if name == "CHANGE":
                        got = run(slug, phrases={**said, name: []}, state={"count": "Changes: 2", "value": "Large"})
                        self.assertEqual(verdicts(got)[key], "wrong", got["lines"])
        self.assertEqual(equal, {"good-material": ["CHANGE"], "bad-stuck-step": ["CHANGE"],
                                 "good-cupertino": ["CHANGE", "MOVE4"], "bad-next-value": ["CHANGE", "MOVE4"],
                                 "bad-no-adjust": ["MOVE2"]})

    def test_silence_is_final_only_once_the_wait_after_the_row_is_over(self):
        # Codex, round 13: "Smaller button" falls between two reads and its
        # hint comes 2.8 s after the move, which is after the row's 2 s.
        for slug in SLUGS:
            for name in names(slug):
                row, key = row_of(slug, name), key_of(name)
                ms = 3400 if name in ("START", "CHANGE") else 2800
                for focus in ([True], [False, True]) if name == "CHANGE" else ([True],):
                    # `quiet` empty: no hint before the change that is its own too.
                    silent = {"phrases": {name: []}, "focus": focus, "quiet": []}
                    with self.subTest(slug=slug, step=name, focus=focus):
                        got = run(slug, later={name: [ms, row["hints"][0]]}, **silent)
                        if slug == "bad-stuck-step" and name == "CHANGE" and not focus[0]:
                            self.assertEqual(verdicts(got), right_walk(slug), got["lines"])  # by its state alone
                            continue
                        self.assertEqual(verdicts(got)[f"{slug}-{key}"], "incomplete", got["lines"])
                        self.assert_rescued(got, slug, key)
                        # Nothing at all, or its words late, then its hint or not, or a wrong phrase with the hint.
                        for more in ({}, {"later": {name: [ms, row["needs"]]}}, {"later": {name: [ms, WRONG]}},
                                     {"late": {name: row["needs"]}, "later": {name: [ms, row["hints"][0]]}},
                                     {"late": {name: WRONG}, "later": {name: [ms, row["hints"][0]]}},
                                     {"late": {name: row["hints"][0]}, "later": {name: [ms, WRONG]}}):
                            got = run(slug, **silent, **more)
                            self.assertEqual(verdicts(got)[f"{slug}-{key}"], "wrong", (more, got["lines"]))
                            self.assert_fails(got, slug, key)

    def test_silence_is_not_final_if_the_wait_after_the_row_fails(self):
        slug = "good-cupertino"
        for name, before in (("BACK", "previous"), ("MOVE3", "next")):
            calls = run(slug, phrases={name: []})["calls"]
            at = [i for i, c in enumerate(calls) if c == before][0 if name == "BACK" else 2]
            # In the wait: after the row's 40 polls, before the next command.
            for more, want in (({}, "assert_rescued"), ({"late": {name: WRONG}}, "assert_fails")):
                with self.subTest(step=name, **more):
                    got = run(slug, phrases={name: []}, fail=("wait", calls[:at].count("wait") + 45), **more)
                    getattr(self, want)(got, slug, key_of(name))

    def test_every_hint_of_the_table_ends_a_wait(self):
        hints = sorted({h for slug in SLUGS for name in names(slug) for h in row_of(slug, name)["hints"]})
        code = (f"import {{ wordsIn }} from {json.dumps(os.path.join(VO, 'speech_end.js'))};\n"
                f"console.log(JSON.stringify({json.dumps(hints)}.map(wordsIn)));\n")
        self.assertEqual(json.loads(node(code)[0]), [""] * len(hints))

    def test_the_wait_is_told_of_every_command(self):
        # Where a stop's words come within its row the wait would end right
        # without being told, so this is read from the code.
        with open(WALKS, encoding="utf-8") as f:
            code = f.read()
        body = code[code.index("export async function walk({"):]
        body = re.sub(r"^\s*(?://|\*|/\*).*$", "", body[body.index("}) {"):body.index("\n}\n")], flags=re.M)
        for name in ("click", "focusStart", "refocus", "pressKey", "previous", "next"):
            with self.subTest(name):
                self.assertEqual(re.findall(rf"[\w.]*\(?(?<![.\w]){name}\b", body), [f"end.command({name}"])

    def test_the_key_follows_at_once_when_focus_was_given_again(self):
        for slug in SLIDERS:
            with self.subTest(slug):
                got = run(slug, takesBack=self.WEB_AREA, focus=[False, True])
                calls = got["calls"]
                i = calls.index("readFocus")
                between = [c for c in calls[i:calls.index("key") + 1] if c not in ("read", "wait")]
                self.assertEqual(between, ["readFocus", "refocus", "readFocus", "key"])
                self.assertEqual(got["times"][i]["began"], got["times"][calls.index("key")]["began"])
                # And focus is read after the wait: the start's hint has come.
                hint = row_of(slug, "START")["hints"][0]
                self.assertIn(hint, [c.get("gave") for c in got["times"][:i] if c["name"] == "read"])

    def test_no_hint_at_all_costs_time_and_nothing_else(self):
        for slug in SLUGS:
            for focus in ([True], [False, True]):
                with self.subTest(slug=slug, focus=focus):
                    got = run(slug, takesBack=self.WEB_AREA, focus=focus, noHints=True)
                    self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                    self.assertEqual(len(got["notes"]), len(names(slug)) + 1)
                    self.assertFalse(any("slider" in n or "example" in n for n in got["notes"]))
                    # The sum in the spec's comment on its time limit.
                    self.assertLess(got["times"][-1]["ended"], LONGEST_MS)

    def test_a_hint_of_a_role_that_is_not_there_is_wrong(self):
        for hint in ("You are currently on a selectable list item.", "You are currently on a selected radio button, 1 of 4.",
                     "You are currently on a selectable list item, inside of web content. To exit this web area, "
                     "press Control-Option-Shift-Up Arrow."):
            for slug in SLUGS:
                for name in names(slug):
                    with self.subTest(slug=slug, step=name, hint=hint):
                        got = run(slug, phrases={name: [row_of(slug, name)["needs"], hint]})
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong", got["lines"])


@unittest.skipUnless(NODE, "needs node")
class APhraseSaidAtAnyMoment(WalkCase):
    """As in tool/test_vo_listener.py, through I07's own walk: at every
    moment, with every command and page reading slow and failing, and every
    read and wait failing."""

    def test_a_wrong_phrase_is_in_the_right_row_and_fails_the_run(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = run(slug, mode="moments", x="Zebra button", every=290, focus=[False, True],
                          polls=slug in ("good-material", "bad-no-adjust"))
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["ran"], 1000)
                self.assertGreater(len(got["kept"]), len(names(slug)))
                for one in got["kept"]:
                    self.assert_fails(one, slug, one["key"])

    def test_the_hint_of_the_row_then_heard_is_no_fault(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = run(slug, mode="moments", x="hint", every=290, focus=[False, True])
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["ran"], 500)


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

    def test_every_phrase_read_while_waiting_after_the_start_is_the_starts(self):
        for slug in ("good-cupertino", "bad-no-adjust"):
            hint = row_of(slug, "START")["hints"][0]
            for quiet, want in (([hint], "right"), ([WRONG, hint], "wrong"), ([hint, WRONG], "wrong"),
                                ([NOTIFICATION, hint], "incomplete-notification")):
                with self.subTest(slug=slug, quiet=quiet):
                    self.assertEqual(verdicts(run(slug, quiet=quiet))[f"{slug}-start"], want)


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
        # Silence is wrong, and only incomplete after the start's hint, which
        # the change gives too.
        for quiet, want in (([], "wrong"), (row_of("bad-stuck-step", "START")["hints"][:1], "incomplete")):
            verdict, line, _ = self.change("bad-stuck-step", focus=[True], phrases={"CHANGE": []}, quiet=quiet)
            self.assertEqual(verdict, want, line)
        verdict, line, _ = self.change("bad-stuck-step", focus=[True])
        self.assertEqual(verdict, "right", line)
        self.assertNotIn("not shown", line)

    def test_the_key_follows_the_focus_with_no_pause(self):
        # The listener's reads and waits go on beside it; the time does not.
        got = run("good-material", focus=self.LOST, refocus=READINGS[:1])
        self.assertEqual([c for c in got["calls"] if c in ("refocus", "readFocus", "key")],
                         ["readFocus", "refocus", "readFocus", "key"])
        times = {c["name"]: c for c in got["times"]}
        self.assertEqual(times["key"]["began"], times["refocus"]["ended"])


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
                # Not after the start's hint: that would be incomplete.
                out.append(("silence, focus given again", {**lost, "quiet": [], "phrases": {name: []}}))
                out.append(("the old value alone, focus given again", {
                    **lost, "refocus": READINGS[:1], "phrases": {name: []}}))
        return out

    # Those in which nothing of the row's own was heard.
    SILENT = ("silence", "silence, focus given again", "the old value alone, focus given again",
              "the hint of the row before alone")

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
                            # While the walk waits after it, too.
                            cases.append(((name, wrong, f"{late}, in the wait"), {**scenario, "quiet": [phrase]}))
            for (name, wrong, late), got in zip([c[0] for c in cases], run_all(slug, [c[1] for c in cases])):
                with self.subTest(slug=slug, step=name, capture=wrong, late=late):
                    n += 1
                    if wrong in self.SILENT and late.startswith("a hint"):
                        # Not finished, then: as if the hint had come in time.
                        self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "incomplete")
                        self.assert_rescued(got, slug, key_of(name))
                        continue
                    self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong")
                    self.assert_fails(got, slug, key_of(name))
        self.assertGreater(n, 600)


@unittest.skipUnless(NODE, "needs node")
class RightThenAFailureIsRescued(WalkCase):
    def test_each_row(self):
        calls = run("good-material")["calls"]
        for slug, fail, key in (
                ("good-material", ("wait", calls[:calls.index("focus")].count("wait") + 1), "start"),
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
    failing in turn. Each wrong observation (a wrong phrase in each row of
    each example, a row in which nothing was said, a wrong state) is held at
    once; whichever call fails, the attempt is wrong if it was still made,
    and not wrong if it was not; and a failure right after it, followed by a
    passing retry, gives Result FAIL."""

    def check(self, slug, key, **scenario):
        got = run(slug, mode="sweep", pollMs=250, **scenario)
        self.assertGreater(got["seen"], 0, got)
        # The change found silent is judged when the closing read of the move
        # back has ended, just after the listener has called its next wait.
        self.assertEqual(got["firstWrong"], got["seen"] + (scenario["observe"].get("silence") == "CHANGE"), "held at once")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        self.assert_fails(got, slug, key)

    def test_a_wrong_phrase_in_every_row(self):
        for slug in SLUGS:
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check(slug, key_of(name), phrases={name: [WRONG]},
                               observe={"phrase": WRONG, "in": name})

    def test_a_wrong_phrase_after_a_right_one(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE4")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), phrases={name: [row_of(slug, name)["needs"], WRONG]},
                           observe={"phrase": WRONG, "in": name})

    def test_a_wrong_phrase_while_the_command_runs(self):
        for slug, name in (("good-material", "START"), ("good-material", "CHANGE"), ("good-material", "BACK"),
                           ("bad-no-adjust", "START"), ("good-cupertino", "MOVE2")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), during={name: ["", WRONG, row_of(slug, name)["hints"][0]]},
                           observe={"phrase": WRONG, "in": name})

    def test_a_wrong_phrase_after_the_capture_of_every_row(self):
        for slug in ("good-material", "bad-no-adjust", "good-cupertino"):
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check(slug, key_of(name), late={name: WRONG}, observe={"phrase": WRONG, "in": name})

    def test_speech_for_giving_focus_again(self):
        # A wrong phrase after the allowed one; the old value after the new.
        self.check("good-material", "change", focus=[False, True], refocus=["Medium slider"],
                   phrases={"CHANGE": [WRONG]}, observe={"phrase": WRONG, "in": "CHANGE"})
        self.check("good-material", "change", focus=[False, True],
                   phrases={"CHANGE": ["Large slider", "Medium slider"]},
                   observe={"phrase": "Medium slider", "in": "CHANGE", "after": "Large slider"})
        # With focus kept, the old value is wrong once the key is known to
        # have arrived.
        self.check("good-material", "change", focus=[True], phrases={"CHANGE": ["Medium slider"]},
                   observe={"state": True})

    def test_a_wrong_phrase_while_waiting_after_the_start(self):
        for slug in ("good-material", "bad-no-adjust"):
            with self.subTest(slug):
                hint = row_of(slug, "START")["hints"][0]
                self.check(slug, "start", quiet=[WRONG, hint], observe={"phrase": WRONG, "in": "START"})

    def test_a_row_in_which_nothing_was_said(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-stuck-step", "CHANGE"),
                           ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE3")):
            with self.subTest(slug=slug, step=name):
                # No hint before the change, whose silence would then be incomplete.
                self.check(slug, key_of(name), phrases={"START": [row_of(slug, "START")["needs"]], name: []},
                           observe={"silence": name})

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
                self.check(slug, "change", state=state, observe={"state": True})

    def test_a_right_walk_is_never_wrong(self):
        for slug in SLUGS:
            for focus in ([True], [False, True]):
                with self.subTest(slug=slug, focus=focus):
                    got = run(slug, mode="sweep", pollMs=250, focus=focus)
                    self.assertIsNone(got["firstWrong"])
                    self.assertEqual(got["early"], [])
                    text, _ = generate("I07", got["lines"], returncode=0, failed=[slug])
                    self.assertTrue(result(text).startswith("Result: PASS"), result(text))


if __name__ == "__main__":
    unittest.main()
